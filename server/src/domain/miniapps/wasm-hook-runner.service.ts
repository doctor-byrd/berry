import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  forwardRef,
} from '@nestjs/common';
import {
  Room as LivekitNodeRoom,
  RoomEvent as LivekitNodeRoomEvent,
} from '@livekit/rtc-node';
import { InjectRepository } from '@nestjs/typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Repository } from 'typeorm';
import { Worker } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import {
  EventEnvelope,
  MiniApp,
  MiniAppStatus,
  MiniAppVersion,
  MiniAppVersionStatus,
} from '@project/shared-types';
import {
  decodeDataPacket,
  encodeDataPacket,
  HookRequestSchema,
  HookResponseSchema,
  HostCallRequestSchema,
  HostCallResponseSchema,
} from '@project/domain-communications';
import {
  MiniAppScope,
  ServerHooksManifest,
  ServerHooksManifestSchema,
} from '@project/miniapp-sdk';
import { EventBusService } from '../../core/event-bus.service';
import { StorageService } from '../../storage/storage.service';
import { MiniappsService } from './miniapps.service';
import { LivekitTokenService } from '../communications/livekit-token.service';

interface ActiveWasmAppEntry {
  appId: string;
  slug: string;
  isOfficial: boolean;
  version: string;
  bundleObjectKey: string;
  wasmModuleSha256: string;
  hooks: ServerHooksManifest;
}

const WASM_WORKER_SCRIPT = `
const { parentPort, workerData } = require('node:worker_threads');

(async () => {
  try {
    const { wasmBytes, requestBytes, maxMemoryPages, syncSab } = workerData;
    const ctrl = new Int32Array(syncSab, 0, 2);
    const dataBuf = new Uint8Array(syncSab, 8);

    const memory = new WebAssembly.Memory({
      initial: Math.min(2, maxMemoryPages),
      maximum: maxMemoryPages,
    });

    let instanceExports = null;

    const imports = {
      env: { memory },
      app_host: {
        host_call(ptr, len) {
          const memView = new Uint8Array(
            (instanceExports.memory || memory).buffer,
          );
          const reqSlice = memView.subarray(ptr, ptr + len);
          if (reqSlice.byteLength > dataBuf.byteLength) {
            throw new Error('HostCallRequest exceeds 128 KiB bridge buffer');
          }

          dataBuf.set(reqSlice);
          Atomics.store(ctrl, 1, reqSlice.byteLength);
          Atomics.store(ctrl, 0, 1);
          parentPort.postMessage({ type: 'host_call' });

          Atomics.wait(ctrl, 0, 1);

          const resLen = Atomics.load(ctrl, 1);
          const outPtr = instanceExports.alloc(resLen);
          const freshView = new Uint8Array(
            (instanceExports.memory || memory).buffer,
          );
          freshView.set(dataBuf.subarray(0, resLen), outPtr);

          return (BigInt(outPtr >>> 0) << BigInt(32)) | BigInt(resLen >>> 0);
        },
      },
    };

    const { instance } = await WebAssembly.instantiate(wasmBytes, imports);
    instanceExports = instance.exports;

    if (
      typeof instanceExports.alloc !== 'function' ||
      typeof instanceExports.handle_hook !== 'function'
    ) {
      throw new Error('Wasm module must export alloc(i32)->i32 and handle_hook(i32,i32)->i64');
    }

    const reqPtr = instanceExports.alloc(requestBytes.byteLength);
    const memView = new Uint8Array(
      (instanceExports.memory || memory).buffer,
    );
    memView.set(requestBytes, reqPtr);

    const packed = instanceExports.handle_hook(reqPtr, requestBytes.byteLength);
    const unsigned = BigInt.asUintN(64, BigInt(packed));
    const resPtr = Number(unsigned >> BigInt(32));
    const resLen = Number(unsigned & BigInt(0xffffffff));

    const outView = new Uint8Array(
      (instanceExports.memory || memory).buffer,
    );
    const responseBytes = outView.slice(resPtr, resPtr + resLen);

    parentPort.postMessage({ type: 'result', responseBytes });
  } catch (err) {
    parentPort.postMessage({
      type: 'error',
      message: err && err.message ? err.message : String(err),
    });
  }
})();
`;

@Injectable()
export class WasmHookRunnerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WasmHookRunnerService.name);
  private readonly encoder = new TextEncoder();
  private readonly decoder = new TextDecoder();

  /** Active Mini Apps declaring serverHooks, keyed by appId */
  private readonly activeApps = new Map<string, ActiveWasmAppEntry>();

  /** Cached raw `.wasm` bytes keyed by `wasmModuleSha256` */
  private readonly wasmBinaryCache = new Map<string, Uint8Array>();

  /** Active server-authoritative LiveKit Data Rooms keyed by roomId */
  private readonly activeDataRooms = new Map<
    string,
    { lkRoom: LivekitNodeRoom; appId: string; sequence: bigint }
  >();

  constructor(
    private readonly eventBus: EventBusService,
    private readonly storageService: StorageService,
    private readonly miniappsService: MiniappsService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    @Inject(forwardRef(() => LivekitTokenService))
    private readonly livekitTokenService: LivekitTokenService,
    @InjectRepository(MiniApp)
    private readonly appRepo: Repository<MiniApp>,
    @InjectRepository(MiniAppVersion)
    private readonly versionRepo: Repository<MiniAppVersion>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.reloadActiveWasmApps();

    await this.eventBus.subscribe<{
      appId: string;
      wasmModuleSha256?: string | null;
    }>({
      stream: 'MINIAPP',
      subject: 'miniapp.version.published',
      consumerGroup: 'cg-miniapp-wasm-reloader',
      handler: async (envelope) => {
        if (envelope.payload.wasmModuleSha256) {
          await this.reloadActiveWasmApps();
        }
      },
    });

    const streams: Array<{ stream: string; subject: string; group: string }> = [
      { stream: 'COMMERCE', subject: 'commerce.>', group: 'cg-wasm-commerce' },
      { stream: 'FINANCE', subject: 'finance.>', group: 'cg-wasm-finance' },
      { stream: 'SOCIAL', subject: 'social.>', group: 'cg-wasm-social' },
    ];

    for (const s of streams) {
      await this.eventBus.subscribe({
        stream: s.stream,
        subject: s.subject,
        consumerGroup: s.group,
        handler: async (envelope) => {
          await this.dispatchDomainEvent(envelope);
        },
      });
    }

    await this.eventBus.subscribe<{
      roomId: string;
      livekitRoomName: string;
      ownerAppId?: string | null;
      mode?: string | null;
    }>({
      stream: 'COMMUNICATIONS',
      subject: 'communications.dataroom.created',
      consumerGroup: 'cg-wasm-datarooms',
      handler: async (envelope) => {
        const { roomId, livekitRoomName, ownerAppId, mode } = envelope.payload;
        if (mode !== 'authoritative' || !ownerAppId || !livekitRoomName) {
          return;
        }
        await this.attachAuthoritativeDataRoom(
          roomId,
          livekitRoomName,
          ownerAppId,
        );
      },
    });

    await this.eventBus.subscribe<{ roomId: string }>({
      stream: 'COMMUNICATIONS',
      subject: 'communications.dataroom.closed',
      consumerGroup: 'cg-wasm-datarooms-close',
      handler: async (envelope) => {
        await this.detachAuthoritativeDataRoom(envelope.payload.roomId);
      },
    });
  }

  async onModuleDestroy(): Promise<void> {
    for (const roomId of Array.from(this.activeDataRooms.keys())) {
      await this.detachAuthoritativeDataRoom(roomId);
    }
  }
  async reloadActiveWasmApps(): Promise<void> {
    const apps = await this.appRepo.find({
      where: { status: MiniAppStatus.ACTIVE },
    });

    this.activeApps.clear();

    for (const app of apps) {
      if (!app.latestVersion) continue;
      const version = await this.versionRepo.findOne({
        where: {
          appId: app.id,
          version: app.latestVersion,
          status: MiniAppVersionStatus.PUBLISHED,
        },
      });
      if (!version?.wasmModuleSha256 || !version.serverHooksConfig) continue;

      const parsed = ServerHooksManifestSchema.safeParse(
        version.serverHooksConfig,
      );
      if (!parsed.success) continue;

      this.activeApps.set(app.id, {
        appId: app.id,
        slug: app.slug,
        isOfficial: Boolean(app.isOfficial),
        version: version.version,
        bundleObjectKey: version.bundleObjectKey,
        wasmModuleSha256: version.wasmModuleSha256,
        hooks: parsed.data,
      });
    }

    this.logger.log(
      `Loaded ${this.activeApps.size} active Mini App(s) with server-side Wasm hooks.`,
    );
  }

  private async getWasmBinary(entry: ActiveWasmAppEntry): Promise<Uint8Array> {
    const cached = this.wasmBinaryCache.get(entry.wasmModuleSha256);
    if (cached) return cached;

    const zipBuffer = await this.storageService.getObjectBuffer(
      entry.bundleObjectKey,
    );
    const files = unzipSync(new Uint8Array(zipBuffer));
    const wasmBytes = files[entry.hooks.module];

    if (!wasmBytes) {
      throw new Error(
        `Missing Wasm module "${entry.hooks.module}" in bundle for ${entry.slug}`,
      );
    }

    const digest = createHash('sha256').update(wasmBytes).digest('hex');
    if (digest !== entry.wasmModuleSha256) {
      throw new Error(`Wasm SHA-256 mismatch for ${entry.slug}@${entry.version}`);
    }

    this.wasmBinaryCache.set(entry.wasmModuleSha256, wasmBytes);
    return wasmBytes;
  }

  private async dispatchDomainEvent(
    envelope: EventEnvelope<Record<string, unknown>>,
  ): Promise<void> {
    if (this.activeApps.size === 0) return;

    const causationDepth =
      typeof envelope.payload['causationDepth'] === 'number'
        ? envelope.payload['causationDepth']
        : 0;
    if (causationDepth >= 3) return;

    const subjectUserId =
      envelope.actorId ||
      (typeof envelope.payload['buyerId'] === 'string'
        ? envelope.payload['buyerId']
        : typeof envelope.payload['userId'] === 'string'
          ? envelope.payload['userId']
          : undefined);

    for (const entry of this.activeApps.values()) {
      const matchingSubs = entry.hooks.subscriptions.filter(
        (sub) => sub.mode === 'async' && sub.event === envelope.type,
      );
      if (matchingSubs.length === 0) continue;

      if (!subjectUserId && !entry.isOfficial) continue;

      const effectiveScopes = subjectUserId
        ? await this.miniappsService.resolveEffectiveScopesForUser(
            entry.appId,
            subjectUserId,
          )
        : [];
      const scopeSet = new Set<MiniAppScope>(effectiveScopes);

      for (const sub of matchingSubs) {
        const hasAllScopes = sub.requiredScopes.every((s) => scopeSet.has(s));
        if (!hasAllScopes) continue;

        try {
          await this.runInWorker(entry, {
            handler: sub.handler,
            triggerType: 'nats_event',
            subject: envelope.type,
            userId: subjectUserId ?? '',
            grantedScopes: effectiveScopes,
            causationDepth,
            payload: this.encoder.encode(JSON.stringify(envelope)),
          });
        } catch (err) {
          this.logger.warn(
            `Wasm hook [${entry.slug}:${sub.handler}] failed on "${envelope.type}": ${
              err instanceof Error ? err.message : err
            }`,
          );
        }
      }
    }
  }
  private async attachAuthoritativeDataRoom(
    roomId: string,
    livekitRoomName: string,
    ownerAppId: string,
  ): Promise<void> {
    if (this.activeDataRooms.has(roomId)) return;

    const entry = this.activeApps.get(ownerAppId);
    if (!entry) return;

    const realtimeSub = entry.hooks.subscriptions.find(
      (sub) => sub.mode === 'realtime',
    );
    if (!realtimeSub) return;

    const systemIdentity = `system:${ownerAppId}`;
    const token = await this.livekitTokenService.mintDataRoomToken({
      roomName: livekitRoomName,
      participantIdentity: systemIdentity,
      participantName: `${entry.slug} (Authoritative)`,
      canPublishData: true,
    });

    const lkRoom = new LivekitNodeRoom();
    const state = { lkRoom, appId: ownerAppId, sequence: BigInt(0) };

    lkRoom.on(
      LivekitNodeRoomEvent.DataReceived,
      async (payloadBytes: Uint8Array, participant) => {
        if (participant?.identity?.startsWith('system:')) return;

        try {
          const incoming = decodeDataPacket(payloadBytes);
          const senderUserId = participant?.identity || incoming.senderId;

          const effectiveScopes = senderUserId
            ? await this.miniappsService.resolveEffectiveScopesForUser(
                entry.appId,
                senderUserId,
              )
            : [];
          const scopeSet = new Set<MiniAppScope>(effectiveScopes);
          if (!realtimeSub.requiredScopes.every((s) => scopeSet.has(s))) {
            return;
          }

          const outboundFrames = await this.runInWorker(entry, {
            handler: realtimeSub.handler,
            triggerType: 'dataroom_packet',
            subject: incoming.topic,
            userId: senderUserId,
            grantedScopes: effectiveScopes,
            causationDepth: 0,
            payload: payloadBytes,
          });

          for (const rawFrame of outboundFrames) {
            const decodedOut = decodeDataPacket(rawFrame);
            state.sequence += BigInt(1);
            const signedBytes = encodeDataPacket({
              topic: decodedOut.topic || incoming.topic,
              schemaId: decodedOut.schemaId ?? '',
              senderId: systemIdentity,
              isAuthoritative: true,
              sequence: state.sequence,
              payload: decodedOut.payload,
            });

            await lkRoom.localParticipant?.publishData(signedBytes, {
              reliable: true,
              topic: decodedOut.topic || incoming.topic,
            });
          }
        } catch (err) {
          this.logger.warn(
            `Authoritative DataRoom [${roomId}] packet error: ${
              err instanceof Error ? err.message : err
            }`,
          );
        }
      },
    );

    lkRoom.on(LivekitNodeRoomEvent.Disconnected, () => {
      this.activeDataRooms.delete(roomId);
    });

    await lkRoom.connect(this.livekitTokenService.serverUrl, token, {
      autoSubscribe: true,
      dynacast: false,
    });

    this.activeDataRooms.set(roomId, state);
    this.logger.log(
      `Attached authoritative Wasm runner [${entry.slug}] to DataRoom [${roomId}]`,
    );
  }

  private async detachAuthoritativeDataRoom(roomId: string): Promise<void> {
    const existing = this.activeDataRooms.get(roomId);
    if (!existing) return;
    this.activeDataRooms.delete(roomId);
    await existing.lkRoom.disconnect().catch(() => undefined);
  }
  private async runInWorker(
    entry: ActiveWasmAppEntry,
    input: {
      handler: string;
      triggerType: string;
      subject: string;
      userId: string;
      grantedScopes: MiniAppScope[];
      causationDepth: number;
      payload: Uint8Array;
    },
  ): Promise<Uint8Array[]> {
    const wasmBytes = await this.getWasmBinary(entry);
    const reqMsg = create(HookRequestSchema, {
      appId: entry.appId,
      handler: input.handler,
      triggerType: input.triggerType,
      subject: input.subject,
      userId: input.userId,
      grantedScopes: input.grantedScopes,
      causationDepth: input.causationDepth,
      payload: input.payload,
    });
    const requestBytes = toBinary(HookRequestSchema, reqMsg);

    const syncSab = new SharedArrayBuffer(8 + 131_072);
    const ctrl = new Int32Array(syncSab, 0, 2);
    const dataBuf = new Uint8Array(syncSab, 8);
    const maxMemoryPages = Math.max(
      1,
      Math.floor((entry.hooks.limits.maxMemoryMb * 1024 * 1024) / 65_536),
    );

    return new Promise<Uint8Array[]>((resolve, reject) => {
      let settled = false;
      const worker = new Worker(WASM_WORKER_SCRIPT, {
        eval: true,
        workerData: {
          wasmBytes,
          requestBytes,
          maxMemoryPages,
          syncSab,
        },
      });

      const killTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          void worker.terminate();
          reject(
            new Error(
              `Wasm execution exceeded ${entry.hooks.limits.maxExecutionMs}ms timeout`,
            ),
          );
        }
      }, entry.hooks.limits.maxExecutionMs);

      const finish = (err?: Error, outboundPackets: Uint8Array[] = []) => {
        if (settled) return;
        settled = true;
        clearTimeout(killTimer);
        void worker.terminate();
        if (err) reject(err);
        else resolve(outboundPackets);
      };

      worker.on(
        'message',
        async (msg: {
          type: string;
          responseBytes?: Uint8Array;
          message?: string;
        }) => {
          if (msg.type === 'host_call') {
            const reqLen = Atomics.load(ctrl, 1);
            const rawCall = dataBuf.slice(0, reqLen);
            const resBytes = await this.executeHostCall(entry, input, rawCall);

            if (resBytes.byteLength <= dataBuf.byteLength) {
              dataBuf.set(resBytes);
              Atomics.store(ctrl, 1, resBytes.byteLength);
            } else {
              Atomics.store(ctrl, 1, 0);
            }
            Atomics.store(ctrl, 0, 2);
            Atomics.notify(ctrl, 0, 1);
            return;
          }

          if (msg.type === 'result' && msg.responseBytes) {
            const hookRes = fromBinary(
              HookResponseSchema,
              msg.responseBytes,
            ) as unknown as {
              statusCode: number;
              outboundPackets?: Uint8Array[];
              errorMessage: string;
            };
            if (hookRes.statusCode !== 0) {
              finish(
                new Error(
                  hookRes.errorMessage ||
                    `Hook exited with status ${hookRes.statusCode}`,
                ),
              );
            } else {
              finish(undefined, hookRes.outboundPackets ?? []);
            }
            return;
          }

          if (msg.type === 'error') {
            finish(new Error(msg.message || 'Unknown Wasm worker error'));
          }
        },
      );

      worker.on('error', (err) => finish(err));
      worker.on('exit', (code) => {
        if (!settled && code !== 0) {
          finish(new Error(`Wasm worker exited unexpectedly with code ${code}`));
        }
      });
    });
  }

  private async executeHostCall(
    entry: ActiveWasmAppEntry,
    ctx: {
      userId: string;
      grantedScopes: MiniAppScope[];
      causationDepth: number;
    },
    rawCallBytes: Uint8Array,
  ): Promise<Uint8Array> {
    try {
      const callReq = fromBinary(
        HostCallRequestSchema,
        rawCallBytes,
      ) as unknown as {
        action: string;
        payload: Uint8Array;
      };
      const payloadJson =
        callReq.payload.byteLength > 0
          ? (JSON.parse(this.decoder.decode(callReq.payload)) as Record<
              string,
              unknown
            >)
          : {};

      if (callReq.action === 'log') {
        this.logger.debug(
          `[Wasm:${entry.slug}] ${String(payloadJson['message'] ?? '')}`,
        );
        return toBinary(
          HostCallResponseSchema,
          create(HostCallResponseSchema, { statusCode: 0 }),
        );
      }

      const scopeSet = new Set<MiniAppScope>(ctx.grantedScopes);

      if (callReq.action === 'kv_get') {
        const key = String(payloadJson['key'] ?? '');
        const val =
          (await this.cacheManager.get<string>(
            `miniapp:kv:${entry.appId}:${key}`,
          )) ?? null;
        return toBinary(
          HostCallResponseSchema,
          create(HostCallResponseSchema, {
            statusCode: 0,
            payload: this.encoder.encode(JSON.stringify({ value: val })),
          }),
        );
      }

      if (callReq.action === 'kv_set') {
        const key = String(payloadJson['key'] ?? '');
        const value = String(payloadJson['value'] ?? '');
        if (!key || key.length > 128 || Buffer.byteLength(value) > 65_536) {
          throw new Error('Invalid KV key or value exceeds 64 KiB');
        }
        await this.cacheManager.set(
          `miniapp:kv:${entry.appId}:${key}`,
          value,
          7 * 86_400 * 1000,
        );
        return toBinary(
          HostCallResponseSchema,
          create(HostCallResponseSchema, { statusCode: 0 }),
        );
      }

      if (callReq.action === 'send_receipt_card') {
        if (!scopeSet.has('comm:notify')) {
          throw new Error('Insufficient scope: comm:notify required');
        }
        await this.eventBus.enqueueStandalone({
          type: 'miniapp.receipt.card',
          domain: 'miniapp',
          aggregateId: entry.appId,
          actorId: ctx.userId || undefined,
          payload: {
            appId: entry.appId,
            appName: entry.slug,
            userId: ctx.userId,
            roomId: String(payloadJson['roomId'] ?? ''),
            title: String(payloadJson['title'] ?? '').slice(0, 140),
            body: String(payloadJson['body'] ?? '').slice(0, 500),
            actionUrl: payloadJson['actionUrl']
              ? String(payloadJson['actionUrl'])
              : undefined,
            causationDepth: ctx.causationDepth + 1,
          },
        });
        return toBinary(
          HostCallResponseSchema,
          create(HostCallResponseSchema, { statusCode: 0 }),
        );
      }

      throw new Error(`Unsupported host action: ${callReq.action}`);
    } catch (err) {
      return toBinary(
        HostCallResponseSchema,
        create(HostCallResponseSchema, {
          statusCode: 1,
          errorMessage: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  }
}

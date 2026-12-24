import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Job } from 'bullmq';
import { createHash } from 'crypto';
import { unzipSync, strFromU8 } from 'fflate';
import {
  DomainMiniappEvents,
  MiniApp,
  MiniAppJobActions,
  MiniAppStatus,
  MiniAppVersion,
  MiniAppVersionStatus,
} from '@project/shared-types';
import { MiniAppManifestSchema } from '@project/miniapp-sdk';
import { EventBusService } from '../../core/event-bus.service';
import { StorageService } from '../../storage/storage.service';
import { MiniappSignerService } from './miniapp-signer.service';

export interface ValidateBundleJobData {
  versionId: string;
  appId: string;
  traceId?: string;
}

const MAX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024; // 25 MB
const DISALLOWED_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'eval() usage', regex: /\beval\s*\(/ },
  { label: 'new Function() usage', regex: /\bnew\s+Function\s*\(/ },
  {
    label: 'remote external <script src>',
    regex: /<script[^>]+src\s*=\s*["']https?:\/\//i,
  },
];

@Processor(MiniAppJobActions.VALIDATE_BUNDLE)
export class BundleValidatorProcessor extends WorkerHost {
  private readonly logger = new Logger(BundleValidatorProcessor.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly storageService: StorageService,
    private readonly signerService: MiniappSignerService,
    private readonly eventBus: EventBusService,
    @InjectRepository(MiniApp)
    private readonly appRepo: Repository<MiniApp>,
    @InjectRepository(MiniAppVersion)
    private readonly versionRepo: Repository<MiniAppVersion>,
  ) {
    super();
  }

  async process(job: Job<ValidateBundleJobData>): Promise<void> {
    const { versionId, appId, traceId } = job.data;

    const version = await this.versionRepo.findOne({ where: { id: versionId } });
    const app = await this.appRepo.findOne({ where: { id: appId } });

    if (!version || !app) {
      this.logger.warn(
        `Skipping bundle validation: missing app [${appId}] or version [${versionId}]`,
      );
      return;
    }

    if (version.status !== MiniAppVersionStatus.VALIDATING) {
      return; // Idempotent guard
    }

    try {
      const zipBuffer = await this.storageService.getObjectBuffer(
        version.bundleObjectKey,
      );
      const bundleSha256 = createHash('sha256')
        .update(zipBuffer)
        .digest('hex');

      const entries = unzipSync(new Uint8Array(zipBuffer));
      let totalBytes = 0;

      for (const [entryPath, data] of Object.entries(entries)) {
        if (entryPath.includes('..') || entryPath.startsWith('/')) {
          throw new Error(`Unsafe zip entry path: "${entryPath}"`);
        }
        totalBytes += data.byteLength;
        if (totalBytes > MAX_UNCOMPRESSED_BYTES) {
          throw new Error('Bundle exceeds maximum 25 MB uncompressed size');
        }
      }

      const manifestBytes = entries['manifest.json'];
      if (!manifestBytes) {
        throw new Error('Bundle is missing root manifest.json');
      }

      const parsedManifest = MiniAppManifestSchema.safeParse(
        JSON.parse(strFromU8(manifestBytes)),
      );
      if (!parsedManifest.success) {
        throw new Error(
          `Invalid manifest.json: ${parsedManifest.error.issues
            .map((i) => i.message)
            .join('; ')}`,
        );
      }

      const manifest = parsedManifest.data;
      if (manifest.version !== version.version) {
        throw new Error(
          `Manifest version (${manifest.version}) does not match submitted version (${version.version})`,
        );
      }

      if (!entries[manifest.entryPoint]) {
        throw new Error(
          `Declared entryPoint "${manifest.entryPoint}" not found in bundle`,
        );
      }

      // Static scan over HTML/JS files
      for (const [entryPath, data] of Object.entries(entries)) {
        if (
          entryPath.endsWith('.html') ||
          entryPath.endsWith('.js') ||
          entryPath.endsWith('.mjs')
        ) {
          const content = strFromU8(data);
          for (const rule of DISALLOWED_PATTERNS) {
            if (rule.regex.test(content)) {
              throw new Error(
                `Security policy violation in "${entryPath}": ${rule.label}`,
              );
            }
          }
        }
      }

      // Validate optional server-side WebAssembly module (`serverHooks`)
      let wasmModuleSha256: string | null = null;
      let serverHooksConfig: Record<string, unknown> | null = null;

      if (manifest.serverHooks) {
        const wasmBytes = entries[manifest.serverHooks.module];
        if (!wasmBytes) {
          throw new Error(
            `Declared serverHooks module "${manifest.serverHooks.module}" not found in bundle`,
          );
        }

        if (!WebAssembly.validate(wasmBytes)) {
          throw new Error(
            `Invalid WebAssembly binary at "${manifest.serverHooks.module}"`,
          );
        }

        const compiled = await WebAssembly.compile(wasmBytes);
        const exportNames = new Set(
          WebAssembly.Module.exports(compiled).map((e) => e.name),
        );
        if (!exportNames.has('alloc') || !exportNames.has('handle_hook')) {
          throw new Error(
            'serverHooks Wasm module must export alloc(i32)->i32 and handle_hook(i32,i32)->i64',
          );
        }

        const actualWasmSha = createHash('sha256')
          .update(wasmBytes)
          .digest('hex');
        if (
          actualWasmSha.toLowerCase() !==
          manifest.serverHooks.moduleSha256.toLowerCase()
        ) {
          throw new Error(
            `serverHooks.moduleSha256 mismatch (expected ${manifest.serverHooks.moduleSha256}, got ${actualWasmSha})`,
          );
        }

        const topLevelScopes = new Set(manifest.scopes);
        for (const sub of manifest.serverHooks.subscriptions) {
          for (const reqScope of sub.requiredScopes) {
            if (!topLevelScopes.has(reqScope)) {
              throw new Error(
                `Subscription "${sub.event}" requires scope "${reqScope}" not declared in manifest.scopes`,
              );
            }
          }
        }

        wasmModuleSha256 = actualWasmSha;
        serverHooksConfig = manifest.serverHooks as unknown as Record<
          string,
          unknown
        >;
      }

      const manifestSignature = this.signerService.signManifest({
        appId: app.id,
        version: version.version,
        bundleSha256,
      });

      await this.dataSource.transaction(async (manager) => {
        version.bundleSha256 = bundleSha256;
        version.manifestSignature = manifestSignature;
        version.wasmModuleSha256 = wasmModuleSha256;
        version.serverHooksConfig = serverHooksConfig;
        version.status = MiniAppVersionStatus.PUBLISHED;
        version.rejectionReason = null;
        await manager.save(MiniAppVersion, version);

        app.latestVersion = version.version;
        app.requestedScopes = manifest.scopes;
        app.status = MiniAppStatus.ACTIVE;
        await manager.save(MiniApp, app);

        await this.eventBus.enqueue(manager, {
          type: DomainMiniappEvents.VERSION_PUBLISHED,
          domain: 'miniapp',
          aggregateId: app.id,
          actorId: app.developerUserId,
          traceId,
          payload: {
            appId: app.id,
            slug: app.slug,
            versionId: version.id,
            version: version.version,
            bundleSha256,
            bundleObjectKey: version.bundleObjectKey,
            wasmModuleSha256,
            serverHooks: serverHooksConfig,
          },
        });
      });

      this.logger.log(
        `MiniApp [${app.slug}@${version.version}] validated, signed, and PUBLISHED.`,
      );
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : 'Bundle validation failed';
      version.status = MiniAppVersionStatus.REJECTED;
      version.rejectionReason = reason;
      await this.versionRepo.save(version);

      this.logger.warn(
        `MiniApp [${app.slug}@${version.version}] REJECTED: ${reason}`,
      );
    }
  }
}

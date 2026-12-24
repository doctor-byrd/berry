import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Repository } from 'typeorm';
import { Queue } from 'bullmq';
import {
    AssetMetadata,
    MiniApp,
    MiniAppGrant,
    MiniAppJobActions,
    MiniAppStatus,
    MiniAppVersion,
    MiniAppVersionStatus,
    AuthenticatedUser,
    DomainMiniappEvents,
} from '@project/shared-types';
import { Paged } from '@project/sdk-core';
import {
    GrantConsentInput,
    MiniAppGrant as MiniAppGrantDto,
    MiniAppLaunchBundle,
    MiniAppQuery,
    MiniAppScope,
    MiniAppSummary,
    MiniAppVersionDto,
    RegisterMiniAppInput,
    SubmitMiniAppVersionInput,
    WasmCallbackRequest,
} from '@project/miniapp-sdk';
import { ValidateBundleJobData } from './bundle-validator.processor';
import { MiniappSignerService } from './miniapp-signer.service';
import { StorageService } from '../../storage/storage.service';
import { BffException } from '../../bff';
import { EventBusService } from '../../core/event-bus.service';

@Injectable()
export class MiniappsService {
    constructor(
        private readonly storageService: StorageService,
        private readonly signerService: MiniappSignerService,
        private readonly eventBus: EventBusService,
        @Inject(CACHE_MANAGER) 
        private readonly cacheManager: Cache,
        @InjectRepository(MiniApp)
        private readonly appRepo: Repository<MiniApp>,
        @InjectRepository(MiniAppVersion)
        private readonly versionRepo: Repository<MiniAppVersion>,
        @InjectRepository(MiniAppGrant)
        private readonly grantRepo: Repository<MiniAppGrant>,
        @InjectRepository(AssetMetadata)
        private readonly assetRepo: Repository<AssetMetadata>,
        @InjectQueue(MiniAppJobActions.VALIDATE_BUNDLE)
        private readonly validateQueue: Queue<ValidateBundleJobData>,
    ) { }

    // ==========================================================================
    // CONSUMER DISCOVERY, CONSENT & LAUNCH
    // ==========================================================================

    async listMiniApps(q?: MiniAppQuery): Promise<Paged<MiniAppSummary>> {
        const limit = Math.min(q?.limit ?? 20, 100);
        const qb = this.appRepo
        .createQueryBuilder('a')
        .where('a.status = :status', { status: MiniAppStatus.ACTIVE })
        .orderBy('a.isOfficial', 'DESC')
        .addOrderBy('a.createdAt', 'DESC')
        .limit(limit + 1);

        if (q?.category) {
        qb.andWhere('a.category = :category', { category: q.category });
        }
        if (q?.search) {
        qb.andWhere(
            '(LOWER(a.name) LIKE :term OR LOWER(COALESCE(a.tagline, \'\')) LIKE :term)',
            { term: `%${q.search.toLowerCase()}%` },
        );
        }
        if (q?.cursor) {
        qb.andWhere('a.createdAt < :cursorDate', {
            cursorDate: new Date(q.cursor),
        });
        }

        const rows = await qb.getMany();
        const hasMore = rows.length > limit;
        const pageRows = hasMore ? rows.slice(0, limit) : rows;

        return {
        items: pageRows.map((a) => this.toSummaryDto(a)),
        nextCursor: hasMore
            ? pageRows[pageRows.length - 1].createdAt.toISOString()
            : null,
        hasMore,
        };
    }

    async getMiniApp(appIdOrSlug: string): Promise<MiniAppSummary> {
        const isUuid =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                appIdOrSlug,
            );

        const app = isUuid
            ? await this.appRepo.findOne({ where: { id: appIdOrSlug } })
            : await this.appRepo.findOne({ where: { slug: appIdOrSlug } });

        if (!app || app.status === MiniAppStatus.ARCHIVED) {
            throw new BffException('MINIAPP_NOT_FOUND', 'Mini App not found', 404);
        }

        return this.toSummaryDto(app);
    }

    async getUserGrant(
        userId: string,
        appId: string,
    ): Promise<MiniAppGrantDto | null> {
        const grant = await this.grantRepo.findOne({ where: { userId, appId } });
        if (!grant) return null;

        return {
            appId: grant.appId,
            grantedScopes: grant.grantedScopes as MiniAppScope[],
            grantedAt: grant.updatedAt.toISOString(),
        };
    }

    async grantConsent(
        userId: string,
        appId: string,
        input: GrantConsentInput,
    ): Promise<MiniAppGrantDto> {
        const app = await this.appRepo.findOne({
            where: { id: appId, status: MiniAppStatus.ACTIVE },
        });
        if (!app) {
            throw new BffException(
                'MINIAPP_NOT_FOUND',
                'Active Mini App not found',
                404,
            );
        }

        const allowedScopes = new Set(app.requestedScopes as MiniAppScope[]);
        const filteredScopes = [...new Set(input.scopes)].filter((s) =>
            allowedScopes.has(s),
        );

        let grant = await this.grantRepo.findOne({ where: { userId, appId } });
        if (!grant) {
            grant = this.grantRepo.create({
                userId,
                appId,
                grantedScopes: filteredScopes,
            });
        } else {
            grant.grantedScopes = filteredScopes;
        }

        const saved = await this.grantRepo.save(grant);
        return {
            appId: saved.appId,
            grantedScopes: saved.grantedScopes as MiniAppScope[],
            grantedAt: saved.updatedAt.toISOString(),
        };
    }

    async revokeConsent(userId: string, appId: string): Promise<void> {
        await this.grantRepo.delete({ userId, appId });
    }

    async launchMiniApp(
        actor: AuthenticatedUser,
        appId: string,
    ): Promise<MiniAppLaunchBundle> {
        const app = await this.appRepo.findOne({
        where: { id: appId, status: MiniAppStatus.ACTIVE },
        });
        if (!app || !app.latestVersion) {
        throw new BffException(
            'MINIAPP_UNAVAILABLE',
            'Mini App has no published version available',
            404,
        );
        }

        const version = await this.versionRepo.findOne({
        where: {
            appId: app.id,
            version: app.latestVersion,
            status: MiniAppVersionStatus.PUBLISHED,
        },
        });
        if (!version || !version.bundleSha256 || !version.manifestSignature) {
        throw new BffException(
            'MINIAPP_BUNDLE_MISSING',
            'Published Mini App bundle is unavailable',
            404,
        );
        }

        let grantedScopes: MiniAppScope[];
        if (app.isOfficial) {
        grantedScopes = (app.requestedScopes ?? []) as MiniAppScope[];
        } else {
        const grant = await this.grantRepo.findOne({
            where: { userId: actor.userId, appId: app.id },
        });
        grantedScopes = (grant?.grantedScopes ?? []) as MiniAppScope[];
        }

        const download = await this.storageService.generatePresignedDownloadUrlByKey(
        version.bundleObjectKey,
        );

        const { token, expiresAt } = this.signerService.mintScopedToken({
        userId: actor.userId,
        appId: app.id,
        scopes: grantedScopes,
        role: actor.role,
        kycTier: actor.kycTier,
        });

        return {
        app: this.toSummaryDto(app),
        version: version.version,
        bundleDownloadUrl: download.downloadUrl,
        bundleSha256: version.bundleSha256,
        manifestSignature: version.manifestSignature,
        signingPublicKey: this.signerService.getPublicKeyPem(),
        grantedScopes,
        scopedAccessToken: token,
        expiresAt,
        };
    }

    // ==========================================================================
    // INTERNAL WASM RUNNER CONTROL PLANE & CALLBACKS
    // ==========================================================================

    async listActiveServerHookApps(): Promise<
        Array<{
        appId: string;
        slug: string;
        isOfficial: boolean;
        version: string;
        bundleDownloadUrl: string;
        wasmModuleSha256: string;
        serverHooks: Record<string, unknown>;
        }>
    > {
        const activeApps = await this.appRepo.find({
        where: { status: MiniAppStatus.ACTIVE },
        });

        const results: Array<{
        appId: string;
        slug: string;
        isOfficial: boolean;
        version: string;
        bundleDownloadUrl: string;
        wasmModuleSha256: string;
        serverHooks: Record<string, unknown>;
        }> = [];

        for (const app of activeApps) {
        if (!app.latestVersion) continue;
        const version = await this.versionRepo.findOne({
            where: {
            appId: app.id,
            version: app.latestVersion,
            status: MiniAppVersionStatus.PUBLISHED,
            },
        });
        if (!version?.wasmModuleSha256 || !version.serverHooksConfig) continue;

        const download =
            await this.storageService.generatePresignedDownloadUrlByKey(
            version.bundleObjectKey,
            );

        results.push({
            appId: app.id,
            slug: app.slug,
            isOfficial: Boolean(app.isOfficial),
            version: version.version,
            bundleDownloadUrl: download.downloadUrl,
            wasmModuleSha256: version.wasmModuleSha256,
            serverHooks: version.serverHooksConfig,
        });
        }

        return results;
    }

    async resolveEffectiveScopesForUser(
        appId: string,
        userId: string,
    ): Promise<MiniAppScope[]> {
        const app = await this.appRepo.findOne({
        where: { id: appId, status: MiniAppStatus.ACTIVE },
        });
        if (!app) return [];

        if (app.isOfficial) {
        return (app.requestedScopes ?? []) as MiniAppScope[];
        }

        const grant = await this.grantRepo.findOne({
        where: { appId: app.id, userId },
        });
        return (grant?.grantedScopes ?? []) as MiniAppScope[];
    }

  async handleWasmCallback(
    input: WasmCallbackRequest,
  ): Promise<{ ok: true; data?: Record<string, unknown> }> {
    if (input.causationDepth >= 3) {
      throw new BffException(
        'WASM_CAUSATION_LIMIT',
        'Maximum event causation depth (3) exceeded',
        422,
      );
    }

    const app = await this.appRepo.findOne({
      where: { id: input.appId, status: MiniAppStatus.ACTIVE },
    });
    if (!app) {
      throw new BffException('MINIAPP_NOT_FOUND', 'Active Mini App not found', 404);
    }

    const effectiveScopes = input.userId
      ? await this.resolveEffectiveScopesForUser(app.id, input.userId)
      : app.isOfficial
        ? ((app.requestedScopes ?? []) as MiniAppScope[])
        : [];
    const scopeSet = new Set<MiniAppScope>(effectiveScopes);

    switch (input.action) {
      case 'send_receipt_card': {
        if (!scopeSet.has('comm:notify')) {
          throw new BffException(
            'INSUFFICIENT_SCOPE',
            'Mini App lacks comm:notify scope for send_receipt_card',
            403,
          );
        }

        const roomId = String(input.payload['roomId'] ?? '');
        const title = String(input.payload['title'] ?? '').slice(0, 140);
        const body = String(input.payload['body'] ?? '').slice(0, 500);
        const actionUrl = input.payload['actionUrl']
          ? String(input.payload['actionUrl']).slice(0, 300)
          : undefined;

        if (!roomId || !title) {
          throw new BffException(
            'INVALID_CARD_PAYLOAD',
            'roomId and title are required for send_receipt_card',
            400,
          );
        }

        await this.eventBus.enqueueStandalone({
          type: DomainMiniappEvents.RECEIPT_CARD,
          domain: 'miniapp',
          aggregateId: app.id,
          actorId: input.userId,
          payload: {
            appId: app.id,
            appName: app.name,
            userId: input.userId,
            roomId,
            title,
            body,
            actionUrl,
            causationDepth: input.causationDepth + 1,
          },
        });

        return { ok: true, data: { queued: true } };
      }

      case 'broadcast_data_packet': {
        if (!scopeSet.has('comm:realtime') && !app.isOfficial) {
          throw new BffException(
            'INSUFFICIENT_SCOPE',
            'Mini App lacks comm:realtime scope for broadcast_data_packet',
            403,
          );
        }

        const roomId = String(input.payload['roomId'] ?? '');
        const topic = String(input.payload['topic'] ?? '');
        const payloadBase64 = String(input.payload['payloadBase64'] ?? '');
        if (!roomId || !topic || !payloadBase64) {
          throw new BffException(
            'INVALID_DATAPACKET_PAYLOAD',
            'roomId, topic, and payloadBase64 are required',
            400,
          );
        }

        await this.eventBus.enqueueStandalone({
          type: 'miniapp.dataroom.broadcast',
          domain: 'miniapp',
          aggregateId: roomId,
          actorId: input.userId,
          payload: {
            appId: app.id,
            roomId,
            topic,
            schemaId: input.payload['schemaId']
              ? String(input.payload['schemaId'])
              : undefined,
            payloadBase64,
            reliable: input.payload['reliable'] !== false,
            causationDepth: input.causationDepth + 1,
          },
        });

        return { ok: true, data: { queued: true } };
      }

      case 'kv_get': {
        const key = String(input.payload['key'] ?? '');
        if (!key || key.length > 128) {
          throw new BffException(
            'INVALID_KV_KEY',
            'KV key must be 1..128 characters',
            400,
          );
        }
        const namespacedKey = `miniapp:kv:${app.id}:${key}`;
        const value = (await this.cacheManager.get<string>(namespacedKey)) ?? null;
        return { ok: true, data: { key, value } };
      }

      case 'kv_set': {
        const key = String(input.payload['key'] ?? '');
        const value = String(input.payload['value'] ?? '');
        const ttlSeconds =
          typeof input.payload['ttlSeconds'] === 'number'
            ? Math.min(Math.max(input.payload['ttlSeconds'], 60), 30 * 86_400)
            : 7 * 86_400;

        if (!key || key.length > 128) {
          throw new BffException(
            'INVALID_KV_KEY',
            'KV key must be 1..128 characters',
            400,
          );
        }
        if (Buffer.byteLength(value, 'utf8') > 65_536) {
          throw new BffException(
            'KV_VALUE_TOO_LARGE',
            'KV value exceeds 64 KiB limit',
            413,
          );
        }

        const namespacedKey = `miniapp:kv:${app.id}:${key}`;
        await this.cacheManager.set(namespacedKey, value, ttlSeconds * 1000);
        return { ok: true, data: { key, saved: true } };
      }
    }
  }

    // ==========================================================================
    // DEVELOPER SUBMISSION & LIFECYCLE
    // ==========================================================================

    async listMyDeveloperApps(userId: string): Promise<MiniAppSummary[]> {
        const apps = await this.appRepo.find({
            where: { developerUserId: userId },
            order: { createdAt: 'DESC' },
        });
        return apps.map((a) => this.toSummaryDto(a));
    }

    async registerMiniApp(
        userId: string,
        input: RegisterMiniAppInput,
    ): Promise<MiniAppSummary> {
        const conflict = await this.appRepo.findOne({
            where: { slug: input.slug },
        });
        if (conflict) {
            throw new BffException(
                'MINIAPP_SLUG_TAKEN',
                `Mini App slug "${input.slug}" is already in use`,
                409,
            );
        }

        const created = await this.appRepo.save(
            this.appRepo.create({
                slug: input.slug,
                developerUserId: userId,
                name: input.name,
                tagline: input.tagline ?? null,
                description: input.description ?? null,
                category: input.category,
                requestedScopes: input.requestedScopes,
                status: MiniAppStatus.DRAFT,
            }),
        );

        return this.toSummaryDto(created);
    }

    async submitVersion(
        userId: string,
        appId: string,
        input: SubmitMiniAppVersionInput,
        traceId?: string,
    ): Promise<MiniAppVersionDto> {
        const app = await this.appRepo.findOne({
            where: { id: appId, developerUserId: userId },
        });
        if (!app) {
            throw new BffException(
                'MINIAPP_NOT_FOUND',
                'Mini App not found or not owned by current user',
                404,
            );
        }

        const dup = await this.versionRepo.findOne({
            where: { appId: app.id, version: input.version },
        });
        if (dup) {
            throw new BffException(
                'MINIAPP_VERSION_EXISTS',
                `Version ${input.version} already exists for this Mini App`,
                409,
            );
        }

        const asset = await this.assetRepo.findOne({
            where: { id: input.bundleAssetId },
        });
        if (!asset) {
            throw new BffException(
                'BUNDLE_ASSET_NOT_FOUND',
                'Uploaded bundle asset not found in storage',
                404,
            );
        }

        const saved = await this.versionRepo.save(
            this.versionRepo.create({
                appId: app.id,
                version: input.version,
                bundleObjectKey: asset.assetKey,
                releaseNotes: input.releaseNotes ?? null,
                status: MiniAppVersionStatus.VALIDATING,
            }),
        );

        await this.validateQueue.add(
            'validate-miniapp-bundle',
            {
                versionId: saved.id,
                appId: app.id,
                traceId,
            },
            {
                jobId: `validate-bundle-${saved.id}`,
                attempts: 3,
                backoff: { type: 'exponential', delay: 2000 },
                removeOnComplete: 200,
                removeOnFail: 500,
            },
        );

        return this.toVersionDto(saved);
    }

    async listAppVersions(
        userId: string,
        appId: string,
    ): Promise<MiniAppVersionDto[]> {
        const app = await this.appRepo.findOne({
            where: { id: appId, developerUserId: userId },
        });
        if (!app) {
            throw new BffException('MINIAPP_NOT_FOUND', 'Mini App not found', 404);
        }

        const versions = await this.versionRepo.find({
            where: { appId: app.id },
            order: { createdAt: 'DESC' },
        });
        return versions.map((v) => this.toVersionDto(v));
    }
    // ==========================================================================
    // PRIVATE MAPPERS
    // ==========================================================================
    private toSummaryDto(app: MiniApp): MiniAppSummary {
        return {
        id: app.id,
        slug: app.slug,
        developerUserId: app.developerUserId,
        name: app.name,
        tagline: app.tagline ?? null,
        description: app.description ?? null,
        iconUrl: app.iconUrl ?? null,
        category: app.category,
        status: app.status,
        isOfficial: Boolean(app.isOfficial),
        latestVersion: app.latestVersion ?? null,
        requestedScopes: (app.requestedScopes ?? []) as MiniAppScope[],
        createdAt: app.createdAt.toISOString(),
        };
    }
    
    private toVersionDto(v: MiniAppVersion): MiniAppVersionDto {
        return {
            id: v.id,
            appId: v.appId,
            version: v.version,
            status: v.status,
            bundleSha256: v.bundleSha256 ?? null,
            rejectionReason: v.rejectionReason ?? null,
            createdAt: v.createdAt.toISOString(),
        };
    }
}
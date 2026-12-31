import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { mastodon } from 'masto';
import {
  AssetMetadata,
  DomainSocialEvents,
  Seller,
  SellerStatus,
  SocialAccount,
  SocialAccountStatus,
  SocialPostMeta,
} from '@project/shared-types';
import { DefaultSettlementAsset } from '@project/domain-finance';
import { Paged, PageOpts } from '@project/sdk-core';
import {
  CreatePostInput,
  FeedQuery,
  FollowResult,
  Post,
  PostThread,
  SocialProfile,
  TaggedProductSummary,
  TrendingTagsResponse,
  UpdateSocialProfileInput,
} from '@project/domain-social';
import { countCodePoints, extractHashtagsJson } from '@project/wasm';
import { PleromaClient } from './pleroma.client';
import { SocialGraphService } from './social-graph.service';
import { EncryptionService } from '../../core/encryption.service';
import { EventBusService } from '../../core/event-bus.service';
import { StorageService } from '../../storage/storage.service';
import { BffException } from '../../bff';
import { CommerceService } from '../commerce/commerce.service';

@Injectable()
export class SocialService {
  private readonly logger = new Logger(SocialService.name);
  private static readonly MAX_POST_CODE_POINTS = 500;

  constructor(
    private readonly dataSource: DataSource,
    private readonly pleromaClient: PleromaClient,
    private readonly encryptionService: EncryptionService,
    private readonly eventBus: EventBusService,
    private readonly graphService: SocialGraphService,
    private readonly storageService: StorageService,
    private readonly commerceService: CommerceService,
    @InjectRepository(SocialAccount)
    private readonly accountRepo: Repository<SocialAccount>,
    @InjectRepository(SocialPostMeta)
    private readonly postMetaRepo: Repository<SocialPostMeta>,
    @InjectRepository(Seller)
    private readonly sellerRepo: Repository<Seller>,
    @InjectRepository(AssetMetadata)
    private readonly assetRepo: Repository<AssetMetadata>,
  ) {}
  // ==========================================================================
  // PROFILES & RELATIONSHIPS
  // ==========================================================================

  async getMyProfile(userId: string): Promise<SocialProfile> {
    const account = await this.getActiveAccount(userId);
    const token = this.decryptToken(account.accessTokenEncrypted);
    const pleromaAcc = await this.pleromaClient
      .client(token)
      .v1.accounts.$select(account.pleromaAccountId)
      .fetch();

    const seller = await this.sellerRepo.findOne({
      where: { userId, status: SellerStatus.ACTIVE },
    });

    return this.toProfileDto({
      userId,
      account,
      pleromaAcc,
      relationship: null,
      seller,
    });
  }

  async updateMyProfile(
    userId: string,
    input: UpdateSocialProfileInput,
  ): Promise<SocialProfile> {
    const account = await this.getActiveAccount(userId);
    const token = this.decryptToken(account.accessTokenEncrypted);

    const pleromaAcc = await this.pleromaClient
      .client(token)
      .v1.accounts.updateCredentials({
        ...(input.displayName !== undefined
          ? { displayName: input.displayName }
          : {}),
        ...(input.bio !== undefined ? { note: input.bio } : {}),
      });

    const seller = await this.sellerRepo.findOne({
      where: { userId, status: SellerStatus.ACTIVE },
    });

    return this.toProfileDto({
      userId,
      account,
      pleromaAcc,
      relationship: null,
      seller,
    });
  }

  async getProfile(
    actorUserId: string,
    userIdOrHandle: string,
  ): Promise<SocialProfile> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const actorToken = this.decryptToken(actorAccount.accessTokenEncrypted);
    const client = this.pleromaClient.client(actorToken);

    const targetAccount = await this.resolveSocialAccount(userIdOrHandle);
    const pleromaAcc = await client.v1.accounts
      .$select(targetAccount.pleromaAccountId)
      .fetch();

    let relationship: mastodon.v1.Relationship | null = null;
    if (targetAccount.userId !== actorUserId) {
      const rels = await client.v1.accounts.relationships.fetch({
        id: [targetAccount.pleromaAccountId],
      });
      relationship = rels?.find(Boolean) ?? null;
    }

    const seller = await this.sellerRepo.findOne({
      where: { userId: targetAccount.userId, status: SellerStatus.ACTIVE },
    });

    return this.toProfileDto({
      userId: targetAccount.userId,
      account: targetAccount,
      pleromaAcc,
      relationship,
      seller,
    });
  }
  async followUser(
    actorUserId: string,
    targetUserId: string,
    traceId?: string,
  ): Promise<FollowResult> {
    if (actorUserId === targetUserId) {
      throw new BffException(
        'SELF_FOLLOW_NOT_ALLOWED',
        'Cannot follow your own profile',
        400,
      );
    }

    const actorAccount = await this.getActiveAccount(actorUserId);
    const targetAccount = await this.getActiveAccount(targetUserId);
    const actorToken = this.decryptToken(actorAccount.accessTokenEncrypted);
    const targetSelector = this.pleromaClient
      .client(actorToken)
      .v1.accounts.$select(targetAccount.pleromaAccountId);

    const rel = await targetSelector.follow();
    const updatedTarget = await targetSelector.fetch();

    await this.eventBus.enqueueStandalone({
      type: DomainSocialEvents.FOLLOW_CHANGED,
      domain: 'social',
      aggregateId: `${actorUserId}:${targetUserId}`,
      actorId: actorUserId,
      traceId,
      payload: {
        actorUserId,
        targetUserId,
        action: 'follow',
      },
    });

    return {
      targetUserId,
      following: rel.following,
      followersCount: updatedTarget.followersCount ?? 0,
    };
  }

  async unfollowUser(
    actorUserId: string,
    targetUserId: string,
    traceId?: string,
  ): Promise<FollowResult> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const targetAccount = await this.getActiveAccount(targetUserId);
    const actorToken = this.decryptToken(actorAccount.accessTokenEncrypted);
    const targetSelector = this.pleromaClient
      .client(actorToken)
      .v1.accounts.$select(targetAccount.pleromaAccountId);

    const rel = await targetSelector.unfollow();
    const updatedTarget = await targetSelector.fetch();

    await this.eventBus.enqueueStandalone({
      type: DomainSocialEvents.FOLLOW_CHANGED,
      domain: 'social',
      aggregateId: `${actorUserId}:${targetUserId}`,
      actorId: actorUserId,
      traceId,
      payload: {
        actorUserId,
        targetUserId,
        action: 'unfollow',
      },
    });

    return {
      targetUserId,
      following: rel.following,
      followersCount: updatedTarget.followersCount ?? 0,
    };
  }

  async blockUser(
    actorUserId: string,
    targetUserId: string,
    traceId?: string,
  ): Promise<void> {
    if (actorUserId === targetUserId) {
      throw new BffException(
        'SELF_BLOCK_NOT_ALLOWED',
        'Cannot block your own profile',
        400,
      );
    }

    const actorAccount = await this.getActiveAccount(actorUserId);
    const targetAccount = await this.getActiveAccount(targetUserId);
    const actorToken = this.decryptToken(actorAccount.accessTokenEncrypted);

    await this.pleromaClient
      .client(actorToken)
      .v1.accounts.$select(targetAccount.pleromaAccountId)
      .block();

    await this.eventBus.enqueueStandalone({
      type: DomainSocialEvents.FOLLOW_CHANGED,
      domain: 'social',
      aggregateId: `${actorUserId}:${targetUserId}`,
      actorId: actorUserId,
      traceId,
      payload: {
        actorUserId,
        targetUserId,
        action: 'block',
      },
    });
  }

  async unblockUser(
    actorUserId: string,
    targetUserId: string,
    traceId?: string,
  ): Promise<void> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const targetAccount = await this.getActiveAccount(targetUserId);
    const actorToken = this.decryptToken(actorAccount.accessTokenEncrypted);

    await this.pleromaClient
      .client(actorToken)
      .v1.accounts.$select(targetAccount.pleromaAccountId)
      .unblock();

    await this.eventBus.enqueueStandalone({
      type: DomainSocialEvents.FOLLOW_CHANGED,
      domain: 'social',
      aggregateId: `${actorUserId}:${targetUserId}`,
      actorId: actorUserId,
      traceId,
      payload: {
        actorUserId,
        targetUserId,
        action: 'unblock',
      },
    });
  }
  async listFollowers(
    actorUserId: string,
    targetUserId: string,
    q?: PageOpts,
  ): Promise<Paged<SocialProfile>> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const targetAccount = await this.getActiveAccount(targetUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);
    const limit = Math.min(q?.limit ?? 20, 80);

    const pleromaAccounts = await this.pleromaClient
      .client(token)
      .v1.accounts.$select(targetAccount.pleromaAccountId)
      .followers.list({
        maxId: q?.cursor,
        limit,
      });

    const items = await this.hydratePleromaAccounts(pleromaAccounts ?? []);
    return {
      items,
      nextCursor:
        pleromaAccounts && pleromaAccounts.length === limit
          ? pleromaAccounts[pleromaAccounts.length - 1].id
          : null,
      hasMore: (pleromaAccounts?.length ?? 0) === limit,
    };
  }

  async listFollowing(
    actorUserId: string,
    targetUserId: string,
    q?: PageOpts,
  ): Promise<Paged<SocialProfile>> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const targetAccount = await this.getActiveAccount(targetUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);
    const limit = Math.min(q?.limit ?? 20, 80);

    const pleromaAccounts = await this.pleromaClient
      .client(token)
      .v1.accounts.$select(targetAccount.pleromaAccountId)
      .following.list({
        maxId: q?.cursor,
        limit,
      });

    const items = await this.hydratePleromaAccounts(pleromaAccounts ?? []);
    return {
      items,
      nextCursor:
        pleromaAccounts && pleromaAccounts.length === limit
          ? pleromaAccounts[pleromaAccounts.length - 1].id
          : null,
      hasMore: (pleromaAccounts?.length ?? 0) === limit,
    };
  }

  async getSuggestedUsers(
    actorUserId: string,
    limit = 15,
  ): Promise<Paged<SocialProfile>> {
    const candidateIds = await this.graphService.getSuggestedUserIds(
      actorUserId,
      limit,
    );

    const accounts =
      candidateIds.length > 0
        ? await this.accountRepo.find({
            where: {
              userId: In(candidateIds),
              status: SocialAccountStatus.ACTIVE,
            },
          })
        : await this.accountRepo
            .createQueryBuilder('sa')
            .where('sa.userId != :actorUserId', { actorUserId })
            .andWhere('sa.status = :status', {
              status: SocialAccountStatus.ACTIVE,
            })
            .orderBy('sa.createdAt', 'DESC')
            .limit(limit)
            .getMany();

    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);
    const client = this.pleromaClient.client(token);

    const profiles: SocialProfile[] = [];
    for (const acc of accounts) {
      try {
        const pleromaAcc = await client.v1.accounts
          .$select(acc.pleromaAccountId)
          .fetch();
        const seller = await this.sellerRepo.findOne({
          where: { userId: acc.userId, status: SellerStatus.ACTIVE },
        });
        profiles.push(
          this.toProfileDto({
            userId: acc.userId,
            account: acc,
            pleromaAcc,
            relationship: null,
            seller,
          }),
        );
      } catch {
        // Skip unreachable upstream account
      }
    }

    return {
      items: profiles,
      nextCursor: null,
      hasMore: false,
    };
  }
  // ==========================================================================
  // FEEDS & POSTS
  // ==========================================================================

  async getFeed(actorUserId: string, q?: FeedQuery): Promise<Paged<Post>> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);
    const client = this.pleromaClient.client(token);
    const limit = Math.min(q?.limit ?? 20, 40);
    const feed = q?.feed ?? 'home';

    let statuses: mastodon.v1.Status[] = [];

    if (feed === 'explore') {
      statuses = await client.v1.timelines.public.list({
        local: true,
        maxId: q?.cursor,
        limit,
      });
    } else if (feed === 'hashtag') {
      if (!q?.hashtag) {
        throw new BffException(
          'HASHTAG_REQUIRED',
          'Hashtag parameter is required for hashtag feed',
          400,
        );
      }
      const cleanTag = q.hashtag.replace(/^#/, '').toLowerCase();
      statuses = await client.v1.timelines.tag.$select(cleanTag).list({
        maxId: q?.cursor,
        limit,
      });
    } else if (feed === 'user') {
      const targetUserId = q?.userId ?? actorUserId;
      const targetAccount = await this.getActiveAccount(targetUserId);
      statuses = await client.v1.accounts
        .$select(targetAccount.pleromaAccountId)
        .statuses.list({
          maxId: q?.cursor,
          limit,
        });
    } else {
      statuses = await client.v1.timelines.home.list({
        maxId: q?.cursor,
        limit,
      });
    }

    const items = await this.hydratePleromaStatuses(statuses ?? []);
    return {
      items,
      nextCursor:
        statuses && statuses.length === limit
          ? statuses[statuses.length - 1].id
          : null,
      hasMore: (statuses?.length ?? 0) === limit,
    };
  }

  async createPost(
    actorUserId: string,
    input: CreatePostInput,
    traceId?: string,
  ): Promise<Post> {
    const codePointLen = await countCodePoints(input.content);
    if (codePointLen === 0 || codePointLen > SocialService.MAX_POST_CODE_POINTS) {
      throw new BffException(
        'POST_LENGTH_INVALID',
        `Post content must be between 1 and ${SocialService.MAX_POST_CODE_POINTS} characters`,
        400,
      );
    }

    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    // 1. Validate optional Commerce product tag before creating the post
    let productSnapshot: TaggedProductSummary | null = null;
    if (input.taggedProduct) {
      const product = await this.commerceService.getProduct(
        input.taggedProduct.sellerId,
        input.taggedProduct.productId,
      );
      const firstVariant = product.variants.find(Boolean);
      productSnapshot = {
        sellerId: product.sellerId,
        productId: product.id,
        productName: product.name,
        priceMinor: firstVariant?.priceMinor ?? '0',
        currency: firstVariant?.currency ?? DefaultSettlementAsset.currency,
        thumbnailUrl: product.featuredAssetUrl,
      };
    }

    // 2. Upload any Storage AssetMetadata objects to Pleroma
    const mediaIds: string[] = [];
    if (input.mediaAssetIds && input.mediaAssetIds.length > 0) {
      const assets = await this.assetRepo.find({
        where: { id: In(input.mediaAssetIds) },
      });
      for (const asset of assets) {
        const buffer = await this.storageService.getObjectBuffer(asset.assetKey);
        const uploaded = await this.pleromaClient.uploadMediaBuffer({
          token,
          buffer,
          filename: asset.filename || `${asset.id}.bin`,
          mimeType: asset.mimeType,
        });
        mediaIds.push(uploaded.id);
      }
    }

    // 3. Map SuperApp visibility ('followers' -> Mastodon/Pleroma 'private')
    const visibility: mastodon.v1.StatusVisibility =
      input.visibility === 'followers'
        ? 'private'
        : input.visibility === 'direct'
          ? 'direct'
          : 'public';

    const status = await this.pleromaClient.client(token).v1.statuses.create({
      status: input.content,
      visibility,
      inReplyToId: input.inReplyToId,
      mediaIds: mediaIds.length > 0 ? mediaIds : undefined,
    });

    const pleromaTags = (status.tags ?? []).map((t) => t.name.toLowerCase());
    const wasmTags = JSON.parse(
      await extractHashtagsJson(input.content),
    ) as string[];
    const hashtags = Array.from(new Set([...pleromaTags, ...wasmTags]));

    // 4. Persist metadata & emit social.post.created for FalkorDB + trending tags
    const savedMeta = await this.dataSource.transaction(async (manager) => {
      const meta = manager.create(SocialPostMeta, {
        pleromaStatusId: status.id,
        authorUserId: actorUserId,
        taggedSellerId: productSnapshot?.sellerId ?? null,
        taggedProductId: productSnapshot?.productId ?? null,
        taggedProductSnapshot: productSnapshot as unknown as Record<
          string,
          unknown
        > | null,
      });
      const persisted = await manager.save(SocialPostMeta, meta);

      await this.eventBus.enqueue(manager, {
        type: DomainSocialEvents.POST_CREATED,
        domain: 'social',
        aggregateId: status.id,
        actorId: actorUserId,
        traceId,
        payload: {
          postId: status.id,
          authorUserId: actorUserId,
          hashtags,
          taggedProductId: productSnapshot?.productId ?? null,
        },
      });

      return persisted;
    });

    const [hydrated] = await this.hydratePleromaStatuses([status], [savedMeta]);
    return hydrated;
  }
  async getPostThread(actorUserId: string, postId: string): Promise<PostThread> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);
    const statusSelector = this.pleromaClient
      .client(token)
      .v1.statuses.$select(postId);

    const [status, context] = await Promise.all([
      statusSelector.fetch(),
      statusSelector.context.fetch(),
    ]);

    const allStatuses = [
      status,
      ...(context.ancestors ?? []),
      ...(context.descendants ?? []),
    ];
    const hydratedAll = await this.hydratePleromaStatuses(allStatuses);
    const byId = new Map(hydratedAll.map((p) => [p.id, p]));

    return {
      post: byId.get(status.id)!,
      ancestors: (context.ancestors ?? [])
        .map((a) => byId.get(a.id))
        .filter((p): p is Post => Boolean(p)),
      replies: (context.descendants ?? [])
        .map((d) => byId.get(d.id))
        .filter((p): p is Post => Boolean(p)),
    };
  }

  async deletePost(actorUserId: string, postId: string): Promise<void> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    await this.pleromaClient
      .client(token)
      .v1.statuses.$select(postId)
      .remove();

    await this.postMetaRepo.delete({ pleromaStatusId: postId });
  }
  async likePost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.pleromaClient
      .client(token)
      .v1.statuses.$select(postId)
      .favourite();

    const [post] = await this.hydratePleromaStatuses([status]);
    return post;
  }

  async unlikePost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.pleromaClient
      .client(token)
      .v1.statuses.$select(postId)
      .unfavourite();

    const [post] = await this.hydratePleromaStatuses([status]);
    return post;
  }

  async repost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.pleromaClient
      .client(token)
      .v1.statuses.$select(postId)
      .reblog();

    const [post] = await this.hydratePleromaStatuses([status]);
    return post;
  }

  async unrepost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.pleromaClient
      .client(token)
      .v1.statuses.$select(postId)
      .unreblog();

    const [post] = await this.hydratePleromaStatuses([status]);
    return post;
  }

  async bookmarkPost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.pleromaClient
      .client(token)
      .v1.statuses.$select(postId)
      .bookmark();

    const [post] = await this.hydratePleromaStatuses([status]);
    return post;
  }

  async unbookmarkPost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.pleromaClient
      .client(token)
      .v1.statuses.$select(postId)
      .unbookmark();

    const [post] = await this.hydratePleromaStatuses([status]);
    return post;
  }

  async listBookmarks(actorUserId: string, q?: PageOpts): Promise<Paged<Post>> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);
    const limit = Math.min(q?.limit ?? 20, 40);

    const statuses = await this.pleromaClient
      .client(token)
      .v1.bookmarks.list({
        maxId: q?.cursor,
        limit,
      });

    const items = await this.hydratePleromaStatuses(statuses ?? []);
    return {
      items,
      nextCursor:
        statuses && statuses.length === limit
          ? statuses[statuses.length - 1].id
          : null,
      hasMore: (statuses?.length ?? 0) === limit,
    };
  }
  // ==========================================================================
  // DISCOVERY & SEARCH
  // ==========================================================================

  async getTrendingTags(limit = 10): Promise<TrendingTagsResponse> {
    const tags = await this.graphService.getTrendingTags(limit);
    return { tags };
  }

  async searchProfiles(
    actorUserId: string,
    query: string,
    q?: PageOpts,
  ): Promise<Paged<SocialProfile>> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);
    const limit = Math.min(q?.limit ?? 20, 40);

    const pleromaAccounts = await this.pleromaClient
      .client(token)
      .v1.accounts.search.list({
        q: query,
        limit,
      });

    const items = await this.hydratePleromaAccounts(pleromaAccounts ?? []);
    return {
      items,
      nextCursor: null,
      hasMore: false,
    };
  }
  // ==========================================================================
  // PRIVATE HYDRATION & ACCOUNT HELPERS
  // ==========================================================================

  private async getActiveAccount(userId: string): Promise<SocialAccount> {
    const account = await this.accountRepo.findOne({ where: { userId } });
    if (!account || account.status !== SocialAccountStatus.ACTIVE) {
      throw new BffException(
        'SOCIAL_ACCOUNT_NOT_READY',
        'Social profile is still provisioning or unavailable',
        404,
      );
    }
    return account;
  }

  private async resolveSocialAccount(
    userIdOrHandle: string,
  ): Promise<SocialAccount> {
    const cleaned = userIdOrHandle.trim().replace(/^@/, '');
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        cleaned,
      );

    const account = isUuid
      ? await this.accountRepo.findOne({ where: { userId: cleaned } })
      : await this.accountRepo.findOne({
          where: { handle: cleaned.toLowerCase() },
        });

    if (!account) {
      throw new BffException('PROFILE_NOT_FOUND', 'Social profile not found', 404);
    }

    return account;
  }

  private decryptToken(encrypted: string): string {
    return this.encryptionService.decryptPii(encrypted);
  }

  private async hydratePleromaAccounts(
    pleromaAccounts: mastodon.v1.Account[],
  ): Promise<SocialProfile[]> {
    if (pleromaAccounts.length === 0) return [];
    const pleromaIds = pleromaAccounts.map((a) => a.id);

    const localAccounts = await this.accountRepo.find({
      where: { pleromaAccountId: In(pleromaIds) },
    });
    const byPleromaId = new Map(
      localAccounts.map((a) => [a.pleromaAccountId, a]),
    );

    const userIds = localAccounts.map((a) => a.userId);
    const sellers =
      userIds.length > 0
        ? await this.sellerRepo.find({
            where: { userId: In(userIds), status: SellerStatus.ACTIVE },
          })
        : [];
    const sellerByUserId = new Map(sellers.map((s) => [s.userId, s]));

    const results: SocialProfile[] = [];
    for (const pleromaAcc of pleromaAccounts) {
      const local = byPleromaId.get(pleromaAcc.id);
      if (!local) continue;
      results.push(
        this.toProfileDto({
          userId: local.userId,
          account: local,
          pleromaAcc,
          relationship: null,
          seller: sellerByUserId.get(local.userId) ?? null,
        }),
      );
    }
    return results;
  }

  private async hydratePleromaStatuses(
    statuses: mastodon.v1.Status[],
    preloadedMetas?: SocialPostMeta[],
  ): Promise<Post[]> {
    if (statuses.length === 0) return [];

    const effectiveStatuses = statuses.map((s) => s.reblog ?? s);
    const statusIds = effectiveStatuses.map((s) => s.id);
    const authorPleromaIds = [
      ...new Set(effectiveStatuses.map((s) => s.account.id)),
    ];

    const [localAccounts, metas] = await Promise.all([
      this.accountRepo.find({
        where: { pleromaAccountId: In(authorPleromaIds) },
      }),
      preloadedMetas
        ? Promise.resolve(preloadedMetas)
        : this.postMetaRepo.find({
            where: { pleromaStatusId: In(statusIds) },
          }),
    ]);

    const accountByPleromaId = new Map(
      localAccounts.map((a) => [a.pleromaAccountId, a]),
    );
    const metaByStatusId = new Map(
      metas.map((m) => [m.pleromaStatusId, m]),
    );

    const userIds = localAccounts.map((a) => a.userId);
    const sellers =
      userIds.length > 0
        ? await this.sellerRepo.find({
            where: { userId: In(userIds), status: SellerStatus.ACTIVE },
          })
        : [];
    const sellerUserIds = new Set(sellers.map((s) => s.userId));

    const results: Post[] = [];
    for (const raw of statuses) {
      const target = raw.reblog ?? raw;
      const localAuthor = accountByPleromaId.get(target.account.id);
      if (!localAuthor) continue;

      const meta = metaByStatusId.get(target.id);
      const visibility =
        target.visibility === 'private'
          ? 'followers'
          : target.visibility === 'direct'
            ? 'direct'
            : 'public';

      results.push({
        id: target.id,
        author: {
          userId: localAuthor.userId,
          handle: localAuthor.handle,
          displayName: target.account.displayName || localAuthor.handle,
          avatarUrl: target.account.avatar || null,
          isSeller: sellerUserIds.has(localAuthor.userId),
        },
        content: target.content,
        visibility,
        inReplyToId: target.inReplyToId ?? null,
        media: (target.mediaAttachments ?? []).map((m) => ({
          id: m.id,
          type:
            m.type === 'image' || m.type === 'video' || m.type === 'audio'
              ? m.type
              : 'image',
          url: m.url ?? '',
          previewUrl: m.previewUrl ?? null,
          altText: m.description ?? null,
        })),
        taggedProduct:
          (meta?.taggedProductSnapshot as unknown as TaggedProductSummary) ??
          null,
        hashtags: (target.tags ?? []).map((t) => t.name.toLowerCase()),
        likesCount: target.favouritesCount ?? 0,
        repostsCount: target.reblogsCount ?? 0,
        repliesCount: target.repliesCount ?? 0,
        isLiked: Boolean(target.favourited),
        isReposted: Boolean(target.reblogged),
        isBookmarked: Boolean(target.bookmarked),
        createdAt: target.createdAt,
      });
    }

    return results;
  }

  private toProfileDto(params: {
    userId: string;
    account: SocialAccount;
    pleromaAcc: mastodon.v1.Account;
    relationship: mastodon.v1.Relationship | null;
    seller: Seller | null;
  }): SocialProfile {
    return {
      userId: params.userId,
      handle: params.account.handle,
      displayName: params.pleromaAcc.displayName || params.account.handle,
      bio: params.pleromaAcc.note || null,
      avatarUrl: params.pleromaAcc.avatar || null,
      headerUrl: params.pleromaAcc.header || null,
      followersCount: params.pleromaAcc.followersCount ?? 0,
      followingCount: params.pleromaAcc.followingCount ?? 0,
      postsCount: params.pleromaAcc.statusesCount ?? 0,
      isFollowing: Boolean(params.relationship?.following),
      isFollowedBy: Boolean(params.relationship?.followedBy),
      isBlocked: Boolean(params.relationship?.blocking),
      isSeller: Boolean(params.seller),
      sellerId: params.seller?.id ?? null,
    };
  }
}

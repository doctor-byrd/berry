import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import {
  AssetMetadata,
  Seller,
  SellerStatus,
  SocialAccount,
  SocialAccountStatus,
  SocialPostMeta,
  User,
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
import {
  GotosocialClient,
  GtsAccount,
  GtsRelationship,
  GtsStatus,
  GtsStatusContext,
} from './gotosocial.client';
import { SocialGraphService } from './social-graph.service';
import { EncryptionService } from '../../core/encryption.service';
import { EventBusService } from '../../core/event-bus.service';
import { StorageService } from '../../storage/storage.service';
import { BffException } from '../../bff';
import { CommerceService } from '../commerce/commerce.service';

@Injectable()
export class SocialService {
  private readonly logger = new Logger(SocialService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly gtsClient: GotosocialClient,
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
    const gtsAcc = await this.gtsClient.request<GtsAccount>(
      `/api/v1/accounts/${encodeURIComponent(account.gotosocialAccountId)}`,
      { token },
    );

    const seller = await this.sellerRepo.findOne({
      where: { userId, status: SellerStatus.ACTIVE },
    });

    return this.toProfileDto({
      userId,
      account,
      gtsAcc,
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

    const patchBody: Record<string, unknown> = {};
    if (input.displayName !== undefined) {
      patchBody['display_name'] = input.displayName;
    }
    if (input.bio !== undefined) {
      patchBody['note'] = input.bio;
    }

    const gtsAcc = await this.gtsClient.request<GtsAccount>(
      '/api/v1/accounts/update_credentials',
      {
        method: 'PATCH',
        token,
        body: patchBody,
      },
    );

    const seller = await this.sellerRepo.findOne({
      where: { userId, status: SellerStatus.ACTIVE },
    });

    return this.toProfileDto({
      userId,
      account,
      gtsAcc,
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

    const targetAccount = await this.resolveSocialAccount(userIdOrHandle);
    const gtsAcc = await this.gtsClient.request<GtsAccount>(
      `/api/v1/accounts/${encodeURIComponent(targetAccount.gotosocialAccountId)}`,
      { token: actorToken },
    );

    let relationship: GtsRelationship | null = null;
    if (targetAccount.userId !== actorUserId) {
      const rels = await this.gtsClient.request<GtsRelationship[]>(
        '/api/v1/accounts/relationships',
        {
          token: actorToken,
          query: { 'id[]': targetAccount.gotosocialAccountId },
        },
      );
      relationship = rels?.find(Boolean) ?? null;
    }

    const seller = await this.sellerRepo.findOne({
      where: { userId: targetAccount.userId, status: SellerStatus.ACTIVE },
    });

    return this.toProfileDto({
      userId: targetAccount.userId,
      account: targetAccount,
      gtsAcc,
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

    const rel = await this.gtsClient.request<GtsRelationship>(
      `/api/v1/accounts/${encodeURIComponent(targetAccount.gotosocialAccountId)}/follow`,
      { method: 'POST', token: actorToken },
    );

    const updatedTarget = await this.gtsClient.request<GtsAccount>(
      `/api/v1/accounts/${encodeURIComponent(targetAccount.gotosocialAccountId)}`,
      { token: actorToken },
    );

    await this.eventBus.enqueueStandalone({
      type: 'social.follow.changed',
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
      followersCount: updatedTarget.followers_count ?? 0,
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

    const rel = await this.gtsClient.request<GtsRelationship>(
      `/api/v1/accounts/${encodeURIComponent(targetAccount.gotosocialAccountId)}/unfollow`,
      { method: 'POST', token: actorToken },
    );

    const updatedTarget = await this.gtsClient.request<GtsAccount>(
      `/api/v1/accounts/${encodeURIComponent(targetAccount.gotosocialAccountId)}`,
      { token: actorToken },
    );

    await this.eventBus.enqueueStandalone({
      type: 'social.follow.changed',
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
      followersCount: updatedTarget.followers_count ?? 0,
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

    await this.gtsClient.request(
      `/api/v1/accounts/${encodeURIComponent(targetAccount.gotosocialAccountId)}/block`,
      { method: 'POST', token: actorToken },
    );

    await this.eventBus.enqueueStandalone({
      type: 'social.follow.changed',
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

    await this.gtsClient.request(
      `/api/v1/accounts/${encodeURIComponent(targetAccount.gotosocialAccountId)}/unblock`,
      { method: 'POST', token: actorToken },
    );

    await this.eventBus.enqueueStandalone({
      type: 'social.follow.changed',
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

    const gtsAccounts = await this.gtsClient.request<GtsAccount[]>(
      `/api/v1/accounts/${encodeURIComponent(targetAccount.gotosocialAccountId)}/followers`,
      {
        token,
        query: { max_id: q?.cursor, limit },
      },
    );

    const items = await this.hydrateGtsAccounts(gtsAccounts ?? []);
    return {
      items,
      nextCursor:
        gtsAccounts && gtsAccounts.length === limit
          ? gtsAccounts[gtsAccounts.length - 1].id
          : null,
      hasMore: (gtsAccounts?.length ?? 0) === limit,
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

    const gtsAccounts = await this.gtsClient.request<GtsAccount[]>(
      `/api/v1/accounts/${encodeURIComponent(targetAccount.gotosocialAccountId)}/following`,
      {
        token,
        query: { max_id: q?.cursor, limit },
      },
    );

    const items = await this.hydrateGtsAccounts(gtsAccounts ?? []);
    return {
      items,
      nextCursor:
        gtsAccounts && gtsAccounts.length === limit
          ? gtsAccounts[gtsAccounts.length - 1].id
          : null,
      hasMore: (gtsAccounts?.length ?? 0) === limit,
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

    // Fallback to recently active accounts when user has no 2-hop graph edges yet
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

    const profiles: SocialProfile[] = [];
    for (const acc of accounts) {
      try {
        const gtsAcc = await this.gtsClient.request<GtsAccount>(
          `/api/v1/accounts/${encodeURIComponent(acc.gotosocialAccountId)}`,
          { token },
        );
        const seller = await this.sellerRepo.findOne({
          where: { userId: acc.userId, status: SellerStatus.ACTIVE },
        });
        profiles.push(
          this.toProfileDto({
            userId: acc.userId,
            account: acc,
            gtsAcc,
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
    const limit = Math.min(q?.limit ?? 20, 40);
    const feed = q?.feed ?? 'home';

    let path = '/api/v1/timelines/home';
    if (feed === 'explore') {
      path = '/api/v1/timelines/public';
    } else if (feed === 'hashtag') {
      if (!q?.hashtag) {
        throw new BffException(
          'HASHTAG_REQUIRED',
          'Hashtag parameter is required for hashtag feed',
          400,
        );
      }
      const cleanTag = q.hashtag.replace(/^#/, '').toLowerCase();
      path = `/api/v1/timelines/tag/${encodeURIComponent(cleanTag)}`;
    } else if (feed === 'user') {
      const targetUserId = q?.userId ?? actorUserId;
      const targetAccount = await this.getActiveAccount(targetUserId);
      path = `/api/v1/accounts/${encodeURIComponent(targetAccount.gotosocialAccountId)}/statuses`;
    }

    const statuses = await this.gtsClient.request<GtsStatus[]>(path, {
      token,
      query: {
        max_id: q?.cursor,
        limit,
      },
    });

    const items = await this.hydrateGtsStatuses(statuses ?? []);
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

    // 2. Upload any Storage AssetMetadata objects to GoToSocial
    const mediaIds: string[] = [];
    if (input.mediaAssetIds && input.mediaAssetIds.length > 0) {
      const assets = await this.assetRepo.find({
        where: { id: In(input.mediaAssetIds) },
      });
      for (const asset of assets) {
        const buffer = await this.storageService.getObjectBuffer(asset.assetKey);
        const uploaded = await this.gtsClient.uploadMediaBuffer({
          token,
          buffer,
          filename: asset.filename || `${asset.id}.bin`,
          mimeType: asset.mimeType,
        });
        mediaIds.push(uploaded.id);
      }
    }


    // 3. Map SuperApp visibility ('followers' -> Mastodon 'private')
    const gtsVisibility =
      input.visibility === 'followers' ? 'private' : input.visibility;

    const status = await this.gtsClient.request<GtsStatus>('/api/v1/statuses', {
      method: 'POST',
      token,
      body: {
        status: input.content,
        visibility: gtsVisibility,
        in_reply_to_id: input.inReplyToId,
        media_ids: mediaIds.length > 0 ? mediaIds : undefined,
      },
    });

    const hashtags = (status.tags ?? []).map((t) => t.name.toLowerCase());

    // 4. Persist metadata & emit social.post.created for FalkorDB + trending tags
    const savedMeta = await this.dataSource.transaction(async (manager) => {
      const meta = manager.create(SocialPostMeta, {
        gotosocialStatusId: status.id,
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
        type: 'social.post.created',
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

    const [hydrated] = await this.hydrateGtsStatuses([status], [savedMeta]);
    return hydrated;
  }

  async getPostThread(actorUserId: string, postId: string): Promise<PostThread> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const [status, context] = await Promise.all([
      this.gtsClient.request<GtsStatus>(
        `/api/v1/statuses/${encodeURIComponent(postId)}`,
        { token },
      ),
      this.gtsClient.request<GtsStatusContext>(
        `/api/v1/statuses/${encodeURIComponent(postId)}/context`,
        { token },
      ),
    ]);

    const allStatuses = [
      status,
      ...(context.ancestors ?? []),
      ...(context.descendants ?? []),
    ];
    const hydratedAll = await this.hydrateGtsStatuses(allStatuses);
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

    await this.gtsClient.request(
      `/api/v1/statuses/${encodeURIComponent(postId)}`,
      { method: 'DELETE', token },
    );

    await this.postMetaRepo.delete({ gotosocialStatusId: postId });
  }

  async likePost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.gtsClient.request<GtsStatus>(
      `/api/v1/statuses/${encodeURIComponent(postId)}/favourite`,
      { method: 'POST', token },
    );

    const [post] = await this.hydrateGtsStatuses([status]);
    return post;
  }

  async unlikePost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.gtsClient.request<GtsStatus>(
      `/api/v1/statuses/${encodeURIComponent(postId)}/unfavourite`,
      { method: 'POST', token },
    );

    const [post] = await this.hydrateGtsStatuses([status]);
    return post;
  }

  async repost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.gtsClient.request<GtsStatus>(
      `/api/v1/statuses/${encodeURIComponent(postId)}/reblog`,
      { method: 'POST', token },
    );

    const [post] = await this.hydrateGtsStatuses([status]);
    return post;
  }

  async unrepost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.gtsClient.request<GtsStatus>(
      `/api/v1/statuses/${encodeURIComponent(postId)}/unreblog`,
      { method: 'POST', token },
    );

    const [post] = await this.hydrateGtsStatuses([status]);
    return post;
  }

  async bookmarkPost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.gtsClient.request<GtsStatus>(
      `/api/v1/statuses/${encodeURIComponent(postId)}/bookmark`,
      { method: 'POST', token },
    );

    const [post] = await this.hydrateGtsStatuses([status]);
    return post;
  }

  async unbookmarkPost(actorUserId: string, postId: string): Promise<Post> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);

    const status = await this.gtsClient.request<GtsStatus>(
      `/api/v1/statuses/${encodeURIComponent(postId)}/unbookmark`,
      { method: 'POST', token },
    );

    const [post] = await this.hydrateGtsStatuses([status]);
    return post;
  }

  async listBookmarks(actorUserId: string, q?: PageOpts): Promise<Paged<Post>> {
    const actorAccount = await this.getActiveAccount(actorUserId);
    const token = this.decryptToken(actorAccount.accessTokenEncrypted);
    const limit = Math.min(q?.limit ?? 20, 40);

    const statuses = await this.gtsClient.request<GtsStatus[]>(
      '/api/v1/bookmarks',
      {
        token,
        query: { max_id: q?.cursor, limit },
      },
    );

    const items = await this.hydrateGtsStatuses(statuses ?? []);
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

    const gtsAccounts = await this.gtsClient.request<GtsAccount[]>(
      '/api/v1/accounts/search',
      {
        token,
        query: { q: query, limit },
      },
    );

    const items = await this.hydrateGtsAccounts(gtsAccounts ?? []);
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

  private async hydrateGtsAccounts(
    gtsAccounts: GtsAccount[],
  ): Promise<SocialProfile[]> {
    if (gtsAccounts.length === 0) return [];
    const gtsIds = gtsAccounts.map((a) => a.id);

    const localAccounts = await this.accountRepo.find({
      where: { gotosocialAccountId: In(gtsIds) },
    });
    const byGtsId = new Map(
      localAccounts.map((a) => [a.gotosocialAccountId, a]),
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
    for (const gtsAcc of gtsAccounts) {
      const local = byGtsId.get(gtsAcc.id);
      if (!local) continue;
      results.push(
        this.toProfileDto({
          userId: local.userId,
          account: local,
          gtsAcc,
          relationship: null,
          seller: sellerByUserId.get(local.userId) ?? null,
        }),
      );
    }
    return results;
  }

  private async hydrateGtsStatuses(
    statuses: GtsStatus[],
    preloadedMetas?: SocialPostMeta[],
  ): Promise<Post[]> {
    if (statuses.length === 0) return [];

    const effectiveStatuses = statuses.map((s) => s.reblog ?? s);
    const statusIds = effectiveStatuses.map((s) => s.id);
    const authorGtsIds = [
      ...new Set(effectiveStatuses.map((s) => s.account.id)),
    ];

    const [localAccounts, metas] = await Promise.all([
      this.accountRepo.find({
        where: { gotosocialAccountId: In(authorGtsIds) },
      }),
      preloadedMetas
        ? Promise.resolve(preloadedMetas)
        : this.postMetaRepo.find({
            where: { gotosocialStatusId: In(statusIds) },
          }),
    ]);

    const accountByGtsId = new Map(
      localAccounts.map((a) => [a.gotosocialAccountId, a]),
    );
    const metaByStatusId = new Map(
      metas.map((m) => [m.gotosocialStatusId, m]),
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
      const localAuthor = accountByGtsId.get(target.account.id);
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
          displayName: target.account.display_name || localAuthor.handle,
          avatarUrl: target.account.avatar || null,
          isSeller: sellerUserIds.has(localAuthor.userId),
        },
        content: target.content,
        visibility,
        inReplyToId: target.in_reply_to_id ?? null,
        media: (target.media_attachments ?? []).map((m) => ({
          id: m.id,
          type: m.type,
          url: m.url,
          previewUrl: m.preview_url ?? null,
          altText: m.description ?? null,
        })),
        taggedProduct:
          (meta?.taggedProductSnapshot as unknown as TaggedProductSummary) ??
          null,
        hashtags: (target.tags ?? []).map((t) => t.name.toLowerCase()),
        likesCount: target.favourites_count ?? 0,
        repostsCount: target.reblogs_count ?? 0,
        repliesCount: target.replies_count ?? 0,
        isLiked: Boolean(target.favourited),
        isReposted: Boolean(target.reblogged),
        isBookmarked: Boolean(target.bookmarked),
        createdAt: target.created_at,
      });
    }

    return results;
  }

  private toProfileDto(params: {
    userId: string;
    account: SocialAccount;
    gtsAcc: GtsAccount;
    relationship: GtsRelationship | null;
    seller: Seller | null;
  }): SocialProfile {
    return {
      userId: params.userId,
      handle: params.account.handle,
      displayName: params.gtsAcc.display_name || params.account.handle,
      bio: params.gtsAcc.note || null,
      avatarUrl: params.gtsAcc.avatar || null,
      headerUrl: params.gtsAcc.header || null,
      followersCount: params.gtsAcc.followers_count ?? 0,
      followingCount: params.gtsAcc.following_count ?? 0,
      postsCount: params.gtsAcc.statuses_count ?? 0,
      isFollowing: Boolean(params.relationship?.following),
      isFollowedBy: Boolean(params.relationship?.followed_by),
      isBlocked: Boolean(params.relationship?.blocking),
      isSeller: Boolean(params.seller),
      sellerId: params.seller?.id ?? null,
    };
  }
}

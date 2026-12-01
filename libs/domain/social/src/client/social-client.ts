import { HttpClient, Paged, PageOpts } from '@project/sdk-core';
import { SocialContract } from '../contracts/social.contract';
import {
  CreatePostInput,
  FeedQuery,
  FollowResult,
  FollowResultSchema,
  PagedPostsSchema,
  PagedSocialProfilesSchema,
  Post,
  PostSchema,
  PostThread,
  PostThreadSchema,
  SocialProfile,
  SocialProfileSchema,
  TrendingTagsResponse,
  TrendingTagsResponseSchema,
  UpdateSocialProfileInput,
} from '../types/social.dto';

export class SocialClient implements SocialContract {
  constructor(private readonly http: HttpClient) {}

  getMyProfile(): Promise<SocialProfile> {
    return this.http.get('/v1/social/me', {
      schema: SocialProfileSchema,
    });
  }

  updateMyProfile(input: UpdateSocialProfileInput): Promise<SocialProfile> {
    return this.http.patch('/v1/social/me', input, {
      schema: SocialProfileSchema,
    });
  }

  getProfile(userIdOrHandle: string): Promise<SocialProfile> {
    return this.http.get(
      `/v1/social/profiles/${encodeURIComponent(userIdOrHandle)}`,
      { schema: SocialProfileSchema },
    );
  }

  followUser(targetUserId: string): Promise<FollowResult> {
    return this.http.post(
      `/v1/social/profiles/${encodeURIComponent(targetUserId)}/follow`,
      {},
      { schema: FollowResultSchema },
    );
  }

  unfollowUser(targetUserId: string): Promise<FollowResult> {
    return this.http.delete(
      `/v1/social/profiles/${encodeURIComponent(targetUserId)}/follow`,
      { schema: FollowResultSchema },
    );
  }

  async blockUser(targetUserId: string): Promise<void> {
    await this.http.post(
      `/v1/social/profiles/${encodeURIComponent(targetUserId)}/block`,
      {},
    );
  }

  async unblockUser(targetUserId: string): Promise<void> {
    await this.http.delete(
      `/v1/social/profiles/${encodeURIComponent(targetUserId)}/block`,
    );
  }

  listFollowers(userId: string, q?: PageOpts): Promise<Paged<SocialProfile>> {
    return this.http.get(
      `/v1/social/profiles/${encodeURIComponent(userId)}/followers`,
      {
        query: { cursor: q?.cursor, limit: q?.limit },
        schema: PagedSocialProfilesSchema,
      },
    );
  }

  listFollowing(userId: string, q?: PageOpts): Promise<Paged<SocialProfile>> {
    return this.http.get(
      `/v1/social/profiles/${encodeURIComponent(userId)}/following`,
      {
        query: { cursor: q?.cursor, limit: q?.limit },
        schema: PagedSocialProfilesSchema,
      },
    );
  }

  getSuggestedUsers(limit?: number): Promise<Paged<SocialProfile>> {
    return this.http.get('/v1/social/suggestions/users', {
      query: { limit },
      schema: PagedSocialProfilesSchema,
    });
  }

  getFeed(q?: FeedQuery): Promise<Paged<Post>> {
    return this.http.get('/v1/social/feed', {
      query: {
        cursor: q?.cursor,
        limit: q?.limit,
        feed: q?.feed,
        userId: q?.userId,
        hashtag: q?.hashtag,
      },
      schema: PagedPostsSchema,
    });
  }

  createPost(input: CreatePostInput): Promise<Post> {
    return this.http.post('/v1/social/posts', input, {
      schema: PostSchema,
    });
  }

  getPostThread(postId: string): Promise<PostThread> {
    return this.http.get(
      `/v1/social/posts/${encodeURIComponent(postId)}`,
      { schema: PostThreadSchema },
    );
  }

  async deletePost(postId: string): Promise<void> {
    await this.http.delete(`/v1/social/posts/${encodeURIComponent(postId)}`);
  }

  likePost(postId: string): Promise<Post> {
    return this.http.post(
      `/v1/social/posts/${encodeURIComponent(postId)}/like`,
      {},
      { schema: PostSchema },
    );
  }

  unlikePost(postId: string): Promise<Post> {
    return this.http.delete(
      `/v1/social/posts/${encodeURIComponent(postId)}/like`,
      { schema: PostSchema },
    );
  }

  repost(postId: string): Promise<Post> {
    return this.http.post(
      `/v1/social/posts/${encodeURIComponent(postId)}/repost`,
      {},
      { schema: PostSchema },
    );
  }

  unrepost(postId: string): Promise<Post> {
    return this.http.delete(
      `/v1/social/posts/${encodeURIComponent(postId)}/repost`,
      { schema: PostSchema },
    );
  }

  bookmarkPost(postId: string): Promise<Post> {
    return this.http.post(
      `/v1/social/posts/${encodeURIComponent(postId)}/bookmark`,
      {},
      { schema: PostSchema },
    );
  }

  unbookmarkPost(postId: string): Promise<Post> {
    return this.http.delete(
      `/v1/social/posts/${encodeURIComponent(postId)}/bookmark`,
      { schema: PostSchema },
    );
  }

  listBookmarks(q?: PageOpts): Promise<Paged<Post>> {
    return this.http.get('/v1/social/bookmarks', {
      query: { cursor: q?.cursor, limit: q?.limit },
      schema: PagedPostsSchema,
    });
  }

  getTrendingTags(limit?: number): Promise<TrendingTagsResponse> {
    return this.http.get('/v1/social/trending/tags', {
      query: { limit },
      schema: TrendingTagsResponseSchema,
    });
  }

  searchProfiles(query: string, q?: PageOpts): Promise<Paged<SocialProfile>> {
    return this.http.get('/v1/social/search/profiles', {
      query: { q: query, cursor: q?.cursor, limit: q?.limit },
      schema: PagedSocialProfilesSchema,
    });
  }
}

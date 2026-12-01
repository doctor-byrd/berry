import { Paged, PageOpts } from '@project/sdk-core';
import {
  CreatePostInput,
  FeedQuery,
  FollowResult,
  Post,
  PostThread,
  SocialProfile,
  TrendingTagsResponse,
  UpdateSocialProfileInput,
} from '../types/social.dto';

export interface SocialContract {
  // Profiles & Graph Relationships
  getMyProfile(): Promise<SocialProfile>;
  updateMyProfile(input: UpdateSocialProfileInput): Promise<SocialProfile>;
  getProfile(userIdOrHandle: string): Promise<SocialProfile>;
  followUser(targetUserId: string): Promise<FollowResult>;
  unfollowUser(targetUserId: string): Promise<FollowResult>;
  blockUser(targetUserId: string): Promise<void>;
  unblockUser(targetUserId: string): Promise<void>;
  listFollowers(userId: string, q?: PageOpts): Promise<Paged<SocialProfile>>;
  listFollowing(userId: string, q?: PageOpts): Promise<Paged<SocialProfile>>;
  getSuggestedUsers(limit?: number): Promise<Paged<SocialProfile>>;

  // Feeds & Posts
  getFeed(q?: FeedQuery): Promise<Paged<Post>>;
  createPost(input: CreatePostInput): Promise<Post>;
  getPostThread(postId: string): Promise<PostThread>;
  deletePost(postId: string): Promise<void>;
  likePost(postId: string): Promise<Post>;
  unlikePost(postId: string): Promise<Post>;
  repost(postId: string): Promise<Post>;
  unrepost(postId: string): Promise<Post>;
  bookmarkPost(postId: string): Promise<Post>;
  unbookmarkPost(postId: string): Promise<Post>;
  listBookmarks(q?: PageOpts): Promise<Paged<Post>>;

  // Discovery
  getTrendingTags(limit?: number): Promise<TrendingTagsResponse>;
  searchProfiles(query: string, q?: PageOpts): Promise<Paged<SocialProfile>>;
}

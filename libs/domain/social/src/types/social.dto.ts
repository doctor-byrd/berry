import { z } from 'zod';
import { createPagedSchema, PageOptsSchema } from '@project/sdk-core';

// ============================================================================
// PROFILES & RELATIONSHIPS
// ============================================================================

export const SocialProfileSchema = z.object({
  userId: z.string().uuid(),
  handle: z.string(),
  displayName: z.string(),
  bio: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  headerUrl: z.string().nullable(),
  followersCount: z.number().int().min(0),
  followingCount: z.number().int().min(0),
  postsCount: z.number().int().min(0),
  isFollowing: z.boolean(),
  isFollowedBy: z.boolean(),
  isBlocked: z.boolean(),
  isSeller: z.boolean(),
  sellerId: z.string().uuid().nullable(),
});
export type SocialProfile = z.infer<typeof SocialProfileSchema>;

export const PagedSocialProfilesSchema = createPagedSchema(SocialProfileSchema);

export const UpdateSocialProfileInputSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  bio: z.string().max(500).optional(),
  avatarAssetId: z.string().uuid().optional(),
  headerAssetId: z.string().uuid().optional(),
});
export type UpdateSocialProfileInput = z.infer<
  typeof UpdateSocialProfileInputSchema
>;

export const FollowResultSchema = z.object({
  targetUserId: z.string().uuid(),
  following: z.boolean(),
  followersCount: z.number().int().min(0),
});
export type FollowResult = z.infer<typeof FollowResultSchema>;

// ============================================================================
// POSTS, MEDIA & SHOPPABLE COMMERCE TAGS
// ============================================================================

export const PostVisibilitySchema = z.enum(['public', 'followers', 'direct']);
export type PostVisibility = z.infer<typeof PostVisibilitySchema>;

export const MediaAttachmentSchema = z.object({
  id: z.string(),
  type: z.enum(['image', 'video', 'audio', 'unknown']),
  url: z.string(),
  previewUrl: z.string().nullable(),
  altText: z.string().nullable(),
});
export type MediaAttachment = z.infer<typeof MediaAttachmentSchema>;

export const TaggedProductSummarySchema = z.object({
  sellerId: z.string().uuid(),
  productId: z.string(),
  productName: z.string(),
  priceMinor: z.string(),
  currency: z.string(),
  thumbnailUrl: z.string().nullable(),
});
export type TaggedProductSummary = z.infer<typeof TaggedProductSummarySchema>;

export const PostAuthorSchema = z.object({
  userId: z.string().uuid(),
  handle: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  isSeller: z.boolean(),
});
export type PostAuthor = z.infer<typeof PostAuthorSchema>;

export const PostSchema = z.object({
  id: z.string(),
  author: PostAuthorSchema,
  content: z.string(),
  visibility: PostVisibilitySchema,
  inReplyToId: z.string().nullable(),
  media: z.array(MediaAttachmentSchema),
  taggedProduct: TaggedProductSummarySchema.nullable(),
  hashtags: z.array(z.string()),
  likesCount: z.number().int().min(0),
  repostsCount: z.number().int().min(0),
  repliesCount: z.number().int().min(0),
  isLiked: z.boolean(),
  isReposted: z.boolean(),
  isBookmarked: z.boolean(),
  createdAt: z.string(),
});
export type Post = z.infer<typeof PostSchema>;

export const PagedPostsSchema = createPagedSchema(PostSchema);

export const FeedQuerySchema = PageOptsSchema.extend({
  feed: z.enum(['home', 'explore', 'user', 'hashtag']).default('home'),
  userId: z.string().uuid().optional(),
  hashtag: z.string().optional(),
});
export type FeedQuery = z.infer<typeof FeedQuerySchema>;

export const CreatePostInputSchema = z.object({
  content: z.string().min(1).max(2000),
  visibility: PostVisibilitySchema.default('public'),
  inReplyToId: z.string().optional(),
  /** Optional asset IDs uploaded via StorageController */
  mediaAssetIds: z.array(z.string().uuid()).max(4).optional(),
  /** Optional Commerce product tag for shoppable posts */
  taggedProduct: z
    .object({
      sellerId: z.string().uuid(),
      productId: z.string().min(1),
    })
    .optional(),
});
export type CreatePostInput = z.infer<typeof CreatePostInputSchema>;

export const PostThreadSchema = z.object({
  post: PostSchema,
  ancestors: z.array(PostSchema),
  replies: z.array(PostSchema),
});
export type PostThread = z.infer<typeof PostThreadSchema>;

// ============================================================================
// DISCOVERY & TRENDING
// ============================================================================

export const TrendingTagSchema = z.object({
  tag: z.string(),
  postCount: z.number().int().min(0),
});
export type TrendingTag = z.infer<typeof TrendingTagSchema>;

export const TrendingTagsResponseSchema = z.object({
  tags: z.array(TrendingTagSchema),
});
export type TrendingTagsResponse = z.infer<typeof TrendingTagsResponseSchema>;

import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Post } from '@project/platform-sdk';
import { BoxButton, ImageGrid, Profile, type ImageGridItem } from '../ui';
import { platform } from '../../lib/api';
import { colors } from '../../lib/design';

function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return new Date(iso).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
}

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

export interface PostCardProps {
  post: Post;
  showThreadLineAbove?: boolean;
  showThreadLineBelow?: boolean;
  onPressPost?: (post: Post) => void;
  onPressAuthor?: (userIdOrHandle: string) => void;
  onPressHashtag?: (hashtag: string) => void;
  onPressProduct?: (sellerId: string, productId: string) => void;
  onPostUpdated?: (updated: Post) => void;
}

export function PostCard({
  post,
  showThreadLineAbove = false,
  showThreadLineBelow = false,
  onPressPost,
  onPressAuthor,
  onPressHashtag,
  onPressProduct,
  onPostUpdated,
}: PostCardProps) {
  const [localPost, setLocalPost] = useState<Post>(post);
  const [busyAction, setBusyAction] = useState<
    'like' | 'repost' | 'bookmark' | null
  >(null);

  useEffect(() => {
    setLocalPost(post);
  }, [post]);

  const handleToggleLike = async () => {
    if (busyAction) return;
    setBusyAction('like');
    const prev = localPost;
    const optimistic: Post = {
      ...prev,
      isLiked: !prev.isLiked,
      likesCount: Math.max(0, prev.likesCount + (prev.isLiked ? -1 : 1)),
    };
    setLocalPost(optimistic);

    try {
      const updated = prev.isLiked
        ? await platform.social.unlikePost(prev.id)
        : await platform.social.likePost(prev.id);
      setLocalPost(updated);
      onPostUpdated?.(updated);
    } catch {
      setLocalPost(prev);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleRepost = async () => {
    if (busyAction) return;
    setBusyAction('repost');
    const prev = localPost;
    const optimistic: Post = {
      ...prev,
      isReposted: !prev.isReposted,
      repostsCount: Math.max(
        0,
        prev.repostsCount + (prev.isReposted ? -1 : 1),
      ),
    };
    setLocalPost(optimistic);

    try {
      const updated = prev.isReposted
        ? await platform.social.unrepost(prev.id)
        : await platform.social.repost(prev.id);
      setLocalPost(updated);
      onPostUpdated?.(updated);
    } catch {
      setLocalPost(prev);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleBookmark = async () => {
    if (busyAction) return;
    setBusyAction('bookmark');
    const prev = localPost;
    const optimistic: Post = {
      ...prev,
      isBookmarked: !prev.isBookmarked,
    };
    setLocalPost(optimistic);

    try {
      const updated = prev.isBookmarked
        ? await platform.social.unbookmarkPost(prev.id)
        : await platform.social.bookmarkPost(prev.id);
      setLocalPost(updated);
      onPostUpdated?.(updated);
    } catch {
      setLocalPost(prev);
    } finally {
      setBusyAction(null);
    }
  };

  const renderRichContent = (text: string) => {
    const tokens = text.split(/(#[a-zA-Z0-9_]+)/g);
    return (
      <Text className="mt-1 text-[15px] leading-[21px] text-text-primary">
        {tokens.map((part, i) => {
          if (part.startsWith('#') && part.length > 1) {
            const cleanTag = part.slice(1);
            return (
              <Text
                key={`${i}-${part}`}
                onPress={() => onPressHashtag?.(cleanTag)}
                className="text-[15px] font-semibold text-brand-700"
              >
                {part}
              </Text>
            );
          }
          return part;
        })}
      </Text>
    );
  };

  const gridImages: ImageGridItem[] = localPost.media
    .filter((m) => m.type === 'image')
    .map((m, idx) => ({
      id: `${localPost.id}-media-${idx}`,
      uri: m.previewUrl ?? m.url,
    }));
  return (
    <Pressable
      onPress={() => onPressPost?.(localPost)}
      className={`bg-surface-primary px-4 ${
        showThreadLineAbove ? 'pt-0' : 'pt-3.5'
      } ${
        showThreadLineBelow
          ? 'pb-0'
          : 'pb-3 border-b border-border-hairline'
      }`}
    >
      <View className="flex-row items-stretch gap-3">
        {/* Left Avatar + Optional Thread Connector Column */}
        <View className="w-10 items-center">
          {showThreadLineAbove ? (
            <View className="h-3 w-0.5 bg-border-hairline" />
          ) : null}

          <Pressable
            onPress={() =>
              onPressAuthor?.(
                localPost.author.handle || localPost.author.userId,
              )
            }
          >
            <Profile
              name={localPost.author.displayName}
              uri={localPost.author.avatarUrl}
              size="sm"
            />
          </Pressable>

          {showThreadLineBelow ? (
            <View className="mt-1 min-h-[16px] w-0.5 flex-1 bg-border-hairline" />
          ) : null}
        </View>

        {/* Right Post Body & Actions Column */}
        <View className="flex-1 pb-1">
          {/* Author Row */}
          <View className="flex-row items-center justify-between gap-2">
            <Pressable
              onPress={() =>
                onPressAuthor?.(
                  localPost.author.handle || localPost.author.userId,
                )
              }
              className="flex-1 flex-row items-center gap-1.5 mr-2"
            >
              <Text
                numberOfLines={1}
                className="flex-shrink text-[15px] leading-[20px] font-bold text-text-primary"
              >
                {localPost.author.displayName}
              </Text>

              {localPost.author.isSeller ? (
                <View className="rounded-xs bg-brand-50 px-1.5 py-0.5">
                  <Text className="text-[10px] leading-[12px] font-bold text-brand-700">
                    Shop
                  </Text>
                </View>
              ) : null}

              <Text
                numberOfLines={1}
                className="flex-shrink text-[13px] leading-[18px] text-text-secondary"
              >
                @{localPost.author.handle}
              </Text>
            </Pressable>

            <Text className="text-[12px] leading-[16px] text-text-muted">
              {formatRelativeTime(localPost.createdAt)}
            </Text>
          </View>

          {/* Post Copy with Tappable Hashtags */}
          {renderRichContent(localPost.content)}

          {/* Optional Multi-Image Attachment Grid */}
          {gridImages.length > 0 ? (
            <View className="mt-2.5 rounded-lg border border-border-hairline overflow-hidden">
              <ImageGrid
                images={gridImages}
                maxVisible={4}
                onPressImage={() => onPressPost?.(localPost)}
              />
            </View>
          ) : null}

          {/* Optional Shoppable Product Card */}
          {localPost.taggedProduct ? (
            <Pressable
              onPress={() => {
                if (!localPost.taggedProduct) return;
                onPressProduct?.(
                  localPost.taggedProduct.sellerId,
                  localPost.taggedProduct.productId,
                );
              }}
              className="mt-2.5 flex-row items-center justify-between rounded-lg border border-border-hairline bg-surface-secondary p-2.5 active:bg-surface-tertiary"
            >
              <View className="flex-1 flex-row items-center gap-2.5 mr-2">
                <View className="h-11 w-11 items-center justify-center overflow-hidden rounded-lg border border-border-hairline bg-surface-primary">
                  {localPost.taggedProduct.thumbnailUrl ? (
                    <Image
                      source={{ uri: localPost.taggedProduct.thumbnailUrl }}
                      accessibilityLabel={localPost.taggedProduct.productName}
                      className="h-11 w-11"
                      resizeMode="cover"
                    />
                  ) : (
                    <Ionicons
                      name="bag-handle-outline"
                      size={20}
                      color={colors.brand[700]}
                    />
                  )}
                </View>

                <View className="flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-[13px] leading-[18px] font-semibold text-text-primary"
                  >
                    {localPost.taggedProduct.productName}
                  </Text>
                  <Text className="mt-0.5 text-[12px] leading-[16px] font-bold text-brand-700">
                    {formatMinor(localPost.taggedProduct.priceMinor)}{' '}
                    {localPost.taggedProduct.currency}
                  </Text>
                </View>
              </View>

              <BoxButton
                label="Shop"
                variant="primary"
                size="xs"
                onPress={() => {
                  if (!localPost.taggedProduct) return;
                  onPressProduct?.(
                    localPost.taggedProduct.sellerId,
                    localPost.taggedProduct.productId,
                  );
                }}
                className="rounded-full px-3"
              />
            </Pressable>
          ) : null}

          {/* 4-Icon Action Bar (Reply, Repost, Like, Bookmark) */}
          <View className="mt-3 flex-row items-center justify-between pr-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reply"
              onPress={() => onPressPost?.(localPost)}
              className="flex-row items-center gap-1 py-1 active:opacity-60"
            >
              <Ionicons
                name="chatbubble-outline"
                size={17}
                color={colors.text.secondary}
              />
              <Text className="text-[12px] leading-[16px] text-text-secondary">
                {localPost.repliesCount || ''}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Repost"
              onPress={() => void handleToggleRepost()}
              className="flex-row items-center gap-1 py-1 active:opacity-60"
            >
              <Ionicons
                name="repeat-outline"
                size={19}
                color={
                  localPost.isReposted
                    ? colors.status.success
                    : colors.text.secondary
                }
              />
              <Text
                className={`text-[12px] leading-[16px] ${
                  localPost.isReposted
                    ? 'font-bold text-status-success'
                    : 'text-text-secondary'
                }`}
              >
                {localPost.repostsCount || ''}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Like"
              onPress={() => void handleToggleLike()}
              className="flex-row items-center gap-1 py-1 active:opacity-60"
            >
              <Ionicons
                name={localPost.isLiked ? 'heart' : 'heart-outline'}
                size={18}
                color={
                  localPost.isLiked
                    ? colors.status.danger
                    : colors.text.secondary
                }
              />
              <Text
                className={`text-[12px] leading-[16px] ${
                  localPost.isLiked
                    ? 'font-bold text-status-danger'
                    : 'text-text-secondary'
                }`}
              >
                {localPost.likesCount || ''}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bookmark"
              onPress={() => void handleToggleBookmark()}
              className="py-1 active:opacity-60"
            >
              <Ionicons
                name={localPost.isBookmarked ? 'bookmark' : 'bookmark-outline'}
                size={17}
                color={
                  localPost.isBookmarked
                    ? colors.brand[700]
                    : colors.text.secondary
                }
              />
            </Pressable>
          </View>
        </View>
      </View>
    </Pressable>
  );
}


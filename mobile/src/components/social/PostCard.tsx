import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Flex, Icon } from '@ant-design/react-native';
import { Post } from '@project/platform-sdk';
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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
      <Text className="text-[15px] text-[#111827] leading-[21px] mt-1">
        {tokens.map((part, i) => {
          if (part.startsWith('#') && part.length > 1) {
            const cleanTag = part.slice(1);
            return (
              <Text
                key={`${i}-${part}`}
                onPress={() => onPressHashtag?.(cleanTag)}
                className="text-[15px] font-semibold text-[#7214B8]"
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

  const firstImage = localPost.media.find((m) => m.type === 'image');

  return (
    <Pressable
      onPress={() => onPressPost?.(localPost)}
      className={`bg-[#FFFFFF] px-4 ${
        showThreadLineAbove ? 'pt-0' : 'pt-3.5'
      } ${showThreadLineBelow ? 'pb-0' : 'pb-3 border-b border-[#E5E7EB]'}`}
    >
      <Flex align="stretch" className="gap-3">
        {/* Left Avatar + Optional Thread Connector Column */}
        <View className="items-center w-[42px]">
          {showThreadLineAbove ? (
            <View className="w-0.5 h-3 bg-[#E5E7EB]" />
          ) : null}

          <Pressable
            onPress={() =>
              onPressAuthor?.(
                localPost.author.handle || localPost.author.userId,
              )
            }
          >
            <View className="w-[42px] h-[42px] rounded-full bg-[#F6EBFE] items-center justify-center overflow-hidden">
              {localPost.author.avatarUrl ? (
                <Image
                  source={{ uri: localPost.author.avatarUrl }}
                  accessibilityLabel={localPost.author.displayName}
                  className="w-full h-full"
                  resizeMode="cover"
                />
              ) : (
                <Text className="text-[14px] font-bold text-[#7214B8]">
                  {getInitials(localPost.author.displayName)}
                </Text>
              )}
            </View>
          </Pressable>

          {showThreadLineBelow ? (
            <View className="w-0.5 flex-1 bg-[#E5E7EB] mt-1 min-h-[16px]" />
          ) : null}
        </View>

        {/* Right Post Body & Actions Column */}
        <View className="flex-1 pb-1">
          {/* Author Row */}
          <Flex justify="between" align="center">
            <Pressable
              onPress={() =>
                onPressAuthor?.(
                  localPost.author.handle || localPost.author.userId,
                )
              }
              className="flex-row items-center gap-1.5 flex-1 mr-2"
            >
              <Text
                numberOfLines={1}
                className="text-[15px] font-bold text-[#111827] flex-shrink"
              >
                {localPost.author.displayName}
              </Text>

              {localPost.author.isSeller ? (
                <View className="bg-[#F6EBFE] px-1.5 py-0.5 rounded">
                  <Text className="text-[10px] font-bold text-[#7214B8]">
                    Shop
                  </Text>
                </View>
              ) : null}

              <Text
                numberOfLines={1}
                className="text-[13px] text-[#6B7280] flex-shrink"
              >
                @{localPost.author.handle}
              </Text>
            </Pressable>

            <Text className="text-[12px] text-[#9CA3AF]">
              {formatRelativeTime(localPost.createdAt)}
            </Text>
          </Flex>

          {/* Post Copy with Tappable Hashtags */}
          {renderRichContent(localPost.content)}

          {/* Optional Image Attachment */}
          {firstImage ? (
            <View className="mt-2.5 rounded-2xl overflow-hidden border border-[#E5E7EB] bg-[#F5F6F8]">
              <Image
                source={{ uri: firstImage.previewUrl ?? firstImage.url }}
                accessibilityLabel={firstImage.altText ?? 'Post attachment'}
                className="w-full h-48"
                resizeMode="cover"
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
              className="mt-2.5 bg-[#F5F6F8] border border-[#E5E7EB] rounded-2xl p-2.5 flex-row items-center justify-between active:opacity-80"
            >
              <Flex align="center" className="gap-2.5 flex-1 mr-2">
                <View className="w-11 h-11 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] items-center justify-center overflow-hidden">
                  {localPost.taggedProduct.thumbnailUrl ? (
                    <Image
                      source={{ uri: localPost.taggedProduct.thumbnailUrl }}
                      accessibilityLabel={localPost.taggedProduct.productName}
                      className="w-11 h-11"
                      resizeMode="cover"
                    />
                  ) : (
                    <Icon
                      name="shopping"
                      size={20}
                      color={colors.brand[700]}
                    />
                  )}
                </View>

                <View className="flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-[13px] font-semibold text-[#111827]"
                  >
                    {localPost.taggedProduct.productName}
                  </Text>
                  <Text className="text-[12px] font-bold text-[#7214B8] mt-0.5">
                    {formatMinor(localPost.taggedProduct.priceMinor)}{' '}
                    {localPost.taggedProduct.currency}
                  </Text>
                </View>
              </Flex>

              <View className="bg-[#7214B8] px-3 py-1.5 rounded-full">
                <Text className="text-[11px] font-bold text-[#FFFFFF]">
                  Shop
                </Text>
              </View>
            </Pressable>
          ) : null}

          {/* 4-Icon Action Bar (Reply, Repost, Like, Bookmark) */}
          <Flex justify="between" align="center" className="mt-3 pr-4">
            <Pressable
              onPress={() => onPressPost?.(localPost)}
              className="flex-row items-center gap-1 py-1 active:opacity-60"
            >
              <Icon
                name="message"
                size={17}
                color={colors.text.secondary}
              />
              <Text className="text-[12px] text-[#6B7280]">
                {localPost.repliesCount || ''}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleToggleRepost()}
              className="flex-row items-center gap-1 py-1 active:opacity-60"
            >
              <Icon
                name="retweet"
                size={18}
                color={
                  localPost.isReposted
                    ? colors.status.success
                    : colors.text.secondary
                }
              />
              <Text
                className={`text-[12px] ${
                  localPost.isReposted
                    ? 'font-bold text-[#10B981]'
                    : 'text-[#6B7280]'
                }`}
              >
                {localPost.repostsCount || ''}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleToggleLike()}
              className="flex-row items-center gap-1 py-1 active:opacity-60"
            >
              <Icon
                name="heart"
                size={17}
                color={
                  localPost.isLiked
                    ? colors.status.danger
                    : colors.text.secondary
                }
              />
              <Text
                className={`text-[12px] ${
                  localPost.isLiked
                    ? 'font-bold text-[#EF4444]'
                    : 'text-[#6B7280]'
                }`}
              >
                {localPost.likesCount || ''}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleToggleBookmark()}
              className="py-1 active:opacity-60"
            >
              <Icon
                name="book"
                size={17}
                color={
                  localPost.isBookmarked
                    ? colors.brand[700]
                    : colors.text.secondary
                }
              />
            </Pressable>
          </Flex>
        </View>
      </Flex>
    </Pressable>
  );
}

import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Flex, Icon, Modal } from '@ant-design/react-native';
import {
  Post,
  PostVisibility,
  Product,
  SdkError,
  SocialProfile,
} from '@project/platform-sdk';
import { PostCard } from '../../components/social/PostCard';
import { platform, queryClient } from '../../lib/api';
import { colors, spacing } from '../../lib/design';

type ActiveFeedTab = 'home' | 'explore';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function SocialTimelineScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<ActiveFeedTab>('home');
  const [selectedHashtag, setSelectedHashtag] = useState<string | null>(null);
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());

  // Composer sheet state
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [taggedProduct, setTaggedProduct] = useState<Product | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);

  const myProfileQuery = useQuery({
    queryKey: ['social', 'profile', 'me'],
    queryFn: () => platform.social.getMyProfile(),
  });

  const feedQuery = useQuery({
    queryKey: ['social', 'feed', activeTab, selectedHashtag],
    queryFn: () =>
      selectedHashtag
        ? platform.social.getFeed({
            feed: 'hashtag',
            hashtag: selectedHashtag,
            limit: 30,
          })
        : platform.social.getFeed({
            feed: activeTab,
            limit: 30,
          }),
  });

  const trendingQuery = useQuery({
    queryKey: ['social', 'trending'],
    queryFn: () => platform.social.getTrendingTags(10),
  });

  const suggestedQuery = useQuery({
    queryKey: ['social', 'suggested'],
    queryFn: () => platform.social.getSuggestedUsers(10),
  });

  const mySellerId = myProfileQuery.data?.sellerId ?? null;
  const myProductsQuery = useQuery({
    queryKey: ['commerce', 'products', mySellerId, 'composer'],
    queryFn: () =>
      platform.commerce.listProducts({ sellerId: mySellerId!, limit: 20 }),
    enabled: isComposerOpen && Boolean(mySellerId),
  });

  const followMutation = useMutation({
    mutationFn: async (target: SocialProfile) => {
      const currentlyFollowing =
        followedIds.has(target.userId) || target.isFollowing;
      return currentlyFollowing
        ? platform.social.unfollowUser(target.userId)
        : platform.social.followUser(target.userId);
    },
    onSuccess: (res) => {
      setFollowedIds((prev) => {
        const next = new Set(prev);
        if (res.following) {
          next.add(res.targetUserId);
        } else {
          next.delete(res.targetUserId);
        }
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: ['social', 'feed'] });
    },
  });

  const createPostMutation = useMutation({
    mutationFn: async () => {
      const clean = draftContent.trim();
      if (!clean) {
        throw new Error('Write something before posting.');
      }

      return platform.social.createPost({
        content: clean,
        visibility,
        taggedProduct: taggedProduct
          ? {
              sellerId: taggedProduct.sellerId,
              productId: taggedProduct.id,
            }
          : undefined,
      });
    },
    onSuccess: () => {
      setIsComposerOpen(false);
      setDraftContent('');
      setTaggedProduct(null);
      setComposerError(null);
      void queryClient.invalidateQueries({ queryKey: ['social', 'feed'] });
      void queryClient.invalidateQueries({ queryKey: ['social', 'profile'] });
    },
    onError: (err) => {
      setComposerError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to publish post.',
      );
    },
  });

  const handleRefresh = useCallback(() => {
    void Promise.all([
      feedQuery.refetch(),
      trendingQuery.refetch(),
      suggestedQuery.refetch(),
    ]);
  }, [feedQuery, trendingQuery, suggestedQuery]);

  const posts: Post[] = feedQuery.data?.items ?? [];
  const trendingTags = trendingQuery.data?.tags ?? [];
  const suggestedUsers = suggestedQuery.data?.items ?? [];
  const sellerProducts = myProductsQuery.data?.items ?? [];

  return (
    <View className="flex-1 bg-[#FFFFFF]">
      {/* Top 56px Chrome + Pinned Feed Tabs */}
      <View
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <View className="w-full max-w-[680px] self-center">
          <Flex
            justify="between"
            align="center"
            style={{ height: spacing.headerHeight }}
            className="px-3"
          >
            <Flex align="center" className="gap-2">
              <Pressable
                onPress={() =>
                  router.canGoBack() ? router.back() : router.replace('/')
                }
                accessibilityLabel="Back"
                className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
              >
                <Icon name="left" size={20} color={colors.text.primary} />
              </Pressable>
              <Text className="text-[20px] font-bold text-[#111827]">
                Feed
              </Text>
            </Flex>

            <Flex align="center" className="gap-2">
              <Pressable
                onPress={() => router.push('/social/bookmarks' as never)}
                accessibilityLabel="Bookmarks"
                className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
              >
                <Icon name="book" size={20} color={colors.text.primary} />
              </Pressable>

              {myProfileQuery.data ? (
                <Pressable
                  onPress={() =>
                    router.push(
                      `/social/${myProfileQuery.data.handle}` as never,
                    )
                  }
                  accessibilityLabel="My Social Profile"
                  className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
                >
                  <Icon name="user" size={21} color={colors.text.primary} />
                </Pressable>
              ) : null}
            </Flex>
          </Flex>

          {/* Underline Feed Switcher */}
          <Flex className="px-4">
            {(
              [
                { id: 'home', label: 'Following' },
                { id: 'explore', label: 'Explore' },
              ] as const
            ).map((tab) => {
              const isSelected = !selectedHashtag && activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    setSelectedHashtag(null);
                    setActiveTab(tab.id);
                  }}
                  className="flex-1 py-2.5 items-center relative"
                >
                  <Text
                    className={`text-[14px] ${
                      isSelected
                        ? 'font-bold text-[#111827]'
                        : 'font-semibold text-[#6B7280]'
                    }`}
                  >
                    {tab.label}
                  </Text>
                  {isSelected ? (
                    <View className="absolute bottom-0 w-16 h-[3px] rounded-full bg-[#7214B8]" />
                  ) : null}
                </Pressable>
              );
            })}
          </Flex>
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-[#F5F6F8]"
        contentContainerStyle={{ paddingBottom: 88 }}
        refreshControl={
          <RefreshControl
            refreshing={feedQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center">
          {/* Active Hashtag Filter Banner */}
          {selectedHashtag ? (
            <Flex
              justify="between"
              align="center"
              className="bg-[#F6EBFE] px-4 py-2.5 border-b border-[#D49EFC]"
            >
              <Text className="text-[13px] font-bold text-[#560591]">
                Showing #{selectedHashtag}
              </Text>
              <Pressable onPress={() => setSelectedHashtag(null)}>
                <Text className="text-[12px] font-semibold text-[#7214B8]">
                  Clear
                </Text>
              </Pressable>
            </Flex>
          ) : null}

          {/* Trending Hashtags Strip */}
          {trendingTags.length > 0 ? (
            <View className="bg-[#FFFFFF] border-b border-[#E5E7EB] py-2.5">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
              >
                {trendingTags.map((item) => {
                  const isSelected = selectedHashtag === item.tag;
                  return (
                    <Pressable
                      key={item.tag}
                      onPress={() =>
                        setSelectedHashtag(isSelected ? null : item.tag)
                      }
                      className={`rounded-full px-3 py-1 ${
                        isSelected ? 'bg-[#7214B8]' : 'bg-[#F5F6F8]'
                      }`}
                    >
                      <Text
                        className={`text-[12px] ${
                          isSelected
                            ? 'text-[#FFFFFF] font-bold'
                            : 'text-[#6B7280] font-semibold'
                        }`}
                      >
                        #{item.tag}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {/* Who to Follow Carousel (shown on Explore or empty Home) */}
          {(activeTab === 'explore' || posts.length === 0) &&
          suggestedUsers.length > 0 ? (
            <View className="bg-[#FFFFFF] border-b border-[#E5E7EB] py-3.5 mb-2">
              <Text className="text-[13px] font-bold text-[#111827] px-4 mb-2.5">
                Suggested Accounts
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
              >
                {suggestedUsers.map((person) => {
                  const isFollowing =
                    followedIds.has(person.userId) || person.isFollowing;
                  return (
                    <View
                      key={person.userId}
                      className="w-36 bg-[#F5F6F8] border border-[#E5E7EB] rounded-2xl p-3 items-center"
                    >
                      <Pressable
                        onPress={() =>
                          router.push(`/social/${person.handle}` as never)
                        }
                        className="items-center"
                      >
                        <View className="w-12 h-12 rounded-full bg-[#F6EBFE] items-center justify-center overflow-hidden">
                          {person.avatarUrl ? (
                            <Image
                              source={{ uri: person.avatarUrl }}
                              accessibilityLabel={person.displayName}
                              className="w-full h-full"
                              resizeMode="cover"
                            />
                          ) : (
                            <Text className="text-[15px] font-bold text-[#7214B8]">
                              {getInitials(person.displayName)}
                            </Text>
                          )}
                        </View>

                        <Text
                          numberOfLines={1}
                          className="text-[13px] font-bold text-[#111827] mt-2 text-center"
                        >
                          {person.displayName}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className="text-[11px] text-[#6B7280] mb-2.5"
                        >
                          @{person.handle}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => followMutation.mutate(person)}
                        className={`w-full py-1.5 rounded-full items-center ${
                          isFollowing
                            ? 'bg-[#FFFFFF] border border-[#E5E7EB]'
                            : 'bg-[#7214B8]'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-bold ${
                            isFollowing ? 'text-[#111827]' : 'text-[#FFFFFF]'
                          }`}
                        >
                          {isFollowing ? 'Following' : 'Follow'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {/* Timeline Posts */}
          {feedQuery.isLoading ? (
            <View className="py-12 items-center">
              <ActivityIndicator size="large" color={colors.brand[700]} />
            </View>
          ) : posts.length === 0 ? (
            <View className="bg-[#FFFFFF] py-12 px-6 items-center border-b border-[#E5E7EB]">
              <Icon name="compass" size={32} color={colors.text.muted} />
              <Text className="text-[15px] font-bold text-[#111827] mt-2">
                Nothing here yet
              </Text>
              <Text className="text-[13px] text-[#6B7280] text-center mt-1">
                Follow creators or switch to Explore to discover posts.
              </Text>
            </View>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onPressPost={(p) =>
                  router.push(`/social/posts/${p.id}` as never)
                }
                onPressAuthor={(handleOrId) =>
                  router.push(`/social/${handleOrId}` as never)
                }
                onPressHashtag={(tag) => setSelectedHashtag(tag)}
                onPressProduct={(sId, pId) =>
                  router.push(`/commerce/products/${sId}/${pId}` as never)
                }
              />
            ))
          )}
        </View>
      </ScrollView>

      {/* Floating "+" Compose Button */}
      <Pressable
        onPress={() => {
          setComposerError(null);
          setIsComposerOpen(true);
        }}
        accessibilityLabel="Create Post"
        style={{ bottom: Math.max(insets.bottom, 16) + 8 }}
        className="absolute right-4 w-14 h-14 rounded-full bg-[#7214B8] active:bg-[#560591] items-center justify-center shadow-md"
      >
        <Icon name="plus" size={26} color={colors.text.inverse} />
      </Pressable>

      {/* Post Composer Bottom Sheet Modal */}
      <Modal
        popup
        visible={isComposerOpen}
        animationType="slide-up"
        maskClosable={!createPostMutation.isPending}
        onClose={() => setIsComposerOpen(false)}
        styles={{
          popupSlideUp: {
            backgroundColor: colors.surface.primary,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
          },
        }}
      >
        <View className="bg-[#FFFFFF] px-4 pb-6 pt-3 rounded-t-3xl">
          <View className="items-center mb-1">
            <View className="w-10 h-1 rounded-full bg-[#E5E7EB]" />
          </View>

          <View className="w-full mt-2 mb-2 gap-3">
            <Flex justify="between" align="center">
              <Text className="text-[18px] font-bold text-[#111827]">
                New Post
              </Text>

              <Flex align="center" className="gap-2">
                {/* Visibility Toggle */}
                <Pressable
                  onPress={() =>
                    setVisibility((v) =>
                      v === 'public' ? 'followers' : 'public',
                    )
                  }
                  className="bg-[#F6EBFE] px-3 py-1.5 rounded-full flex-row items-center gap-1"
                >
                  <Icon
                    name={visibility === 'public' ? 'global' : 'team'}
                    size={14}
                    color={colors.brand[700]}
                  />
                  <Text className="text-[12px] font-semibold text-[#560591] capitalize">
                    {visibility}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setIsComposerOpen(false)}
                  className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center"
                >
                  <Icon name="close" size={16} color={colors.text.primary} />
                </Pressable>
              </Flex>
            </Flex>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-2xl p-3 min-h-[120px]">
              <TextInput
                value={draftContent}
                onChangeText={(val) => {
                  setDraftContent(val);
                  setComposerError(null);
                }}
                placeholder="What's happening?"
                placeholderTextColor={colors.text.muted}
                multiline
                maxLength={2000}
                autoFocus
                className="text-[15px] text-[#111827] leading-[21px] min-h-[96px] py-0"
                textAlignVertical="top"
              />
            </View>

            {/* Optional Seller Product Tagging */}
            {mySellerId && sellerProducts.length > 0 ? (
              <View className="gap-1.5">
                <Text className="text-[12px] font-semibold text-[#6B7280]">
                  Tag a Product from Your Shop (Optional)
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {sellerProducts.map((prod) => {
                    const selected = taggedProduct?.id === prod.id;
                    return (
                      <Pressable
                        key={prod.id}
                        onPress={() =>
                          setTaggedProduct(selected ? null : prod)
                        }
                        className={`px-3 py-1.5 rounded-full border ${
                          selected
                            ? 'bg-[#7214B8] border-[#7214B8]'
                            : 'bg-[#F5F6F8] border-[#E5E7EB]'
                        }`}
                      >
                        <Text
                          className={`text-[12px] ${
                            selected
                              ? 'text-[#FFFFFF] font-bold'
                              : 'text-[#111827] font-medium'
                          }`}
                        >
                          {prod.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            {composerError ? (
              <Text className="text-[12px] text-[#EF4444]">
                {composerError}
              </Text>
            ) : null}

            <Flex justify="between" align="center" className="pt-1">
              <Text className="text-[12px] text-[#9CA3AF]">
                {draftContent.length} / 2000
              </Text>

              <Button
                type="primary"
                disabled={
                  createPostMutation.isPending || !draftContent.trim()
                }
                loading={createPostMutation.isPending}
                onPress={() => createPostMutation.mutate()}
                style={{
                  height: 44,
                  borderRadius: 12,
                  paddingHorizontal: 24,
                  backgroundColor: colors.brand[700],
                  borderColor: colors.brand[700],
                }}
              >
                <Text className="text-[14px] font-semibold text-[#FFFFFF]">
                  {createPostMutation.isPending ? 'Posting...' : 'Post'}
                </Text>
              </Button>
            </Flex>
          </View>
        </View>
      </Modal>
    </View>
  );
}

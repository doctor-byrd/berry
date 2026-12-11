import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Post,
  PostVisibility,
  Product,
  SdkError,
  SocialProfile,
} from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Button, ButtonText } from '../../components/ui/button';
import {
  Avatar,
  AvatarFallbackText,
  AvatarImage,
} from '../../components/ui/avatar';
import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
} from '../../components/ui/actionsheet';
import { PostCard } from '../../components/social/PostCard';
import { platform, queryClient } from '../../lib/api';
import { colors, tw } from '../../lib/design';

type ActiveFeedTab = 'home' | 'explore';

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
    <Box className="flex-1 bg-[#FFFFFF]">
      {/* Top 56px Chrome + Pinned Feed Tabs */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center justify-between">
          <HStack className="items-center gap-2">
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace('/')
              }
              accessibilityLabel="Back"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Ionicons
                name="chevron-back"
                size={24}
                color={colors.text.primary}
              />
            </Pressable>
            <Heading className="text-[20px] font-bold text-[#111827]">
              Feed
            </Heading>
          </HStack>

          <HStack className="items-center gap-2">
            <Pressable
              onPress={() => router.push('/social/bookmarks' as never)}
              accessibilityLabel="Bookmarks"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Ionicons
                name="bookmark-outline"
                size={21}
                color={colors.text.primary}
              />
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
                <Ionicons
                  name="person-circle-outline"
                  size={23}
                  color={colors.text.primary}
                />
              </Pressable>
            ) : null}
          </HStack>
        </HStack>

        {/* Underline Feed Switcher */}
        <HStack className="px-4">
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
                  <Box className="absolute bottom-0 w-16 h-[3px] rounded-full bg-[#7214B8]" />
                ) : null}
              </Pressable>
            );
          })}
        </HStack>
      </Box>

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
        {/* Active Hashtag Filter Banner */}
        {selectedHashtag ? (
          <HStack className="bg-[#F6EBFE] px-4 py-2.5 border-b border-[#D49EFC] items-center justify-between">
            <Text className="text-[13px] font-bold text-[#560591]">
              Showing #{selectedHashtag}
            </Text>
            <Pressable onPress={() => setSelectedHashtag(null)}>
              <Text className="text-[12px] font-semibold text-[#7214B8]">
                Clear
              </Text>
            </Pressable>
          </HStack>
        ) : null}

        {/* Trending Hashtags Strip */}
        {trendingTags.length > 0 ? (
          <Box className="bg-[#FFFFFF] border-b border-[#E5E7EB] py-2.5">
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
          </Box>
        ) : null}

        {/* Who to Follow Carousel (shown on Explore or empty Home) */}
        {(activeTab === 'explore' || posts.length === 0) &&
        suggestedUsers.length > 0 ? (
          <Box className="bg-[#FFFFFF] border-b border-[#E5E7EB] py-3.5 mb-2">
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
                  <Box
                    key={person.userId}
                    className="w-36 bg-[#F5F6F8] border border-[#E5E7EB] rounded-2xl p-3 items-center"
                  >
                    <Pressable
                      onPress={() =>
                        router.push(`/social/${person.handle}` as never)
                      }
                      className="items-center"
                    >
                      <Avatar size="md">
                        {person.avatarUrl ? (
                          <AvatarImage source={{ uri: person.avatarUrl }} />
                        ) : null}
                        <AvatarFallbackText>
                          {person.displayName}
                        </AvatarFallbackText>
                      </Avatar>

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
                  </Box>
                );
              })}
            </ScrollView>
          </Box>
        ) : null}

        {/* Timeline Posts */}
        {feedQuery.isLoading ? (
          <Box className="py-12 items-center">
            <ActivityIndicator size="large" color={colors.brand[700]} />
          </Box>
        ) : posts.length === 0 ? (
          <Box className="bg-[#FFFFFF] py-12 px-6 items-center border-b border-[#E5E7EB]">
            <Ionicons
              name="sparkles-outline"
              size={32}
              color={colors.text.muted}
            />
            <Text className="text-[15px] font-bold text-[#111827] mt-2">
              Nothing here yet
            </Text>
            <Text className="text-[13px] text-[#6B7280] text-center mt-1">
              Follow creators or switch to Explore to discover posts.
            </Text>
          </Box>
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
        <Ionicons name="add" size={28} color={colors.text.inverse} />
      </Pressable>

      {/* Post Composer Actionsheet */}
      <Actionsheet
        isOpen={isComposerOpen}
        onClose={() => setIsComposerOpen(false)}
      >
        <ActionsheetBackdrop />
        <ActionsheetContent className="bg-[#FFFFFF] px-4 pb-6 pt-2 rounded-t-3xl">
          <ActionsheetDragIndicatorWrapper>
            <ActionsheetDragIndicator className="bg-[#E5E7EB]" />
          </ActionsheetDragIndicatorWrapper>

          <VStack className="w-full mt-2 mb-4" space="sm">
            <HStack className="items-center justify-between">
              <Heading className="text-[18px] font-bold text-[#111827]">
                New Post
              </Heading>

              {/* Visibility Toggle */}
              <Pressable
                onPress={() =>
                  setVisibility((v) =>
                    v === 'public' ? 'followers' : 'public',
                  )
                }
                className="bg-[#F6EBFE] px-3 py-1 rounded-full flex-row items-center gap-1"
              >
                <Ionicons
                  name={
                    visibility === 'public'
                      ? 'globe-outline'
                      : 'people-outline'
                  }
                  size={14}
                  color={colors.brand[700]}
                />
                <Text className="text-[12px] font-semibold text-[#560591] capitalize">
                  {visibility}
                </Text>
              </Pressable>
            </HStack>

            <Box className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-2xl p-3 min-h-[120px]">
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
                className="text-[15px] text-[#111827] leading-[21px] min-h-[96px]"
                textAlignVertical="top"
              />
            </Box>

            {/* Optional Seller Product Tagging */}
            {mySellerId && sellerProducts.length > 0 ? (
              <VStack space="xs">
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
              </VStack>
            ) : null}

            {composerError ? (
              <Text className="text-[12px] text-[#EF4444]">
                {composerError}
              </Text>
            ) : null}

            <HStack className="items-center justify-between pt-2">
              <Text className="text-[12px] text-[#9CA3AF]">
                {draftContent.length} / 2000
              </Text>

              <Button
                onPress={() => createPostMutation.mutate()}
                isDisabled={
                  createPostMutation.isPending || !draftContent.trim()
                }
                className={`${tw.button.primary} px-6`}
              >
                {createPostMutation.isPending ? (
                  <ActivityIndicator color={colors.text.inverse} />
                ) : (
                  <ButtonText className={tw.button.primaryText}>Post</ButtonText>
                )}
              </Button>
            </HStack>
          </VStack>
        </ActionsheetContent>
      </Actionsheet>
    </Box>
  );
}

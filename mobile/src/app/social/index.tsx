import React, { useCallback, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import GorhomBottomSheet from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import {
  Post,
  PostVisibility,
  Product,
  SdkError,
  SocialProfile,
} from '@project/platform-sdk';
import { PostCard } from '../../components/social/PostCard';
import {
  BottomSheet,
  BoxButton,
  Card,
  Chip,
  ChipGroup,
  Empty,
  FloatingActionButton,
  IconButton,
  Input,
  Profile,
  Spinner,
  Tabs,
  TextButton,
  ToastOverlay,
  TopNavigation,
} from '../../components/ui';
import { platform, queryClient } from '../../lib/api';
import { colors } from '../../lib/design';

type ActiveFeedTab = 'home' | 'explore';

export default function SocialTimelineScreen() {
  const router = useRouter();
  const composerSheetRef = useRef<GorhomBottomSheet>(null);

  const [activeTab, setActiveTab] = useState<ActiveFeedTab>('home');
  const [selectedHashtag, setSelectedHashtag] = useState<string | null>(null);
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Composer sheet state
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [taggedProduct, setTaggedProduct] = useState<Product | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);

  const openComposerSheet = useCallback(() => {
    setComposerError(null);
    setIsComposerOpen(true);
    composerSheetRef.current?.snapToIndex(0);
  }, []);

  const closeComposerSheet = useCallback(() => {
    composerSheetRef.current?.close();
    setIsComposerOpen(false);
    setComposerError(null);
  }, []);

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
      closeComposerSheet();
      setDraftContent('');
      setTaggedProduct(null);
      setToastMessage('Post published');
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
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title="Feed"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/')
        }
        rightSlot={
          <>
            <IconButton
              accessibilityLabel="Bookmarks"
              onPress={() => router.push('/social/bookmarks' as never)}
              icon={
                <Ionicons
                  name="bookmark-outline"
                  size={21}
                  color={colors.text.primary}
                />
              }
            />

            {myProfileQuery.data ? (
              <IconButton
                accessibilityLabel="My Social Profile"
                onPress={() =>
                  router.push(
                    `/social/${myProfileQuery.data.handle}` as never,
                  )
                }
                icon={
                  <Ionicons
                    name="person-outline"
                    size={21}
                    color={colors.text.primary}
                  />
                }
              />
            ) : null}
          </>
        }
      />

      <Tabs
        activeKey={selectedHashtag ? '' : activeTab}
        onChange={(key) => {
          setSelectedHashtag(null);
          setActiveTab(key as ActiveFeedTab);
        }}
        items={[
          { key: 'home', label: 'Following' },
          { key: 'explore', label: 'Explore' },
        ]}
      />

      <ScrollView
        className="flex-1"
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
            <View className="flex-row items-center justify-between border-b border-brand-100 bg-brand-50 px-4 py-2">
              <Text className="text-[13px] leading-[18px] font-bold text-brand-900">
                Showing #{selectedHashtag}
              </Text>
              <TextButton
                label="Clear"
                variant="brand"
                onPress={() => setSelectedHashtag(null)}
                className="min-h-[28px] px-1"
              />
            </View>
          ) : null}

          {/* Trending Hashtags Strip */}
          {trendingTags.length > 0 ? (
            <View className="border-b border-border-hairline bg-surface-primary py-2.5">
              <ChipGroup layout="scroll">
                {trendingTags.map((item) => {
                  const isSelected = selectedHashtag === item.tag;
                  return (
                    <Chip
                      key={item.tag}
                      label={`#${item.tag}`}
                      selected={isSelected}
                      onPress={() =>
                        setSelectedHashtag(isSelected ? null : item.tag)
                      }
                    />
                  );
                })}
              </ChipGroup>
            </View>
          ) : null}

          {/* Who to Follow Carousel (shown on Explore or empty Home) */}
          {(activeTab === 'explore' || posts.length === 0) &&
          suggestedUsers.length > 0 ? (
            <View className="mb-2 border-b border-border-hairline bg-surface-primary py-3.5">
              <Text className="mb-2.5 px-4 text-[13px] leading-[18px] font-bold text-text-primary">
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
                    <Card
                      key={person.userId}
                      elevated={false}
                      className="w-36 bg-surface-secondary"
                      bodyClassName="p-3 items-center"
                    >
                      <Pressable
                        onPress={() =>
                          router.push(`/social/${person.handle}` as never)
                        }
                        className="items-center"
                      >
                        <Profile
                          name={person.displayName}
                          uri={person.avatarUrl}
                          size="md"
                        />

                        <Text
                          numberOfLines={1}
                          className="mt-2 text-center text-[13px] leading-[18px] font-bold text-text-primary"
                        >
                          {person.displayName}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className="mb-2.5 text-[11px] leading-[14px] text-text-secondary"
                        >
                          @{person.handle}
                        </Text>
                      </Pressable>

                      <BoxButton
                        label={isFollowing ? 'Following' : 'Follow'}
                        size="xs"
                        fullWidth
                        toggleState={isFollowing ? 'on' : 'off'}
                        onPress={() => followMutation.mutate(person)}
                        className="rounded-full"
                      />
                    </Card>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {/* Timeline Posts */}
          {feedQuery.isLoading ? (
            <View className="py-12 items-center">
              <Spinner size="lg" tone="brand" />
            </View>
          ) : posts.length === 0 ? (
            <View className="border-b border-border-hairline bg-surface-primary">
              <Empty
                icon={
                  <Ionicons
                    name="compass-outline"
                    size={28}
                    color={colors.brand[700]}
                  />
                }
                title="Nothing here yet"
                description="Follow creators or switch to Explore to discover posts."
                actionLabel={activeTab === 'home' ? 'Explore Feed' : undefined}
                actionVariant="tinted"
                onAction={
                  activeTab === 'home'
                    ? () => setActiveTab('explore')
                    : undefined
                }
              />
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
      <FloatingActionButton
        accessibilityLabel="Create Post"
        onPress={openComposerSheet}
      />

      {/* Post Composer Bottom Sheet */}
      <BottomSheet
        ref={composerSheetRef}
        mode="modal"
        snapPoints={['65%', '88%']}
        initialIndex={-1}
        enableDynamicSizing={false}
        title="New Post"
        headerRightAction={
          <Chip
            label={visibility === 'public' ? 'Public' : 'Followers'}
            selected
            leadingMedia={
              <Ionicons
                name={
                  visibility === 'public'
                    ? 'globe-outline'
                    : 'people-outline'
                }
                size={14}
                color={colors.brand[700]}
              />
            }
            onPress={() =>
              setVisibility((v) => (v === 'public' ? 'followers' : 'public'))
            }
          />
        }
        onClose={closeComposerSheet}
        onChange={(idx) => {
          if (idx === -1) {
            setIsComposerOpen(false);
            setComposerError(null);
          }
        }}
        footerButton={
          <View className="flex-row items-center justify-between gap-3">
            <Text className="text-[12px] leading-[16px] text-text-muted">
              {draftContent.length} / 2000
            </Text>

            <BoxButton
              label={createPostMutation.isPending ? 'Posting...' : 'Post'}
              variant="primary"
              size="md"
              loading={createPostMutation.isPending}
              disabled={!draftContent.trim()}
              onPress={() => createPostMutation.mutate()}
              className="px-7"
            />
          </View>
        }
      >
        <View className="gap-3.5 pb-4">
          <Input
            value={draftContent}
            onChangeText={(val) => {
              setDraftContent(val);
              setComposerError(null);
            }}
            placeholder="What's happening?"
            multiline
            maxLength={2000}
            autoFocus={isComposerOpen}
            error={composerError ?? undefined}
          />

          {/* Optional Seller Product Tagging */}
          {mySellerId && sellerProducts.length > 0 ? (
            <View className="gap-2">
              <Text className="text-[12px] leading-[16px] font-semibold text-text-secondary">
                Tag a Product from Your Shop (Optional)
              </Text>
              <ChipGroup layout="wrap">
                {sellerProducts.map((prod) => {
                  const selected = taggedProduct?.id === prod.id;
                  return (
                    <Chip
                      key={prod.id}
                      label={prod.name}
                      selected={selected}
                      onPress={() => setTaggedProduct(selected ? null : prod)}
                    />
                  );
                })}
              </ChipGroup>
            </View>
          ) : null}
        </View>
      </BottomSheet>

      <ToastOverlay
        visible={Boolean(toastMessage)}
        message={toastMessage ?? ''}
        icon="success"
        onDismiss={() => setToastMessage(null)}
      />
    </View>
  );
}

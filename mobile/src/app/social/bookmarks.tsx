import React, { useCallback } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Post } from '@project/platform-sdk';
import { PostCard } from '../../components/social/PostCard';
import { Empty, Spinner, TopNavigation } from '../../components/ui';
import { platform, queryClient } from '../../lib/api';
import { colors } from '../../lib/design';

export default function BookmarksScreen() {
  const router = useRouter();

  const bookmarksQuery = useQuery({
    queryKey: ['social', 'bookmarks'],
    queryFn: () => platform.social.listBookmarks({ limit: 50 }),
  });

  const handlePostUpdated = useCallback((updated: Post) => {
    if (!updated.isBookmarked) {
      void queryClient.invalidateQueries({ queryKey: ['social', 'bookmarks'] });
    }
    void queryClient.invalidateQueries({ queryKey: ['social', 'feed'] });
  }, []);

  const posts: Post[] = bookmarksQuery.data?.items ?? [];

  return (
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title="Saved Posts"
        bordered
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace('/social' as never)
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={bookmarksQuery.isRefetching}
            onRefresh={() => void bookmarksQuery.refetch()}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center">
          {bookmarksQuery.isLoading ? (
            <View className="py-12 items-center">
              <Spinner size="lg" tone="brand" />
            </View>
          ) : posts.length === 0 ? (
            <Empty
              icon={
                <Ionicons
                  name="bookmark-outline"
                  size={28}
                  color={colors.brand[700]}
                />
              }
              title="No saved posts yet"
              description="Tap the bookmark icon on any post or shoppable item to save it here."
              actionLabel="Explore Feed"
              onAction={() => router.replace('/social' as never)}
            />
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
                onPressProduct={(sId, pId) =>
                  router.push(`/commerce/products/${sId}/${pId}` as never)
                }
                onPostUpdated={handlePostUpdated}
              />
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Flex, Icon } from '@ant-design/react-native';
import { Post } from '@project/platform-sdk';
import { PostCard } from '../../components/social/PostCard';
import { platform, queryClient } from '../../lib/api';
import { colors, spacing } from '../../lib/design';

export default function BookmarksScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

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
    <View className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Header */}
      <View
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <Flex
          align="center"
          style={{ height: spacing.headerHeight }}
          className="px-3 gap-2 w-full max-w-[680px] self-center"
        >
          <Pressable
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace('/social' as never)
            }
            accessibilityLabel="Back"
            className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
          >
            <Icon name="left" size={20} color={colors.text.primary} />
          </Pressable>
          <Text className="text-[20px] font-bold text-[#111827]">
            Saved Posts
          </Text>
        </Flex>
      </View>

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
              <ActivityIndicator size="large" color={colors.brand[700]} />
            </View>
          ) : posts.length === 0 ? (
            <View className="py-16 px-6 items-center gap-2">
              <View className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-1">
                <Icon name="book" size={28} color={colors.brand[700]} />
              </View>
              <Text className="text-[17px] font-bold text-[#111827] text-center">
                No saved posts yet
              </Text>
              <Text className="text-[13px] text-[#6B7280] text-center">
                Tap the bookmark icon on any post or shoppable item to save it
                here.
              </Text>
              <View className="mt-3">
                <Button
                  type="primary"
                  onPress={() => router.replace('/social' as never)}
                  style={{
                    height: 46,
                    borderRadius: 12,
                    paddingHorizontal: 24,
                    backgroundColor: colors.brand[700],
                    borderColor: colors.brand[700],
                  }}
                >
                  <Text className="text-[14px] font-semibold text-[#FFFFFF]">
                    Explore Feed
                  </Text>
                </Button>
              </View>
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

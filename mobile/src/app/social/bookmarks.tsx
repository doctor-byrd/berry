import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Post } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Button, ButtonText } from '../../components/ui/button';
import { PostCard } from '../../components/social/PostCard';
import { platform, queryClient } from '../../lib/api';
import { colors, tw } from '../../lib/design';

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
    <Box className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Header */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center gap-2">
          <Pressable
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace('/social' as never)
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
            Saved Posts
          </Heading>
        </HStack>
      </Box>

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
        {bookmarksQuery.isLoading ? (
          <Box className="py-12 items-center">
            <ActivityIndicator size="large" color={colors.brand[700]} />
          </Box>
        ) : posts.length === 0 ? (
          <VStack className="py-16 px-6 items-center" space="sm">
            <Box className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-1">
              <Ionicons
                name="bookmark-outline"
                size={28}
                color={colors.brand[700]}
              />
            </Box>
            <Heading className="text-[17px] font-bold text-[#111827] text-center">
              No saved posts yet
            </Heading>
            <Text className="text-[13px] text-[#6B7280] text-center">
              Tap the bookmark icon on any post or shoppable item to save it
              here.
            </Text>
            <Button
              onPress={() => router.replace('/social' as never)}
              className={`${tw.button.primary} mt-3 px-6`}
            >
              <ButtonText className={tw.button.primaryText}>
                Explore Feed
              </ButtonText>
            </Button>
          </VStack>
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
      </ScrollView>
    </Box>
  );
}

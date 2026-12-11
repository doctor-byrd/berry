import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  TextInput,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SdkError } from '@project/platform-sdk';
import { Box } from '../../../components/ui/box';
import { VStack } from '../../../components/ui/vstack';
import { HStack } from '../../../components/ui/hstack';
import { Heading } from '../../../components/ui/heading';
import { Text } from '../../../components/ui/text';
import { Pressable } from '../../../components/ui/pressable';
import { PostCard } from '../../../components/social/PostCard';
import { useAuth } from '../../../components/auth/AuthContext';
import { platform, queryClient } from '../../../lib/api';
import { colors } from '../../../lib/design';

export default function PostThreadScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);

  const threadQuery = useQuery({
    queryKey: ['social', 'thread', postId],
    queryFn: () => platform.social.getPostThread(postId!),
    enabled: Boolean(postId),
  });

  const replyMutation = useMutation({
    mutationFn: async () => {
      const clean = replyText.trim();
      if (!clean || !postId) {
        throw new Error('Please write a reply.');
      }
      return platform.social.createPost({
        content: clean,
        visibility: 'public',
        inReplyToId: postId,
      });
    },
    onSuccess: () => {
      setReplyText('');
      setReplyError(null);
      void queryClient.invalidateQueries({
        queryKey: ['social', 'thread', postId],
      });
      void queryClient.invalidateQueries({ queryKey: ['social', 'feed'] });
    },
    onError: (err) => {
      setReplyError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to post reply.',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => platform.social.deletePost(postId!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['social', 'feed'] });
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/social' as never);
      }
    },
  });

  const confirmDelete = () => {
    Alert.alert('Delete Post?', 'This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteMutation.mutate(),
      },
    ]);
  };

  const thread = threadQuery.data;
  const isOwnPost = Boolean(
    thread && user?.id && thread.post.author.userId === user.id,
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-[#F5F6F8]"
    >
      {/* Top 56px Header */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center justify-between">
          <HStack className="items-center gap-2">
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
              Thread
            </Heading>
          </HStack>

          {isOwnPost ? (
            <Pressable
              onPress={confirmDelete}
              disabled={deleteMutation.isPending}
              accessibilityLabel="Delete post"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#FEF2F2]"
            >
              <Ionicons
                name="trash-outline"
                size={20}
                color={colors.status.danger}
              />
            </Pressable>
          ) : null}
        </HStack>
      </Box>

      {threadQuery.isLoading ? (
        <Box className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
        </Box>
      ) : !thread ? (
        <Box className="flex-1 items-center justify-center px-6">
          <Text className="text-[15px] font-semibold text-[#111827]">
            Post not found
          </Text>
        </Box>
      ) : (
        <>
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 24 }}
            refreshControl={
              <RefreshControl
                refreshing={threadQuery.isRefetching}
                onRefresh={() => void threadQuery.refetch()}
                tintColor={colors.brand[700]}
              />
            }
          >
            {/* Parent Ancestors */}
            {thread.ancestors.map((ancestor, idx) => (
              <PostCard
                key={ancestor.id}
                post={ancestor}
                showThreadLineAbove={idx > 0}
                showThreadLineBelow={true}
                onPressPost={(p) =>
                  router.push(`/social/posts/${p.id}` as never)
                }
                onPressAuthor={(h) => router.push(`/social/${h}` as never)}
                onPressProduct={(sId, pId) =>
                  router.push(`/commerce/products/${sId}/${pId}` as never)
                }
              />
            ))}

            {/* Focal Post */}
            <Box className="bg-[#FFFFFF]">
              <PostCard
                post={thread.post}
                showThreadLineAbove={thread.ancestors.length > 0}
                showThreadLineBelow={false}
                onPressAuthor={(h) => router.push(`/social/${h}` as never)}
                onPressProduct={(sId, pId) =>
                  router.push(`/commerce/products/${sId}/${pId}` as never)
                }
              />
            </Box>

            {/* Replies Header */}
            <Box className="px-4 py-2.5 bg-[#F5F6F8] border-b border-[#E5E7EB]">
              <Text className="text-[12px] font-bold text-[#6B7280] uppercase">
                Replies ({thread.replies.length})
              </Text>
            </Box>

            {/* Replies List */}
            {thread.replies.length === 0 ? (
              <Box className="bg-[#FFFFFF] py-10 px-4 items-center border-b border-[#E5E7EB]">
                <Text className="text-[13px] text-[#6B7280]">
                  No replies yet. Start the conversation below.
                </Text>
              </Box>
            ) : (
              thread.replies.map((reply) => (
                <PostCard
                  key={reply.id}
                  post={reply}
                  onPressPost={(p) =>
                    router.push(`/social/posts/${p.id}` as never)
                  }
                  onPressAuthor={(h) => router.push(`/social/${h}` as never)}
                  onPressProduct={(sId, pId) =>
                    router.push(`/commerce/products/${sId}/${pId}` as never)
                  }
                />
              ))
            )}
          </ScrollView>

          {/* Inline Bottom Reply Bar */}
          <Box
            style={{ paddingBottom: Math.max(insets.bottom, 8) }}
            className="bg-[#FFFFFF] border-t border-[#E5E7EB] px-3 pt-2"
          >
            {replyError ? (
              <Text className="text-[11px] text-[#EF4444] mb-1 px-1">
                {replyError}
              </Text>
            ) : null}

            <HStack className="items-center gap-2">
              <Box className="flex-1 bg-[#F5F6F8] rounded-full px-4 py-2">
                <TextInput
                  value={replyText}
                  onChangeText={(val) => {
                    setReplyText(val);
                    setReplyError(null);
                  }}
                  placeholder={`Reply to @${thread.post.author.handle}...`}
                  placeholderTextColor={colors.text.muted}
                  maxLength={2000}
                  className="text-[14px] text-[#111827] py-0"
                />
              </Box>

              <Pressable
                onPress={() => replyMutation.mutate()}
                disabled={replyMutation.isPending || !replyText.trim()}
                className={`px-4 h-9 rounded-full items-center justify-center ${
                  replyText.trim() ? 'bg-[#7214B8]' : 'bg-[#EBEDF0]'
                }`}
              >
                {replyMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.text.inverse} />
                ) : (
                  <Text
                    className={`text-[13px] font-bold ${
                      replyText.trim() ? 'text-[#FFFFFF]' : 'text-[#9CA3AF]'
                    }`}
                  >
                    Reply
                  </Text>
                )}
              </Pressable>
            </HStack>
          </Box>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

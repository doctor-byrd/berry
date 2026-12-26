import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SdkError } from '@project/platform-sdk';
import { PostCard } from '../../../components/social/PostCard';
import { useAuth } from '../../../components/auth/AuthContext';
import {
  BoxButton,
  Empty,
  IconButton,
  ListHeader,
  Popup,
  Spinner,
  TopNavigation,
} from '../../../components/ui';
import { platform, queryClient } from '../../../lib/api';
import { colors } from '../../../lib/design';

export default function PostThreadScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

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
      setDeleteConfirmVisible(false);
      void queryClient.invalidateQueries({ queryKey: ['social', 'feed'] });
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/social' as never);
      }
    },
  });

  const thread = threadQuery.data;
  const isOwnPost = Boolean(
    thread && user?.id && thread.post.author.userId === user.id,
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-surface-secondary"
    >
      <TopNavigation
        variant="sub"
        title="Thread"
        bordered
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace('/social' as never)
        }
        rightSlot={
          isOwnPost ? (
            <IconButton
              accessibilityLabel="Delete post"
              disabled={deleteMutation.isPending}
              onPress={() => setDeleteConfirmVisible(true)}
              icon={
                <Ionicons
                  name="trash-outline"
                  size={20}
                  color={colors.status.danger}
                />
              }
            />
          ) : undefined
        }
      />

      {threadQuery.isLoading ? (
        <View className="flex-1 items-center justify-center">
          <Spinner size="lg" tone="brand" />
        </View>
      ) : !thread ? (
        <Empty
          icon={
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={28}
              color={colors.brand[700]}
            />
          }
          title="Post not found"
          description="This post may have been deleted or is no longer available."
          actionLabel="Back to Feed"
          onAction={() => router.replace('/social' as never)}
        />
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
            <View className="w-full max-w-[680px] self-center">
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
              <View className="bg-surface-primary">
                <PostCard
                  post={thread.post}
                  showThreadLineAbove={thread.ancestors.length > 0}
                  showThreadLineBelow={false}
                  onPressAuthor={(h) => router.push(`/social/${h}` as never)}
                  onPressProduct={(sId, pId) =>
                    router.push(`/commerce/products/${sId}/${pId}` as never)
                  }
                />
              </View>

              {/* Replies Header */}
              <ListHeader
                title="Replies"
                count={thread.replies.length}
                variant="sticky"
              />
              {/* Replies List */}
              {thread.replies.length === 0 ? (
                <View className="border-b border-border-hairline bg-surface-primary py-10 px-4 items-center">
                  <Text className="text-[13px] leading-[18px] text-text-secondary">
                    No replies yet. Start the conversation below.
                  </Text>
                </View>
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
            </View>
          </ScrollView>

          {/* Inline Bottom Reply Bar */}
          <View
            style={{ paddingBottom: Math.max(insets.bottom, 8) }}
            className="border-t border-border-hairline bg-surface-primary px-3 pt-2"
          >
            <View className="w-full max-w-[680px] self-center">
              {replyError ? (
                <Text className="mb-1 px-1 text-[11px] leading-[14px] font-medium text-status-danger">
                  {replyError}
                </Text>
              ) : null}

              <View className="flex-row items-center gap-2">
                <View className="flex-1 rounded-full bg-surface-secondary px-4 py-2">
                  <TextInput
                    value={replyText}
                    onChangeText={(val) => {
                      setReplyText(val);
                      setReplyError(null);
                    }}
                    placeholder={`Reply to @${thread.post.author.handle}...`}
                    placeholderTextColor={colors.text.muted}
                    maxLength={2000}
                    className="py-0 text-[14px] leading-[19px] text-text-primary"
                  />
                </View>

                <BoxButton
                  label="Reply"
                  variant="primary"
                  size="sm"
                  loading={replyMutation.isPending}
                  disabled={!replyText.trim()}
                  onPress={() => replyMutation.mutate()}
                  className="rounded-full px-4"
                />
              </View>
            </View>
          </View>
        </>
      )}

      {/* Destructive Post Deletion Confirmation Popup */}
      <Popup
        visible={deleteConfirmVisible}
        title="Delete Post?"
        description="This action cannot be undone and will remove the post from your timeline."
        icon={
          <View className="h-12 w-12 items-center justify-center rounded-full bg-status-danger/10">
            <Ionicons
              name="trash-outline"
              size={24}
              color={colors.status.danger}
            />
          </View>
        }
        secondaryAction={{
          label: 'Cancel',
          onPress: () => setDeleteConfirmVisible(false),
        }}
        primaryAction={{
          label: 'Delete',
          variant: 'destructive',
          loading: deleteMutation.isPending,
          onPress: () => deleteMutation.mutate(),
        }}
        onDismiss={() => setDeleteConfirmVisible(false)}
      />
    </KeyboardAvoidingView>
  );
}

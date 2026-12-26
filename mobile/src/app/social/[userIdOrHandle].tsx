import React, { useCallback, useRef, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import GorhomBottomSheet from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { Post, SdkError } from '@project/platform-sdk';
import { PostCard } from '../../components/social/PostCard';
import { useAuth } from '../../components/auth/AuthContext';
import {
  BottomSheet,
  BoxButton,
  Empty,
  IconButton,
  Input,
  Profile,
  Spinner,
  ToastOverlay,
  TopNavigation,
} from '../../components/ui';
import { platform, queryClient } from '../../lib/api';
import { colors } from '../../lib/design';

export default function SocialProfileScreen() {
  const { userIdOrHandle } = useLocalSearchParams<{ userIdOrHandle: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const editSheetRef = useRef<GorhomBottomSheet>(null);

  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ['social', 'profile', userIdOrHandle],
    queryFn: () => platform.social.getProfile(userIdOrHandle!),
    enabled: Boolean(userIdOrHandle),
  });

  const profile = profileQuery.data;
  const isMe = Boolean(profile && user?.id && profile.userId === user.id);

  const postsQuery = useQuery({
    queryKey: ['social', 'feed', 'user', profile?.userId],
    queryFn: () =>
      platform.social.getFeed({
        feed: 'user',
        userId: profile!.userId,
        limit: 30,
      }),
    enabled: Boolean(profile?.userId),
  });

  const followMutation = useMutation({
    mutationFn: async () => {
      if (!profile) throw new Error('Profile not loaded.');
      return profile.isFollowing
        ? platform.social.unfollowUser(profile.userId)
        : platform.social.followUser(profile.userId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['social', 'profile', userIdOrHandle],
      });
      void queryClient.invalidateQueries({ queryKey: ['social', 'feed'] });
    },
  });

  const messageMutation = useMutation({
    mutationFn: async () => {
      if (!profile) throw new Error('Profile not loaded.');
      return platform.comm.createOrGetDm({ peerUserId: profile.userId });
    },
    onSuccess: (room) => {
      router.push(`/chats/${room.id}` as never);
    },
  });

  const openEditSheet = useCallback(() => {
    if (!profile) return;
    setEditDisplayName(profile.displayName);
    setEditBio(profile.bio ?? '');
    setEditError(null);
    editSheetRef.current?.snapToIndex(0);
  }, [profile]);

  const closeEditSheet = useCallback(() => {
    editSheetRef.current?.close();
    setEditError(null);
  }, []);

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      platform.social.updateMyProfile({
        displayName: editDisplayName.trim() || undefined,
        bio: editBio.trim(),
      }),
    onSuccess: () => {
      closeEditSheet();
      setToastMessage('Profile updated');
      void queryClient.invalidateQueries({ queryKey: ['social', 'profile'] });
    },
    onError: (err) => {
      setEditError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to update profile.',
      );
    },
  });

  const handleRefresh = useCallback(() => {
    void Promise.all([profileQuery.refetch(), postsQuery.refetch()]);
  }, [profileQuery, postsQuery]);

  const posts: Post[] = postsQuery.data?.items ?? [];

  return (
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title={profile?.displayName ?? 'Profile'}
        subtitle={profile ? `${profile.postsCount} posts` : undefined}
        bordered
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace('/social' as never)
        }
        rightSlot={
          profile?.isSeller && profile.sellerId ? (
            <BoxButton
              label="Shop"
              variant="tinted"
              size="xs"
              leftIcon={
                <Ionicons
                  name="storefront-outline"
                  size={14}
                  color={colors.brand[700]}
                />
              }
              onPress={() =>
                router.push(`/commerce/sellers/${profile.sellerId}` as never)
              }
              className="rounded-full px-3"
            />
          ) : undefined
        }
      />

      {profileQuery.isLoading ? (
        <View className="flex-1 items-center justify-center">
          <Spinner size="lg" tone="brand" />
        </View>
      ) : !profile ? (
        <Empty
          icon={
            <Ionicons
              name="person-outline"
              size={28}
              color={colors.brand[700]}
            />
          }
          title="Profile not found"
          description="This account may have changed its handle or is unavailable."
          actionLabel="Back to Feed"
          onAction={() => router.replace('/social' as never)}
        />
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={
            <RefreshControl
              refreshing={profileQuery.isRefetching || postsQuery.isRefetching}
              onRefresh={handleRefresh}
              tintColor={colors.brand[700]}
            />
          }
        >
          <View className="w-full max-w-[680px] self-center">
            {/* Header Banner & Avatar Card */}
            <View className="border-b border-border-hairline bg-surface-primary">
              <View className="h-28 w-full bg-brand-50">
                {profile.headerUrl ? (
                  <Image
                    source={{ uri: profile.headerUrl }}
                    accessibilityLabel="Header banner"
                    className="h-full w-full"
                    resizeMode="cover"
                  />
                ) : null}
              </View>

              <View className="px-4 pb-4">
                <View className="-mt-8 mb-3 flex-row items-end justify-between">
                  <View className="rounded-full border-4 border-surface-primary bg-surface-primary">
                    <Profile
                      name={profile.displayName}
                      uri={profile.avatarUrl}
                      size="lg"
                    />
                  </View>

                  {/* Primary Profile Actions */}
                  <View className="flex-row items-center gap-2">
                    {isMe ? (
                      <BoxButton
                        label="Edit Profile"
                        variant="outline"
                        size="sm"
                        onPress={openEditSheet}
                        className="rounded-full px-4"
                      />
                    ) : (
                      <>
                        <IconButton
                          accessibilityLabel="Send Direct Message"
                          disabled={messageMutation.isPending}
                          onPress={() => messageMutation.mutate()}
                          icon={
                            <Ionicons
                              name="chatbubble-outline"
                              size={19}
                              color={colors.text.primary}
                            />
                          }
                          className="border border-border-hairline bg-surface-primary"
                        />

                        <BoxButton
                          label={profile.isFollowing ? 'Following' : 'Follow'}
                          size="sm"
                          disabled={followMutation.isPending}
                          toggleState={profile.isFollowing ? 'on' : 'off'}
                          onPress={() => followMutation.mutate()}
                          className="rounded-full px-5"
                        />
                      </>
                    )}
                  </View>
                </View>
                <View className="flex-row items-center gap-2">
                  <Text className="text-[20px] leading-[26px] font-bold text-text-primary">
                    {profile.displayName}
                  </Text>
                  {profile.isSeller ? (
                    <View className="rounded-full bg-brand-50 px-2 py-0.5">
                      <Text className="text-[10px] leading-[12px] font-bold text-brand-700">
                        Verified Shop
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View className="mt-0.5 flex-row items-center gap-2">
                  <Text className="text-[13px] leading-[18px] text-text-secondary">
                    @{profile.handle}
                  </Text>
                  {profile.isFollowedBy ? (
                    <View className="rounded-xs bg-surface-secondary px-2 py-0.5">
                      <Text className="text-[11px] leading-[14px] font-medium text-text-secondary">
                        Follows you
                      </Text>
                    </View>
                  ) : null}
                </View>

                {profile.bio ? (
                  <Text className="mt-2.5 text-[14px] leading-[20px] text-text-primary">
                    {profile.bio}
                  </Text>
                ) : null}

                <View className="mt-3 flex-row items-center gap-5 border-t border-border-subtle pt-3">
                  <View className="flex-row items-baseline gap-1">
                    <Text className="text-[15px] leading-[20px] font-bold text-text-primary">
                      {profile.followingCount}
                    </Text>
                    <Text className="text-[12px] leading-[16px] text-text-secondary">
                      Following
                    </Text>
                  </View>

                  <View className="flex-row items-baseline gap-1">
                    <Text className="text-[15px] leading-[20px] font-bold text-text-primary">
                      {profile.followersCount}
                    </Text>
                    <Text className="text-[12px] leading-[16px] text-text-secondary">
                      Followers
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* User Posts List */}
            <View className="mt-2">
              {postsQuery.isLoading ? (
                <View className="py-10 items-center">
                  <Spinner size="md" tone="brand" />
                </View>
              ) : posts.length === 0 ? (
                <View className="border-y border-border-hairline bg-surface-primary py-12 px-4 items-center">
                  <Text className="text-[13px] leading-[18px] text-text-secondary">
                    No posts published yet.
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
                    onPressProduct={(sId, pId) =>
                      router.push(`/commerce/products/${sId}/${pId}` as never)
                    }
                  />
                ))
              )}
            </View>
          </View>
        </ScrollView>
      )}

      {/* Edit Own Social Profile Bottom Sheet */}
      <BottomSheet
        ref={editSheetRef}
        mode="modal"
        snapPoints={['55%']}
        initialIndex={-1}
        enableDynamicSizing
        title="Edit Profile"
        onClose={closeEditSheet}
        onChange={(idx) => {
          if (idx === -1) setEditError(null);
        }}
        footerButton={
          <BoxButton
            label={
              updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={updateProfileMutation.isPending}
            onPress={() => updateProfileMutation.mutate()}
          />
        }
      >
        <View className="gap-3.5 pb-2">
          <Input
            label="Display Name"
            value={editDisplayName}
            onChangeText={(val) => {
              setEditDisplayName(val);
              setEditError(null);
            }}
            placeholder="Display Name"
            maxLength={100}
          />

          <Input
            label="Bio"
            value={editBio}
            onChangeText={(val) => {
              setEditBio(val);
              setEditError(null);
            }}
            placeholder="Tell people about yourself..."
            multiline
            maxLength={500}
            error={editError ?? undefined}
          />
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

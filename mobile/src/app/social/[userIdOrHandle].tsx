// app/social/[userIdOrHandle].tsx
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Flex, Icon, Modal } from '@ant-design/react-native';
import { Post, SdkError } from '@project/platform-sdk';
import { PostCard } from '../../components/social/PostCard';
import { useAuth } from '../../components/auth/AuthContext';
import { platform, queryClient } from '../../lib/api';
import { colors, spacing } from '../../lib/design';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function SocialProfileScreen() {
  const { userIdOrHandle } = useLocalSearchParams<{ userIdOrHandle: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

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

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      platform.social.updateMyProfile({
        displayName: editDisplayName.trim() || undefined,
        bio: editBio.trim(),
      }),
    onSuccess: () => {
      setIsEditOpen(false);
      setEditError(null);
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

  const openEditSheet = () => {
    if (!profile) return;
    setEditDisplayName(profile.displayName);
    setEditBio(profile.bio ?? '');
    setEditError(null);
    setIsEditOpen(true);
  };

  const posts: Post[] = postsQuery.data?.items ?? [];
  return (
    <View className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Header */}
      <View
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <Flex
          justify="between"
          align="center"
          style={{ height: spacing.headerHeight }}
          className="px-3 w-full max-w-[680px] self-center"
        >
          <Flex align="center" className="gap-2 flex-1">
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

            <View className="flex-1">
              <Text
                numberOfLines={1}
                className="text-[16px] font-bold text-[#111827]"
              >
                {profile?.displayName ?? 'Profile'}
              </Text>
              {profile ? (
                <Text className="text-[11px] text-[#6B7280]">
                  {profile.postsCount} posts
                </Text>
              ) : null}
            </View>
          </Flex>

          {profile?.isSeller && profile.sellerId ? (
            <Pressable
              onPress={() =>
                router.push(`/commerce/sellers/${profile.sellerId}` as never)
              }
              className="bg-[#F6EBFE] px-3 py-1.5 rounded-full flex-row items-center gap-1"
            >
              <Icon name="shop" size={14} color={colors.brand[700]} />
              <Text className="text-[12px] font-semibold text-[#560591]">
                Shop
              </Text>
            </Pressable>
          ) : null}
        </Flex>
      </View>

      {profileQuery.isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
        </View>
      ) : !profile ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-[15px] font-semibold text-[#111827]">
            Profile not found
          </Text>
        </View>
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
            <View className="bg-[#FFFFFF] border-b border-[#E5E7EB]">
              <View className="w-full h-28 bg-[#F6EBFE]">
                {profile.headerUrl ? (
                  <Image
                    source={{ uri: profile.headerUrl }}
                    accessibilityLabel="Header banner"
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                ) : null}
              </View>

              <View className="px-4 pb-4">
                <Flex
                  justify="between"
                  align="end"
                  className="-mt-8 mb-3"
                >
                  <View className="w-20 h-20 rounded-full border-4 border-[#FFFFFF] bg-[#F6EBFE] items-center justify-center overflow-hidden">
                    {profile.avatarUrl ? (
                      <Image
                        source={{ uri: profile.avatarUrl }}
                        accessibilityLabel={profile.displayName}
                        className="w-full h-full"
                        resizeMode="cover"
                      />
                    ) : (
                      <Text className="text-[22px] font-bold text-[#7214B8]">
                        {getInitials(profile.displayName)}
                      </Text>
                    )}
                  </View>

                  {/* Primary Profile Actions */}
                  <Flex align="center" className="gap-2">
                    {isMe ? (
                      <Pressable
                        onPress={openEditSheet}
                        className="border border-[#E5E7EB] px-4 py-2 rounded-full active:bg-[#F5F6F8]"
                      >
                        <Text className="text-[13px] font-bold text-[#111827]">
                          Edit Profile
                        </Text>
                      </Pressable>
                    ) : (
                      <>
                        <Pressable
                          onPress={() => messageMutation.mutate()}
                          disabled={messageMutation.isPending}
                          accessibilityLabel="Send Direct Message"
                          className="w-9 h-9 rounded-full border border-[#E5E7EB] items-center justify-center active:bg-[#F5F6F8]"
                        >
                          <Icon
                            name="message"
                            size={18}
                            color={colors.text.primary}
                          />
                        </Pressable>

                        <Pressable
                          onPress={() => followMutation.mutate()}
                          disabled={followMutation.isPending}
                          className={`px-5 py-2 rounded-full ${
                            profile.isFollowing
                              ? 'bg-[#F5F6F8] border border-[#E5E7EB]'
                              : 'bg-[#7214B8]'
                          }`}
                        >
                          <Text
                            className={`text-[13px] font-bold ${
                              profile.isFollowing
                                ? 'text-[#111827]'
                                : 'text-[#FFFFFF]'
                            }`}
                          >
                            {profile.isFollowing ? 'Following' : 'Follow'}
                          </Text>
                        </Pressable>
                      </>
                    )}
                  </Flex>
                </Flex>

                <Flex align="center" className="gap-2">
                  <Text className="text-[20px] font-bold text-[#111827]">
                    {profile.displayName}
                  </Text>
                  {profile.isSeller ? (
                    <View className="bg-[#F6EBFE] px-2 py-0.5 rounded-full">
                      <Text className="text-[10px] font-bold text-[#7214B8]">
                        Verified Shop
                      </Text>
                    </View>
                  ) : null}
                </Flex>

                <Flex align="center" className="gap-2 mt-0.5">
                  <Text className="text-[13px] text-[#6B7280]">
                    @{profile.handle}
                  </Text>
                  {profile.isFollowedBy ? (
                    <View className="bg-[#F5F6F8] px-2 py-0.5 rounded">
                      <Text className="text-[11px] font-medium text-[#6B7280]">
                        Follows you
                      </Text>
                    </View>
                  ) : null}
                </Flex>

                {profile.bio ? (
                  <Text className="text-[14px] text-[#111827] leading-[20px] mt-2.5">
                    {profile.bio}
                  </Text>
                ) : null}

                <Flex
                  align="center"
                  className="gap-5 mt-3 pt-3 border-t border-[#F3F4F6]"
                >
                  <Flex align="baseline" className="gap-1">
                    <Text className="text-[15px] font-bold text-[#111827]">
                      {profile.followingCount}
                    </Text>
                    <Text className="text-[12px] text-[#6B7280]">
                      Following
                    </Text>
                  </Flex>

                  <Flex align="baseline" className="gap-1">
                    <Text className="text-[15px] font-bold text-[#111827]">
                      {profile.followersCount}
                    </Text>
                    <Text className="text-[12px] text-[#6B7280]">
                      Followers
                    </Text>
                  </Flex>
                </Flex>
              </View>
            </View>

            {/* User Posts List */}
            <View className="mt-2">
              {postsQuery.isLoading ? (
                <View className="py-10 items-center">
                  <ActivityIndicator color={colors.brand[700]} />
                </View>
              ) : posts.length === 0 ? (
                <View className="bg-[#FFFFFF] py-12 px-4 items-center border-y border-[#E5E7EB]">
                  <Text className="text-[13px] text-[#6B7280]">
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

      {/* Edit Own Social Profile Bottom Sheet Modal */}
      <Modal
        popup
        visible={isEditOpen}
        animationType="slide-up"
        maskClosable={!updateProfileMutation.isPending}
        onClose={() => setIsEditOpen(false)}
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
                Edit Profile
              </Text>
              <Pressable
                onPress={() => setIsEditOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center"
              >
                <Icon name="close" size={16} color={colors.text.primary} />
              </Pressable>
            </Flex>

            <View>
              <Text className="text-[12px] font-semibold text-[#6B7280] mb-1.5">
                Display Name
              </Text>
              <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
                <TextInput
                  value={editDisplayName}
                  onChangeText={setEditDisplayName}
                  placeholder="Display Name"
                  placeholderTextColor={colors.text.muted}
                  maxLength={100}
                  className="text-[14px] text-[#111827] py-0"
                />
              </View>
            </View>

            <View>
              <Text className="text-[12px] font-semibold text-[#6B7280] mb-1.5">
                Bio
              </Text>
              <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl min-h-[84px] px-3 py-2">
                <TextInput
                  value={editBio}
                  onChangeText={setEditBio}
                  placeholder="Tell people about yourself..."
                  placeholderTextColor={colors.text.muted}
                  multiline
                  textAlignVertical="top"
                  maxLength={500}
                  className="text-[14px] text-[#111827] py-0 flex-1"
                />
              </View>
            </View>

            {editError ? (
              <Text className="text-[12px] text-[#EF4444]">{editError}</Text>
            ) : null}

            <Button
              type="primary"
              disabled={updateProfileMutation.isPending}
              loading={updateProfileMutation.isPending}
              onPress={() => updateProfileMutation.mutate()}
              style={{
                height: 48,
                borderRadius: 12,
                backgroundColor: colors.brand[700],
                borderColor: colors.brand[700],
              }}
            >
              <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                {updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Text>
            </Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}

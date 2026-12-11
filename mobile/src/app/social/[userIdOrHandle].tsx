import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Post, SdkError } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Image } from '../../components/ui/image';
import { Input, InputField } from '../../components/ui/input';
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
import { useAuth } from '../../components/auth/AuthContext';
import { platform, queryClient } from '../../lib/api';
import { colors, tw } from '../../lib/design';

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
    <Box className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Header */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center justify-between">
          <HStack className="items-center gap-2 flex-1">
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

            <VStack className="flex-1">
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
            </VStack>
          </HStack>

          {profile?.isSeller && profile.sellerId ? (
            <Pressable
              onPress={() =>
                router.push(`/commerce/sellers/${profile.sellerId}` as never)
              }
              className="bg-[#F6EBFE] px-3 py-1.5 rounded-full flex-row items-center gap-1"
            >
              <Ionicons
                name="storefront-outline"
                size={14}
                color={colors.brand[700]}
              />
              <Text className="text-[12px] font-semibold text-[#560591]">
                Shop
              </Text>
            </Pressable>
          ) : null}
        </HStack>
      </Box>

      {profileQuery.isLoading ? (
        <Box className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
        </Box>
      ) : !profile ? (
        <Box className="flex-1 items-center justify-center px-6">
          <Text className="text-[15px] font-semibold text-[#111827]">
            Profile not found
          </Text>
        </Box>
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
          {/* Header Banner & Avatar Card */}
          <Box className="bg-[#FFFFFF] border-b border-[#E5E7EB]">
            <Box className="w-full h-28 bg-[#F6EBFE]">
              {profile.headerUrl ? (
                <Image
                  source={{ uri: profile.headerUrl }}
                  alt="Header banner"
                  className="w-full h-full"
                  resizeMode="cover"
                />
              ) : null}
            </Box>

            <VStack className="px-4 pb-4">
              <HStack className="items-end justify-between -mt-8 mb-3">
                <Box className="rounded-full border-4 border-[#FFFFFF] bg-[#FFFFFF]">
                  <Avatar size="lg">
                    {profile.avatarUrl ? (
                      <AvatarImage source={{ uri: profile.avatarUrl }} />
                    ) : null}
                    <AvatarFallbackText>
                      {profile.displayName}
                    </AvatarFallbackText>
                  </Avatar>
                </Box>

                {/* Primary Profile Actions */}
                <HStack className="items-center gap-2">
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
                        <Ionicons
                          name="chatbubble-ellipses-outline"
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
                </HStack>
              </HStack>

              <HStack className="items-center gap-2">
                <Heading className="text-[20px] font-bold text-[#111827]">
                  {profile.displayName}
                </Heading>
                {profile.isSeller ? (
                  <Box className="bg-[#F6EBFE] px-2 py-0.5 rounded-full">
                    <Text className="text-[10px] font-bold text-[#7214B8]">
                      Verified Shop
                    </Text>
                  </Box>
                ) : null}
              </HStack>

              <HStack className="items-center gap-2 mt-0.5">
                <Text className="text-[13px] text-[#6B7280]">
                  @{profile.handle}
                </Text>
                {profile.isFollowedBy ? (
                  <Box className="bg-[#F5F6F8] px-2 py-0.5 rounded">
                    <Text className="text-[11px] font-medium text-[#6B7280]">
                      Follows you
                    </Text>
                  </Box>
                ) : null}
              </HStack>

              {profile.bio ? (
                <Text className="text-[14px] text-[#111827] leading-[20px] mt-2.5">
                  {profile.bio}
                </Text>
              ) : null}

              <HStack className="items-center gap-5 mt-3 pt-3 border-t border-[#F3F4F6]">
                <HStack className="items-baseline gap-1">
                  <Text className="text-[15px] font-bold text-[#111827]">
                    {profile.followingCount}
                  </Text>
                  <Text className="text-[12px] text-[#6B7280]">Following</Text>
                </HStack>

                <HStack className="items-baseline gap-1">
                  <Text className="text-[15px] font-bold text-[#111827]">
                    {profile.followersCount}
                  </Text>
                  <Text className="text-[12px] text-[#6B7280]">Followers</Text>
                </HStack>
              </HStack>
            </VStack>
          </Box>

          {/* User Posts List */}
          <Box className="mt-2">
            {postsQuery.isLoading ? (
              <Box className="py-10 items-center">
                <ActivityIndicator color={colors.brand[700]} />
              </Box>
            ) : posts.length === 0 ? (
              <Box className="bg-[#FFFFFF] py-12 px-4 items-center border-y border-[#E5E7EB]">
                <Text className="text-[13px] text-[#6B7280]">
                  No posts published yet.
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
                  onPressProduct={(sId, pId) =>
                    router.push(`/commerce/products/${sId}/${pId}` as never)
                  }
                />
              ))
            )}
          </Box>
        </ScrollView>
      )}

      {/* Edit Own Social Profile Actionsheet */}
      <Actionsheet isOpen={isEditOpen} onClose={() => setIsEditOpen(false)}>
        <ActionsheetBackdrop />
        <ActionsheetContent className="bg-[#FFFFFF] px-4 pb-6 pt-2 rounded-t-3xl">
          <ActionsheetDragIndicatorWrapper>
            <ActionsheetDragIndicator className="bg-[#E5E7EB]" />
          </ActionsheetDragIndicatorWrapper>

          <VStack className="w-full mt-2 mb-4" space="sm">
            <Heading className="text-[18px] font-bold text-[#111827]">
              Edit Profile
            </Heading>

            <Text className="text-[12px] font-semibold text-[#6B7280]">
              Display Name
            </Text>
            <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
              <InputField
                value={editDisplayName}
                onChangeText={setEditDisplayName}
                placeholder="Display Name"
                maxLength={100}
              />
            </Input>

            <Text className="text-[12px] font-semibold text-[#6B7280]">
              Bio
            </Text>
            <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-20 px-3 py-2">
              <InputField
                value={editBio}
                onChangeText={setEditBio}
                placeholder="Tell people about yourself..."
                multiline
                maxLength={500}
              />
            </Input>

            {editError ? (
              <Text className="text-[12px] text-[#EF4444]">{editError}</Text>
            ) : null}

            <Button
              onPress={() => updateProfileMutation.mutate()}
              isDisabled={updateProfileMutation.isPending}
              className={`${tw.button.primary} mt-2`}
            >
              {updateProfileMutation.isPending ? (
                <ActivityIndicator color={colors.text.inverse} />
              ) : (
                <ButtonText className={tw.button.primaryText}>
                  Save Changes
                </ButtonText>
              )}
            </Button>
          </VStack>
        </ActionsheetContent>
      </Actionsheet>
    </Box>
  );
}

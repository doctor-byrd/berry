import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button, Flex, Icon } from '@ant-design/react-native';
import type { IconNames } from '@ant-design/react-native/lib/icon';
import { TopHeader } from '../../components/navigation/TopHeader';
import { useAuth } from '../../components/auth/AuthContext';
import { platform } from '../../lib/api';
import { colors, spacing } from '../../lib/design';

interface MenuRowItem {
  id: string;
  label: string;
  subtitle?: string;
  icon: IconNames;
  route: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut, refreshSession } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const socialProfileQuery = useQuery({
    queryKey: ['social', 'profile', 'me'],
    queryFn: () => platform.social.getMyProfile(),
  });

  const deletionMutation = useMutation({
    mutationFn: () => platform.identity.requestDeletion(),
    onSuccess: async (res) => {
      Alert.alert(
        'Deletion Scheduled',
        `Your account is scheduled for deletion after ${new Date(
          res.graceEndsAt,
        ).toLocaleDateString()}.`,
      );
      await refreshSession();
    },
  });

  const handleRefresh = useCallback(() => {
    void Promise.all([socialProfileQuery.refetch(), refreshSession()]);
  }, [socialProfileQuery, refreshSession]);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      'Delete Account?',
      'Your account will enter a 30-day grace period before permanent deletion.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Schedule Deletion',
          style: 'destructive',
          onPress: () => deletionMutation.mutate(),
        },
      ],
    );
  };

  const social = socialProfileQuery.data;
  const displayName =
    social?.displayName ?? user?.displayName ?? user?.email ?? 'Berry Member';
  const kycTier = user?.kycTier ?? 0;

  const accountRows: MenuRowItem[] = [
    {
      id: 'wallet',
      label: 'Wallet & Transfers',
      subtitle: 'Balances, QR pay, and on-chain deposits',
      icon: 'wallet',
      route: '/wallet',
    },
    {
      id: 'orders',
      label: 'My Orders',
      subtitle: 'Track purchases and returns',
      icon: 'file-text',
      route: '/commerce/orders',
    },
    {
      id: 'bookmarks',
      label: 'Saved Posts',
      subtitle: 'Bookmarked posts and shoppable items',
      icon: 'book',
      route: '/social/bookmarks',
    },
  ];

  const creatorRows: MenuRowItem[] = [
    {
      id: 'seller',
      label: social?.isSeller ? 'Seller Dashboard' : 'Become a Seller',
      subtitle: social?.isSeller
        ? 'Manage products, orders, and payouts'
        : 'Launch your storefront on Berry',
      icon: 'shop',
      route: social?.isSeller ? '/commerce/seller' : '/commerce/seller/onboard',
    },
    {
      id: 'dev-miniapps',
      label: 'Mini App Developer Portal',
      subtitle: 'Manage published Mini Apps & versions',
      icon: 'code',
      route: '/miniapps/developer',
    },
  ];

  return (
    <View className="flex-1 bg-[#F5F6F8]">
      <TopHeader
        title="Profile"
        actions={[
          {
            icon: 'qrcode',
            accessibilityLabel: 'My Receive QR',
            onPress: () => router.push('/wallet/receive' as never),
          },
        ]}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={socialProfileQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {/* Identity + Social Summary Card */}
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
            <Flex align="center" className="gap-3.5">
              <View className="w-16 h-16 rounded-full bg-[#F6EBFE] items-center justify-center overflow-hidden">
                {social?.avatarUrl ? (
                  <Image
                    source={{ uri: social.avatarUrl }}
                    accessibilityLabel={displayName}
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                ) : (
                  <Text className="text-[20px] font-bold text-[#7214B8]">
                    {getInitials(displayName)}
                  </Text>
                )}
              </View>

              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-[18px] font-bold text-[#111827]"
                >
                  {displayName}
                </Text>

                <Text className="text-[13px] text-[#6B7280] mt-0.5">
                  {social?.handle ? `@${social.handle}` : user?.email}
                </Text>

                <Flex align="center" className="gap-2 mt-2">
                  <View
                    className={`px-2 py-0.5 rounded-full ${
                      kycTier > 0 ? 'bg-[#ECFDF5]' : 'bg-[#F5F6F8]'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        kycTier > 0 ? 'text-[#10B981]' : 'text-[#6B7280]'
                      }`}
                    >
                      KYC Tier {kycTier}
                    </Text>
                  </View>

                  {social?.isSeller ? (
                    <View className="bg-[#F6EBFE] px-2 py-0.5 rounded-full">
                      <Text className="text-[11px] font-bold text-[#7214B8]">
                        Verified Seller
                      </Text>
                    </View>
                  ) : null}
                </Flex>
              </View>
            </Flex>
            {/* Social Counters */}
            <Flex
              justify="around"
              className="border-t border-[#F3F4F6] mt-4 pt-3"
            >
              <View className="items-center">
                <Text className="text-[16px] font-bold text-[#111827]">
                  {social?.postsCount ?? 0}
                </Text>
                <Text className="text-[11px] text-[#6B7280]">Posts</Text>
              </View>

              <View className="items-center">
                <Text className="text-[16px] font-bold text-[#111827]">
                  {social?.followersCount ?? 0}
                </Text>
                <Text className="text-[11px] text-[#6B7280]">Followers</Text>
              </View>

              <View className="items-center">
                <Text className="text-[16px] font-bold text-[#111827]">
                  {social?.followingCount ?? 0}
                </Text>
                <Text className="text-[11px] text-[#6B7280]">Following</Text>
              </View>
            </Flex>
          </View>

          {/* Account & Activity Section */}
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden">
            {accountRows.map((row, idx) => {
              const isLast = idx === accountRows.length - 1;
              return (
                <Pressable
                  key={row.id}
                  onPress={() => router.push(row.route as never)}
                  style={{ minHeight: spacing.rowHeight.compact }}
                  className={`px-4 py-3 flex-row items-center justify-between active:bg-[#F5F6F8] ${
                    isLast ? '' : 'border-b border-[#E5E7EB]'
                  }`}
                >
                  <Flex align="center" className="gap-3 flex-1 mr-2">
                    <View className="w-9 h-9 rounded-xl bg-[#F6EBFE] items-center justify-center">
                      <Icon
                        name={row.icon}
                        size={19}
                        color={colors.brand[700]}
                      />
                    </View>
                    <View className="flex-1">
                      <Text className="text-[15px] font-semibold text-[#111827]">
                        {row.label}
                      </Text>
                      {row.subtitle ? (
                        <Text
                          numberOfLines={1}
                          className="text-[12px] text-[#6B7280]"
                        >
                          {row.subtitle}
                        </Text>
                      ) : null}
                    </View>
                  </Flex>

                  <Icon name="right" size={16} color={colors.text.muted} />
                </Pressable>
              );
            })}
          </View>

          {/* Merchant & Developer Section */}
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden">
            {creatorRows.map((row, idx) => {
              const isLast = idx === creatorRows.length - 1;
              return (
                <Pressable
                  key={row.id}
                  onPress={() => router.push(row.route as never)}
                  style={{ minHeight: spacing.rowHeight.compact }}
                  className={`px-4 py-3 flex-row items-center justify-between active:bg-[#F5F6F8] ${
                    isLast ? '' : 'border-b border-[#E5E7EB]'
                  }`}
                >
                  <Flex align="center" className="gap-3 flex-1 mr-2">
                    <View className="w-9 h-9 rounded-xl bg-[#F5F6F8] items-center justify-center">
                      <Icon
                        name={row.icon}
                        size={19}
                        color={colors.text.primary}
                      />
                    </View>
                    <View className="flex-1">
                      <Text className="text-[15px] font-semibold text-[#111827]">
                        {row.label}
                      </Text>
                      {row.subtitle ? (
                        <Text
                          numberOfLines={1}
                          className="text-[12px] text-[#6B7280]"
                        >
                          {row.subtitle}
                        </Text>
                      ) : null}
                    </View>
                  </Flex>

                  <Icon name="right" size={16} color={colors.text.muted} />
                </Pressable>
              );
            })}
          </View>

          {/* Sign Out & Account Deletion */}
          <View className="gap-2.5 mt-1">
            <Button
              disabled={isSigningOut}
              loading={isSigningOut}
              onPress={() => void handleSignOut()}
              style={{
                height: 44,
                borderRadius: 12,
                backgroundColor: colors.surface.primary,
                borderColor: colors.border.hairline,
              }}
            >
              <Text className="text-[14px] font-medium text-[#111827]">
                {isSigningOut ? 'Signing Out...' : 'Sign Out'}
              </Text>
            </Button>

            <Pressable
              onPress={confirmDeleteAccount}
              disabled={deletionMutation.isPending}
              className="py-2.5 items-center active:opacity-70"
            >
              <Text className="text-[13px] font-medium text-[#EF4444]">
                Delete Account
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Button, ButtonText } from '../../components/ui/button';
import {
  Avatar,
  AvatarFallbackText,
  AvatarImage,
} from '../../components/ui/avatar';
import { TopHeader } from '../../components/navigation/TopHeader';
import { useAuth } from '../../components/auth/AuthContext';
import { platform } from '../../lib/api';
import { colors, spacing, tw } from '../../lib/design';

interface MenuRowItem {
  id: string;
  label: string;
  subtitle?: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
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
      icon: 'wallet-outline',
      route: '/wallet',
    },
    {
      id: 'orders',
      label: 'My Orders',
      subtitle: 'Track purchases and returns',
      icon: 'receipt-outline',
      route: '/commerce/orders',
    },
    {
      id: 'bookmarks',
      label: 'Saved Posts',
      subtitle: 'Bookmarked posts and shoppable items',
      icon: 'bookmark-outline',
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
      icon: 'storefront-outline',
      route: social?.isSeller ? '/commerce/seller' : '/commerce/seller/onboard',
    },
    {
      id: 'dev-miniapps',
      label: 'Mini App Developer Portal',
      subtitle: 'Manage published Mini Apps & versions',
      icon: 'code-slash-outline',
      route: '/miniapps/developer',
    },
  ];

  return (
    <Box className="flex-1 bg-[#F5F6F8]">
      <TopHeader
        title="Profile"
        actions={[
          {
            icon: 'qr-code-outline',
            accessibilityLabel: 'My Receive QR',
            onPress: () => router.push('/wallet/receive' as never),
          },
        ]}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={socialProfileQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        {/* Identity + Social Summary Card */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
          <HStack className="items-center gap-3.5">
            <Avatar size="lg">
              {social?.avatarUrl ? (
                <AvatarImage source={{ uri: social.avatarUrl }} />
              ) : null}
              <AvatarFallbackText>{displayName}</AvatarFallbackText>
            </Avatar>

            <VStack className="flex-1">
              <Heading
                numberOfLines={1}
                className="text-[18px] font-bold text-[#111827]"
              >
                {displayName}
              </Heading>

              <Text className="text-[13px] text-[#6B7280] mt-0.5">
                {social?.handle ? `@${social.handle}` : user?.email}
              </Text>

              <HStack className="items-center gap-2 mt-2">
                <Box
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
                </Box>

                {social?.isSeller ? (
                  <Box className="bg-[#F6EBFE] px-2 py-0.5 rounded-full">
                    <Text className="text-[11px] font-bold text-[#7214B8]">
                      Verified Seller
                    </Text>
                  </Box>
                ) : null}
              </HStack>
            </VStack>
          </HStack>

          {/* Social Counters */}
          <HStack className="border-t border-[#F3F4F6] mt-4 pt-3 justify-around">
            <VStack className="items-center">
              <Text className="text-[16px] font-bold text-[#111827]">
                {social?.postsCount ?? 0}
              </Text>
              <Text className="text-[11px] text-[#6B7280]">Posts</Text>
            </VStack>

            <VStack className="items-center">
              <Text className="text-[16px] font-bold text-[#111827]">
                {social?.followersCount ?? 0}
              </Text>
              <Text className="text-[11px] text-[#6B7280]">Followers</Text>
            </VStack>

            <VStack className="items-center">
              <Text className="text-[16px] font-bold text-[#111827]">
                {social?.followingCount ?? 0}
              </Text>
              <Text className="text-[11px] text-[#6B7280]">Following</Text>
            </VStack>
          </HStack>
        </Box>

        {/* Account & Activity Section */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden">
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
                <HStack className="items-center gap-3 flex-1 mr-2">
                  <Box className="w-9 h-9 rounded-xl bg-[#F6EBFE] items-center justify-center">
                    <Ionicons
                      name={row.icon}
                      size={19}
                      color={colors.brand[700]}
                    />
                  </Box>
                  <VStack className="flex-1">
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
                  </VStack>
                </HStack>

                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.text.muted}
                />
              </Pressable>
            );
          })}
        </Box>

        {/* Merchant & Developer Section */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden">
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
                <HStack className="items-center gap-3 flex-1 mr-2">
                  <Box className="w-9 h-9 rounded-xl bg-[#F5F6F8] items-center justify-center">
                    <Ionicons
                      name={row.icon}
                      size={19}
                      color={colors.text.primary}
                    />
                  </Box>
                  <VStack className="flex-1">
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
                  </VStack>
                </HStack>

                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.text.muted}
                />
              </Pressable>
            );
          })}
        </Box>

        {/* Sign Out & Account Deletion */}
        <VStack className="gap-2.5 mt-1">
          <Button
            onPress={() => void handleSignOut()}
            isDisabled={isSigningOut}
            className={tw.button.ghost}
          >
            {isSigningOut ? (
              <ActivityIndicator color={colors.text.primary} />
            ) : (
              <ButtonText className={tw.button.ghostText}>Sign Out</ButtonText>
            )}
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
        </VStack>
      </ScrollView>
    </Box>
  );
}

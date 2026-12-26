import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../components/auth/AuthContext';
import {
  BoxButton,
  Card,
  IconButton,
  ListRow,
  Popup,
  Profile,
  TextButton,
  TopNavigation,
} from '../../components/ui';
import { platform } from '../../lib/api';
import { colors, platform_name } from '../../lib/design';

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
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [scheduledGraceDate, setScheduledGraceDate] = useState<string | null>(
    null,
  );

  const socialProfileQuery = useQuery({
    queryKey: ['social', 'profile', 'me'],
    queryFn: () => platform.social.getMyProfile(),
  });

  const deletionMutation = useMutation({
    mutationFn: () => platform.identity.requestDeletion(),
    onSuccess: async (res) => {
      setDeleteConfirmVisible(false);
      setScheduledGraceDate(new Date(res.graceEndsAt).toLocaleDateString());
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

  const social = socialProfileQuery.data;
  const displayName =
    social?.displayName ??
    user?.displayName ??
    user?.email ??
    `${platform_name} Member`;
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
        : `Launch your storefront on ${platform_name}`,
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
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="root"
        title="Profile"
        bordered
        rightSlot={
          <IconButton
            accessibilityLabel="My Receive QR"
            onPress={() => router.push('/wallet/receive' as never)}
            icon={
              <Ionicons
                name="qr-code-outline"
                size={22}
                color={colors.text.primary}
              />
            }
          />
        }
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
          <Card>
            <View className="flex-row items-center gap-3.5">
              <Profile
                name={displayName}
                uri={social?.avatarUrl}
                size="lg"
              />

              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-[18px] leading-[24px] font-bold text-text-primary"
                >
                  {displayName}
                </Text>

                <Text
                  numberOfLines={1}
                  className="mt-0.5 text-[13px] leading-[18px] text-text-secondary"
                >
                  {social?.handle ? `@${social.handle}` : user?.email}
                </Text>

                <View className="mt-2 flex-row flex-wrap items-center gap-2">
                  <View
                    className={`rounded-full px-2.5 py-0.5 ${
                      kycTier > 0
                        ? 'bg-status-success/10'
                        : 'bg-surface-secondary'
                    }`}
                  >
                    <Text
                      className={`text-[11px] leading-[14px] font-bold ${
                        kycTier > 0
                          ? 'text-status-success'
                          : 'text-text-secondary'
                      }`}
                    >
                      KYC Tier {kycTier}
                    </Text>
                  </View>

                  {social?.isSeller ? (
                    <View className="rounded-full bg-brand-50 px-2.5 py-0.5">
                      <Text className="text-[11px] leading-[14px] font-bold text-brand-700">
                        Verified Seller
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {/* Social Counters */}
            <View className="mt-4 flex-row items-center justify-around border-t border-border-hairline pt-3">
              <View className="items-center">
                <Text className="text-[16px] leading-[22px] font-bold text-text-primary">
                  {social?.postsCount ?? 0}
                </Text>
                <Text className="text-[11px] leading-[14px] text-text-secondary">
                  Posts
                </Text>
              </View>

              <View className="items-center">
                <Text className="text-[16px] leading-[22px] font-bold text-text-primary">
                  {social?.followersCount ?? 0}
                </Text>
                <Text className="text-[11px] leading-[14px] text-text-secondary">
                  Followers
                </Text>
              </View>

              <View className="items-center">
                <Text className="text-[16px] leading-[22px] font-bold text-text-primary">
                  {social?.followingCount ?? 0}
                </Text>
                <Text className="text-[11px] leading-[14px] text-text-secondary">
                  Following
                </Text>
              </View>
            </View>
          </Card>

          {/* Account & Activity Section */}
          <Card bodyClassName="p-0">
            {accountRows.map((row, idx) => (
              <ListRow
                key={row.id}
                variant="compact"
                title={row.label}
                subtitle={row.subtitle}
                showChevron
                showDivider={idx < accountRows.length - 1}
                onPress={() => router.push(row.route as never)}
                leading={
                  <View className="h-9 w-9 items-center justify-center rounded-lg bg-brand-50">
                    <Ionicons
                      name={row.icon}
                      size={19}
                      color={colors.brand[700]}
                    />
                  </View>
                }
              />
            ))}
          </Card>

          {/* Merchant & Developer Section */}
          <Card bodyClassName="p-0">
            {creatorRows.map((row, idx) => (
              <ListRow
                key={row.id}
                variant="compact"
                title={row.label}
                subtitle={row.subtitle}
                showChevron
                showDivider={idx < creatorRows.length - 1}
                onPress={() => router.push(row.route as never)}
                leading={
                  <View className="h-9 w-9 items-center justify-center rounded-lg bg-surface-secondary">
                    <Ionicons
                      name={row.icon}
                      size={19}
                      color={colors.text.primary}
                    />
                  </View>
                }
              />
            ))}
          </Card>

          {/* Sign Out & Account Deletion */}
          <View className="mt-1 gap-2">
            <BoxButton
              label={isSigningOut ? 'Signing Out...' : 'Sign Out'}
              variant="outline"
              size="md"
              fullWidth
              loading={isSigningOut}
              disabled={isSigningOut}
              onPress={() => void handleSignOut()}
            />

            <TextButton
              label="Delete Account"
              variant="destructive"
              disabled={deletionMutation.isPending}
              onPress={() => setDeleteConfirmVisible(true)}
              className="self-center"
            />
          </View>
        </View>
      </ScrollView>

      {/* Destructive Account Deletion Confirmation Popup */}
      <Popup
        visible={deleteConfirmVisible}
        title="Delete Account?"
        description="Your account will enter a 30-day grace period before permanent deletion."
        icon={
          <View className="h-12 w-12 items-center justify-center rounded-full bg-status-danger/10">
            <Ionicons
              name="warning-outline"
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
          label: 'Schedule Deletion',
          variant: 'destructive',
          loading: deletionMutation.isPending,
          onPress: () => deletionMutation.mutate(),
        }}
        onDismiss={() => setDeleteConfirmVisible(false)}
      />

      {/* Deletion Scheduled Informational Popup */}
      <Popup
        visible={Boolean(scheduledGraceDate)}
        title="Deletion Scheduled"
        description={
          scheduledGraceDate
            ? `Your account is scheduled for deletion after ${scheduledGraceDate}.`
            : undefined
        }
        primaryAction={{
          label: 'OK',
          variant: 'primary',
          onPress: () => setScheduledGraceDate(null),
        }}
        onDismiss={() => setScheduledGraceDate(null)}
      />
    </View>
  );
}

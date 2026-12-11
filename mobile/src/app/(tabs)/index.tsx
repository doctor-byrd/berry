import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import {
  CurrencyBalance,
  MiniAppSummary,
  Post,
} from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import {
  Avatar,
  AvatarFallbackText,
  AvatarImage,
} from '../../components/ui/avatar';
import { TopHeader } from '../../components/navigation/TopHeader';
import { useAuth } from '../../components/auth/AuthContext';
import { platform } from '../../lib/api';
import { colors } from '../../lib/design';

/**
 * Formats an integer minor-unit string (e.g. "25000000", decimals=6) into "25.00".
 */
function formatMinorAmount(minorStr: string, decimals: number): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;

  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  const formattedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return `${formattedWhole}.${fraction}`;
}

interface CoreShortcut {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
}

const CORE_SHORTCUTS: CoreShortcut[] = [
  { id: 'wallet', label: 'Wallet', icon: 'wallet', route: '/wallet' },
  { id: 'shop', label: 'Shop', icon: 'bag-handle', route: '/commerce' },
  { id: 'social', label: 'Social', icon: 'sparkles', route: '/social' },
  { id: 'more', label: 'Mini Apps', icon: 'apps', route: '/(tabs)/services' },
];

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const walletQuery = useQuery({
    queryKey: ['finance', 'wallet'],
    queryFn: () => platform.finance.getWallet(),
  });

  const miniAppsQuery = useQuery({
    queryKey: ['miniapps', 'featured'],
    queryFn: () => platform.miniapps.listMiniApps({ limit: 8 }),
  });

  const feedQuery = useQuery({
    queryKey: ['social', 'feed', 'home', 'preview'],
    queryFn: () => platform.social.getFeed({ feed: 'home', limit: 5 }),
  });

  const isRefreshing =
    walletQuery.isRefetching ||
    miniAppsQuery.isRefetching ||
    feedQuery.isRefetching;

  const handleRefresh = useCallback(() => {
    void Promise.all([
      walletQuery.refetch(),
      miniAppsQuery.refetch(),
      feedQuery.refetch(),
    ]);
  }, [walletQuery, miniAppsQuery, feedQuery]);

  const primaryBalance: CurrencyBalance | undefined =
    walletQuery.data?.balances[0];
  const featuredApps: MiniAppSummary[] =
    miniAppsQuery.data?.items.slice(0, 4) ?? [];
  const recentPosts: Post[] = feedQuery.data?.items ?? [];

  return (
    <Box className="flex-1 bg-[#F5F6F8]">
      <TopHeader
        title="Home"
        searchPlaceholder="Search Mini Apps, shops, or friends..."
        onSearchPress={() => router.push('/(tabs)/services')}
        actions={[
          {
            icon: 'qr-code-outline',
            accessibilityLabel: 'Scan QR Code',
            onPress: () => router.push('/wallet/scan' as never),
          },
          {
            icon: 'person-add-outline',
            accessibilityLabel: 'Add Friends',
            onPress: () => router.push('/social' as never),
          },
        ]}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 28 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        {/* User Greeting & Wallet Balance Card */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
          <HStack className="items-center justify-between mb-3">
            <VStack>
              <Text className="text-[12px] font-medium text-[#6B7280]">
                {user?.displayName ? `Hi, ${user.displayName}` : 'Berry Wallet'}
              </Text>
              {walletQuery.isLoading ? (
                <ActivityIndicator
                  size="small"
                  color={colors.brand[700]}
                  style={{ marginTop: 6, alignSelf: 'flex-start' }}
                />
              ) : (
                <HStack className="items-baseline gap-1.5 mt-0.5">
                  <Heading className="text-[24px] font-bold text-[#111827]">
                    {primaryBalance
                      ? formatMinorAmount(
                          primaryBalance.available,
                          primaryBalance.decimals,
                        )
                      : '0.00'}
                  </Heading>
                  <Text className="text-[13px] font-semibold text-[#7214B8]">
                    {primaryBalance?.currency ?? 'USDC'}
                  </Text>
                </HStack>
              )}
            </VStack>

            <Pressable
              onPress={() => router.push('/wallet' as never)}
              className="bg-[#F6EBFE] active:bg-[#D49EFC]/40 px-3 py-1.5 rounded-full"
            >
              <Text className="text-[12px] font-semibold text-[#560591]">
                Details
              </Text>
            </Pressable>
          </HStack>

          {/* Wallet Quick Actions Row */}
          <HStack className="border-t border-[#F3F4F6] pt-3 justify-between">
            {[
              {
                label: 'Send',
                icon: 'paper-plane-outline' as const,
                path: '/wallet/transfer',
              },
              {
                label: 'Scan',
                icon: 'scan-outline' as const,
                path: '/wallet/scan',
              },
              {
                label: 'Receive',
                icon: 'qr-code-outline' as const,
                path: '/wallet/receive',
              },
              {
                label: 'History',
                icon: 'receipt-outline' as const,
                path: '/wallet',
              },
            ].map((action) => (
              <Pressable
                key={action.label}
                onPress={() => router.push(action.path as never)}
                className="flex-1 items-center py-1 active:opacity-70"
              >
                <Box className="w-9 h-9 rounded-xl bg-[#F5F6F8] items-center justify-center mb-1">
                  <Ionicons
                    name={action.icon}
                    size={18}
                    color={colors.brand[700]}
                  />
                </Box>
                <Text className="text-[11px] font-medium text-[#111827]">
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </HStack>
        </Box>

        {/* Core Services & Mini App 4-Column Squircle Grid */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4 pb-1">
          <HStack className="items-center justify-between mb-3">
            <Heading className="text-[16px] font-bold text-[#111827]">
              Services
            </Heading>
            <Pressable onPress={() => router.push('/(tabs)/services')}>
              <Text className="text-[12px] font-semibold text-[#7214B8]">
                See All
              </Text>
            </Pressable>
          </HStack>

          <HStack className="flex-wrap">
            {CORE_SHORTCUTS.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => router.push(item.route as never)}
                className="w-1/4 items-center mb-4 active:opacity-75"
              >
                <Box className="w-12 h-12 rounded-2xl bg-[#F6EBFE] items-center justify-center">
                  <Ionicons
                    name={item.icon}
                    size={24}
                    color={colors.brand[700]}
                  />
                </Box>
                <Text
                  numberOfLines={1}
                  className="text-[12px] font-medium text-[#111827] text-center mt-1.5 px-1"
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}

            {featuredApps.map((app) => (
              <Pressable
                key={app.id}
                onPress={() => router.push(`/miniapps/${app.id}` as never)}
                className="w-1/4 items-center mb-4 active:opacity-75"
              >
                <Box className="w-12 h-12 rounded-2xl bg-[#F5F6F8] border border-[#E5E7EB] items-center justify-center">
                  <Text className="text-[16px] font-bold text-[#7214B8]">
                    {app.name.slice(0, 2).toUpperCase()}
                  </Text>
                </Box>
                <Text
                  numberOfLines={1}
                  className="text-[12px] font-medium text-[#111827] text-center mt-1.5 px-1"
                >
                  {app.name}
                </Text>
              </Pressable>
            ))}
          </HStack>
        </Box>

        {/* Social & Shoppable Highlights */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden">
          <HStack className="px-4 py-3.5 items-center justify-between border-b border-[#E5E7EB]">
            <Heading className="text-[16px] font-bold text-[#111827]">
              For You
            </Heading>
            <Pressable onPress={() => router.push('/social' as never)}>
              <Text className="text-[12px] font-semibold text-[#7214B8]">
                Open Feed
              </Text>
            </Pressable>
          </HStack>

          {feedQuery.isLoading ? (
            <Box className="py-8 items-center justify-center">
              <ActivityIndicator color={colors.brand[700]} />
            </Box>
          ) : recentPosts.length === 0 ? (
            <Box className="py-8 px-4 items-center">
              <Text className="text-[13px] text-[#6B7280] text-center">
                No updates in your feed yet. Follow creators or shops to see
                posts here.
              </Text>
            </Box>
          ) : (
            recentPosts.map((post, idx) => {
              const isLast = idx === recentPosts.length - 1;
              return (
                <Box
                  key={post.id}
                  className={`px-4 py-3.5 ${
                    isLast ? '' : 'border-b border-[#E5E7EB]'
                  }`}
                >
                  <HStack className="items-center gap-2.5 mb-2">
                    <Avatar size="sm">
                      {post.author.avatarUrl ? (
                        <AvatarImage source={{ uri: post.author.avatarUrl }} />
                      ) : null}
                      <AvatarFallbackText>
                        {post.author.displayName}
                      </AvatarFallbackText>
                    </Avatar>

                    <VStack className="flex-1">
                      <HStack className="items-center gap-1.5">
                        <Text
                          numberOfLines={1}
                          className="text-[14px] font-semibold text-[#111827]"
                        >
                          {post.author.displayName}
                        </Text>
                        {post.author.isSeller ? (
                          <Box className="bg-[#F6EBFE] px-1.5 py-0.5 rounded">
                            <Text className="text-[10px] font-bold text-[#7214B8]">
                              Shop
                            </Text>
                          </Box>
                        ) : null}
                      </HStack>
                      <Text className="text-[11px] text-[#9CA3AF]">
                        @{post.author.handle}
                      </Text>
                    </VStack>
                  </HStack>

                  <Text className="text-[14px] text-[#111827] leading-[20px]">
                    {post.content}
                  </Text>

                  {post.taggedProduct ? (
                    <Pressable
                      onPress={() =>
                        router.push(
                          `/commerce/products/${post.taggedProduct?.sellerId}/${post.taggedProduct?.productId}` as never,
                        )
                      }
                      className="mt-2.5 bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl p-2.5 flex-row items-center justify-between active:opacity-80"
                    >
                      <VStack className="flex-1 mr-2">
                        <Text
                          numberOfLines={1}
                          className="text-[13px] font-semibold text-[#111827]"
                        >
                          {post.taggedProduct.productName}
                        </Text>
                        <Text className="text-[12px] font-bold text-[#7214B8] mt-0.5">
                          {formatMinorAmount(
                            post.taggedProduct.priceMinor,
                            6,
                          )}{' '}
                          {post.taggedProduct.currency}
                        </Text>
                      </VStack>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.text.secondary}
                      />
                    </Pressable>
                  ) : null}
                </Box>
              );
            })
          )}
        </Box>
      </ScrollView>
    </Box>
  );
}

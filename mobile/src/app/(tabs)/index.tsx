import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Flex, Icon } from '@ant-design/react-native';
import type { IconNames } from '@ant-design/react-native/lib/icon';
import { TopHeader } from '../../components/navigation/TopHeader';
import { PostCard } from '../../components/social/PostCard';
import { useAuth } from '../../components/auth/AuthContext';
import { platform } from '../../lib/api';
import { colors, platform_name } from '../../lib/design';

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

interface CoreShortcut {
  id: string;
  label: string;
  icon: IconNames;
  route: string;
}

const CORE_SHORTCUTS: CoreShortcut[] = [
  { id: 'wallet', label: 'Wallet', icon: 'wallet', route: '/wallet' },
  { id: 'scan', label: 'Scan & Pay', icon: 'scan', route: '/wallet/scan' },
  { id: 'shop', label: 'Shop', icon: 'shopping', route: '/commerce' },
  { id: 'social', label: 'Social', icon: 'compass', route: '/social' },
];

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');

  const walletQuery = useQuery({
    queryKey: ['finance', 'wallet'],
    queryFn: () => platform.finance.getWallet(),
  });

  const miniAppsQuery = useQuery({
    queryKey: ['miniapps', 'home-featured'],
    queryFn: () => platform.miniapps.listMiniApps({ limit: 4 }),
  });

  const feedQuery = useQuery({
    queryKey: ['social', 'feed', 'home'],
    queryFn: () => platform.social.getFeed({ feed: 'home', limit: 15 }),
  });

  const primaryBalance = walletQuery.data?.balances[0];
  const featuredApps = miniAppsQuery.data?.items ?? [];

  const visiblePosts = useMemo(() => {
    const items = feedQuery.data?.items ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (p) =>
        p.content.toLowerCase().includes(q) ||
        p.author.displayName.toLowerCase().includes(q) ||
        p.author.handle.toLowerCase().includes(q),
    );
  }, [feedQuery.data?.items, searchQuery]);

  const isRefreshing =
    walletQuery.isRefetching ||
    miniAppsQuery.isRefetching ||
    feedQuery.isRefetching;

  const handleRefresh = () => {
    void walletQuery.refetch();
    void miniAppsQuery.refetch();
    void feedQuery.refetch();
  };

  return (
    <View className="flex-1 bg-[#F5F6F8]">
      <TopHeader
        title={platform_name}
        actions={[
          {
            icon: 'scan',
            accessibilityLabel: 'Scan QR Code',
            onPress: () => router.push('/wallet/scan'),
          },
          {
            icon: 'user-add',
            accessibilityLabel: 'Add Contact or Search People',
            onPress: () => router.push('/social'),
          },
        ]}
        searchValue={searchQuery}
        searchPlaceholder="Search posts, people & Mini Apps"
        onSearchChange={setSearchQuery}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 28 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center">
          {/* Compact Balance & Quick Pay Card */}
          <View className="mx-4 mt-3 bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
            <Flex justify="between" align="center">
              <View>
                <Text className="text-[12px] font-medium text-[#6B7280]">
                  {user?.displayName
                    ? `${user.displayName}'s Wallet`
                    : 'Available Balance'}
                </Text>
                <Flex align="baseline" className="gap-1.5 mt-0.5">
                  <Text className="text-[24px] font-bold text-[#111827] tracking-[-0.5px]">
                    {primaryBalance
                      ? formatMinor(
                          primaryBalance.available,
                          primaryBalance.decimals,
                        )
                      : '0.00'}
                  </Text>
                  <Text className="text-[13px] font-semibold text-[#7214B8]">
                    {primaryBalance?.currency ?? 'USDC'}
                  </Text>
                </Flex>
              </View>

              <Flex align="center" className="gap-2">
                <Pressable
                  onPress={() => router.push('/wallet/transfer')}
                  className="bg-[#7214B8] active:bg-[#560591] px-3.5 py-2 rounded-xl flex-row items-center gap-1"
                >
                  <Icon
                    name="send"
                    size={14}
                    color={colors.text.inverse}
                  />
                  <Text className="text-[12px] font-semibold text-[#FFFFFF]">
                    Send
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => router.push('/wallet/receive')}
                  className="bg-[#F6EBFE] active:bg-[#D49EFC]/40 px-3.5 py-2 rounded-xl flex-row items-center gap-1"
                >
                  <Icon
                    name="qrcode"
                    size={14}
                    color={colors.brand[900]}
                  />
                  <Text className="text-[12px] font-semibold text-[#560591]">
                    Receive
                  </Text>
                </Pressable>
              </Flex>
            </Flex>
          </View>

          {/* 4-Column Services & Mini Apps Launcher Card */}
          <View className="mx-4 mt-3 bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
            <Flex justify="between" align="center" className="mb-3">
              <Text className="text-[16px] font-bold text-[#111827]">
                Services
              </Text>
              <Pressable
                onPress={() => router.push('/(tabs)/services')}
                className="flex-row items-center gap-0.5 py-0.5 active:opacity-70"
              >
                <Text className="text-[12px] font-semibold text-[#7214B8]">
                  See All
                </Text>
                <Icon name="right" size={12} color={colors.brand[700]} />
              </Pressable>
            </Flex>

            <Flex wrap="wrap" align="start">
              {CORE_SHORTCUTS.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => router.push(item.route as never)}
                  style={{ width: '25%' }}
                  className="items-center mb-3 active:opacity-75"
                >
                  <View className="w-12 h-12 rounded-2xl bg-[#F6EBFE] items-center justify-center">
                    <Icon
                      name={item.icon}
                      size={22}
                      color={colors.brand[700]}
                    />
                  </View>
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
                  onPress={() => router.push(`/miniapps/${app.id}`)}
                  style={{ width: '25%' }}
                  className="items-center mb-1 active:opacity-75"
                >
                  <View className="w-12 h-12 rounded-2xl bg-[#F5F6F8] border border-[#E5E7EB] items-center justify-center overflow-hidden">
                    {app.iconUrl ? (
                      <Image
                        source={{ uri: app.iconUrl }}
                        accessibilityLabel={app.name}
                        className="w-12 h-12"
                        resizeMode="cover"
                      />
                    ) : (
                      <Text className="text-[16px] font-bold text-[#7214B8]">
                        {app.name.slice(0, 2).toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <Text
                    numberOfLines={1}
                    className="text-[12px] font-medium text-[#111827] text-center mt-1.5 px-1"
                  >
                    {app.name}
                  </Text>
                </Pressable>
              ))}
            </Flex>
          </View>

          {/* Home Feed Section */}
          <View className="mt-3 bg-[#FFFFFF] border-t border-[#E5E7EB]">
            <Flex
              justify="between"
              align="center"
              className="px-4 py-3 border-b border-[#E5E7EB]"
            >
              <Text className="text-[16px] font-bold text-[#111827]">
                Feed
              </Text>
              <Pressable
                onPress={() => router.push('/social')}
                className="flex-row items-center gap-1 bg-[#F6EBFE] px-3 py-1 rounded-full active:opacity-75"
              >
                <Icon name="plus" size={13} color={colors.brand[700]} />
                <Text className="text-[12px] font-semibold text-[#7214B8]">
                  New Post
                </Text>
              </Pressable>
            </Flex>

            {feedQuery.isLoading ? (
              <View className="py-10 items-center justify-center">
                <ActivityIndicator color={colors.brand[700]} />
              </View>
            ) : visiblePosts.length === 0 ? (
              <View className="py-10 px-6 items-center justify-center">
                <Icon name="compass" size={28} color={colors.text.muted} />
                <Text className="text-[14px] font-semibold text-[#111827] mt-2">
                  Your feed is quiet
                </Text>
                <Text className="text-[12px] text-[#6B7280] text-center mt-1">
                  Follow creators and shops or explore trending posts to fill your
                  home timeline.
                </Text>
                <Pressable
                  onPress={() => router.push('/social')}
                  className="mt-3 bg-[#7214B8] px-4 py-2 rounded-xl"
                >
                  <Text className="text-[13px] font-semibold text-[#FFFFFF]">
                    Explore Social
                  </Text>
                </Pressable>
              </View>
            ) : (
              visiblePosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  onPressPost={(p) => router.push(`/social/posts/${p.id}`)}
                  onPressAuthor={(idOrHandle) =>
                    router.push(`/social/${idOrHandle}`)
                  }
                  onPressHashtag={(tag) =>
                    router.push({ pathname: '/social', params: { tag } })
                  }
                  onPressProduct={(sellerId, productId) =>
                    router.push(`/commerce/products/${sellerId}/${productId}`)
                  }
                />
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

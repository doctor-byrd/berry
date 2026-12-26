import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Room, SocialProfile } from '@project/platform-sdk';
import { useAuth } from '../../components/auth/AuthContext';
import {
  Banner,
  BoxButton,
  Card,
  IconButton,
  ListHeader,
  ListRow,
  Profile,
  SearchBar,
  Spinner,
  TextButton,
  TopNavigation,
} from '../../components/ui';
import { resolveRoomDisplay } from '../../lib/xmpp-client';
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

interface DirectoryShortcut {
  id: string;
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
}

const DIRECTORY_LINKS: DirectoryShortcut[] = [
  {
    id: 'social-timeline',
    label: 'Social Timeline',
    subtitle: 'Latest posts, photos & updates from people you follow',
    icon: 'compass-outline',
    route: '/social',
  },
  {
    id: 'marketplace',
    label: 'Marketplace',
    subtitle: 'Shop trending items & official storefronts',
    icon: 'bag-handle-outline',
    route: '/commerce',
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const currentUserId = user?.id ?? '';

  const [searchQuery, setSearchQuery] = useState('');
  const [showHomeBanner, setShowHomeBanner] = useState(true);
  const [groupsCollapsed, setGroupsCollapsed] = useState(false);
  const [friendsCollapsed, setFriendsCollapsed] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['social', 'profile', 'me'],
    queryFn: () => platform.social.getMyProfile(),
  });

  const walletQuery = useQuery({
    queryKey: ['finance', 'wallet'],
    queryFn: () => platform.finance.getWallet(),
  });

  const followingQuery = useQuery({
    queryKey: ['social', 'following', currentUserId],
    queryFn: () => platform.social.listFollowing(currentUserId, { limit: 30 }),
    enabled: Boolean(currentUserId),
  });

  const roomsQuery = useQuery({
    queryKey: ['comm', 'rooms'],
    queryFn: () => platform.comm.listRooms({ limit: 50 }),
  });

  const miniAppsQuery = useQuery({
    queryKey: ['miniapps', 'home-featured'],
    queryFn: () => platform.miniapps.listMiniApps({ limit: 8 }),
  });

  const openDmMutation = useMutation({
    mutationFn: (peerUserId: string) =>
      platform.comm.createOrGetDm({ peerUserId }),
    onSuccess: (room: Room) => {
      router.push(`/chats/${room.id}` as never);
    },
  });

  const primaryBalance = walletQuery.data?.balances[0];
  const displayName =
    profileQuery.data?.displayName ??
    user?.displayName ??
    user?.email ??
    `${platform_name} Member`;

  const q = searchQuery.trim().toLowerCase();

  const groupRooms = useMemo(() => {
    const items = roomsQuery.data?.items ?? [];
    const groups = items.filter((r) => r.kind === 'group');
    if (!q) return groups;
    return groups.filter((room) =>
      resolveRoomDisplay(room, currentUserId).title.toLowerCase().includes(q),
    );
  }, [roomsQuery.data?.items, currentUserId, q]);

  const friends: SocialProfile[] = useMemo(() => {
    const items = followingQuery.data?.items ?? [];
    if (!q) return items;
    return items.filter(
      (person) =>
        person.displayName.toLowerCase().includes(q) ||
        person.handle.toLowerCase().includes(q),
    );
  }, [followingQuery.data?.items, q]);

  const visibleApps = useMemo(() => {
    const items = miniAppsQuery.data?.items ?? [];
    if (!q) return items.slice(0, 8);
    return items.filter(
      (app) =>
        app.name.toLowerCase().includes(q) ||
        (app.tagline ?? '').toLowerCase().includes(q),
    );
  }, [miniAppsQuery.data?.items, q]);

  const isRefreshing =
    profileQuery.isRefetching ||
    walletQuery.isRefetching ||
    followingQuery.isRefetching ||
    roomsQuery.isRefetching ||
    miniAppsQuery.isRefetching;

  const handleRefresh = () => {
    void Promise.all([
      profileQuery.refetch(),
      walletQuery.refetch(),
      followingQuery.refetch(),
      roomsQuery.refetch(),
      miniAppsQuery.refetch(),
    ]);
  };
  return (
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="root"
        title={platform_name}
        rightSlot={
          <>
            <IconButton
              accessibilityLabel="Scan QR Code"
              onPress={() => router.push('/wallet/scan' as never)}
              icon={
                <Ionicons
                  name="scan-outline"
                  size={22}
                  color={colors.text.primary}
                />
              }
            />
            <IconButton
              accessibilityLabel="Add Friends"
              onPress={() => router.push('/social' as never)}
              icon={
                <Ionicons
                  name="person-add-outline"
                  size={22}
                  color={colors.text.primary}
                />
              }
            />
          </>
        }
      />

      <View className="bg-surface-primary border-b border-border-hairline px-4 pb-3">
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search friends, groups & Mini Apps"
          shape="pill"
        />
      </View>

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
          {/* LINE-style Personal Profile Strip */}
          <Pressable
            onPress={() => router.push('/(tabs)/profile' as never)}
            className="flex-row items-center justify-between bg-surface-primary border-b border-border-hairline px-4 py-3.5 active:bg-surface-tertiary"
          >
            <View className="flex-row items-center gap-3 flex-1">
              <Profile
                name={displayName}
                uri={profileQuery.data?.avatarUrl}
                size="md"
                online
              />
              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-[16px] leading-[22px] font-bold text-text-primary"
                >
                  {displayName}
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-[12px] leading-[16px] text-text-secondary"
                >
                  {profileQuery.data?.bio ||
                    (profileQuery.data?.handle
                      ? `@${profileQuery.data.handle}`
                      : 'Tap to view your profile & QR')}
                </Text>
              </View>
            </View>

            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.text.muted}
            />
          </Pressable>

          <View className="p-4 gap-3">
            {/* Compact Wallet Quick-Action Card */}
            <Card>
              <View className="flex-row items-center justify-between gap-3">
                <Pressable
                  onPress={() => router.push('/wallet' as never)}
                  className="flex-1 active:opacity-75"
                >
                  <Text className="text-[12px] leading-[16px] font-medium text-text-secondary">
                    Wallet Balance
                  </Text>
                  <View className="mt-0.5 flex-row items-baseline gap-1.5">
                    <Text className="text-[24px] leading-[30px] font-bold tracking-[-0.5px] text-text-primary">
                      {primaryBalance
                        ? formatMinor(
                            primaryBalance.available,
                            primaryBalance.decimals,
                          )
                        : '0.00'}
                    </Text>
                    <Text className="text-[13px] leading-[18px] font-semibold text-brand-700">
                      {primaryBalance?.currency ?? 'USDC'}
                    </Text>
                  </View>
                </Pressable>

                <View className="flex-row items-center gap-2">
                  <BoxButton
                    label="Send"
                    variant="primary"
                    size="sm"
                    leftIcon={
                      <Ionicons
                        name="paper-plane"
                        size={13}
                        color={colors.text.inverse}
                      />
                    }
                    onPress={() => router.push('/wallet/transfer' as never)}
                  />
                  <BoxButton
                    label="Receive"
                    variant="tinted"
                    size="sm"
                    leftIcon={
                      <Ionicons
                        name="qr-code-outline"
                        size={14}
                        color={colors.brand[700]}
                      />
                    }
                    onPress={() => router.push('/wallet/receive' as never)}
                  />
                </View>
              </View>
            </Card>

            {/* Promotional Banner */}
            {showHomeBanner && !q ? (
              <View className="overflow-hidden rounded-lg border border-brand-100">
                <Banner
                  tone="brand"
                  title="Explore Official Accounts & Creators"
                  description="Follow updates, live posts, and exclusive deals in your Social Timeline."
                  action={
                    <TextButton
                      label="Open Timeline"
                      variant="brand"
                      onPress={() => router.push('/social' as never)}
                      className="min-h-[28px] px-0"
                    />
                  }
                  onClose={() => setShowHomeBanner(false)}
                  className="border-b-0"
                />
              </View>
            ) : null}
            {/* Collapsible Groups Directory */}
            <Card bodyClassName="p-0">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: !groupsCollapsed }}
                onPress={() => setGroupsCollapsed((prev) => !prev)}
                className="flex-row items-center justify-between bg-surface-primary pr-4 active:bg-surface-secondary"
              >
                <ListHeader
                  title="Groups"
                  count={groupRooms.length}
                  variant="section"
                  className="flex-1 bg-transparent"
                />
                <Ionicons
                  name={groupsCollapsed ? 'chevron-down' : 'chevron-up'}
                  size={16}
                  color={colors.text.secondary}
                />
              </Pressable>

              {!groupsCollapsed ? (
                roomsQuery.isLoading ? (
                  <View className="py-6 items-center">
                    <Spinner size="sm" tone="brand" />
                  </View>
                ) : groupRooms.length === 0 ? (
                  <View className="border-t border-border-subtle px-4 py-4">
                    <Text className="text-[13px] leading-[18px] text-text-secondary">
                      {q
                        ? `No groups matching "${searchQuery.trim()}"`
                        : 'No group chats yet.'}
                    </Text>
                  </View>
                ) : (
                  groupRooms.map((room, idx) => {
                    const display = resolveRoomDisplay(room, currentUserId);
                    return (
                      <ListRow
                        key={room.id}
                        variant="compact"
                        title={display.title}
                        subtitle={`${room.members.length} members`}
                        showDivider={idx < groupRooms.length - 1}
                        onPress={() =>
                          router.push(`/chats/${room.id}` as never)
                        }
                        leading={
                          <Profile
                            name={display.title}
                            uri={display.avatarUrl}
                            size="sm"
                          />
                        }
                        trailing={
                          <Ionicons
                            name="chatbubble-outline"
                            size={18}
                            color={colors.brand[700]}
                          />
                        }
                      />
                    );
                  })
                )
              ) : null}
            </Card>

            {/* Collapsible Friends List */}
            <Card bodyClassName="p-0">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: !friendsCollapsed }}
                onPress={() => setFriendsCollapsed((prev) => !prev)}
                className="flex-row items-center justify-between bg-surface-primary pr-4 active:bg-surface-secondary"
              >
                <ListHeader
                  title="Friends"
                  count={friends.length}
                  variant="section"
                  className="flex-1 bg-transparent"
                />
                <Ionicons
                  name={friendsCollapsed ? 'chevron-down' : 'chevron-up'}
                  size={16}
                  color={colors.text.secondary}
                />
              </Pressable>

              {!friendsCollapsed ? (
                followingQuery.isLoading ? (
                  <View className="py-6 items-center">
                    <Spinner size="sm" tone="brand" />
                  </View>
                ) : friends.length === 0 ? (
                  <View className="flex-row items-center justify-between border-t border-border-subtle px-4 py-3.5">
                    <Text className="flex-1 text-[13px] leading-[18px] text-text-secondary">
                      {q
                        ? `No friends matching "${searchQuery.trim()}"`
                        : 'Follow people to add them to your Friends list.'}
                    </Text>
                    {!q ? (
                      <TextButton
                        label="Find People"
                        variant="brand"
                        onPress={() => router.push('/social' as never)}
                        className="min-h-[32px] px-1"
                      />
                    ) : null}
                  </View>
                ) : (
                  friends.map((person, idx) => (
                    <ListRow
                      key={person.userId}
                      variant="compact"
                      title={person.displayName}
                      subtitle={person.bio || `@${person.handle}`}
                      showDivider={idx < friends.length - 1}
                      onPress={() =>
                        router.push(`/social/${person.handle}` as never)
                      }
                      leading={
                        <Profile
                          name={person.displayName}
                          uri={person.avatarUrl}
                          size="sm"
                        />
                      }
                      trailing={
                        <IconButton
                          accessibilityLabel={`Message ${person.displayName}`}
                          disabled={openDmMutation.isPending}
                          onPress={() => openDmMutation.mutate(person.userId)}
                          icon={
                            <Ionicons
                              name="chatbubble-outline"
                              size={18}
                              color={colors.brand[700]}
                            />
                          }
                          className="min-h-[36px] min-w-[36px]"
                        />
                      }
                    />
                  ))
                )
              ) : null}
            </Card>

            {/* Explore Hubs (Social Timeline & Marketplace) */}
            {!q ? (
              <Card bodyClassName="p-0">
                {DIRECTORY_LINKS.map((item, idx) => (
                  <ListRow
                    key={item.id}
                    variant="compact"
                    title={item.label}
                    subtitle={item.subtitle}
                    showChevron
                    showDivider={idx < DIRECTORY_LINKS.length - 1}
                    onPress={() => router.push(item.route as never)}
                    leading={
                      <View className="h-10 w-10 items-center justify-center rounded-squircle bg-brand-50">
                        <Ionicons
                          name={item.icon}
                          size={20}
                          color={colors.brand[700]}
                        />
                      </View>
                    }
                  />
                ))}
              </Card>
            ) : null}

            {/* Pinned / Featured Mini Apps Grid */}
            <Card bodyClassName="p-4 pb-1">
              <View className="mb-3 flex-row items-center justify-between">
                <Text className="text-[16px] leading-[22px] font-bold text-text-primary">
                  Mini Apps
                </Text>
                <TextButton
                  label="See All"
                  variant="brand"
                  rightIcon={
                    <Ionicons
                      name="chevron-forward"
                      size={14}
                      color={colors.brand[700]}
                    />
                  }
                  onPress={() => router.push('/(tabs)/services' as never)}
                  className="min-h-[32px] px-1 -mr-1"
                />
              </View>

              <View className="flex-row flex-wrap items-start">
                {visibleApps.map((app) => (
                  <Pressable
                    key={app.id}
                    onPress={() => router.push(`/miniapps/${app.id}` as never)}
                    style={{ width: '25%' }}
                    className="mb-3 items-center active:opacity-75"
                  >
                    <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-squircle border border-border-hairline bg-surface-secondary">
                      {app.iconUrl ? (
                        <Image
                          source={{ uri: app.iconUrl }}
                          accessibilityLabel={app.name}
                          className="h-12 w-12"
                          resizeMode="cover"
                        />
                      ) : (
                        <Text className="text-[15px] font-bold text-brand-700">
                          {app.name.slice(0, 2).toUpperCase()}
                        </Text>
                      )}
                    </View>
                    <Text
                      numberOfLines={1}
                      className="mt-1.5 px-1 text-center text-[12px] leading-[15px] font-medium text-text-primary"
                    >
                      {app.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Card>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

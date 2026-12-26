import React, { useCallback, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { MiniAppSummary } from '@project/platform-sdk';
import {
  Banner,
  BoxButton,
  Card,
  Chip,
  ChipGroup,
  Empty,
  IconButton,
  ListRow,
  SearchBar,
  Spinner,
  TextButton,
  TopNavigation,
} from '../../components/ui';
import { platform } from '../../lib/api';
import { colors, platform_name } from '../../lib/design';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'utilities', label: 'Utilities' },
  { id: 'commerce', label: 'Shopping' },
  { id: 'finance', label: 'Finance' },
  { id: 'social', label: 'Social' },
  { id: 'entertainment', label: 'Games' },
] as const;

interface BuiltInService {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
}

const BUILT_IN_SERVICES: BuiltInService[] = [
  { id: 'wallet', label: 'Wallet', icon: 'wallet-outline', route: '/wallet' },
  { id: 'commerce', label: 'Marketplace', icon: 'bag-handle-outline', route: '/commerce' },
  { id: 'social', label: 'Social Feed', icon: 'compass-outline', route: '/social' },
  { id: 'miniapp-store', label: 'App Store', icon: 'apps-outline', route: '/miniapps' },
  { id: 'dev', label: 'Dev Portal', icon: 'code-slash-outline', route: '/miniapps/developer' },
];

export default function ServicesScreen() {
  const router = useRouter();
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showPromoBanner, setShowPromoBanner] = useState(true);

  const trimmedSearch = searchText.trim();

  const appsQuery = useQuery({
    queryKey: ['miniapps', 'catalog', selectedCategory, trimmedSearch],
    queryFn: () =>
      platform.miniapps.listMiniApps({
        category: selectedCategory === 'all' ? undefined : selectedCategory,
        search: trimmedSearch.length > 0 ? trimmedSearch : undefined,
        limit: 50,
      }),
  });

  const handleRefresh = useCallback(() => {
    void appsQuery.refetch();
  }, [appsQuery]);

  const apps: MiniAppSummary[] = useMemo(
    () => appsQuery.data?.items ?? [],
    [appsQuery.data],
  );

  return (
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="root"
        title="Services"
        rightSlot={
          <IconButton
            accessibilityLabel="Scan QR Code"
            onPress={() => router.push('/wallet/scan' as never)}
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

      <View className="bg-surface-primary border-b border-border-hairline px-4 pb-3">
        <SearchBar
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search Mini Apps..."
          shape="pill"
        />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 28 }}
        refreshControl={
          <RefreshControl
            refreshing={appsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        {/* LINE-style Featured Service Banner */}
        {showPromoBanner ? (
          <Banner
            tone="brand"
            title={`Instant Pay with ${platform_name} Wallet`}
            description="Scan any merchant QR code or split bills directly inside chat."
            image={
              <View className="h-10 w-10 items-center justify-center rounded-squircle bg-brand-700">
                <Ionicons
                  name="flash"
                  size={20}
                  color={colors.text.inverse}
                />
              </View>
            }
            action={
              <TextButton
                label="Open Wallet"
                variant="brand"
                onPress={() => router.push('/wallet' as never)}
                className="min-h-[28px] px-0"
              />
            }
            onClose={() => setShowPromoBanner(false)}
          />
        ) : null}

        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {/* Built-in Platform Services */}
          <Card bodyClassName="p-4 pb-1">
            <Text className="mb-3 text-[16px] leading-[22px] font-bold text-text-primary">
              {platform_name} Core
            </Text>

            <View className="flex-row flex-wrap items-start">
              {BUILT_IN_SERVICES.map((svc) => (
                <Pressable
                  key={svc.id}
                  onPress={() => router.push(svc.route as never)}
                  style={{ width: '25%' }}
                  className="mb-4 items-center active:opacity-75"
                >
                  <View className="h-12 w-12 items-center justify-center rounded-squircle bg-brand-50">
                    <Ionicons
                      name={svc.icon}
                      size={23}
                      color={colors.brand[700]}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    className="mt-1.5 px-1 text-center text-[12px] leading-[15px] font-medium text-text-primary"
                  >
                    {svc.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Card>
          {/* Mini App Directory */}
          <Card bodyClassName="p-0">
            <View className="border-b border-border-hairline pt-4 pb-3">
              <View className="mb-3 flex-row items-center justify-between px-4">
                <Text className="text-[16px] leading-[22px] font-bold text-text-primary">
                  Mini Apps
                </Text>
                <TextButton
                  label="Browse Store"
                  variant="brand"
                  onPress={() => router.push('/miniapps' as never)}
                  className="min-h-[32px] px-1 -mr-1"
                />
              </View>

              <ChipGroup layout="scroll">
                {CATEGORIES.map((cat) => (
                  <Chip
                    key={cat.id}
                    label={cat.label}
                    selected={selectedCategory === cat.id}
                    onPress={() => setSelectedCategory(cat.id)}
                  />
                ))}
              </ChipGroup>
            </View>

            {appsQuery.isLoading ? (
              <View className="py-10 items-center justify-center">
                <Spinner size="md" tone="brand" />
              </View>
            ) : apps.length === 0 ? (
              <Empty
                icon={
                  <Ionicons
                    name="apps-outline"
                    size={28}
                    color={colors.brand[700]}
                  />
                }
                title="No Mini Apps found"
                description={
                  trimmedSearch
                    ? `No results matched "${trimmedSearch}".`
                    : 'Published Mini Apps will appear here.'
                }
                actionLabel={selectedCategory !== 'all' ? 'Reset Filter' : undefined}
                actionVariant="tinted"
                onAction={
                  selectedCategory !== 'all'
                    ? () => setSelectedCategory('all')
                    : undefined
                }
              />
            ) : (
              apps.map((app, idx) => (
                <ListRow
                  key={app.id}
                  variant="compact"
                  title={app.name}
                  subtitle={
                    app.tagline ??
                    app.description ??
                    `${platform_name} Mini App`
                  }
                  showDivider={idx < apps.length - 1}
                  onPress={() => router.push(`/miniapps/${app.id}` as never)}
                  leading={
                    <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-squircle bg-brand-50 border border-border-hairline">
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
                  }
                  trailing={
                    <BoxButton
                      label="Open"
                      variant="tinted"
                      size="xs"
                      onPress={() => router.push(`/miniapps/${app.id}` as never)}
                      className="rounded-full px-3.5"
                    />
                  }
                />
              ))
            )}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}

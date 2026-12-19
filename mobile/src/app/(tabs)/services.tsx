import React, { useCallback, useMemo, useState } from 'react';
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
import { MiniAppSummary } from '@project/platform-sdk';
import { TopHeader } from '../../components/navigation/TopHeader';
import { platform } from '../../lib/api';
import { colors } from '../../lib/design';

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
  icon: IconNames;
  route: string;
}

const BUILT_IN_SERVICES: BuiltInService[] = [
  { id: 'wallet', label: 'Wallet', icon: 'wallet', route: '/wallet' },
  { id: 'commerce', label: 'Marketplace', icon: 'shopping', route: '/commerce' },
  { id: 'social', label: 'Social Feed', icon: 'compass', route: '/social' },
  { id: 'miniapp-store', label: 'App Store', icon: 'appstore', route: '/miniapps' },
  {
    id: 'dev',
    label: 'Dev Portal',
    icon: 'code',
    route: '/miniapps/developer',
  },
];

export default function ServicesScreen() {
  const router = useRouter();
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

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
    <View className="flex-1 bg-[#F5F6F8]">
      <TopHeader
        title="Services"
        searchValue={searchText}
        searchPlaceholder="Search Mini Apps..."
        onSearchChange={setSearchText}
        actions={[
          {
            icon: 'qrcode',
            accessibilityLabel: 'Scan QR Code',
            onPress: () => router.push('/wallet/scan' as never),
          },
        ]}
      />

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
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {/* Built-in Platform Services */}
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4 pb-1">
            <Text className="text-[16px] font-bold text-[#111827] mb-3">
              Berry Core
            </Text>
            <Flex wrap="wrap" align="start">
              {BUILT_IN_SERVICES.map((svc) => (
                <Pressable
                  key={svc.id}
                  onPress={() => router.push(svc.route as never)}
                  style={{ width: '25%' }}
                  className="items-center mb-4 active:opacity-75"
                >
                  <View className="w-12 h-12 rounded-2xl bg-[#F6EBFE] items-center justify-center">
                    <Icon
                      name={svc.icon}
                      size={24}
                      color={colors.brand[700]}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    className="text-[12px] font-medium text-[#111827] text-center mt-1.5 px-1"
                  >
                    {svc.label}
                  </Text>
                </Pressable>
              ))}
            </Flex>
          </View>

          {/* Mini App Directory */}
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden">
            <View className="px-4 pt-4 pb-3 border-b border-[#E5E7EB]">
              <Flex justify="between" align="center" className="mb-3">
                <Text className="text-[16px] font-bold text-[#111827]">
                  Mini Apps
                </Text>
                <Pressable onPress={() => router.push('/miniapps' as never)}>
                  <Text className="text-[12px] font-semibold text-[#7214B8]">
                    Browse Store
                  </Text>
                </Pressable>
              </Flex>

              {/* Horizontal Filter Chips (Design.md §5D) */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {CATEGORIES.map((cat) => {
                  const isActive = selectedCategory === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setSelectedCategory(cat.id)}
                      className={`rounded-full px-3.5 py-1.5 ${
                        isActive ? 'bg-[#7214B8]' : 'bg-[#F5F6F8]'
                      }`}
                    >
                      <Text
                        className={`text-[12px] ${
                          isActive
                            ? 'text-[#FFFFFF] font-semibold'
                            : 'text-[#6B7280] font-medium'
                        }`}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {appsQuery.isLoading ? (
              <View className="py-10 items-center justify-center">
                <ActivityIndicator color={colors.brand[700]} />
              </View>
            ) : apps.length === 0 ? (
              <View className="py-10 px-4 items-center">
                <Icon name="appstore" size={32} color={colors.text.muted} />
                <Text className="text-[14px] font-semibold text-[#111827] mt-2">
                  No Mini Apps found
                </Text>
                <Text className="text-[12px] text-[#6B7280] text-center mt-1">
                  {trimmedSearch
                    ? `No results matched "${trimmedSearch}".`
                    : 'Published Mini Apps will appear here.'}
                </Text>
              </View>
            ) : (
              apps.map((app, idx) => {
                const isLast = idx === apps.length - 1;
                return (
                  <Pressable
                    key={app.id}
                    onPress={() => router.push(`/miniapps/${app.id}` as never)}
                    className={`px-4 py-3.5 flex-row items-center justify-between active:bg-[#F5F6F8] ${
                      isLast ? '' : 'border-b border-[#E5E7EB]'
                    }`}
                  >
                    <Flex align="center" className="gap-3 flex-1 mr-3">
                      <View className="w-12 h-12 rounded-2xl bg-[#F6EBFE] items-center justify-center overflow-hidden">
                        {app.iconUrl ? (
                          <Image
                            source={{ uri: app.iconUrl }}
                            accessibilityLabel={app.name}
                            className="w-12 h-12"
                          />
                        ) : (
                          <Text className="text-[16px] font-bold text-[#7214B8]">
                            {app.name.slice(0, 2).toUpperCase()}
                          </Text>
                        )}
                      </View>

                      <View className="flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-[15px] font-semibold text-[#111827]"
                        >
                          {app.name}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className="text-[13px] text-[#6B7280] mt-0.5"
                        >
                          {app.tagline ?? app.description ?? 'Berry Mini App'}
                        </Text>
                      </View>
                    </Flex>

                    <View className="bg-[#F6EBFE] px-3.5 py-1.5 rounded-full">
                      <Text className="text-[12px] font-bold text-[#7214B8]">
                        Open
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

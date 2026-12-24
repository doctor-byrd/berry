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
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Flex, Icon, Modal } from '@ant-design/react-native';
import { MiniAppScope, MiniAppSummary } from '@project/miniapp-sdk';
import { platform, queryClient } from '../../lib/api';
import { colors, spacing, tw } from '../../lib/design';

const STORE_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'utilities', label: 'Utilities' },
  { id: 'commerce', label: 'Shopping' },
  { id: 'finance', label: 'Finance' },
  { id: 'social', label: 'Social' },
  { id: 'entertainment', label: 'Games' },
] as const;

const SCOPE_LABELS: Record<MiniAppScope, string> = {
  'profile:read': 'Basic Profile',
  'wallet:read': 'Wallet Balances',
  'finance:pay': 'Payment Requests',
  'commerce:read': 'Store & Orders',
  'social:share': 'Share to Feed',
  'comm:notify': 'Inbox Notifications',
  'comm:realtime': 'Send data',
};

export default function MiniAppStoreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [inspectApp, setInspectApp] = useState<MiniAppSummary | null>(null);

  const trimmedSearch = searchText.trim();

  const appsQuery = useQuery({
    queryKey: ['miniapps', 'store', selectedCategory, trimmedSearch],
    queryFn: () =>
      platform.miniapps.listMiniApps({
        category: selectedCategory === 'all' ? undefined : selectedCategory,
        search: trimmedSearch.length > 0 ? trimmedSearch : undefined,
        limit: 50,
      }),
  });

  const grantQuery = useQuery({
    queryKey: ['miniapps', 'grant', inspectApp?.id],
    queryFn: () => platform.miniapps.getUserGrant(inspectApp!.id),
    enabled: Boolean(inspectApp?.id),
  });

  const revokeMutation = useMutation({
    mutationFn: (appId: string) => platform.miniapps.revokeConsent(appId),
    onSuccess: (_void, appId) => {
      void queryClient.invalidateQueries({
        queryKey: ['miniapps', 'grant', appId],
      });
    },
  });

  const handleRefresh = useCallback(() => {
    void appsQuery.refetch();
  }, [appsQuery]);

  const apps: MiniAppSummary[] = appsQuery.data?.items ?? [];
  const featuredApps = apps.slice(0, 3);
  const activeGrant = grantQuery.data;

  return (
    <View className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Header + Search Pill */}
      <View
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <View className="w-full max-w-[680px] self-center">
          <Flex
            justify="between"
            align="center"
            style={{ height: spacing.headerHeight }}
            className="px-3"
          >
            <Flex align="center" className="gap-2">
              <Pressable
                onPress={() =>
                  router.canGoBack()
                    ? router.back()
                    : router.replace('/(tabs)/services')
                }
                accessibilityLabel="Back"
                className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
              >
                <Icon name="left" size={20} color={colors.text.primary} />
              </Pressable>
              <Text className="text-[20px] font-bold text-[#111827]">
                Mini App Store
              </Text>
            </Flex>

            <Pressable
              onPress={() => router.push('/miniapps/developer' as never)}
              className="bg-[#F6EBFE] px-3 py-1.5 rounded-full flex-row items-center gap-1"
            >
              <Icon name="code" size={14} color={colors.brand[700]} />
              <Text className="text-[12px] font-semibold text-[#560591]">
                Developers
              </Text>
            </Pressable>
          </Flex>

          <View className="px-4 pb-3">
            <Flex align="center" className={tw.input.searchPill}>
              <Icon
                name="search"
                size={16}
                color={colors.text.muted}
                style={{ marginRight: 8 }}
              />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Search Mini Apps by name or keyword..."
                placeholderTextColor={colors.text.muted}
                className="flex-1 text-[14px] text-[#111827] py-0"
              />
            </Flex>
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={appsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {/* Category Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {STORE_CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setSelectedCategory(cat.id)}
                  className={`rounded-full px-3.5 py-1.5 border ${
                    isActive
                      ? 'bg-[#7214B8] border-[#7214B8]'
                      : 'bg-[#FFFFFF] border-[#E5E7EB]'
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

          {/* Featured Spotlight Cards */}
          {selectedCategory === 'all' &&
          !trimmedSearch &&
          featuredApps.length > 0 ? (
            <View className="gap-2">
              <Text className="text-[15px] font-bold text-[#111827] px-0.5">
                Featured
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
              >
                {featuredApps.map((app) => (
                  <Pressable
                    key={app.id}
                    onPress={() => router.push(`/miniapps/${app.id}` as never)}
                    className="w-60 bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4 justify-between active:bg-[#F5F6F8]"
                  >
                    <Flex align="center" className="gap-3 mb-2.5">
                      <View className="w-12 h-12 rounded-2xl bg-[#F6EBFE] items-center justify-center overflow-hidden">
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

                      <View className="flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-[15px] font-bold text-[#111827]"
                        >
                          {app.name}
                        </Text>
                        <Text className="text-[11px] font-medium text-[#7214B8] capitalize">
                          {app.category}
                        </Text>
                      </View>
                    </Flex>

                    <Text
                      numberOfLines={2}
                      className="text-[12px] text-[#6B7280] leading-[17px] mb-3"
                    >
                      {app.tagline ??
                        app.description ??
                        'Verified sandboxed Mini App'}
                    </Text>

                    <View className="bg-[#7214B8] py-2 rounded-xl items-center">
                      <Text className="text-[12px] font-bold text-[#FFFFFF]">
                        Open Mini App
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* Full Storefront Directory */}
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden">
            <Flex
              justify="between"
              align="center"
              className="px-4 py-3.5 border-b border-[#E5E7EB]"
            >
              <Text className="text-[16px] font-bold text-[#111827]">
                All Mini Apps
              </Text>
              <Text className="text-[12px] text-[#6B7280]">
                {apps.length} {apps.length === 1 ? 'app' : 'apps'}
              </Text>
            </Flex>

            {appsQuery.isLoading ? (
              <View className="py-12 items-center">
                <ActivityIndicator size="large" color={colors.brand[700]} />
              </View>
            ) : apps.length === 0 ? (
              <View className="py-12 px-4 items-center">
                <Icon name="appstore" size={34} color={colors.text.muted} />
                <Text className="text-[15px] font-semibold text-[#111827] mt-2">
                  No Mini Apps available
                </Text>
                <Text className="text-[12px] text-[#6B7280] text-center mt-1">
                  {trimmedSearch
                    ? `No Mini Apps matched "${trimmedSearch}".`
                    : 'Check back soon for new Mini Apps.'}
                </Text>
              </View>
            ) : (
              apps.map((app, idx) => {
                const isLast = idx === apps.length - 1;
                return (
                  <Pressable
                    key={app.id}
                    onPress={() => setInspectApp(app)}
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
                            resizeMode="cover"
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
                          className="text-[12px] text-[#6B7280] mt-0.5"
                        >
                          {app.tagline ?? app.description ?? 'Mini App'}
                        </Text>
                        <Text className="text-[11px] font-medium text-[#7214B8] capitalize mt-0.5">
                          {app.category}
                          {app.latestVersion ? ` • v${app.latestVersion}` : ''}
                        </Text>
                      </View>
                    </Flex>

                    <Pressable
                      onPress={() => router.push(`/miniapps/${app.id}` as never)}
                      className="bg-[#F6EBFE] active:bg-[#D49EFC]/40 px-4 py-1.5 rounded-full"
                    >
                      <Text className="text-[12px] font-bold text-[#7214B8]">
                        Open
                      </Text>
                    </Pressable>
                  </Pressable>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>

      {/* Mini App Details & Permission Management Bottom Sheet Modal */}
      <Modal
        popup
        visible={inspectApp !== null}
        animationType="slide-up"
        maskClosable
        onClose={() => setInspectApp(null)}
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

          {inspectApp ? (
            <View className="w-full mt-2 mb-2 gap-3.5">
              <Flex justify="between" align="center">
                <Flex align="center" className="gap-3 flex-1 mr-2">
                  <View className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center overflow-hidden">
                    {inspectApp.iconUrl ? (
                      <Image
                        source={{ uri: inspectApp.iconUrl }}
                        accessibilityLabel={inspectApp.name}
                        className="w-14 h-14"
                        resizeMode="cover"
                      />
                    ) : (
                      <Text className="text-[18px] font-bold text-[#7214B8]">
                        {inspectApp.name.slice(0, 2).toUpperCase()}
                      </Text>
                    )}
                  </View>

                  <View className="flex-1">
                    <Text className="text-[18px] font-bold text-[#111827]">
                      {inspectApp.name}
                    </Text>
                    <Text className="text-[12px] text-[#6B7280] capitalize">
                      {inspectApp.category}
                      {inspectApp.latestVersion
                        ? ` • v${inspectApp.latestVersion}`
                        : ''}
                    </Text>
                  </View>
                </Flex>

                <Pressable
                  onPress={() => setInspectApp(null)}
                  className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center"
                >
                  <Icon name="close" size={16} color={colors.text.primary} />
                </Pressable>
              </Flex>

              {inspectApp.description || inspectApp.tagline ? (
                <Text className="text-[13px] text-[#6B7280] leading-[19px]">
                  {inspectApp.description ?? inspectApp.tagline}
                </Text>
              ) : null}

              {inspectApp.requestedScopes.length > 0 ? (
                <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-2xl p-3.5 gap-1.5">
                  <Text className="text-[12px] font-bold text-[#111827]">
                    Permissions Requested
                  </Text>
                  {inspectApp.requestedScopes.map((scope) => (
                    <Flex key={scope} align="center" className="gap-2">
                      <Icon
                        name="safety-certificate"
                        size={14}
                        color={colors.brand[700]}
                      />
                      <Text className="text-[12px] text-[#6B7280]">
                        {SCOPE_LABELS[scope]}
                      </Text>
                    </Flex>
                  ))}
                </View>
              ) : null}

              <View className="gap-2 pt-1">
                <Button
                  type="primary"
                  onPress={() => {
                    const targetId = inspectApp.id;
                    setInspectApp(null);
                    router.push(`/miniapps/${targetId}` as never);
                  }}
                  style={{
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: colors.brand[700],
                    borderColor: colors.brand[700],
                  }}
                >
                  <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                    Launch Mini App
                  </Text>
                </Button>

                {activeGrant ? (
                  <Button
                    disabled={revokeMutation.isPending}
                    loading={revokeMutation.isPending}
                    onPress={() => revokeMutation.mutate(inspectApp.id)}
                    style={{
                      height: 44,
                      borderRadius: 12,
                      backgroundColor: colors.surface.primary,
                      borderColor: colors.border.hairline,
                    }}
                  >
                    <Text className="text-[14px] font-semibold text-[#EF4444]">
                      {revokeMutation.isPending
                        ? 'Revoking Access...'
                        : 'Revoke Granted Permissions'}
                    </Text>
                  </Button>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

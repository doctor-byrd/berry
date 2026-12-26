import React, { useCallback, useRef, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import GorhomBottomSheet from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { MiniAppScope, MiniAppSummary } from '@project/miniapp-sdk';
import {
  BottomSheet,
  BoxButton,
  Card,
  Chip,
  ChipGroup,
  Empty,
  ListRow,
  SearchBar,
  Spinner,
  ToastOverlay,
  TopNavigation,
} from '../../components/ui';
import { platform, queryClient } from '../../lib/api';
import { colors } from '../../lib/design';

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
  const inspectSheetRef = useRef<GorhomBottomSheet>(null);

  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [inspectApp, setInspectApp] = useState<MiniAppSummary | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const openInspectSheet = useCallback((app: MiniAppSummary) => {
    setInspectApp(app);
    inspectSheetRef.current?.snapToIndex(0);
  }, []);

  const closeInspectSheet = useCallback(() => {
    inspectSheetRef.current?.close();
    setInspectApp(null);
  }, []);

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
      setToastMessage('Permissions revoked');
    },
  });

  const handleRefresh = useCallback(() => {
    void appsQuery.refetch();
  }, [appsQuery]);

  const apps: MiniAppSummary[] = appsQuery.data?.items ?? [];
  const featuredApps = apps.slice(0, 3);
  const activeGrant = grantQuery.data;

  return (
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title="Mini App Store"
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace('/(tabs)/services')
        }
        rightSlot={
          <BoxButton
            label="Developers"
            variant="tinted"
            size="xs"
            leftIcon={
              <Ionicons
                name="code-slash-outline"
                size={14}
                color={colors.brand[700]}
              />
            }
            onPress={() => router.push('/miniapps/developer' as never)}
            className="rounded-full px-3"
          />
        }
      />

      <View className="bg-surface-primary border-b border-border-hairline px-4 pb-3">
        <SearchBar
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search Mini Apps by name or keyword..."
          shape="pill"
        />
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
        <View className="w-full max-w-[680px] self-center pt-3 gap-3">
          {/* Category Filter Chips */}
          <ChipGroup layout="scroll">
            {STORE_CATEGORIES.map((cat) => (
              <Chip
                key={cat.id}
                label={cat.label}
                selected={selectedCategory === cat.id}
                onPress={() => setSelectedCategory(cat.id)}
              />
            ))}
          </ChipGroup>

          {/* Featured Spotlight Cards */}
          {selectedCategory === 'all' &&
          !trimmedSearch &&
          featuredApps.length > 0 ? (
            <View className="gap-2">
              <Text className="px-4 text-[15px] leading-[20px] font-bold text-text-primary">
                Featured
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}
              >
                {featuredApps.map((app) => (
                  <Card
                    key={app.id}
                    onPress={() => router.push(`/miniapps/${app.id}` as never)}
                    className="w-60"
                    bodyClassName="p-4 justify-between"
                  >
                    <View>
                      <View className="mb-2.5 flex-row items-center gap-3">
                        <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-squircle border border-border-hairline bg-brand-50">
                          {app.iconUrl ? (
                            <Image
                              source={{ uri: app.iconUrl }}
                              accessibilityLabel={app.name}
                              className="h-12 w-12"
                              resizeMode="cover"
                            />
                          ) : (
                            <Text className="text-[16px] font-bold text-brand-700">
                              {app.name.slice(0, 2).toUpperCase()}
                            </Text>
                          )}
                        </View>

                        <View className="flex-1">
                          <Text
                            numberOfLines={1}
                            className="text-[15px] leading-[20px] font-bold text-text-primary"
                          >
                            {app.name}
                          </Text>
                          <Text className="text-[11px] leading-[14px] font-medium capitalize text-brand-700">
                            {app.category}
                          </Text>
                        </View>
                      </View>

                      <Text
                        numberOfLines={2}
                        className="mb-3 text-[12px] leading-[17px] text-text-secondary"
                      >
                        {app.tagline ??
                          app.description ??
                          'Verified sandboxed Mini App'}
                      </Text>
                    </View>

                    <BoxButton
                      label="Open Mini App"
                      variant="primary"
                      size="xs"
                      fullWidth
                      onPress={() =>
                        router.push(`/miniapps/${app.id}` as never)
                      }
                    />
                  </Card>
                ))}
              </ScrollView>
            </View>
          ) : null}
          {/* Full Storefront Directory */}
          <View className="px-4">
            <Card bodyClassName="p-0">
              <View className="flex-row items-center justify-between border-b border-border-hairline px-4 py-3.5">
                <Text className="text-[16px] leading-[22px] font-bold text-text-primary">
                  All Mini Apps
                </Text>
                <Text className="text-[12px] leading-[16px] text-text-secondary">
                  {apps.length} {apps.length === 1 ? 'app' : 'apps'}
                </Text>
              </View>

              {appsQuery.isLoading ? (
                <View className="py-12 items-center">
                  <Spinner size="lg" tone="brand" />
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
                  title="No Mini Apps available"
                  description={
                    trimmedSearch
                      ? `No Mini Apps matched "${trimmedSearch}".`
                      : 'Check back soon for new Mini Apps.'
                  }
                  actionLabel={
                    selectedCategory !== 'all' ? 'Show All Categories' : undefined
                  }
                  actionVariant="tinted"
                  onAction={
                    selectedCategory !== 'all'
                      ? () => setSelectedCategory('all')
                      : undefined
                  }
                  className="py-8"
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
                      `${app.category}${
                        app.latestVersion ? ` • v${app.latestVersion}` : ''
                      }`
                    }
                    showDivider={idx < apps.length - 1}
                    onPress={() => openInspectSheet(app)}
                    leading={
                      <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-squircle border border-border-hairline bg-brand-50">
                        {app.iconUrl ? (
                          <Image
                            source={{ uri: app.iconUrl }}
                            accessibilityLabel={app.name}
                            className="h-12 w-12"
                            resizeMode="cover"
                          />
                        ) : (
                          <Text className="text-[16px] font-bold text-brand-700">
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
                        onPress={() =>
                          router.push(`/miniapps/${app.id}` as never)
                        }
                        className="rounded-full px-3.5"
                      />
                    }
                  />
                ))
              )}
            </Card>
          </View>
        </View>
      </ScrollView>

      {/* Mini App Details & Permission Management Bottom Sheet */}
      <BottomSheet
        ref={inspectSheetRef}
        mode="modal"
        snapPoints={['58%']}
        initialIndex={-1}
        enableDynamicSizing
        onClose={closeInspectSheet}
        onChange={(idx) => {
          if (idx === -1) setInspectApp(null);
        }}
        footerButton={
          inspectApp ? (
            <View className="gap-2">
              <BoxButton
                label="Launch Mini App"
                variant="primary"
                size="lg"
                fullWidth
                onPress={() => {
                  const targetId = inspectApp.id;
                  closeInspectSheet();
                  router.push(`/miniapps/${targetId}` as never);
                }}
              />

              {activeGrant ? (
                <BoxButton
                  label={
                    revokeMutation.isPending
                      ? 'Revoking Access...'
                      : 'Revoke Granted Permissions'
                  }
                  variant="destructive"
                  size="md"
                  fullWidth
                  loading={revokeMutation.isPending}
                  onPress={() => revokeMutation.mutate(inspectApp.id)}
                />
              ) : null}
            </View>
          ) : undefined
        }
      >
        {inspectApp ? (
          <View className="gap-3.5 pb-2">
            <View className="flex-row items-center gap-3">
              <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-squircle border border-border-hairline bg-brand-50">
                {inspectApp.iconUrl ? (
                  <Image
                    source={{ uri: inspectApp.iconUrl }}
                    accessibilityLabel={inspectApp.name}
                    className="h-14 w-14"
                    resizeMode="cover"
                  />
                ) : (
                  <Text className="text-[18px] font-bold text-brand-700">
                    {inspectApp.name.slice(0, 2).toUpperCase()}
                  </Text>
                )}
              </View>

              <View className="flex-1">
                <Text className="text-[18px] leading-[24px] font-bold text-text-primary">
                  {inspectApp.name}
                </Text>
                <Text className="text-[12px] leading-[16px] capitalize text-text-secondary">
                  {inspectApp.category}
                  {inspectApp.latestVersion
                    ? ` • v${inspectApp.latestVersion}`
                    : ''}
                </Text>
              </View>
            </View>

            {inspectApp.description || inspectApp.tagline ? (
              <Text className="text-[13px] leading-[19px] text-text-secondary">
                {inspectApp.description ?? inspectApp.tagline}
              </Text>
            ) : null}

            {inspectApp.requestedScopes.length > 0 ? (
              <Card
                elevated={false}
                className="bg-surface-secondary"
                bodyClassName="p-3.5 gap-2"
              >
                <Text className="text-[12px] leading-[16px] font-bold text-text-primary">
                  Permissions Requested
                </Text>
                {inspectApp.requestedScopes.map((scope) => (
                  <View key={scope} className="flex-row items-center gap-2">
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={15}
                      color={colors.brand[700]}
                    />
                    <Text className="text-[12px] leading-[16px] text-text-secondary">
                      {SCOPE_LABELS[scope]}
                    </Text>
                  </View>
                ))}
              </Card>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <ToastOverlay
        visible={Boolean(toastMessage)}
        message={toastMessage ?? ''}
        icon="success"
        onDismiss={() => setToastMessage(null)}
      />
    </View>
  );
}

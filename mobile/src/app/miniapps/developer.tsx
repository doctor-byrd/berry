import React, { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import GorhomBottomSheet from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import {
  MiniAppScope,
  MiniAppSummary,
  MiniAppVersionDto,
} from '@project/miniapp-sdk';
import { SdkError } from '@project/platform-sdk';
import {
  BottomSheet,
  BoxButton,
  Card,
  Chip,
  ChipGroup,
  Empty,
  Input,
  Spinner,
  ToastOverlay,
  TopNavigation,
} from '../../components/ui';
import { platform, queryClient } from '../../lib/api';
import { colors } from '../../lib/design';

const ALL_SCOPES: MiniAppScope[] = [
  'profile:read',
  'wallet:read',
  'finance:pay',
  'commerce:read',
  'social:share',
  'comm:notify',
];

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export default function MiniAppDeveloperScreen() {
  const router = useRouter();
  const registerSheetRef = useRef<GorhomBottomSheet>(null);
  const versionsSheetRef = useRef<GorhomBottomSheet>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Register Mini App sheet state
  const [appName, setAppName] = useState('');
  const [appSlug, setAppSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [appTagline, setAppTagline] = useState('');
  const [appCategory, setAppCategory] = useState('utilities');
  const [selectedScopes, setSelectedScopes] = useState<Set<MiniAppScope>>(
    new Set(['profile:read']),
  );
  const [formError, setFormError] = useState<string | null>(null);

  // Versions & Submit Version sheet state
  const [selectedApp, setSelectedApp] = useState<MiniAppSummary | null>(null);
  const [versionSemver, setVersionSemver] = useState('1.0.0');
  const [bundleAssetId, setBundleAssetId] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');

  const openRegisterSheet = useCallback(() => {
    setFormError(null);
    registerSheetRef.current?.snapToIndex(0);
  }, []);

  const closeRegisterSheet = useCallback(() => {
    registerSheetRef.current?.close();
    setFormError(null);
  }, []);

  const openVersionsSheet = useCallback((app: MiniAppSummary) => {
    setFormError(null);
    setSelectedApp(app);
    versionsSheetRef.current?.snapToIndex(0);
  }, []);

  const closeVersionsSheet = useCallback(() => {
    versionsSheetRef.current?.close();
    setSelectedApp(null);
    setFormError(null);
  }, []);

  const myAppsQuery = useQuery({
    queryKey: ['miniapps', 'developer', 'mine'],
    queryFn: () => platform.miniapps.listMyDeveloperApps(),
  });

  const versionsQuery = useQuery({
    queryKey: ['miniapps', 'developer', 'versions', selectedApp?.id],
    queryFn: () => platform.miniapps.listAppVersions(selectedApp!.id),
    enabled: Boolean(selectedApp?.id),
  });

  const registerMutation = useMutation({
    mutationFn: async () => {
      const cleanName = appName.trim();
      const cleanSlug = appSlug.trim();
      if (cleanName.length < 2) {
        throw new Error('App name must be at least 2 characters.');
      }
      if (cleanSlug.length < 3 || !/^[a-z0-9-]+$/.test(cleanSlug)) {
        throw new Error(
          'Slug must be at least 3 lowercase letters, numbers, or hyphens.',
        );
      }

      return platform.miniapps.registerMiniApp({
        name: cleanName,
        slug: cleanSlug,
        tagline: appTagline.trim() || undefined,
        category: appCategory.trim().toLowerCase() || 'utilities',
        requestedScopes: Array.from(selectedScopes),
      });
    },
    onSuccess: () => {
      closeRegisterSheet();
      setAppName('');
      setAppSlug('');
      setSlugEdited(false);
      setAppTagline('');
      setToastMessage('Mini App registered');
      void queryClient.invalidateQueries({
        queryKey: ['miniapps', 'developer', 'mine'],
      });
    },
    onError: (err) => {
      setFormError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to register Mini App.',
      );
    },
  });

  const submitVersionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedApp) throw new Error('No app selected.');
      if (!/^\d+\.\d+\.\d+$/.test(versionSemver.trim())) {
        throw new Error('Version must be semantic versioning (e.g. 1.0.0).');
      }
      if (!bundleAssetId.trim()) {
        throw new Error('Uploaded bundle Asset ID (UUID) is required.');
      }

      return platform.miniapps.submitVersion(selectedApp.id, {
        version: versionSemver.trim(),
        bundleAssetId: bundleAssetId.trim(),
        releaseNotes: releaseNotes.trim() || undefined,
      });
    },
    onSuccess: () => {
      setBundleAssetId('');
      setReleaseNotes('');
      setFormError(null);
      setToastMessage('Version submitted for signing');
      void queryClient.invalidateQueries({
        queryKey: ['miniapps', 'developer', 'versions', selectedApp?.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ['miniapps', 'developer', 'mine'],
      });
    },
    onError: (err) => {
      setFormError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to submit version.',
      );
    },
  });

  const toggleScope = (scope: MiniAppScope) => {
    setSelectedScopes((prev) => {
      const next = new Set(prev);
      if (next.has(scope)) {
        next.delete(scope);
      } else {
        next.add(scope);
      }
      return next;
    });
  };

  const myApps: MiniAppSummary[] = myAppsQuery.data ?? [];
  const versions: MiniAppVersionDto[] = versionsQuery.data ?? [];
  return (
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title="Developer Portal"
        bordered
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace('/(tabs)/services')
        }
        rightSlot={
          <BoxButton
            label="New App"
            variant="primary"
            size="xs"
            leftIcon={
              <Ionicons name="add" size={15} color={colors.text.inverse} />
            }
            onPress={openRegisterSheet}
            className="rounded-full px-3"
          />
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={myAppsQuery.isRefetching}
            onRefresh={() => void myAppsQuery.refetch()}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {myAppsQuery.isLoading ? (
            <View className="py-12 items-center">
              <Spinner size="lg" tone="brand" />
            </View>
          ) : myApps.length === 0 ? (
            <Card>
              <Empty
                icon={
                  <Ionicons
                    name="code-slash-outline"
                    size={28}
                    color={colors.brand[700]}
                  />
                }
                title="No Mini Apps Registered"
                description="Register a Mini App, upload a signed HTML5 bundle, and publish it to the Services catalog."
                actionLabel="Register Mini App"
                onAction={openRegisterSheet}
                className="py-6"
              />
            </Card>
          ) : (
            myApps.map((app) => (
              <Card key={app.id}>
                <View className="mb-1.5 flex-row items-center justify-between gap-2">
                  <View className="flex-1">
                    <Text
                      numberOfLines={1}
                      className="text-[16px] leading-[22px] font-bold text-text-primary"
                    >
                      {app.name}
                    </Text>
                    <Text className="text-[12px] leading-[16px] text-text-secondary">
                      /{app.slug} •{' '}
                      {app.latestVersion
                        ? `v${app.latestVersion}`
                        : 'No published version'}
                    </Text>
                  </View>

                  <View
                    className={`rounded-full px-2.5 py-0.5 ${
                      app.status === 'active'
                        ? 'bg-status-success/10'
                        : 'bg-status-warning/10'
                    }`}
                  >
                    <Text
                      className={`text-[11px] leading-[14px] font-bold capitalize ${
                        app.status === 'active'
                          ? 'text-status-success'
                          : 'text-status-warning'
                      }`}
                    >
                      {app.status}
                    </Text>
                  </View>
                </View>

                {app.tagline ? (
                  <Text className="mb-3 text-[13px] leading-[18px] text-text-secondary">
                    {app.tagline}
                  </Text>
                ) : null}

                <View className="mt-2 flex-row items-center gap-2 border-t border-border-subtle pt-3">
                  <BoxButton
                    label="Versions & Bundles"
                    variant="outline"
                    size="sm"
                    onPress={() => openVersionsSheet(app)}
                    className="flex-1"
                  />

                  {app.latestVersion ? (
                    <BoxButton
                      label="Test Launch"
                      variant="tinted"
                      size="sm"
                      onPress={() =>
                        router.push(`/miniapps/${app.id}` as never)
                      }
                      className="flex-1"
                    />
                  ) : null}
                </View>
              </Card>
            ))
          )}
        </View>
      </ScrollView>

      {/* Register Mini App Bottom Sheet */}
      <BottomSheet
        ref={registerSheetRef}
        mode="modal"
        snapPoints={['75%', '92%']}
        initialIndex={-1}
        enableDynamicSizing={false}
        title="Register Mini App"
        onClose={closeRegisterSheet}
        onChange={(idx) => {
          if (idx === -1) setFormError(null);
        }}
        footerButton={
          <BoxButton
            label={
              registerMutation.isPending ? 'Creating...' : 'Create Mini App'
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={registerMutation.isPending}
            onPress={() => registerMutation.mutate()}
          />
        }
      >
        <View className="gap-3 pb-4">
          <Input
            label="Mini App Name"
            value={appName}
            onChangeText={(val) => {
              setAppName(val);
              setFormError(null);
              if (!slugEdited) setAppSlug(slugifyName(val));
            }}
            placeholder="e.g. Split Bill"
          />

          <Input
            label="App Slug"
            value={appSlug}
            onChangeText={(val) => {
              setSlugEdited(true);
              setFormError(null);
              setAppSlug(val.toLowerCase().replace(/[^a-z0-9-]/g, ''));
            }}
            placeholder="split-bill"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Input
            label="Short Tagline (Optional)"
            value={appTagline}
            onChangeText={setAppTagline}
            placeholder="What does your Mini App do?"
          />

          <Input
            label="Category"
            value={appCategory}
            onChangeText={setAppCategory}
            placeholder="utilities, commerce, finance, social"
            autoCapitalize="none"
          />

          <View className="gap-1.5">
            <Text className="text-[13px] leading-[18px] font-semibold text-text-primary">
              Requested Permissions
            </Text>
            <ChipGroup layout="wrap">
              {ALL_SCOPES.map((scope) => (
                <Chip
                  key={scope}
                  label={scope}
                  selected={selectedScopes.has(scope)}
                  onPress={() => toggleScope(scope)}
                />
              ))}
            </ChipGroup>
          </View>

          {formError ? (
            <Text className="text-[12px] leading-[16px] font-medium text-status-danger">
              {formError}
            </Text>
          ) : null}
        </View>
      </BottomSheet>
      {/* Versions & Submit Bundle Bottom Sheet */}
      <BottomSheet
        ref={versionsSheetRef}
        mode="modal"
        snapPoints={['72%', '90%']}
        initialIndex={-1}
        enableDynamicSizing={false}
        title={selectedApp ? `${selectedApp.name} • Versions` : 'Versions'}
        onClose={closeVersionsSheet}
        onChange={(idx) => {
          if (idx === -1) {
            setSelectedApp(null);
            setFormError(null);
          }
        }}
        footerButton={
          <BoxButton
            label={
              submitVersionMutation.isPending
                ? 'Submitting...'
                : 'Submit Version for Signing'
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={submitVersionMutation.isPending}
            onPress={() => submitVersionMutation.mutate()}
          />
        }
      >
        <View className="gap-3 pb-4">
          {versionsQuery.isLoading ? (
            <View className="py-4 items-center">
              <Spinner size="md" tone="brand" />
            </View>
          ) : versions.length > 0 ? (
            <Card
              elevated={false}
              className="bg-surface-secondary"
              bodyClassName="p-0"
            >
              {versions.map((ver, idx) => (
                <View
                  key={ver.id}
                  className={`flex-row items-center justify-between px-3.5 py-2.5 ${
                    idx === versions.length - 1
                      ? ''
                      : 'border-b border-border-hairline'
                  }`}
                >
                  <View className="flex-1 mr-2">
                    <Text className="text-[13px] leading-[18px] font-bold text-text-primary">
                      v{ver.version}
                    </Text>
                    {ver.rejectionReason ? (
                      <Text className="text-[11px] leading-[14px] text-status-danger">
                        {ver.rejectionReason}
                      </Text>
                    ) : null}
                  </View>
                  <Text className="text-[11px] leading-[14px] font-bold capitalize text-brand-700">
                    {ver.status}
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}

          <Text className="text-[14px] leading-[19px] font-bold text-text-primary">
            Submit New Bundle Version
          </Text>

          <Input
            label="Semantic Version"
            value={versionSemver}
            onChangeText={(val) => {
              setVersionSemver(val);
              setFormError(null);
            }}
            placeholder="e.g. 1.0.0"
          />

          <Input
            label="Uploaded .zip Bundle Asset ID"
            value={bundleAssetId}
            onChangeText={(val) => {
              setBundleAssetId(val);
              setFormError(null);
            }}
            placeholder="UUID of uploaded bundle asset"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Input
            label="Release Notes (Optional)"
            value={releaseNotes}
            onChangeText={setReleaseNotes}
            placeholder="What's new in this version?"
            error={formError ?? undefined}
          />
        </View>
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

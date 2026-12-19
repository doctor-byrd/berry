import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import {
  MiniAppScope,
  MiniAppSummary,
  MiniAppVersionDto,
} from '@project/miniapp-sdk';
import { SdkError } from '@project/platform-sdk';
import { platform, queryClient } from '../../lib/api';
import { colors, spacing } from '../../lib/design';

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
  const insets = useSafeAreaInsets();

  // Register Mini App sheet state
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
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
      setIsRegisterOpen(false);
      setAppName('');
      setAppSlug('');
      setSlugEdited(false);
      setAppTagline('');
      setFormError(null);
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
    <View className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Header */}
      <View
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <Flex
          justify="between"
          align="center"
          style={{ height: spacing.headerHeight }}
          className="px-3 w-full max-w-[680px] self-center"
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
              Developer Portal
            </Text>
          </Flex>

          <Pressable
            onPress={() => {
              setFormError(null);
              setIsRegisterOpen(true);
            }}
            className="bg-[#7214B8] px-3.5 py-1.5 rounded-full flex-row items-center gap-1"
          >
            <Icon name="plus" size={12} color={colors.text.inverse} />
            <Text className="text-[12px] font-bold text-[#FFFFFF]">
              New App
            </Text>
          </Pressable>
        </Flex>
      </View>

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
              <ActivityIndicator size="large" color={colors.brand[700]} />
            </View>
          ) : myApps.length === 0 ? (
            <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] py-12 px-6 items-center">
              <View className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-2.5">
                <Icon name="code" size={28} color={colors.brand[700]} />
              </View>
              <Text className="text-[17px] font-bold text-[#111827] text-center">
                No Mini Apps Registered
              </Text>
              <Text className="text-[13px] text-[#6B7280] text-center mt-1">
                Register a Mini App, upload a signed HTML5 bundle, and publish
                it to the Services catalog.
              </Text>
              <View className="mt-4">
                <Button
                  type="primary"
                  onPress={() => {
                    setFormError(null);
                    setIsRegisterOpen(true);
                  }}
                  style={{
                    height: 46,
                    borderRadius: 12,
                    paddingHorizontal: 24,
                    backgroundColor: colors.brand[700],
                    borderColor: colors.brand[700],
                  }}
                >
                  <Text className="text-[14px] font-semibold text-[#FFFFFF]">
                    Register Mini App
                  </Text>
                </Button>
              </View>
            </View>
          ) : (
            myApps.map((app) => (
              <View
                key={app.id}
                className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4"
              >
                <Flex justify="between" align="center" className="mb-1.5">
                  <View className="flex-1 mr-2">
                    <Text className="text-[16px] font-bold text-[#111827]">
                      {app.name}
                    </Text>
                    <Text className="text-[12px] text-[#6B7280]">
                      /{app.slug} •{' '}
                      {app.latestVersion
                        ? `v${app.latestVersion}`
                        : 'No published version'}
                    </Text>
                  </View>

                  <View
                    className={`px-2.5 py-0.5 rounded-full ${
                      app.status === 'active' ? 'bg-[#ECFDF5]' : 'bg-[#FFFBEB]'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold capitalize ${
                        app.status === 'active'
                          ? 'text-[#10B981]'
                          : 'text-[#F59E0B]'
                      }`}
                    >
                      {app.status}
                    </Text>
                  </View>
                </Flex>

                {app.tagline ? (
                  <Text className="text-[13px] text-[#6B7280] mb-3">
                    {app.tagline}
                  </Text>
                ) : null}

                <Flex
                  align="center"
                  className="gap-2 pt-3 border-t border-[#F3F4F6]"
                >
                  <Pressable
                    onPress={() => {
                      setFormError(null);
                      setSelectedApp(app);
                    }}
                    className="flex-1 h-9 rounded-xl border border-[#E5E7EB] items-center justify-center active:bg-[#F5F6F8]"
                  >
                    <Text className="text-[12px] font-semibold text-[#111827]">
                      Versions & Bundles
                    </Text>
                  </Pressable>

                  {app.latestVersion ? (
                    <Pressable
                      onPress={() =>
                        router.push(`/miniapps/${app.id}` as never)
                      }
                      className="flex-1 h-9 rounded-xl bg-[#F6EBFE] items-center justify-center active:opacity-80"
                    >
                      <Text className="text-[12px] font-bold text-[#560591]">
                        Test Launch
                      </Text>
                    </Pressable>
                  ) : null}
                </Flex>
              </View>
            ))
          )}
        </View>
      </ScrollView>


      {/* Register Mini App Bottom Sheet Modal */}
      <Modal
        popup
        visible={isRegisterOpen}
        animationType="slide-up"
        maskClosable={!registerMutation.isPending}
        onClose={() => setIsRegisterOpen(false)}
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

          <View className="w-full mt-2 mb-2 gap-3">
            <Flex justify="between" align="center">
              <Text className="text-[18px] font-bold text-[#111827]">
                Register Mini App
              </Text>
              <Pressable
                onPress={() => setIsRegisterOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center"
              >
                <Icon name="close" size={16} color={colors.text.primary} />
              </Pressable>
            </Flex>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
              <TextInput
                value={appName}
                onChangeText={(val) => {
                  setAppName(val);
                  if (!slugEdited) setAppSlug(slugifyName(val));
                }}
                placeholder="Mini App Name"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
              <TextInput
                value={appSlug}
                onChangeText={(val) => {
                  setSlugEdited(true);
                  setAppSlug(val.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                }}
                placeholder="app-slug"
                autoCapitalize="none"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
              <TextInput
                value={appTagline}
                onChangeText={setAppTagline}
                placeholder="Short tagline (optional)"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
              <TextInput
                value={appCategory}
                onChangeText={setAppCategory}
                placeholder="Category (utilities, commerce, finance, social)"
                autoCapitalize="none"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            <View className="gap-1.5">
              <Text className="text-[12px] font-semibold text-[#6B7280]">
                Requested Permissions
              </Text>
              <Flex wrap="wrap" align="center" className="gap-1.5">
                {ALL_SCOPES.map((scope) => {
                  const active = selectedScopes.has(scope);
                  return (
                    <Pressable
                      key={scope}
                      onPress={() => toggleScope(scope)}
                      className={`px-3 py-1 rounded-full border ${
                        active
                          ? 'bg-[#7214B8] border-[#7214B8]'
                          : 'bg-[#F5F6F8] border-[#E5E7EB]'
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-semibold ${
                          active ? 'text-[#FFFFFF]' : 'text-[#6B7280]'
                        }`}
                      >
                        {scope}
                      </Text>
                    </Pressable>
                  );
                })}
              </Flex>
            </View>

            {formError ? (
              <Text className="text-[12px] text-[#EF4444]">{formError}</Text>
            ) : null}

            <Button
              type="primary"
              disabled={registerMutation.isPending}
              loading={registerMutation.isPending}
              onPress={() => registerMutation.mutate()}
              style={{
                height: 48,
                borderRadius: 12,
                backgroundColor: colors.brand[700],
                borderColor: colors.brand[700],
              }}
            >
              <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                {registerMutation.isPending
                  ? 'Creating...'
                  : 'Create Mini App'}
              </Text>
            </Button>
          </View>
        </View>
      </Modal>


      {/* Versions & Submit Bundle Bottom Sheet Modal */}
      <Modal
        popup
        visible={selectedApp !== null}
        animationType="slide-up"
        maskClosable={!submitVersionMutation.isPending}
        onClose={() => setSelectedApp(null)}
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

          <View className="w-full mt-2 mb-2 gap-3">
            <Flex justify="between" align="center">
              <Text className="text-[18px] font-bold text-[#111827]">
                {selectedApp?.name} • Versions
              </Text>
              <Pressable
                onPress={() => setSelectedApp(null)}
                className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center"
              >
                <Icon name="close" size={16} color={colors.text.primary} />
              </Pressable>
            </Flex>

            {versionsQuery.isLoading ? (
              <ActivityIndicator color={colors.brand[700]} />
            ) : versions.length > 0 ? (
              <View className="border border-[#E5E7EB] rounded-xl overflow-hidden">
                {versions.map((ver, idx) => (
                  <Flex
                    key={ver.id}
                    justify="between"
                    align="center"
                    className={`px-3 py-2.5 ${
                      idx === versions.length - 1
                        ? ''
                        : 'border-b border-[#F3F4F6]'
                    }`}
                  >
                    <View className="flex-1 mr-2">
                      <Text className="text-[13px] font-bold text-[#111827]">
                        v{ver.version}
                      </Text>
                      {ver.rejectionReason ? (
                        <Text className="text-[11px] text-[#EF4444]">
                          {ver.rejectionReason}
                        </Text>
                      ) : null}
                    </View>
                    <Text className="text-[11px] font-bold text-[#7214B8] capitalize">
                      {ver.status}
                    </Text>
                  </Flex>
                ))}
              </View>
            ) : null}

            <Text className="text-[13px] font-bold text-[#111827]">
              Submit New Bundle Version
            </Text>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
              <TextInput
                value={versionSemver}
                onChangeText={setVersionSemver}
                placeholder="Semver (e.g. 1.0.0)"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
              <TextInput
                value={bundleAssetId}
                onChangeText={setBundleAssetId}
                placeholder="Uploaded .zip Bundle Asset ID (UUID)"
                autoCapitalize="none"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
              <TextInput
                value={releaseNotes}
                onChangeText={setReleaseNotes}
                placeholder="Release notes (optional)"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            {formError ? (
              <Text className="text-[12px] text-[#EF4444]">{formError}</Text>
            ) : null}

            <Button
              type="primary"
              disabled={submitVersionMutation.isPending}
              loading={submitVersionMutation.isPending}
              onPress={() => submitVersionMutation.mutate()}
              style={{
                height: 48,
                borderRadius: 12,
                backgroundColor: colors.brand[700],
                borderColor: colors.brand[700],
              }}
            >
              <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                {submitVersionMutation.isPending
                  ? 'Submitting...'
                  : 'Submit Version for Signing'}
              </Text>
            </Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}

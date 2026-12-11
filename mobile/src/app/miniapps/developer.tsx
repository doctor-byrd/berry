import React, { useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  MiniAppScope,
  MiniAppSummary,
  MiniAppVersionDto,
} from '@project/miniapp-sdk';
import { SdkError } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Input, InputField } from '../../components/ui/input';
import { Button, ButtonText } from '../../components/ui/button';
import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
} from '../../components/ui/actionsheet';
import { platform, queryClient } from '../../lib/api';
import { colors, tw } from '../../lib/design';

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
    <Box className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Header */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center justify-between">
          <HStack className="items-center gap-2">
            <Pressable
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.replace('/(tabs)/services')
              }
              accessibilityLabel="Back"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Ionicons
                name="chevron-back"
                size={24}
                color={colors.text.primary}
              />
            </Pressable>
            <Heading className="text-[20px] font-bold text-[#111827]">
              Developer Portal
            </Heading>
          </HStack>

          <Pressable
            onPress={() => {
              setFormError(null);
              setIsRegisterOpen(true);
            }}
            className="bg-[#7214B8] px-3.5 py-1.5 rounded-full"
          >
            <Text className="text-[12px] font-bold text-[#FFFFFF]">
              + New App
            </Text>
          </Pressable>
        </HStack>
      </Box>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={myAppsQuery.isRefetching}
            onRefresh={() => void myAppsQuery.refetch()}
            tintColor={colors.brand[700]}
          />
        }
      >
        {myAppsQuery.isLoading ? (
          <Box className="py-12 items-center">
            <ActivityIndicator size="large" color={colors.brand[700]} />
          </Box>
        ) : myApps.length === 0 ? (
          <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] py-12 px-6 items-center">
            <Box className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-2.5">
              <Ionicons
                name="code-slash-outline"
                size={28}
                color={colors.brand[700]}
              />
            </Box>
            <Heading className="text-[17px] font-bold text-[#111827] text-center">
              No Mini Apps Registered
            </Heading>
            <Text className="text-[13px] text-[#6B7280] text-center mt-1">
              Register a Mini App, upload a signed HTML5 bundle, and publish it
              to the Services catalog.
            </Text>
            <Button
              onPress={() => {
                setFormError(null);
                setIsRegisterOpen(true);
              }}
              className={`${tw.button.primary} mt-4 px-6`}
            >
              <ButtonText className={tw.button.primaryText}>
                Register Mini App
              </ButtonText>
            </Button>
          </Box>
        ) : (
          myApps.map((app) => (
            <Box
              key={app.id}
              className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4"
            >
              <HStack className="items-center justify-between mb-1.5">
                <VStack className="flex-1 mr-2">
                  <Heading className="text-[16px] font-bold text-[#111827]">
                    {app.name}
                  </Heading>
                  <Text className="text-[12px] text-[#6B7280]">
                    /{app.slug} •{' '}
                    {app.latestVersion
                      ? `v${app.latestVersion}`
                      : 'No published version'}
                  </Text>
                </VStack>

                <Box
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
                </Box>
              </HStack>

              {app.tagline ? (
                <Text className="text-[13px] text-[#6B7280] mb-3">
                  {app.tagline}
                </Text>
              ) : null}

              <HStack className="gap-2 pt-3 border-t border-[#F3F4F6]">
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
              </HStack>
            </Box>
          ))
        )}
      </ScrollView>
      {/* Register Mini App Actionsheet */}
      <Actionsheet
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
      >
        <ActionsheetBackdrop />
        <ActionsheetContent className="bg-[#FFFFFF] px-4 pb-6 pt-2 rounded-t-3xl">
          <ActionsheetDragIndicatorWrapper>
            <ActionsheetDragIndicator className="bg-[#E5E7EB]" />
          </ActionsheetDragIndicatorWrapper>

          <VStack className="w-full mt-2 mb-4" space="sm">
            <Heading className="text-[18px] font-bold text-[#111827]">
              Register Mini App
            </Heading>

            <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
              <InputField
                value={appName}
                onChangeText={(val) => {
                  setAppName(val);
                  if (!slugEdited) setAppSlug(slugifyName(val));
                }}
                placeholder="Mini App Name"
                placeholderTextColor={colors.text.muted}
              />
            </Input>

            <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
              <InputField
                value={appSlug}
                onChangeText={(val) => {
                  setSlugEdited(true);
                  setAppSlug(val.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                }}
                placeholder="app-slug"
                autoCapitalize="none"
                placeholderTextColor={colors.text.muted}
              />
            </Input>

            <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
              <InputField
                value={appTagline}
                onChangeText={setAppTagline}
                placeholder="Short tagline (optional)"
                placeholderTextColor={colors.text.muted}
              />
            </Input>

            <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
              <InputField
                value={appCategory}
                onChangeText={setAppCategory}
                placeholder="Category (utilities, commerce, finance, social)"
                autoCapitalize="none"
                placeholderTextColor={colors.text.muted}
              />
            </Input>

            <Text className="text-[12px] font-semibold text-[#6B7280] mt-1">
              Requested Permissions
            </Text>
            <HStack className="flex-wrap gap-1.5">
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
            </HStack>

            {formError ? (
              <Text className="text-[12px] text-[#EF4444]">{formError}</Text>
            ) : null}

            <Button
              onPress={() => registerMutation.mutate()}
              isDisabled={registerMutation.isPending}
              className={`${tw.button.primary} mt-2`}
            >
              {registerMutation.isPending ? (
                <ActivityIndicator color={colors.text.inverse} />
              ) : (
                <ButtonText className={tw.button.primaryText}>
                  Create Mini App
                </ButtonText>
              )}
            </Button>
          </VStack>
        </ActionsheetContent>
      </Actionsheet>

      {/* Versions & Submit Bundle Actionsheet */}
      <Actionsheet
        isOpen={selectedApp !== null}
        onClose={() => setSelectedApp(null)}
      >
        <ActionsheetBackdrop />
        <ActionsheetContent className="bg-[#FFFFFF] px-4 pb-6 pt-2 rounded-t-3xl">
          <ActionsheetDragIndicatorWrapper>
            <ActionsheetDragIndicator className="bg-[#E5E7EB]" />
          </ActionsheetDragIndicatorWrapper>

          <VStack className="w-full mt-2 mb-4" space="sm">
            <Heading className="text-[18px] font-bold text-[#111827]">
              {selectedApp?.name} • Versions
            </Heading>

            {versionsQuery.isLoading ? (
              <ActivityIndicator color={colors.brand[700]} />
            ) : versions.length > 0 ? (
              <VStack className="border border-[#E5E7EB] rounded-xl overflow-hidden mb-2">
                {versions.map((ver, idx) => (
                  <HStack
                    key={ver.id}
                    className={`px-3 py-2.5 items-center justify-between ${
                      idx === versions.length - 1
                        ? ''
                        : 'border-b border-[#F3F4F6]'
                    }`}
                  >
                    <VStack className="flex-1 mr-2">
                      <Text className="text-[13px] font-bold text-[#111827]">
                        v{ver.version}
                      </Text>
                      {ver.rejectionReason ? (
                        <Text className="text-[11px] text-[#EF4444]">
                          {ver.rejectionReason}
                        </Text>
                      ) : null}
                    </VStack>
                    <Text className="text-[11px] font-bold text-[#7214B8] capitalize">
                      {ver.status}
                    </Text>
                  </HStack>
                ))}
              </VStack>
            ) : null}

            <Text className="text-[13px] font-bold text-[#111827]">
              Submit New Bundle Version
            </Text>

            <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
              <InputField
                value={versionSemver}
                onChangeText={setVersionSemver}
                placeholder="Semver (e.g. 1.0.0)"
                placeholderTextColor={colors.text.muted}
              />
            </Input>

            <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
              <InputField
                value={bundleAssetId}
                onChangeText={setBundleAssetId}
                placeholder="Uploaded .zip Bundle Asset ID (UUID)"
                autoCapitalize="none"
                placeholderTextColor={colors.text.muted}
              />
            </Input>

            <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
              <InputField
                value={releaseNotes}
                onChangeText={setReleaseNotes}
                placeholder="Release notes (optional)"
                placeholderTextColor={colors.text.muted}
              />
            </Input>

            {formError ? (
              <Text className="text-[12px] text-[#EF4444]">{formError}</Text>
            ) : null}

            <Button
              onPress={() => submitVersionMutation.mutate()}
              isDisabled={submitVersionMutation.isPending}
              className={tw.button.primary}
            >
              {submitVersionMutation.isPending ? (
                <ActivityIndicator color={colors.text.inverse} />
              ) : (
                <ButtonText className={tw.button.primaryText}>
                  Submit Version for Signing
                </ButtonText>
              )}
            </Button>
          </VStack>
        </ActionsheetContent>
      </Actionsheet>
    </Box>
  );
}

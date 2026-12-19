import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Flex, Icon } from '@ant-design/react-native';
import { SdkError } from '@project/platform-sdk';
import { useAuth } from '../../../components/auth/AuthContext';
import { platform, queryClient } from '../../../lib/api';
import { colors, spacing } from '../../../lib/design';

function slugifyStoreName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export default function SellerOnboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { refreshSession } = useAuth();

  const [storeName, setStoreName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const handleStoreNameChange = (val: string) => {
    setStoreName(val);
    setFormError(null);
    if (!slugManuallyEdited) {
      setSlug(slugifyStoreName(val));
    }
  };

  const handleSlugChange = (val: string) => {
    setSlugManuallyEdited(true);
    setFormError(null);
    setSlug(val.toLowerCase().replace(/[^a-z0-9-]/g, ''));
  };

  const onboardMutation = useMutation({
    mutationFn: async () => {
      const cleanName = storeName.trim();
      const cleanSlug = slug.trim();

      if (cleanName.length < 2) {
        throw new Error('Store name must be at least 2 characters.');
      }
      if (cleanSlug.length < 2 || !/^[a-z0-9-]+$/.test(cleanSlug)) {
        throw new Error(
          'Store handle must be at least 2 lowercase letters, numbers, or hyphens.',
        );
      }

      return platform.commerce.onboardSeller({
        storeName: cleanName,
        slug: cleanSlug,
        description: description.trim() || undefined,
      });
    },
    onSuccess: async (sellerProfile) => {
      setFormError(null);
      queryClient.setQueryData(['commerce', 'seller', 'me'], sellerProfile);
      void queryClient.invalidateQueries({ queryKey: ['social', 'profile'] });
      void queryClient.invalidateQueries({ queryKey: ['commerce', 'sellers'] });
      await refreshSession();
      router.replace('/commerce/seller' as never);
    },
    onError: (err) => {
      setFormError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to create seller storefront.',
      );
    },
  });

  const isSubmitDisabled =
    onboardMutation.isPending ||
    storeName.trim().length < 2 ||
    slug.trim().length < 2;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-[#F5F6F8]"
    >
      {/* Top 56px Header */}
      <View
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <Flex
          align="center"
          style={{ height: spacing.headerHeight }}
          className="px-3 gap-2 w-full max-w-[680px] self-center"
        >
          <Pressable
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace('/(tabs)/profile')
            }
            accessibilityLabel="Back"
            className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
          >
            <Icon name="left" size={20} color={colors.text.primary} />
          </Pressable>
          <Text className="text-[20px] font-bold text-[#111827]">
            Open a Storefront
          </Text>
        </Flex>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {/* Value Proposition Banner */}
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
            <Flex align="center" className="gap-3 mb-2.5">
              <View className="w-12 h-12 rounded-2xl bg-[#F6EBFE] items-center justify-center">
                <Icon name="shop" size={24} color={colors.brand[700]} />
              </View>
              <View className="flex-1">
                <Text className="text-[17px] font-bold text-[#111827]">
                  Sell on the Marketplace
                </Text>
                <Text className="text-[12px] text-[#6B7280] mt-0.5">
                  Instant wallet settlement & built-in buyer chat
                </Text>
              </View>
            </Flex>

            <View className="gap-2 pt-2.5 border-t border-[#F3F4F6]">
              {[
                'Dedicated storefront & shoppable social posts',
                'Automated escrow protection with D+1 wallet payouts',
                'Direct order threads with buyers',
              ].map((point) => (
                <Flex key={point} align="center" className="gap-2">
                  <Icon
                    name="check-circle"
                    size={16}
                    color={colors.status.success}
                  />
                  <Text className="text-[13px] text-[#111827] flex-1">
                    {point}
                  </Text>
                </Flex>
              ))}
            </View>
          </View>

          {/* Storefront Details Form */}
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
            <Text className="text-[13px] font-semibold text-[#111827] mb-1.5">
              Store Name
            </Text>
            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center mb-3.5">
              <TextInput
                value={storeName}
                onChangeText={handleStoreNameChange}
                placeholder="e.g. Studio Ceramics"
                placeholderTextColor={colors.text.muted}
                maxLength={100}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            <Text className="text-[13px] font-semibold text-[#111827] mb-1.5">
              Store Handle (URL Slug)
            </Text>
            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center mb-3.5">
              <TextInput
                value={slug}
                onChangeText={handleSlugChange}
                placeholder="studio-ceramics"
                placeholderTextColor={colors.text.muted}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={60}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            <Text className="text-[13px] font-semibold text-[#111827] mb-1.5">
              Description (Optional)
            </Text>
            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl min-h-[84px] px-3 py-2">
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Tell buyers what your shop offers..."
                placeholderTextColor={colors.text.muted}
                multiline
                textAlignVertical="top"
                maxLength={500}
                className="text-[14px] text-[#111827] py-0 flex-1"
              />
            </View>
          </View>

          {formError ? (
            <Flex
              align="center"
              className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-3 gap-2"
            >
              <Icon
                name="exclamation-circle"
                size={16}
                color={colors.status.danger}
              />
              <Text className="text-[12px] text-[#EF4444] font-medium flex-1">
                {formError}
              </Text>
            </Flex>
          ) : null}

          <Button
            type="primary"
            disabled={isSubmitDisabled}
            loading={onboardMutation.isPending}
            onPress={() => onboardMutation.mutate()}
            style={{
              height: 48,
              borderRadius: 12,
              backgroundColor: colors.brand[700],
              borderColor: colors.brand[700],
            }}
          >
            <Text className="text-[15px] font-semibold text-[#FFFFFF]">
              {onboardMutation.isPending
                ? 'Creating Storefront...'
                : 'Create Storefront'}
            </Text>
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

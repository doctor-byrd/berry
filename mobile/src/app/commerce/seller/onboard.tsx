import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SdkError } from '@project/platform-sdk';
import { Box } from '../../../components/ui/box';
import { VStack } from '../../../components/ui/vstack';
import { HStack } from '../../../components/ui/hstack';
import { Heading } from '../../../components/ui/heading';
import { Text } from '../../../components/ui/text';
import { Pressable } from '../../../components/ui/pressable';
import { Input, InputField } from '../../../components/ui/input';
import { Button, ButtonText } from '../../../components/ui/button';
import { useAuth } from '../../../components/auth/AuthContext';
import { platform, queryClient } from '../../../lib/api';
import { colors, tw } from '../../../lib/design';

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

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-[#F5F6F8]"
    >
      {/* Top 56px Header */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center gap-2">
          <Pressable
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace('/(tabs)/profile')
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
            Open a Storefront
          </Heading>
        </HStack>
      </Box>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Value Proposition Banner */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
          <HStack className="items-center gap-3 mb-2.5">
            <Box className="w-12 h-12 rounded-2xl bg-[#F6EBFE] items-center justify-center">
              <Ionicons
                name="storefront"
                size={24}
                color={colors.brand[700]}
              />
            </Box>
            <VStack className="flex-1">
              <Heading className="text-[17px] font-bold text-[#111827]">
                Sell on the Marketplace
              </Heading>
              <Text className="text-[12px] text-[#6B7280] mt-0.5">
                Instant wallet settlement & built-in buyer chat
              </Text>
            </VStack>
          </HStack>

          <VStack className="gap-2 pt-2 border-t border-[#F3F4F6]">
            {[
              'Dedicated storefront & shoppable social posts',
              'Automated escrow protection with D+1 wallet payouts',
              'Direct order threads with buyers',
            ].map((point) => (
              <HStack key={point} className="items-center gap-2">
                <Ionicons
                  name="checkmark-circle"
                  size={16}
                  color={colors.status.success}
                />
                <Text className="text-[13px] text-[#111827] flex-1">
                  {point}
                </Text>
              </HStack>
            ))}
          </VStack>
        </Box>

        {/* Storefront Details Form */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
          <Text className="text-[13px] font-semibold text-[#111827] mb-1.5">
            Store Name
          </Text>
          <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 mb-3.5">
            <InputField
              value={storeName}
              onChangeText={handleStoreNameChange}
              placeholder="e.g. Studio Ceramics"
              placeholderTextColor={colors.text.muted}
              maxLength={100}
            />
          </Input>

          <Text className="text-[13px] font-semibold text-[#111827] mb-1.5">
            Store Handle (URL Slug)
          </Text>
          <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 mb-3.5">
            <InputField
              value={slug}
              onChangeText={handleSlugChange}
              placeholder="studio-ceramics"
              placeholderTextColor={colors.text.muted}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={60}
            />
          </Input>

          <Text className="text-[13px] font-semibold text-[#111827] mb-1.5">
            Description (Optional)
          </Text>
          <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-20 px-3 py-2">
            <InputField
              value={description}
              onChangeText={setDescription}
              placeholder="Tell buyers what your shop offers..."
              placeholderTextColor={colors.text.muted}
              multiline
              maxLength={500}
            />
          </Input>
        </Box>

        {formError ? (
          <Box className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3">
            <Text className="text-[12px] text-[#EF4444] font-medium">
              {formError}
            </Text>
          </Box>
        ) : null}

        <Button
          onPress={() => onboardMutation.mutate()}
          isDisabled={
            onboardMutation.isPending ||
            storeName.trim().length < 2 ||
            slug.trim().length < 2
          }
          className={tw.button.primary}
        >
          {onboardMutation.isPending ? (
            <ActivityIndicator color={colors.text.inverse} />
          ) : (
            <ButtonText className={tw.button.primaryText}>
              Create Storefront
            </ButtonText>
          )}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

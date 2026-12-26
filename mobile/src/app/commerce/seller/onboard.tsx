import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { SdkError } from '@project/platform-sdk';
import { useAuth } from '../../../components/auth/AuthContext';
import {
  BoxButton,
  Card,
  Input,
  TopNavigation,
} from '../../../components/ui';
import { platform, queryClient } from '../../../lib/api';
import { colors } from '../../../lib/design';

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
      className="flex-1 bg-surface-secondary"
    >
      <TopNavigation
        variant="sub"
        title="Open a Storefront"
        bordered
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace('/(tabs)/profile')
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {/* Value Proposition Card */}
          <Card>
            <View className="mb-3 flex-row items-center gap-3">
              <View className="h-12 w-12 items-center justify-center rounded-squircle bg-brand-50">
                <Ionicons
                  name="storefront-outline"
                  size={24}
                  color={colors.brand[700]}
                />
              </View>
              <View className="flex-1">
                <Text className="text-[17px] leading-[22px] font-bold text-text-primary">
                  Sell on the Marketplace
                </Text>
                <Text className="mt-0.5 text-[12px] leading-[16px] text-text-secondary">
                  Instant wallet settlement & built-in buyer chat
                </Text>
              </View>
            </View>

            <View className="gap-2 border-t border-border-subtle pt-3">
              {[
                'Dedicated storefront & shoppable social posts',
                'Automated escrow protection with D+1 wallet payouts',
                'Direct order threads with buyers',
              ].map((point) => (
                <View key={point} className="flex-row items-center gap-2">
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={colors.status.success}
                  />
                  <Text className="flex-1 text-[13px] leading-[18px] text-text-primary">
                    {point}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          {/* Storefront Details Form */}
          <Card>
            <View className="gap-3.5">
              <Input
                label="Store Name"
                value={storeName}
                onChangeText={handleStoreNameChange}
                placeholder="e.g. Studio Ceramics"
                maxLength={100}
              />

              <Input
                label="Store Handle (URL Slug)"
                value={slug}
                onChangeText={handleSlugChange}
                placeholder="studio-ceramics"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={60}
                helperText={
                  slug ? `Your shop handle will be @${slug}` : undefined
                }
              />

              <Input
                label="Description (Optional)"
                value={description}
                onChangeText={setDescription}
                placeholder="Tell buyers what your shop offers..."
                multiline
                maxLength={500}
              />
            </View>
          </Card>

          {formError ? (
            <View className="flex-row items-center gap-2 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3.5 py-3">
              <Ionicons
                name="alert-circle"
                size={16}
                color={colors.status.danger}
              />
              <Text className="flex-1 text-[12px] leading-[16px] font-medium text-status-danger">
                {formError}
              </Text>
            </View>
          ) : null}

          <BoxButton
            label={
              onboardMutation.isPending
                ? 'Creating Storefront...'
                : 'Create Storefront'
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={onboardMutation.isPending}
            disabled={isSubmitDisabled}
            onPress={() => onboardMutation.mutate()}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

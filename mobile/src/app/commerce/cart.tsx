import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import {
  CheckoutResult,
  SdkError,
  ShippingAddressInput,
} from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Input, InputField } from '../../components/ui/input';
import { Image } from '../../components/ui/image';
import { Button, ButtonText } from '../../components/ui/button';
import { useAuth } from '../../components/auth/AuthContext';
import { platform, queryClient } from '../../lib/api';
import { colors, tw } from '../../lib/design';

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

export default function CartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [fullName, setFullName] = useState(user?.displayName ?? '');
  const [streetLine1, setStreetLine1] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [countryCode, setCountryCode] = useState('US');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<CheckoutResult | null>(null);

  const idempotencyKeyRef = useRef<string>(
    `chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );

  const cartQuery = useQuery({
    queryKey: ['commerce', 'cart'],
    queryFn: () => platform.commerce.getCart(),
  });

  const walletQuery = useQuery({
    queryKey: ['finance', 'wallet'],
    queryFn: () => platform.finance.getWallet(),
  });

  const updateItemMutation = useMutation({
    mutationFn: (input: {
      sellerId: string;
      lineId: string;
      quantity: number;
    }) =>
      input.quantity <= 0
        ? platform.commerce.removeCartItem(input.sellerId, input.lineId)
        : platform.commerce.updateCartItem(input),
    onSuccess: (updated) => {
      queryClient.setQueryData(['commerce', 'cart'], updated);
    },
  });

  const cart = cartQuery.data;
  const primaryBalance = walletQuery.data?.balances[0];
  const decimals = primaryBalance?.decimals ?? 6;

  const hasInsufficientFunds =
    Boolean(cart && primaryBalance) &&
    BigInt(cart!.grandTotalMinor) > BigInt(primaryBalance!.available);

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      if (!cart || cart.groups.length === 0) {
        throw new Error('Your cart is empty.');
      }
      if (hasInsufficientFunds) {
        throw new Error('Insufficient wallet balance for this order.');
      }
      if (
        !fullName.trim() ||
        !streetLine1.trim() ||
        !city.trim() ||
        !postalCode.trim() ||
        countryCode.trim().length !== 2
      ) {
        throw new Error(
          'Please fill in full name, street address, city, postal code, and 2-letter country code.',
        );
      }

      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (hasHardware && isEnrolled) {
        const authRes = await LocalAuthentication.authenticateAsync({
          promptMessage: `Pay ${formatMinor(cart.grandTotalMinor, decimals)} ${
            cart.currency
          } into Escrow`,
          fallbackLabel: 'Use Passcode',
          disableDeviceFallback: false,
        });
        if (!authRes.success) {
          throw new Error('Authentication cancelled.');
        }
      }

      const shippingAddress: ShippingAddressInput = {
        fullName: fullName.trim(),
        streetLine1: streetLine1.trim(),
        city: city.trim(),
        province: province.trim() || undefined,
        postalCode: postalCode.trim(),
        countryCode: countryCode.trim().toUpperCase(),
      };

      return platform.commerce.checkout({
        shippingAddress,
        idempotencyKey: idempotencyKeyRef.current,
      });
    },
    onSuccess: (res) => {
      setCheckoutError(null);
      setReceipt(res);
      void queryClient.invalidateQueries({ queryKey: ['commerce', 'cart'] });
      void queryClient.invalidateQueries({ queryKey: ['commerce', 'orders'] });
      void queryClient.invalidateQueries({ queryKey: ['finance', 'wallet'] });
    },
    onError: (err) => {
      setCheckoutError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Checkout failed. Please try again.',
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
        <HStack className="h-14 px-3 items-center justify-between">
          <HStack className="items-center gap-2">
            <Pressable
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.replace('/commerce' as never)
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
              Cart
            </Heading>
          </HStack>

          {cart && cart.totalItemCount > 0 ? (
            <Text className="text-[13px] font-medium text-[#6B7280] pr-2">
              {cart.totalItemCount} {cart.totalItemCount === 1 ? 'item' : 'items'}
            </Text>
          ) : null}
        </HStack>
      </Box>

      {receipt ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 16, paddingBottom: 36 }}
        >
          <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-6 items-center">
            <Box className="w-16 h-16 rounded-full bg-[#ECFDF5] items-center justify-center mb-3">
              <Ionicons
                name="checkmark-circle"
                size={40}
                color={colors.status.success}
              />
            </Box>

            <Heading className="text-[20px] font-bold text-[#111827]">
              Order Placed
            </Heading>
            <Text className="text-[28px] font-bold text-[#7214B8] mt-1.5">
              {formatMinor(receipt.grandTotalMinor, decimals)}{' '}
              {receipt.currency}
            </Text>
            <Text className="text-[12px] text-[#6B7280] text-center mt-1">
              {receipt.orders.length}{' '}
              {receipt.orders.length === 1 ? 'order' : 'orders'} created & held
              safely in escrow
            </Text>

            <VStack className="w-full gap-2.5 mt-6">
              <Button
                onPress={() => router.replace('/commerce/orders' as never)}
                className={tw.button.primary}
              >
                <ButtonText className={tw.button.primaryText}>
                  Track My Orders
                </ButtonText>
              </Button>
              <Button
                onPress={() => router.replace('/commerce' as never)}
                className={tw.button.ghost}
              >
                <ButtonText className={tw.button.ghostText}>
                  Continue Shopping
                </ButtonText>
              </Button>
            </VStack>
          </Box>
        </ScrollView>
      ) : cartQuery.isLoading ? (
        <Box className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
        </Box>
      ) : !cart || cart.groups.length === 0 ? (
        <VStack className="flex-1 items-center justify-center px-6" space="sm">
          <Box className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-1">
            <Ionicons
              name="cart-outline"
              size={28}
              color={colors.brand[700]}
            />
          </Box>
          <Heading className="text-[17px] font-bold text-[#111827]">
            Your cart is empty
          </Heading>
          <Text className="text-[13px] text-[#6B7280] text-center">
            Browse marketplace shops and add items to check out with your
            wallet.
          </Text>
          <Button
            onPress={() => router.replace('/commerce' as never)}
            className={`${tw.button.primary} mt-3 px-6`}
          >
            <ButtonText className={tw.button.primaryText}>
              Browse Marketplace
            </ButtonText>
          </Button>
        </VStack>
      ) : (
        <>
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Seller-Grouped Cart Cards */}
            {cart.groups.map((group) => (
              <Box
                key={group.sellerId}
                className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden"
              >
                <HStack className="px-4 py-3 bg-[#F6EBFE]/50 border-b border-[#E5E7EB] items-center gap-2">
                  <Ionicons
                    name="storefront-outline"
                    size={16}
                    color={colors.brand[700]}
                  />
                  <Text className="text-[14px] font-bold text-[#111827]">
                    {group.sellerName}
                  </Text>
                </HStack>

                {group.lines.map((line) => (
                  <HStack
                    key={line.lineId}
                    className="px-4 py-3 border-b border-[#F3F4F6] items-center gap-3"
                  >
                    <Box className="w-14 h-14 rounded-xl bg-[#F5F6F8] items-center justify-center overflow-hidden">
                      {line.thumbnailUrl ? (
                        <Image
                          source={{ uri: line.thumbnailUrl }}
                          alt={line.productName}
                          className="w-14 h-14"
                          resizeMode="cover"
                        />
                      ) : (
                        <Ionicons
                          name="cube-outline"
                          size={22}
                          color={colors.text.muted}
                        />
                      )}
                    </Box>

                    <VStack className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-[14px] font-semibold text-[#111827]"
                      >
                        {line.productName}
                      </Text>
                      <Text className="text-[12px] text-[#6B7280]">
                        {line.variantName}
                      </Text>
                      <Text className="text-[13px] font-bold text-[#7214B8] mt-0.5">
                        {formatMinor(line.lineTotalMinor, decimals)}{' '}
                        {group.currency}
                      </Text>
                    </VStack>

                    {/* Quantity Controls */}
                    <HStack className="items-center gap-2">
                      <Pressable
                        onPress={() =>
                          updateItemMutation.mutate({
                            sellerId: group.sellerId,
                            lineId: line.lineId,
                            quantity: line.quantity - 1,
                          })
                        }
                        disabled={updateItemMutation.isPending}
                        className="w-7 h-7 rounded-lg bg-[#F5F6F8] items-center justify-center"
                      >
                        <Ionicons
                          name={line.quantity === 1 ? 'trash-outline' : 'remove'}
                          size={15}
                          color={
                            line.quantity === 1
                              ? colors.status.danger
                              : colors.text.primary
                          }
                        />
                      </Pressable>

                      <Text className="text-[13px] font-bold text-[#111827] w-5 text-center">
                        {line.quantity}
                      </Text>

                      <Pressable
                        onPress={() =>
                          updateItemMutation.mutate({
                            sellerId: group.sellerId,
                            lineId: line.lineId,
                            quantity: line.quantity + 1,
                          })
                        }
                        disabled={updateItemMutation.isPending}
                        className="w-7 h-7 rounded-lg bg-[#F5F6F8] items-center justify-center"
                      >
                        <Ionicons
                          name="add"
                          size={15}
                          color={colors.text.primary}
                        />
                      </Pressable>
                    </HStack>
                  </HStack>
                ))}

                <HStack className="px-4 py-2.5 justify-between items-center bg-[#FAFAFA]">
                  <Text className="text-[12px] text-[#6B7280]">
                    Shipping: {formatMinor(group.shippingMinor, decimals)}{' '}
                    {group.currency}
                  </Text>
                  <Text className="text-[13px] font-bold text-[#111827]">
                    Subtotal: {formatMinor(group.totalMinor, decimals)}{' '}
                    {group.currency}
                  </Text>
                </HStack>
              </Box>
            ))}

            {/* Shipping Address Card */}
            <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
              <Heading className="text-[15px] font-bold text-[#111827] mb-3">
                Shipping Address
              </Heading>

              <VStack className="gap-2.5">
                <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
                  <InputField
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="Full Name"
                    placeholderTextColor={colors.text.muted}
                  />
                </Input>

                <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
                  <InputField
                    value={streetLine1}
                    onChangeText={setStreetLine1}
                    placeholder="Street Address"
                    placeholderTextColor={colors.text.muted}
                  />
                </Input>

                <HStack className="gap-2">
                  <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 flex-1">
                    <InputField
                      value={city}
                      onChangeText={setCity}
                      placeholder="City"
                      placeholderTextColor={colors.text.muted}
                    />
                  </Input>

                  <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 w-28">
                    <InputField
                      value={province}
                      onChangeText={setProvince}
                      placeholder="State"
                      placeholderTextColor={colors.text.muted}
                    />
                  </Input>
                </HStack>

                <HStack className="gap-2">
                  <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 flex-1">
                    <InputField
                      value={postalCode}
                      onChangeText={setPostalCode}
                      placeholder="Postal Code"
                      placeholderTextColor={colors.text.muted}
                    />
                  </Input>

                  <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 w-24">
                    <InputField
                      value={countryCode}
                      onChangeText={setCountryCode}
                      placeholder="US"
                      maxLength={2}
                      autoCapitalize="characters"
                      placeholderTextColor={colors.text.muted}
                    />
                  </Input>
                </HStack>
              </VStack>
            </Box>

            {/* Wallet Payment & Escrow Summary */}
            <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
              <HStack className="items-center justify-between mb-2">
                <Text className="text-[13px] text-[#6B7280]">
                  Wallet Available
                </Text>
                <Text className="text-[13px] font-bold text-[#111827]">
                  {primaryBalance
                    ? `${formatMinor(primaryBalance.available, decimals)} ${
                        primaryBalance.currency
                      }`
                    : '0.00 USDC'}
                </Text>
              </HStack>

              <HStack className="items-center gap-1.5 bg-[#F6EBFE] px-3 py-2 rounded-xl">
                <Ionicons
                  name="shield-checkmark"
                  size={16}
                  color={colors.brand[700]}
                />
                <Text className="text-[12px] font-medium text-[#560591] flex-1">
                  Protected by Escrow — funds are held securely until your order
                  is fulfilled.
                </Text>
              </HStack>
            </Box>

            {hasInsufficientFunds ? (
              <Box className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3">
                <Text className="text-[12px] text-[#EF4444] font-medium">
                  Insufficient wallet balance. Deposit funds to complete
                  checkout.
                </Text>
              </Box>
            ) : null}

            {checkoutError ? (
              <Box className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3">
                <Text className="text-[12px] text-[#EF4444] font-medium">
                  {checkoutError}
                </Text>
              </Box>
            ) : null}
          </ScrollView>

          {/* Sticky Bottom Checkout Bar */}
          <Box
            style={{ paddingBottom: Math.max(insets.bottom, 10) }}
            className="bg-[#FFFFFF] border-t border-[#E5E7EB] px-4 pt-3"
          >
            <HStack className="items-center justify-between gap-3">
              <VStack>
                <Text className="text-[11px] text-[#6B7280]">Grand Total</Text>
                <Heading className="text-[20px] font-bold text-[#111827]">
                  {formatMinor(cart.grandTotalMinor, decimals)} {cart.currency}
                </Heading>
              </VStack>

              <Button
                onPress={() => checkoutMutation.mutate()}
                isDisabled={checkoutMutation.isPending || hasInsufficientFunds}
                className={`${tw.button.primary} px-6`}
              >
                {checkoutMutation.isPending ? (
                  <ActivityIndicator color={colors.text.inverse} />
                ) : (
                  <ButtonText className={tw.button.primaryText}>
                    Pay & Place Order
                  </ButtonText>
                )}
              </Button>
            </HStack>
          </Box>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

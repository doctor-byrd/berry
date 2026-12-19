import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import { Button, Flex, Icon } from '@ant-design/react-native';
import {
  CheckoutResult,
  SdkError,
  ShippingAddressInput,
} from '@project/platform-sdk';
import { useAuth } from '../../components/auth/AuthContext';
import { platform, queryClient } from '../../lib/api';
import { colors, spacing } from '../../lib/design';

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
                  : router.replace('/commerce' as never)
              }
              accessibilityLabel="Back"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Icon name="left" size={20} color={colors.text.primary} />
            </Pressable>
            <Text className="text-[20px] font-bold text-[#111827]">Cart</Text>
          </Flex>

          {cart && cart.totalItemCount > 0 ? (
            <Text className="text-[13px] font-medium text-[#6B7280] pr-2">
              {cart.totalItemCount}{' '}
              {cart.totalItemCount === 1 ? 'item' : 'items'}
            </Text>
          ) : null}
        </Flex>
      </View>

      {receipt ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 36 }}
        >
          <View className="w-full max-w-[680px] self-center p-4">
            <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-6 items-center">
              <View className="w-16 h-16 rounded-full bg-[#ECFDF5] items-center justify-center mb-3">
                <Icon
                  name="check-circle"
                  size={40}
                  color={colors.status.success}
                />
              </View>

              <Text className="text-[20px] font-bold text-[#111827]">
                Order Placed
              </Text>
              <Text className="text-[28px] font-bold text-[#7214B8] mt-1.5">
                {formatMinor(receipt.grandTotalMinor, decimals)}{' '}
                {receipt.currency}
              </Text>
              <Text className="text-[12px] text-[#6B7280] text-center mt-1">
                {receipt.orders.length}{' '}
                {receipt.orders.length === 1 ? 'order' : 'orders'} created &
                held safely in escrow
              </Text>

              <View className="w-full gap-2.5 mt-6">
                <Button
                  type="primary"
                  onPress={() => router.replace('/commerce/orders' as never)}
                  style={{
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: colors.brand[700],
                    borderColor: colors.brand[700],
                  }}
                >
                  <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                    Track My Orders
                  </Text>
                </Button>
                <Button
                  onPress={() => router.replace('/commerce' as never)}
                  style={{
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: colors.surface.primary,
                    borderColor: colors.border.hairline,
                  }}
                >
                  <Text className="text-[14px] font-medium text-[#111827]">
                    Continue Shopping
                  </Text>
                </Button>
              </View>
            </View>
          </View>
        </ScrollView>
      ) : cartQuery.isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
        </View>
      ) : !cart || cart.groups.length === 0 ? (
        <View className="flex-1 items-center justify-center px-6 gap-2.5">
          <View className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-1">
            <Icon name="shopping-cart" size={28} color={colors.brand[700]} />
          </View>
          <Text className="text-[17px] font-bold text-[#111827]">
            Your cart is empty
          </Text>
          <Text className="text-[13px] text-[#6B7280] text-center">
            Browse marketplace shops and add items to check out with your
            wallet.
          </Text>
          <View className="mt-2">
            <Button
              type="primary"
              onPress={() => router.replace('/commerce' as never)}
              style={{
                height: 46,
                borderRadius: 12,
                paddingHorizontal: 24,
                backgroundColor: colors.brand[700],
                borderColor: colors.brand[700],
              }}
            >
              <Text className="text-[14px] font-semibold text-[#FFFFFF]">
                Browse Marketplace
              </Text>
            </Button>
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 32 }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="w-full max-w-[680px] self-center p-4 gap-3">
              {/* Seller-Grouped Cart Cards */}
              {cart.groups.map((group) => (
                <View
                  key={group.sellerId}
                  className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden"
                >
                  <Flex
                    align="center"
                    className="px-4 py-3 bg-[#F6EBFE]/50 border-b border-[#E5E7EB] gap-2"
                  >
                    <Icon name="shop" size={16} color={colors.brand[700]} />
                    <Text className="text-[14px] font-bold text-[#111827]">
                      {group.sellerName}
                    </Text>
                  </Flex>

                  {group.lines.map((line) => (
                    <Flex
                      key={line.lineId}
                      align="center"
                      className="px-4 py-3 border-b border-[#F3F4F6] gap-3"
                    >
                      <View className="w-14 h-14 rounded-xl bg-[#F5F6F8] items-center justify-center overflow-hidden">
                        {line.thumbnailUrl ? (
                          <Image
                            source={{ uri: line.thumbnailUrl }}
                            accessibilityLabel={line.productName}
                            className="w-14 h-14"
                            resizeMode="cover"
                          />
                        ) : (
                          <Icon
                            name="inbox"
                            size={22}
                            color={colors.text.muted}
                          />
                        )}
                      </View>

                      <View className="flex-1">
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
                      </View>

                      {/* Quantity Controls */}
                      <Flex align="center" className="gap-2">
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
                          <Icon
                            name={line.quantity === 1 ? 'delete' : 'minus'}
                            size={14}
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
                          <Icon
                            name="plus"
                            size={14}
                            color={colors.text.primary}
                          />
                        </Pressable>
                      </Flex>
                    </Flex>
                  ))}

                  <Flex
                    justify="between"
                    align="center"
                    className="px-4 py-2.5 bg-[#FAFAFA]"
                  >
                    <Text className="text-[12px] text-[#6B7280]">
                      Shipping: {formatMinor(group.shippingMinor, decimals)}{' '}
                      {group.currency}
                    </Text>
                    <Text className="text-[13px] font-bold text-[#111827]">
                      Subtotal: {formatMinor(group.totalMinor, decimals)}{' '}
                      {group.currency}
                    </Text>
                  </Flex>
                </View>
              ))}

              {/* Shipping Address Card */}
              <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
                <Text className="text-[15px] font-bold text-[#111827] mb-3">
                  Shipping Address
                </Text>

                <View className="gap-2.5">
                  <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
                    <TextInput
                      value={fullName}
                      onChangeText={setFullName}
                      placeholder="Full Name"
                      placeholderTextColor={colors.text.muted}
                      className="text-[14px] text-[#111827] py-0"
                    />
                  </View>

                  <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
                    <TextInput
                      value={streetLine1}
                      onChangeText={setStreetLine1}
                      placeholder="Street Address"
                      placeholderTextColor={colors.text.muted}
                      className="text-[14px] text-[#111827] py-0"
                    />
                  </View>

                  <Flex align="center" className="gap-2">
                    <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center flex-1">
                      <TextInput
                        value={city}
                        onChangeText={setCity}
                        placeholder="City"
                        placeholderTextColor={colors.text.muted}
                        className="text-[14px] text-[#111827] py-0"
                      />
                    </View>

                    <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center w-28">
                      <TextInput
                        value={province}
                        onChangeText={setProvince}
                        placeholder="State"
                        placeholderTextColor={colors.text.muted}
                        className="text-[14px] text-[#111827] py-0"
                      />
                    </View>
                  </Flex>

                  <Flex align="center" className="gap-2">
                    <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center flex-1">
                      <TextInput
                        value={postalCode}
                        onChangeText={setPostalCode}
                        placeholder="Postal Code"
                        placeholderTextColor={colors.text.muted}
                        className="text-[14px] text-[#111827] py-0"
                      />
                    </View>

                    <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center w-24">
                      <TextInput
                        value={countryCode}
                        onChangeText={setCountryCode}
                        placeholder="US"
                        maxLength={2}
                        autoCapitalize="characters"
                        placeholderTextColor={colors.text.muted}
                        className="text-[14px] text-[#111827] py-0"
                      />
                    </View>
                  </Flex>
                </View>
              </View>

              {/* Wallet Payment & Escrow Summary */}
              <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
                <Flex justify="between" align="center" className="mb-2">
                  <Text className="text-[13px] text-[#6B7280]">
                    Wallet Available
                  </Text>
                  <Text className="text-[13px] font-bold text-[#111827]">
                    {primaryBalance
                      ? `${formatMinor(primaryBalance.available, decimals)} ${
                          primaryBalance.currency
                        }`
                      : '$0.00'}
                  </Text>
                </Flex>

                <Flex
                  align="center"
                  className="gap-1.5 bg-[#F6EBFE] px-3 py-2 rounded-xl"
                >
                  <Icon
                    name="safety-certificate"
                    size={16}
                    color={colors.brand[700]}
                  />
                  <Text className="text-[12px] font-medium text-[#560591] flex-1">
                    Protected by Escrow — funds are held securely until your
                    order is fulfilled.
                  </Text>
                </Flex>
              </View>

              {hasInsufficientFunds ? (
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
                    Insufficient wallet balance. Deposit funds to complete
                    checkout.
                  </Text>
                </Flex>
              ) : null}

              {checkoutError ? (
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
                    {checkoutError}
                  </Text>
                </Flex>
              ) : null}
            </View>
          </ScrollView>

          {/* Sticky Bottom Checkout Bar */}
          <View
            style={{ paddingBottom: Math.max(insets.bottom, 10) }}
            className="bg-[#FFFFFF] border-t border-[#E5E7EB] px-4 pt-3"
          >
            <Flex
              justify="between"
              align="center"
              className="gap-3 w-full max-w-[680px] self-center"
            >
              <View>
                <Text className="text-[11px] text-[#6B7280]">Grand Total</Text>
                <Text className="text-[20px] font-bold text-[#111827]">
                  {formatMinor(cart.grandTotalMinor, decimals)} {cart.currency}
                </Text>
              </View>

              <Button
                type="primary"
                disabled={checkoutMutation.isPending || hasInsufficientFunds}
                loading={checkoutMutation.isPending}
                onPress={() => checkoutMutation.mutate()}
                style={{
                  height: 48,
                  borderRadius: 12,
                  paddingHorizontal: 24,
                  backgroundColor: colors.brand[700],
                  borderColor: colors.brand[700],
                }}
              >
                <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                  {checkoutMutation.isPending
                    ? 'Placing Order...'
                    : 'Pay & Place Order'}
                </Text>
              </Button>
            </Flex>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

import React, { useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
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
import { useAuth } from '../../components/auth/AuthContext';
import {
  BoxButton,
  Card,
  Empty,
  Input,
  Spinner,
  TopNavigation,
} from '../../components/ui';
import { platform, queryClient } from '../../lib/api';
import { colors } from '../../lib/design';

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
      className="flex-1 bg-surface-secondary"
    >
      <TopNavigation
        variant="sub"
        title="Cart"
        bordered
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace('/commerce' as never)
        }
        rightSlot={
          cart && cart.totalItemCount > 0 ? (
            <Text className="pr-1 text-[13px] leading-[18px] font-medium text-text-secondary">
              {cart.totalItemCount}{' '}
              {cart.totalItemCount === 1 ? 'item' : 'items'}
            </Text>
          ) : undefined
        }
      />

      {receipt ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 36 }}
        >
          <View className="w-full max-w-[680px] self-center p-4">
            <Card bodyClassName="p-6 items-center">
              <View className="mb-3 h-16 w-16 items-center justify-center rounded-full bg-status-success/10">
                <Ionicons
                  name="checkmark-circle"
                  size={40}
                  color={colors.status.success}
                />
              </View>

              <Text className="text-[20px] leading-[26px] font-bold text-text-primary">
                Order Placed
              </Text>
              <Text className="mt-1.5 text-[28px] leading-[34px] font-bold text-brand-700">
                {formatMinor(receipt.grandTotalMinor, decimals)}{' '}
                {receipt.currency}
              </Text>
              <Text className="mt-1 text-center text-[12px] leading-[16px] text-text-secondary">
                {receipt.orders.length}{' '}
                {receipt.orders.length === 1 ? 'order' : 'orders'} created &
                held safely in escrow
              </Text>

              <View className="mt-6 w-full gap-2.5">
                <BoxButton
                  label="Track My Orders"
                  variant="primary"
                  size="lg"
                  fullWidth
                  onPress={() => router.replace('/commerce/orders' as never)}
                />
                <BoxButton
                  label="Continue Shopping"
                  variant="outline"
                  size="md"
                  fullWidth
                  onPress={() => router.replace('/commerce' as never)}
                />
              </View>
            </Card>
          </View>
        </ScrollView>
      ) : cartQuery.isLoading ? (
        <View className="flex-1 items-center justify-center">
          <Spinner size="lg" tone="brand" />
        </View>
      ) : !cart || cart.groups.length === 0 ? (
        <Empty
          icon={
            <Ionicons
              name="cart-outline"
              size={28}
              color={colors.brand[700]}
            />
          }
          title="Your cart is empty"
          description="Browse marketplace shops and add items to check out with your wallet."
          actionLabel="Browse Marketplace"
          onAction={() => router.replace('/commerce' as never)}
        />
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
                <Card key={group.sellerId} bodyClassName="p-0">
                  <View className="flex-row items-center gap-2 border-b border-border-hairline bg-brand-50/50 px-4 py-3">
                    <Ionicons
                      name="storefront-outline"
                      size={16}
                      color={colors.brand[700]}
                    />
                    <Text className="text-[14px] leading-[19px] font-bold text-text-primary">
                      {group.sellerName}
                    </Text>
                  </View>

                  {group.lines.map((line) => (
                    <View
                      key={line.lineId}
                      className="flex-row items-center gap-3 border-b border-border-subtle px-4 py-3"
                    >
                      <View className="h-14 w-14 items-center justify-center overflow-hidden rounded-lg bg-surface-secondary">
                        {line.thumbnailUrl ? (
                          <Image
                            source={{ uri: line.thumbnailUrl }}
                            accessibilityLabel={line.productName}
                            className="h-14 w-14"
                            resizeMode="cover"
                          />
                        ) : (
                          <Ionicons
                            name="cube-outline"
                            size={22}
                            color={colors.text.muted}
                          />
                        )}
                      </View>

                      <View className="flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-[14px] leading-[19px] font-semibold text-text-primary"
                        >
                          {line.productName}
                        </Text>
                        <Text className="text-[12px] leading-[16px] text-text-secondary">
                          {line.variantName}
                        </Text>
                        <Text className="mt-0.5 text-[13px] leading-[18px] font-bold text-brand-700">
                          {formatMinor(line.lineTotalMinor, decimals)}{' '}
                          {group.currency}
                        </Text>
                      </View>

                      {/* Quantity Controls */}
                      <View className="flex-row items-center gap-2">
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={
                            line.quantity === 1
                              ? `Remove ${line.productName}`
                              : `Decrease ${line.productName} quantity`
                          }
                          onPress={() =>
                            updateItemMutation.mutate({
                              sellerId: group.sellerId,
                              lineId: line.lineId,
                              quantity: line.quantity - 1,
                            })
                          }
                          disabled={updateItemMutation.isPending}
                          className="h-7 w-7 items-center justify-center rounded-sm bg-surface-secondary active:bg-surface-tertiary"
                        >
                          <Ionicons
                            name={
                              line.quantity === 1 ? 'trash-outline' : 'remove'
                            }
                            size={14}
                            color={
                              line.quantity === 1
                                ? colors.status.danger
                                : colors.text.primary
                            }
                          />
                        </Pressable>

                        <Text className="w-5 text-center text-[13px] leading-[18px] font-bold text-text-primary">
                          {line.quantity}
                        </Text>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Increase ${line.productName} quantity`}
                          onPress={() =>
                            updateItemMutation.mutate({
                              sellerId: group.sellerId,
                              lineId: line.lineId,
                              quantity: line.quantity + 1,
                            })
                          }
                          disabled={updateItemMutation.isPending}
                          className="h-7 w-7 items-center justify-center rounded-sm bg-surface-secondary active:bg-surface-tertiary"
                        >
                          <Ionicons
                            name="add"
                            size={14}
                            color={colors.text.primary}
                          />
                        </Pressable>
                      </View>
                    </View>
                  ))}

                  <View className="flex-row items-center justify-between bg-surface-secondary/50 px-4 py-2.5">
                    <Text className="text-[12px] leading-[16px] text-text-secondary">
                      Shipping: {formatMinor(group.shippingMinor, decimals)}{' '}
                      {group.currency}
                    </Text>
                    <Text className="text-[13px] leading-[18px] font-bold text-text-primary">
                      Subtotal: {formatMinor(group.totalMinor, decimals)}{' '}
                      {group.currency}
                    </Text>
                  </View>
                </Card>
              ))}

              {/* Shipping Address Card */}
              <Card>
                <Text className="mb-3 text-[15px] leading-[20px] font-bold text-text-primary">
                  Shipping Address
                </Text>

                <View className="gap-2.5">
                  <Input
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="Full Name"
                  />

                  <Input
                    value={streetLine1}
                    onChangeText={setStreetLine1}
                    placeholder="Street Address"
                  />

                  <View className="flex-row items-center gap-2">
                    <Input
                      value={city}
                      onChangeText={setCity}
                      placeholder="City"
                      containerClassName="flex-1"
                    />

                    <Input
                      value={province}
                      onChangeText={setProvince}
                      placeholder="State"
                      containerClassName="w-28"
                    />
                  </View>

                  <View className="flex-row items-center gap-2">
                    <Input
                      value={postalCode}
                      onChangeText={setPostalCode}
                      placeholder="Postal Code"
                      containerClassName="flex-1"
                    />

                    <Input
                      value={countryCode}
                      onChangeText={setCountryCode}
                      placeholder="US"
                      maxLength={2}
                      autoCapitalize="characters"
                      clearable={false}
                      containerClassName="w-24"
                    />
                  </View>
                </View>
              </Card>

              {/* Wallet Payment & Escrow Summary */}
              <Card>
                <View className="mb-2 flex-row items-center justify-between">
                  <Text className="text-[13px] leading-[18px] text-text-secondary">
                    Wallet Available
                  </Text>
                  <Text className="text-[13px] leading-[18px] font-bold text-text-primary">
                    {primaryBalance
                      ? `${formatMinor(primaryBalance.available, decimals)} ${
                          primaryBalance.currency
                        }`
                      : '$0.00'}
                  </Text>
                </View>

                <View className="flex-row items-center gap-2 rounded-lg bg-brand-50 px-3 py-2.5">
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={16}
                    color={colors.brand[700]}
                  />
                  <Text className="flex-1 text-[12px] leading-[16px] font-medium text-brand-900">
                    Protected by Escrow — funds are held securely until your
                    order is fulfilled.
                  </Text>
                </View>
              </Card>

              {hasInsufficientFunds ? (
                <View className="flex-row items-center gap-2 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3.5 py-3">
                  <Ionicons
                    name="alert-circle"
                    size={16}
                    color={colors.status.danger}
                  />
                  <Text className="flex-1 text-[12px] leading-[16px] font-medium text-status-danger">
                    Insufficient wallet balance. Deposit funds to complete
                    checkout.
                  </Text>
                </View>
              ) : null}

              {checkoutError ? (
                <View className="flex-row items-center gap-2 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3.5 py-3">
                  <Ionicons
                    name="alert-circle"
                    size={16}
                    color={colors.status.danger}
                  />
                  <Text className="flex-1 text-[12px] leading-[16px] font-medium text-status-danger">
                    {checkoutError}
                  </Text>
                </View>
              ) : null}
            </View>
          </ScrollView>

          {/* Sticky Bottom Checkout Bar */}
          <View
            style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            className="border-t border-border-hairline bg-surface-primary px-4 pt-3"
          >
            <View className="w-full max-w-[680px] self-center flex-row items-center justify-between gap-3">
              <View>
                <Text className="text-[11px] leading-[14px] text-text-secondary">
                  Grand Total
                </Text>
                <Text className="text-[20px] leading-[26px] font-bold text-text-primary">
                  {formatMinor(cart.grandTotalMinor, decimals)} {cart.currency}
                </Text>
              </View>

              <BoxButton
                label={
                  checkoutMutation.isPending
                    ? 'Placing Order...'
                    : 'Pay & Place Order'
                }
                variant="primary"
                size="lg"
                loading={checkoutMutation.isPending}
                disabled={hasInsufficientFunds}
                onPress={() => checkoutMutation.mutate()}
              />
            </View>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

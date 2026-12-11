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
import { Order, OrderStatus, SdkError } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Image } from '../../components/ui/image';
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

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

const STATUS_META: Record<
  OrderStatus,
  { label: string; bg: string; text: string }
> = {
  payment_pending: { label: 'Payment Pending', bg: '#FFFBEB', text: '#F59E0B' },
  paid: { label: 'Paid (Escrow)', bg: '#F6EBFE', text: '#7214B8' },
  processing: { label: 'Processing', bg: '#F6EBFE', text: '#7214B8' },
  shipped: { label: 'Shipped', bg: '#EFF6FF', text: '#2563EB' },
  delivered: { label: 'Delivered', bg: '#ECFDF5', text: '#10B981' },
  cancelled: { label: 'Cancelled', bg: '#F3F4F6', text: '#6B7280' },
  return_requested: { label: 'Return Requested', bg: '#FFFBEB', text: '#D97706' },
  refunded: { label: 'Refunded', bg: '#ECFDF5', text: '#10B981' },
};

const RETURNABLE_STATUSES = new Set<OrderStatus>([
  'paid',
  'processing',
  'shipped',
  'delivered',
]);

export default function BuyerOrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [returnTargetOrder, setReturnTargetOrder] = useState<Order | null>(
    null,
  );
  const [returnReason, setReturnReason] = useState('');
  const [returnError, setReturnError] = useState<string | null>(null);

  const ordersQuery = useQuery({
    queryKey: ['commerce', 'orders', 'buyer'],
    queryFn: () => platform.commerce.listBuyerOrders({ limit: 40 }),
  });

  const returnMutation = useMutation({
    mutationFn: async () => {
      if (!returnTargetOrder) throw new Error('No order selected.');
      if (returnReason.trim().length < 5) {
        throw new Error('Please provide at least 5 characters for the reason.');
      }
      return platform.commerce.requestReturn(returnTargetOrder.id, {
        reason: returnReason.trim(),
      });
    },
    onSuccess: (dispute) => {
      setReturnTargetOrder(null);
      setReturnReason('');
      setReturnError(null);
      void queryClient.invalidateQueries({ queryKey: ['commerce', 'orders'] });
      if (dispute.commRoomId) {
        router.push(`/chats/${dispute.commRoomId}` as never);
      }
    },
    onError: (err) => {
      setReturnError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to submit return request.',
      );
    },
  });

  const orders: Order[] = ordersQuery.data?.items ?? [];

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
              My Orders
            </Heading>
          </HStack>

          <Pressable
            onPress={() => router.push('/commerce' as never)}
            className="bg-[#F6EBFE] px-3 py-1.5 rounded-full"
          >
            <Text className="text-[12px] font-semibold text-[#560591]">
              Shop
            </Text>
          </Pressable>
        </HStack>
      </Box>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={ordersQuery.isRefetching}
            onRefresh={() => void ordersQuery.refetch()}
            tintColor={colors.brand[700]}
          />
        }
      >
        {ordersQuery.isLoading ? (
          <Box className="py-12 items-center">
            <ActivityIndicator size="large" color={colors.brand[700]} />
          </Box>
        ) : orders.length === 0 ? (
          <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] py-12 px-4 items-center">
            <Ionicons
              name="receipt-outline"
              size={34}
              color={colors.text.muted}
            />
            <Text className="text-[15px] font-semibold text-[#111827] mt-2">
              No orders yet
            </Text>
            <Text className="text-[12px] text-[#6B7280] text-center mt-1">
              Your marketplace purchases and tracking updates will appear here.
            </Text>
            <Button
              onPress={() => router.replace('/commerce' as never)}
              className={`${tw.button.primary} mt-4 px-6`}
            >
              <ButtonText className={tw.button.primaryText}>
                Browse Marketplace
              </ButtonText>
            </Button>
          </Box>
        ) : (
          orders.map((order) => {
            const badge = STATUS_META[order.status] ?? STATUS_META.paid;
            const canRequestReturn = RETURNABLE_STATUSES.has(order.status);

            return (
              <Box
                key={order.id}
                className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden"
              >
                {/* Order Header */}
                <HStack className="px-4 py-3 border-b border-[#E5E7EB] items-center justify-between">
                  <VStack className="flex-1 mr-2">
                    <Text
                      numberOfLines={1}
                      className="text-[14px] font-bold text-[#111827]"
                    >
                      {order.sellerName}
                    </Text>
                    <Text className="text-[11px] text-[#9CA3AF]">
                      Order #{order.code} •{' '}
                      {new Date(order.createdAt).toLocaleDateString()}
                    </Text>
                  </VStack>

                  <Box
                    style={{ backgroundColor: badge.bg }}
                    className="px-2.5 py-1 rounded-full"
                  >
                    <Text
                      style={{ color: badge.text }}
                      className="text-[11px] font-bold"
                    >
                      {badge.label}
                    </Text>
                  </Box>
                </HStack>

                {/* Order Line Items */}
                {order.lines.map((line) => (
                  <HStack
                    key={line.lineId}
                    className="px-4 py-3 border-b border-[#F3F4F6] items-center gap-3"
                  >
                    <Box className="w-12 h-12 rounded-xl bg-[#F5F6F8] items-center justify-center overflow-hidden">
                      {line.thumbnailUrl ? (
                        <Image
                          source={{ uri: line.thumbnailUrl }}
                          alt={line.productName}
                          className="w-12 h-12"
                          resizeMode="cover"
                        />
                      ) : (
                        <Ionicons
                          name="cube-outline"
                          size={20}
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
                        {line.variantName} × {line.quantity}
                      </Text>
                    </VStack>

                    <Text className="text-[13px] font-bold text-[#111827]">
                      {formatMinor(line.lineTotalMinor)} {order.currency}
                    </Text>
                  </HStack>
                ))}

                {/* Tracking Banner (if shipped) */}
                {order.trackingCode ? (
                  <HStack className="px-4 py-2.5 bg-[#EFF6FF] border-b border-[#E5E7EB] items-center justify-between">
                    <HStack className="items-center gap-1.5">
                      <Ionicons
                        name="navigate-outline"
                        size={15}
                        color="#2563EB"
                      />
                      <Text className="text-[12px] font-medium text-[#1E40AF]">
                        Tracking: {order.trackingCode}
                      </Text>
                    </HStack>
                  </HStack>
                ) : null}

                {/* Order Total & Action Buttons */}
                <VStack className="px-4 py-3 gap-2.5">
                  <HStack className="items-center justify-between">
                    <Text className="text-[12px] text-[#6B7280]">
                      Order Total
                    </Text>
                    <Text className="text-[15px] font-bold text-[#7214B8]">
                      {formatMinor(order.totalMinor)} {order.currency}
                    </Text>
                  </HStack>

                  <HStack className="gap-2">
                    {order.commRoomId ? (
                      <Pressable
                        onPress={() =>
                          router.push(`/chats/${order.commRoomId}` as never)
                        }
                        className="flex-1 h-9 rounded-xl bg-[#F6EBFE] flex-row items-center justify-center gap-1.5 active:opacity-80"
                      >
                        <Ionicons
                          name="chatbubble-ellipses-outline"
                          size={15}
                          color={colors.brand[700]}
                        />
                        <Text className="text-[12px] font-bold text-[#560591]">
                          Message Seller
                        </Text>
                      </Pressable>
                    ) : null}

                    {canRequestReturn ? (
                      <Pressable
                        onPress={() => {
                          setReturnTargetOrder(order);
                          setReturnReason('');
                          setReturnError(null);
                        }}
                        className="flex-1 h-9 rounded-xl border border-[#E5E7EB] items-center justify-center active:bg-[#F5F6F8]"
                      >
                        <Text className="text-[12px] font-semibold text-[#111827]">
                          Request Return
                        </Text>
                      </Pressable>
                    ) : null}
                  </HStack>
                </VStack>
              </Box>
            );
          })
        )}
      </ScrollView>

      {/* Return / Dispute Request Actionsheet */}
      <Actionsheet
        isOpen={returnTargetOrder !== null}
        onClose={() => {
          setReturnTargetOrder(null);
          setReturnError(null);
        }}
      >
        <ActionsheetBackdrop />
        <ActionsheetContent className="bg-[#FFFFFF] px-4 pb-6 pt-2 rounded-t-3xl">
          <ActionsheetDragIndicatorWrapper>
            <ActionsheetDragIndicator className="bg-[#E5E7EB]" />
          </ActionsheetDragIndicatorWrapper>

          <VStack className="w-full mt-2 mb-4" space="sm">
            <Heading className="text-[18px] font-bold text-[#111827]">
              Request Return or Dispute
            </Heading>
            <Text className="text-[13px] text-[#6B7280]">
              {returnTargetOrder
                ? `Order #${returnTargetOrder.code} from ${returnTargetOrder.sellerName}. Explain the issue to notify the seller and support.`
                : ''}
            </Text>

            <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-12 px-3 mt-1">
              <InputField
                value={returnReason}
                onChangeText={(val) => {
                  setReturnReason(val);
                  setReturnError(null);
                }}
                placeholder="Describe what went wrong (min 5 chars)..."
                placeholderTextColor={colors.text.muted}
                maxLength={500}
              />
            </Input>

            {returnError ? (
              <Text className="text-[12px] text-[#EF4444]">{returnError}</Text>
            ) : null}

            <VStack className="w-full gap-2 mt-2">
              <Button
                onPress={() => returnMutation.mutate()}
                isDisabled={
                  returnMutation.isPending || returnReason.trim().length < 5
                }
                className={tw.button.primary}
              >
                {returnMutation.isPending ? (
                  <ActivityIndicator color={colors.text.inverse} />
                ) : (
                  <ButtonText className={tw.button.primaryText}>
                    Submit Request
                  </ButtonText>
                )}
              </Button>

              <Button
                onPress={() => setReturnTargetOrder(null)}
                isDisabled={returnMutation.isPending}
                className={tw.button.ghost}
              >
                <ButtonText className={tw.button.ghostText}>Cancel</ButtonText>
              </Button>
            </VStack>
          </VStack>
        </ActionsheetContent>
      </Actionsheet>
    </Box>
  );
}


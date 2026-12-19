import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { Order, OrderStatus, SdkError } from '@project/platform-sdk';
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
                  : router.replace('/commerce' as never)
              }
              accessibilityLabel="Back"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Icon name="left" size={20} color={colors.text.primary} />
            </Pressable>
            <Text className="text-[20px] font-bold text-[#111827]">
              My Orders
            </Text>
          </Flex>

          <Pressable
            onPress={() => router.push('/commerce' as never)}
            className="bg-[#F6EBFE] px-3 py-1.5 rounded-full"
          >
            <Text className="text-[12px] font-semibold text-[#560591]">
              Shop
            </Text>
          </Pressable>
        </Flex>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={ordersQuery.isRefetching}
            onRefresh={() => void ordersQuery.refetch()}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {ordersQuery.isLoading ? (
            <View className="py-12 items-center">
              <ActivityIndicator size="large" color={colors.brand[700]} />
            </View>
          ) : orders.length === 0 ? (
            <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] py-12 px-4 items-center">
              <Icon name="file-text" size={34} color={colors.text.muted} />
              <Text className="text-[15px] font-semibold text-[#111827] mt-2">
                No orders yet
              </Text>
              <Text className="text-[12px] text-[#6B7280] text-center mt-1">
                Your marketplace purchases and tracking updates will appear
                here.
              </Text>
              <View className="mt-4">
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
            orders.map((order) => {
              const badge = STATUS_META[order.status] ?? STATUS_META.paid;
              const canRequestReturn = RETURNABLE_STATUSES.has(order.status);

              return (
                <View
                  key={order.id}
                  className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden"
                >
                  {/* Order Header */}
                  <Flex
                    justify="between"
                    align="center"
                    className="px-4 py-3 border-b border-[#E5E7EB]"
                  >
                    <View className="flex-1 mr-2">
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
                    </View>

                    <View
                      style={{ backgroundColor: badge.bg }}
                      className="px-2.5 py-1 rounded-full"
                    >
                      <Text
                        style={{ color: badge.text }}
                        className="text-[11px] font-bold"
                      >
                        {badge.label}
                      </Text>
                    </View>
                  </Flex>

                  {/* Order Line Items */}
                  {order.lines.map((line) => (
                    <Flex
                      key={line.lineId}
                      align="center"
                      className="px-4 py-3 border-b border-[#F3F4F6] gap-3"
                    >
                      <View className="w-12 h-12 rounded-xl bg-[#F5F6F8] items-center justify-center overflow-hidden">
                        {line.thumbnailUrl ? (
                          <Image
                            source={{ uri: line.thumbnailUrl }}
                            accessibilityLabel={line.productName}
                            className="w-12 h-12"
                            resizeMode="cover"
                          />
                        ) : (
                          <Icon
                            name="inbox"
                            size={20}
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
                          {line.variantName} × {line.quantity}
                        </Text>
                      </View>

                      <Text className="text-[13px] font-bold text-[#111827]">
                        {formatMinor(line.lineTotalMinor)} {order.currency}
                      </Text>
                    </Flex>
                  ))}

                  {/* Tracking Banner (if shipped) */}
                  {order.trackingCode ? (
                    <Flex
                      align="center"
                      className="px-4 py-2.5 bg-[#EFF6FF] border-b border-[#E5E7EB] gap-1.5"
                    >
                      <Icon name="compass" size={15} color="#2563EB" />
                      <Text className="text-[12px] font-medium text-[#1E40AF]">
                        Tracking: {order.trackingCode}
                      </Text>
                    </Flex>
                  ) : null}

                  {/* Order Total & Action Buttons */}
                  <View className="px-4 py-3 gap-2.5">
                    <Flex justify="between" align="center">
                      <Text className="text-[12px] text-[#6B7280]">
                        Order Total
                      </Text>
                      <Text className="text-[15px] font-bold text-[#7214B8]">
                        {formatMinor(order.totalMinor)} {order.currency}
                      </Text>
                    </Flex>

                    <Flex align="center" className="gap-2">
                      {order.commRoomId ? (
                        <Pressable
                          onPress={() =>
                            router.push(`/chats/${order.commRoomId}` as never)
                          }
                          className="flex-1 h-9 rounded-xl bg-[#F6EBFE] flex-row items-center justify-center gap-1.5 active:opacity-80"
                        >
                          <Icon
                            name="message"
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
                    </Flex>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Return / Dispute Request Bottom Sheet Modal */}
      <Modal
        popup
        visible={returnTargetOrder !== null}
        animationType="slide-up"
        maskClosable={!returnMutation.isPending}
        onClose={() => {
          setReturnTargetOrder(null);
          setReturnError(null);
        }}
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
                Request Return or Dispute
              </Text>
              <Pressable
                onPress={() => {
                  setReturnTargetOrder(null);
                  setReturnError(null);
                }}
                className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center"
              >
                <Icon name="close" size={16} color={colors.text.primary} />
              </Pressable>
            </Flex>

            <Text className="text-[13px] text-[#6B7280] leading-[19px]">
              {returnTargetOrder
                ? `Order #${returnTargetOrder.code} from ${returnTargetOrder.sellerName}. Explain the issue to notify the seller and support.`
                : ''}
            </Text>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl min-h-[72px] px-3 py-2">
              <TextInput
                value={returnReason}
                onChangeText={(val) => {
                  setReturnReason(val);
                  setReturnError(null);
                }}
                placeholder="Describe what went wrong (min 5 chars)..."
                placeholderTextColor={colors.text.muted}
                multiline
                textAlignVertical="top"
                maxLength={500}
                className="text-[14px] text-[#111827] py-0 flex-1"
              />
            </View>

            {returnError ? (
              <Text className="text-[12px] text-[#EF4444]">{returnError}</Text>
            ) : null}

            <View className="w-full gap-2 mt-1">
              <Button
                type="primary"
                disabled={
                  returnMutation.isPending || returnReason.trim().length < 5
                }
                loading={returnMutation.isPending}
                onPress={() => returnMutation.mutate()}
                style={{
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: colors.brand[700],
                  borderColor: colors.brand[700],
                }}
              >
                <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                  {returnMutation.isPending
                    ? 'Submitting...'
                    : 'Submit Request'}
                </Text>
              </Button>

              <Button
                disabled={returnMutation.isPending}
                onPress={() => setReturnTargetOrder(null)}
                style={{
                  height: 44,
                  borderRadius: 12,
                  backgroundColor: colors.surface.primary,
                  borderColor: colors.border.hairline,
                }}
              >
                <Text className="text-[14px] font-medium text-[#111827]">
                  Cancel
                </Text>
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

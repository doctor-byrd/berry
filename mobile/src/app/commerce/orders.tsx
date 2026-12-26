import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Image, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import GorhomBottomSheet from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { Order, OrderStatus, SdkError } from '@project/platform-sdk';
import {
  BottomSheet,
  BoxButton,
  Card,
  Chip,
  ChipGroup,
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

const STATUS_META: Record<
  OrderStatus,
  { label: string; bgClass: string; textClass: string }
> = {
  payment_pending: {
    label: 'Payment Pending',
    bgClass: 'bg-status-warning/10',
    textClass: 'text-status-warning',
  },
  paid: {
    label: 'Paid (Escrow)',
    bgClass: 'bg-brand-50',
    textClass: 'text-brand-700',
  },
  processing: {
    label: 'Processing',
    bgClass: 'bg-brand-50',
    textClass: 'text-brand-700',
  },
  shipped: {
    label: 'Shipped',
    bgClass: 'bg-brand-50',
    textClass: 'text-brand-900',
  },
  delivered: {
    label: 'Delivered',
    bgClass: 'bg-status-success/10',
    textClass: 'text-status-success',
  },
  cancelled: {
    label: 'Cancelled',
    bgClass: 'bg-surface-tertiary',
    textClass: 'text-text-secondary',
  },
  return_requested: {
    label: 'Return Requested',
    bgClass: 'bg-status-warning/10',
    textClass: 'text-status-warning',
  },
  refunded: {
    label: 'Refunded',
    bgClass: 'bg-status-success/10',
    textClass: 'text-status-success',
  },
};

const RETURNABLE_STATUSES = new Set<OrderStatus>([
  'paid',
  'processing',
  'shipped',
  'delivered',
]);

type OrderFilter = 'all' | 'active' | 'delivered' | 'returns';

const ORDER_FILTERS: Array<{ id: OrderFilter; label: string }> = [
  { id: 'all', label: 'All Orders' },
  { id: 'active', label: 'In Progress' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'returns', label: 'Returns' },
];

export default function BuyerOrdersScreen() {
  const router = useRouter();
  const returnSheetRef = useRef<GorhomBottomSheet>(null);

  const [selectedFilter, setSelectedFilter] = useState<OrderFilter>('all');
  const [returnTargetOrder, setReturnTargetOrder] = useState<Order | null>(
    null,
  );
  const [returnReason, setReturnReason] = useState('');
  const [returnError, setReturnError] = useState<string | null>(null);

  const openReturnSheet = useCallback((order: Order) => {
    setReturnTargetOrder(order);
    setReturnReason('');
    setReturnError(null);
    returnSheetRef.current?.snapToIndex(0);
  }, []);

  const closeReturnSheet = useCallback(() => {
    returnSheetRef.current?.close();
    setReturnTargetOrder(null);
    setReturnReason('');
    setReturnError(null);
  }, []);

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
      closeReturnSheet();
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

  const filteredOrders: Order[] = useMemo(() => {
    const all = ordersQuery.data?.items ?? [];
    if (selectedFilter === 'all') return all;
    if (selectedFilter === 'active') {
      return all.filter((o) =>
        ['payment_pending', 'paid', 'processing', 'shipped'].includes(o.status),
      );
    }
    if (selectedFilter === 'delivered') {
      return all.filter((o) => o.status === 'delivered');
    }
    return all.filter((o) =>
      ['return_requested', 'refunded', 'cancelled'].includes(o.status),
    );
  }, [ordersQuery.data?.items, selectedFilter]);

  return (
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title="My Orders"
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace('/commerce' as never)
        }
        rightSlot={
          <BoxButton
            label="Shop"
            variant="tinted"
            size="xs"
            onPress={() => router.push('/commerce' as never)}
            className="rounded-full px-3"
          />
        }
      />

      <View className="bg-surface-primary border-b border-border-hairline py-2.5">
        <ChipGroup layout="scroll">
          {ORDER_FILTERS.map((f) => (
            <Chip
              key={f.id}
              label={f.label}
              selected={selectedFilter === f.id}
              onPress={() => setSelectedFilter(f.id)}
            />
          ))}
        </ChipGroup>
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
              <Spinner size="lg" tone="brand" />
            </View>
          ) : filteredOrders.length === 0 ? (
            <Card>
              <Empty
                icon={
                  <Ionicons
                    name="receipt-outline"
                    size={28}
                    color={colors.brand[700]}
                  />
                }
                title={
                  selectedFilter === 'all'
                    ? 'No orders yet'
                    : 'No matching orders'
                }
                description={
                  selectedFilter === 'all'
                    ? 'Your marketplace purchases and tracking updates will appear here.'
                    : 'Switch back to All Orders to see your complete purchase history.'
                }
                actionLabel={
                  selectedFilter === 'all'
                    ? 'Browse Marketplace'
                    : 'Show All Orders'
                }
                actionVariant={selectedFilter === 'all' ? 'primary' : 'tinted'}
                onAction={() =>
                  selectedFilter === 'all'
                    ? router.replace('/commerce' as never)
                    : setSelectedFilter('all')
                }
                className="py-6"
              />
            </Card>
          ) : (
            filteredOrders.map((order) => {
              const badge = STATUS_META[order.status] ?? STATUS_META.paid;
              const canRequestReturn = RETURNABLE_STATUSES.has(order.status);

              return (
                <Card key={order.id} bodyClassName="p-0">
                  {/* Order Header */}
                  <View className="flex-row items-center justify-between border-b border-border-hairline px-4 py-3">
                    <View className="flex-1 mr-2">
                      <Text
                        numberOfLines={1}
                        className="text-[14px] leading-[19px] font-bold text-text-primary"
                      >
                        {order.sellerName}
                      </Text>
                      <Text className="text-[11px] leading-[14px] text-text-muted">
                        Order #{order.code} •{' '}
                        {new Date(order.createdAt).toLocaleDateString()}
                      </Text>
                    </View>

                    <View className={`rounded-full px-2.5 py-1 ${badge.bgClass}`}>
                      <Text
                        className={`text-[11px] leading-[14px] font-bold ${badge.textClass}`}
                      >
                        {badge.label}
                      </Text>
                    </View>
                  </View>

                  {/* Order Line Items */}
                  {order.lines.map((line) => (
                    <View
                      key={line.lineId}
                      className="flex-row items-center gap-3 border-b border-border-subtle px-4 py-3"
                    >
                      <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-surface-secondary">
                        {line.thumbnailUrl ? (
                          <Image
                            source={{ uri: line.thumbnailUrl }}
                            accessibilityLabel={line.productName}
                            className="h-12 w-12"
                            resizeMode="cover"
                          />
                        ) : (
                          <Ionicons
                            name="cube-outline"
                            size={20}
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
                          {line.variantName} × {line.quantity}
                        </Text>
                      </View>

                      <Text className="text-[13px] leading-[18px] font-bold text-text-primary">
                        {formatMinor(line.lineTotalMinor)} {order.currency}
                      </Text>
                    </View>
                  ))}

                  {/* Tracking Strip (if shipped) */}
                  {order.trackingCode ? (
                    <View className="flex-row items-center gap-1.5 border-b border-border-hairline bg-brand-50 px-4 py-2.5">
                      <Ionicons
                        name="navigate-outline"
                        size={15}
                        color={colors.brand[700]}
                      />
                      <Text className="text-[12px] leading-[16px] font-medium text-brand-900">
                        Tracking: {order.trackingCode}
                      </Text>
                    </View>
                  ) : null}

                  {/* Order Total & Action Buttons */}
                  <View className="px-4 py-3 gap-2.5">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-[12px] leading-[16px] text-text-secondary">
                        Order Total
                      </Text>
                      <Text className="text-[15px] leading-[20px] font-bold text-brand-700">
                        {formatMinor(order.totalMinor)} {order.currency}
                      </Text>
                    </View>

                    {order.commRoomId || canRequestReturn ? (
                      <View className="flex-row items-center gap-2">
                        {order.commRoomId ? (
                          <BoxButton
                            label="Message Seller"
                            variant="tinted"
                            size="sm"
                            leftIcon={
                              <Ionicons
                                name="chatbubble-outline"
                                size={15}
                                color={colors.brand[700]}
                              />
                            }
                            onPress={() =>
                              router.push(`/chats/${order.commRoomId}` as never)
                            }
                            className="flex-1"
                          />
                        ) : null}

                        {canRequestReturn ? (
                          <BoxButton
                            label="Request Return"
                            variant="outline"
                            size="sm"
                            onPress={() => openReturnSheet(order)}
                            className="flex-1"
                          />
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                </Card>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Return / Dispute Request Bottom Sheet */}
      <BottomSheet
        ref={returnSheetRef}
        mode="modal"
        snapPoints={['55%']}
        initialIndex={-1}
        enableDynamicSizing
        title="Request Return or Dispute"
        onClose={closeReturnSheet}
        onChange={(idx) => {
          if (idx === -1) {
            setReturnTargetOrder(null);
            setReturnError(null);
          }
        }}
        footerButton={
          <View className="gap-2">
            <BoxButton
              label={
                returnMutation.isPending ? 'Submitting...' : 'Submit Request'
              }
              variant="primary"
              size="lg"
              fullWidth
              loading={returnMutation.isPending}
              disabled={returnReason.trim().length < 5}
              onPress={() => returnMutation.mutate()}
            />
            <BoxButton
              label="Cancel"
              variant="outline"
              size="md"
              fullWidth
              disabled={returnMutation.isPending}
              onPress={closeReturnSheet}
            />
          </View>
        }
      >
        <View className="gap-3 pb-2">
          {returnTargetOrder ? (
            <Text className="text-[13px] leading-[19px] text-text-secondary">
              Order #{returnTargetOrder.code} from{' '}
              {returnTargetOrder.sellerName}. Explain the issue to notify the
              seller and support.
            </Text>
          ) : null}

          <Input
            label="Reason for Return"
            value={returnReason}
            onChangeText={(val) => {
              setReturnReason(val);
              setReturnError(null);
            }}
            placeholder="Describe what went wrong (min 5 chars)..."
            multiline
            maxLength={500}
            error={returnError ?? undefined}
          />
        </View>
      </BottomSheet>
    </View>
  );
}


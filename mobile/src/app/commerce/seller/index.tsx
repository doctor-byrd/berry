import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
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
import {
  Button,
  Flex,
  Icon,
  Modal,
  Switch,
} from '@ant-design/react-native';
import { Order, Product, SdkError, SellerPayout } from '@project/platform-sdk';
import { platform, queryClient } from '../../../lib/api';
import { colors, spacing } from '../../../lib/design';

type SellerTab = 'orders' | 'products' | 'payouts';

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

function parseDecimalToMinor(raw: string, decimals = 6): string | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned || !/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const [wholePart, fracPart = ''] = cleaned.split('.');
  if (fracPart.length > decimals) return null;
  const combined = BigInt(wholePart + fracPart.padEnd(decimals, '0'));
  return combined > BigInt(0) ? combined.toString() : null;
}

export default function SellerDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<SellerTab>('orders');

  const [fulfilOrderTarget, setFulfilOrderTarget] = useState<Order | null>(
    null,
  );
  const [carrierInput, setCarrierInput] = useState('');
  const [trackingInput, setTrackingInput] = useState('');
  const [sheetError, setSheetError] = useState<string | null>(null);

  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('10');
  const [prodDesc, setProdDesc] = useState('');

  const sellerQuery = useQuery({
    queryKey: ['commerce', 'seller', 'me'],
    queryFn: () => platform.commerce.getMySellerProfile(),
  });

  const seller = sellerQuery.data;

  const ordersQuery = useQuery({
    queryKey: ['commerce', 'seller', 'orders'],
    queryFn: () => platform.commerce.listSellerOrders({ limit: 40 }),
    enabled: Boolean(seller),
  });

  const productsQuery = useQuery({
    queryKey: ['commerce', 'products', seller?.id, 'seller-manage'],
    queryFn: () =>
      platform.commerce.listProducts({ sellerId: seller!.id, limit: 50 }),
    enabled: Boolean(seller?.id),
  });

  const payoutsQuery = useQuery({
    queryKey: ['commerce', 'seller', 'payouts'],
    queryFn: () => platform.commerce.listSellerPayouts({ limit: 40 }),
    enabled: Boolean(seller),
  });

  const fulfilMutation = useMutation({
    mutationFn: async () => {
      if (!fulfilOrderTarget) throw new Error('No order selected.');
      if (!carrierInput.trim() || !trackingInput.trim()) {
        throw new Error('Please enter both carrier and tracking number.');
      }
      return platform.commerce.fulfilOrder(fulfilOrderTarget.id, {
        carrier: carrierInput.trim(),
        trackingCode: trackingInput.trim(),
      });
    },
    onSuccess: () => {
      setFulfilOrderTarget(null);
      setCarrierInput('');
      setTrackingInput('');
      setSheetError(null);
      void queryClient.invalidateQueries({
        queryKey: ['commerce', 'seller', 'orders'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['commerce', 'seller', 'payouts'],
      });
    },
    onError: (err) => {
      setSheetError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to fulfil order.',
      );
    },
  });

  const createProductMutation = useMutation({
    mutationFn: async () => {
      const cleanName = prodName.trim();
      const priceMinor = parseDecimalToMinor(prodPrice, 6);
      const stock = Number.parseInt(prodStock, 10);

      if (cleanName.length < 2) {
        throw new Error('Product name must be at least 2 characters.');
      }
      if (!prodSku.trim()) {
        throw new Error('SKU is required.');
      }
      if (!priceMinor) {
        throw new Error('Enter a valid positive price.');
      }
      if (Number.isNaN(stock) || stock < 0) {
        throw new Error('Stock must be 0 or greater.');
      }

      const slug = `${cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')}-${Date.now().toString(36)}`;

      return platform.commerce.createProduct({
        name: cleanName,
        slug,
        description: prodDesc.trim(),
        sku: prodSku.trim(),
        priceMinor,
        stockOnHand: stock,
      });
    },
    onSuccess: () => {
      setIsAddProductOpen(false);
      setProdName('');
      setProdSku('');
      setProdPrice('');
      setProdStock('10');
      setProdDesc('');
      setSheetError(null);
      void queryClient.invalidateQueries({ queryKey: ['commerce', 'products'] });
    },
    onError: (err) => {
      setSheetError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to create product.',
      );
    },
  });

  const toggleProductMutation = useMutation({
    mutationFn: (input: { productId: string; enabled: boolean }) =>
      platform.commerce.updateProduct(input.productId, {
        enabled: input.enabled,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['commerce', 'products'] });
    },
  });

  const handleRefresh = useCallback(() => {
    void Promise.all([
      sellerQuery.refetch(),
      ordersQuery.refetch(),
      productsQuery.refetch(),
      payoutsQuery.refetch(),
    ]);
  }, [sellerQuery, ordersQuery, productsQuery, payoutsQuery]);

  const orders: Order[] = ordersQuery.data?.items ?? [];
  const products: Product[] = productsQuery.data?.items ?? [];
  const payouts: SellerPayout[] = payoutsQuery.data?.items ?? [];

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
                  : router.replace('/(tabs)/profile')
              }
              accessibilityLabel="Back"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Icon name="left" size={20} color={colors.text.primary} />
            </Pressable>
            <Text className="text-[20px] font-bold text-[#111827]">
              Seller Hub
            </Text>
          </Flex>

          {seller ? (
            <Pressable
              onPress={() =>
                router.push(`/commerce/sellers/${seller.id}` as never)
              }
              className="bg-[#F6EBFE] px-3 py-1.5 rounded-full"
            >
              <Text className="text-[12px] font-semibold text-[#560591]">
                View Shop
              </Text>
            </Pressable>
          ) : null}
        </Flex>
      </View>

      {sellerQuery.isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
        </View>
      ) : !seller ? (
        <View className="flex-1 items-center justify-center px-6 gap-2.5">
          <Text className="text-[18px] font-bold text-[#111827]">
            No Storefront Found
          </Text>
          <Text className="text-[13px] text-[#6B7280] text-center">
            Create your seller storefront to list products and receive payouts.
          </Text>
          <View className="mt-2">
            <Button
              type="primary"
              onPress={() => router.replace('/commerce/seller/onboard' as never)}
              style={{
                height: 46,
                borderRadius: 12,
                paddingHorizontal: 24,
                backgroundColor: colors.brand[700],
                borderColor: colors.brand[700],
              }}
            >
              <Text className="text-[14px] font-semibold text-[#FFFFFF]">
                Open Storefront
              </Text>
            </Button>
          </View>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 36 }}
          refreshControl={
            <RefreshControl
              refreshing={
                ordersQuery.isRefetching ||
                productsQuery.isRefetching ||
                payoutsQuery.isRefetching
              }
              onRefresh={handleRefresh}
              tintColor={colors.brand[700]}
            />
          }
        >
          <View className="w-full max-w-[680px] self-center p-4 gap-3">
            {/* Store Summary Card */}
            <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
              <Flex justify="between" align="center">
                <View className="flex-1 mr-2">
                  <Text className="text-[18px] font-bold text-[#111827]">
                    {seller.storeName}
                  </Text>
                  <Text className="text-[12px] text-[#6B7280] mt-0.5">
                    @{seller.slug} • Fee {(seller.commissionBps / 100).toFixed(1)}%
                  </Text>
                </View>

                <View
                  className={`px-2.5 py-1 rounded-full ${
                    seller.status === 'active' ? 'bg-[#ECFDF5]' : 'bg-[#FFFBEB]'
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold capitalize ${
                      seller.status === 'active'
                        ? 'text-[#10B981]'
                        : 'text-[#F59E0B]'
                    }`}
                  >
                    {seller.status}
                  </Text>
                </View>
              </Flex>
            </View>

            {/* Segmented Filter Chips */}
            <Flex align="center" className="gap-2">
              {(
                [
                  { id: 'orders', label: `Orders (${orders.length})` },
                  { id: 'products', label: `Products (${products.length})` },
                  { id: 'payouts', label: `Payouts (${payouts.length})` },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setActiveTab(tab.id)}
                    className={`flex-1 py-2 rounded-full items-center border ${
                      active
                        ? 'bg-[#7214B8] border-[#7214B8]'
                        : 'bg-[#FFFFFF] border-[#E5E7EB]'
                    }`}
                  >
                    <Text
                      className={`text-[12px] ${
                        active
                          ? 'text-[#FFFFFF] font-bold'
                          : 'text-[#6B7280] font-semibold'
                      }`}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </Flex>

            {/* TAB 1: ORDERS */}
            {activeTab === 'orders' ? (
              orders.length === 0 ? (
                <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] py-10 px-4 items-center">
                  <Text className="text-[13px] text-[#6B7280]">
                    No customer orders yet.
                  </Text>
                </View>
              ) : (
                orders.map((order) => {
                  const needsFulfilment =
                    order.status === 'paid' || order.status === 'processing';
                  return (
                    <View
                      key={order.id}
                      className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4"
                    >
                      <Flex justify="between" align="center" className="mb-2">
                        <Text className="text-[14px] font-bold text-[#111827]">
                          Order #{order.code}
                        </Text>
                        <View className="bg-[#F6EBFE] px-2.5 py-0.5 rounded-full">
                          <Text className="text-[11px] font-bold text-[#7214B8] capitalize">
                            {order.status.replace('_', ' ')}
                          </Text>
                        </View>
                      </Flex>

                      <Text className="text-[12px] text-[#6B7280]">
                        {order.lines.length}{' '}
                        {order.lines.length === 1 ? 'item' : 'items'} • Net{' '}
                        {formatMinor(order.netSellerMinor)} {order.currency}
                      </Text>

                      {order.trackingCode ? (
                        <Text className="text-[12px] font-medium text-[#2563EB] mt-1">
                          Tracking: {order.trackingCode}
                        </Text>
                      ) : null}

                      <Flex
                        align="center"
                        className="gap-2 mt-3 pt-3 border-t border-[#F3F4F6]"
                      >
                        {order.commRoomId ? (
                          <Pressable
                            onPress={() =>
                              router.push(`/chats/${order.commRoomId}` as never)
                            }
                            className="flex-1 h-9 rounded-xl border border-[#E5E7EB] items-center justify-center"
                          >
                            <Text className="text-[12px] font-semibold text-[#111827]">
                              Chat Buyer
                            </Text>
                          </Pressable>
                        ) : null}

                        {needsFulfilment ? (
                          <Pressable
                            onPress={() => {
                              setFulfilOrderTarget(order);
                              setCarrierInput('');
                              setTrackingInput('');
                              setSheetError(null);
                            }}
                            className="flex-1 h-9 rounded-xl bg-[#7214B8] items-center justify-center"
                          >
                            <Text className="text-[12px] font-bold text-[#FFFFFF]">
                              Mark Shipped
                            </Text>
                          </Pressable>
                        ) : null}
                      </Flex>
                    </View>
                  );
                })
              )
            ) : null}

            {/* TAB 2: PRODUCTS */}
            {activeTab === 'products' ? (
              <View className="gap-2.5">
                <Button
                  type="primary"
                  onPress={() => {
                    setSheetError(null);
                    setIsAddProductOpen(true);
                  }}
                  style={{
                    height: 46,
                    borderRadius: 12,
                    backgroundColor: colors.brand[700],
                    borderColor: colors.brand[700],
                  }}
                >
                  <Flex align="center" justify="center" className="gap-1.5">
                    <Icon name="plus" size={16} color={colors.text.inverse} />
                    <Text className="text-[14px] font-semibold text-[#FFFFFF]">
                      Add New Product
                    </Text>
                  </Flex>
                </Button>

                {products.map((prod) => {
                  const variant = prod.variants[0];
                  return (
                    <Flex
                      key={prod.id}
                      justify="between"
                      align="center"
                      className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-3.5"
                    >
                      <View className="flex-1 mr-3">
                        <Text
                          numberOfLines={1}
                          className="text-[15px] font-semibold text-[#111827]"
                        >
                          {prod.name}
                        </Text>
                        <Text className="text-[12px] text-[#6B7280] mt-0.5">
                          {variant
                            ? `${formatMinor(variant.priceMinor)} ${
                                variant.currency
                              } • ${variant.stockOnHand} in stock`
                            : 'No variants'}
                        </Text>
                      </View>

                      <Switch
                        checked={prod.enabled}
                        color={colors.brand[700]}
                        onChange={(enabled: boolean) =>
                          toggleProductMutation.mutate({
                            productId: prod.id,
                            enabled,
                          })
                        }
                      />
                    </Flex>
                  );
                })}
              </View>
            ) : null}

            {/* TAB 3: PAYOUTS */}
            {activeTab === 'payouts' ? (
              payouts.length === 0 ? (
                <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] py-10 px-4 items-center">
                  <Text className="text-[13px] text-[#6B7280]">
                    No payouts scheduled yet.
                  </Text>
                </View>
              ) : (
                payouts.map((payout) => (
                  <Flex
                    key={payout.id}
                    justify="between"
                    align="center"
                    className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4"
                  >
                    <View className="flex-1 mr-2">
                      <Text className="text-[14px] font-bold text-[#111827]">
                        Order #{payout.orderCode}
                      </Text>
                      <Text className="text-[12px] text-[#6B7280] mt-0.5">
                        {payout.status === 'released'
                          ? `Released ${new Date(
                              payout.releasedAt ?? payout.scheduledReleaseAt,
                            ).toLocaleDateString()}`
                          : `Scheduled ${new Date(
                              payout.scheduledReleaseAt,
                            ).toLocaleDateString()}`}
                      </Text>
                    </View>

                    <View className="items-end">
                      <Text className="text-[14px] font-bold text-[#10B981]">
                        +{formatMinor(payout.netMinor)} {payout.currency}
                      </Text>
                      <Text className="text-[11px] text-[#6B7280] capitalize">
                        {payout.status.replace('_', ' ')}
                      </Text>
                    </View>
                  </Flex>
                ))
              )
            ) : null}
          </View>
        </ScrollView>
      )}

      {/* Fulfil Order Bottom Sheet Modal */}
      <Modal
        popup
        visible={fulfilOrderTarget !== null}
        animationType="slide-up"
        maskClosable={!fulfilMutation.isPending}
        onClose={() => setFulfilOrderTarget(null)}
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
                Ship Order #{fulfilOrderTarget?.code}
              </Text>
              <Pressable
                onPress={() => setFulfilOrderTarget(null)}
                className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center"
              >
                <Icon name="close" size={16} color={colors.text.primary} />
              </Pressable>
            </Flex>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
              <TextInput
                value={carrierInput}
                onChangeText={setCarrierInput}
                placeholder="Carrier (e.g. UPS, USPS, DHL)"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
              <TextInput
                value={trackingInput}
                onChangeText={setTrackingInput}
                placeholder="Tracking Number"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            {sheetError ? (
              <Text className="text-[12px] text-[#EF4444]">{sheetError}</Text>
            ) : null}

            <Button
              type="primary"
              disabled={fulfilMutation.isPending}
              loading={fulfilMutation.isPending}
              onPress={() => fulfilMutation.mutate()}
              style={{
                height: 48,
                borderRadius: 12,
                backgroundColor: colors.brand[700],
                borderColor: colors.brand[700],
              }}
            >
              <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                Confirm Shipment
              </Text>
            </Button>
          </View>
        </View>
      </Modal>

      {/* Create Product Bottom Sheet Modal */}
      <Modal
        popup
        visible={isAddProductOpen}
        animationType="slide-up"
        maskClosable={!createProductMutation.isPending}
        onClose={() => setIsAddProductOpen(false)}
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
                New Product Listing
              </Text>
              <Pressable
                onPress={() => setIsAddProductOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center"
              >
                <Icon name="close" size={16} color={colors.text.primary} />
              </Pressable>
            </Flex>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
              <TextInput
                value={prodSku}
                onChangeText={setProdSku}
                placeholder="SKU (e.g. MUG-001)"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0"
              />
            </View>

            <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl min-h-[72px] px-3 py-2">
              <TextInput
                value={prodDesc}
                onChangeText={setProdDesc}
                placeholder="Description (optional)"
                multiline
                textAlignVertical="top"
                placeholderTextColor={colors.text.muted}
                className="text-[14px] text-[#111827] py-0 flex-1"
              />
            </View>

            {sheetError ? (
              <Text className="text-[12px] text-[#EF4444]">{sheetError}</Text>
            ) : null}

            <Button
              type="primary"
              disabled={createProductMutation.isPending}
              loading={createProductMutation.isPending}
              onPress={() => createProductMutation.mutate()}
              style={{
                height: 48,
                borderRadius: 12,
                backgroundColor: colors.brand[700],
                borderColor: colors.brand[700],
              }}
            >
              <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                Publish Product
              </Text>
            </Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}

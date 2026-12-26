import React, { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import GorhomBottomSheet from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { Order, Product, SdkError, SellerPayout } from '@project/platform-sdk';
import {
  BottomSheet,
  BoxButton,
  Card,
  Empty,
  Input,
  Spinner,
  Switch,
  Tabs,
  ToastOverlay,
  TopNavigation,
} from '../../../components/ui';
import { platform, queryClient } from '../../../lib/api';
import { colors } from '../../../lib/design';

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
  const fulfilSheetRef = useRef<GorhomBottomSheet>(null);
  const addProductSheetRef = useRef<GorhomBottomSheet>(null);

  const [activeTab, setActiveTab] = useState<SellerTab>('orders');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [fulfilOrderTarget, setFulfilOrderTarget] = useState<Order | null>(
    null,
  );
  const [carrierInput, setCarrierInput] = useState('');
  const [trackingInput, setTrackingInput] = useState('');
  const [sheetError, setSheetError] = useState<string | null>(null);

  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('10');
  const [prodDesc, setProdDesc] = useState('');

  const openFulfilSheet = useCallback((order: Order) => {
    setFulfilOrderTarget(order);
    setCarrierInput('');
    setTrackingInput('');
    setSheetError(null);
    fulfilSheetRef.current?.snapToIndex(0);
  }, []);

  const closeFulfilSheet = useCallback(() => {
    fulfilSheetRef.current?.close();
    setFulfilOrderTarget(null);
    setSheetError(null);
  }, []);

  const openAddProductSheet = useCallback(() => {
    setSheetError(null);
    addProductSheetRef.current?.snapToIndex(0);
  }, []);

  const closeAddProductSheet = useCallback(() => {
    addProductSheetRef.current?.close();
    setSheetError(null);
  }, []);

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
      closeFulfilSheet();
      setCarrierInput('');
      setTrackingInput('');
      setToastMessage('Order marked as shipped');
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
      closeAddProductSheet();
      setProdName('');
      setProdSku('');
      setProdPrice('');
      setProdStock('10');
      setProdDesc('');
      setToastMessage('Product published');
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
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title="Seller Hub"
        bordered
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace('/(tabs)/profile')
        }
        rightSlot={
          seller ? (
            <BoxButton
              label="View Shop"
              variant="tinted"
              size="xs"
              onPress={() =>
                router.push(`/commerce/sellers/${seller.id}` as never)
              }
              className="rounded-full px-3"
            />
          ) : undefined
        }
      />

      {sellerQuery.isLoading ? (
        <View className="flex-1 items-center justify-center">
          <Spinner size="lg" tone="brand" />
        </View>
      ) : !seller ? (
        <Empty
          icon={
            <Ionicons
              name="storefront-outline"
              size={28}
              color={colors.brand[700]}
            />
          }
          title="No Storefront Found"
          description="Create your seller storefront to list products and receive payouts."
          actionLabel="Open Storefront"
          onAction={() => router.replace('/commerce/seller/onboard' as never)}
        />
      ) : (
        <>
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
            <View className="w-full max-w-[680px] self-center">
              {/* Store Summary Card */}
              <View className="p-4 pb-3">
                <Card>
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-[18px] leading-[24px] font-bold text-text-primary"
                      >
                        {seller.storeName}
                      </Text>
                      <Text className="mt-0.5 text-[12px] leading-[16px] text-text-secondary">
                        @{seller.slug} • Fee{' '}
                        {(seller.commissionBps / 100).toFixed(1)}%
                      </Text>
                    </View>

                    <View
                      className={`rounded-full px-2.5 py-1 ${
                        seller.status === 'active'
                          ? 'bg-status-success/10'
                          : 'bg-status-warning/10'
                      }`}
                    >
                      <Text
                        className={`text-[11px] leading-[14px] font-bold capitalize ${
                          seller.status === 'active'
                            ? 'text-status-success'
                            : 'text-status-warning'
                        }`}
                      >
                        {seller.status}
                      </Text>
                    </View>
                  </View>
                </Card>
              </View>

              {/* Design-System Tabs Bar */}
              <Tabs
                activeKey={activeTab}
                onChange={(key) => setActiveTab(key as SellerTab)}
                items={[
                  {
                    key: 'orders',
                    label: 'Orders',
                    badgeCount: orders.filter(
                      (o) => o.status === 'paid' || o.status === 'processing',
                    ).length,
                  },
                  {
                    key: 'products',
                    label: `Products (${products.length})`,
                  },
                  {
                    key: 'payouts',
                    label: `Payouts (${payouts.length})`,
                  },
                ]}
              />

              <View className="p-4 gap-3">
                {/* TAB 1: ORDERS */}
                {activeTab === 'orders' ? (
                  orders.length === 0 ? (
                    <Card>
                      <Empty
                        icon={
                          <Ionicons
                            name="receipt-outline"
                            size={28}
                            color={colors.brand[700]}
                          />
                        }
                        title="No customer orders yet"
                        description="New buyer purchases will appear here for fulfilment."
                        className="py-6"
                      />
                    </Card>
                  ) : (
                    orders.map((order) => {
                      const needsFulfilment =
                        order.status === 'paid' ||
                        order.status === 'processing';

                      return (
                        <Card key={order.id}>
                          <View className="mb-2 flex-row items-center justify-between gap-2">
                            <Text className="text-[14px] leading-[19px] font-bold text-text-primary">
                              Order #{order.code}
                            </Text>
                            <View className="rounded-full bg-brand-50 px-2.5 py-0.5">
                              <Text className="text-[11px] leading-[14px] font-bold capitalize text-brand-700">
                                {order.status.replace('_', ' ')}
                              </Text>
                            </View>
                          </View>

                          <Text className="text-[12px] leading-[16px] text-text-secondary">
                            {order.lines.length}{' '}
                            {order.lines.length === 1 ? 'item' : 'items'} • Net{' '}
                            {formatMinor(order.netSellerMinor)} {order.currency}
                          </Text>

                          {order.trackingCode ? (
                            <Text className="mt-1 text-[12px] leading-[16px] font-medium text-brand-700">
                              Tracking: {order.trackingCode}
                            </Text>
                          ) : null}

                          {order.commRoomId || needsFulfilment ? (
                            <View className="mt-3 flex-row items-center gap-2 border-t border-border-subtle pt-3">
                              {order.commRoomId ? (
                                <BoxButton
                                  label="Chat Buyer"
                                  variant="outline"
                                  size="sm"
                                  onPress={() =>
                                    router.push(
                                      `/chats/${order.commRoomId}` as never,
                                    )
                                  }
                                  className="flex-1"
                                />
                              ) : null}

                              {needsFulfilment ? (
                                <BoxButton
                                  label="Mark Shipped"
                                  variant="primary"
                                  size="sm"
                                  onPress={() => openFulfilSheet(order)}
                                  className="flex-1"
                                />
                              ) : null}
                            </View>
                          ) : null}
                        </Card>
                      );
                    })
                  )
                ) : null}

                {/* TAB 2: PRODUCTS */}
                {activeTab === 'products' ? (
                  <View className="gap-2.5">
                    <BoxButton
                      label="Add New Product"
                      variant="primary"
                      size="md"
                      fullWidth
                      leftIcon={
                        <Ionicons
                          name="add"
                          size={18}
                          color={colors.text.inverse}
                        />
                      }
                      onPress={openAddProductSheet}
                    />

                    {products.length === 0 ? (
                      <Card>
                        <Empty
                          icon={
                            <Ionicons
                              name="cube-outline"
                              size={28}
                              color={colors.brand[700]}
                            />
                          }
                          title="No products yet"
                          description="Add your first product listing to start selling."
                          className="py-6"
                        />
                      </Card>
                    ) : (
                      products.map((prod) => {
                        const variant = prod.variants[0];
                        return (
                          <Card key={prod.id} bodyClassName="p-3.5">
                            <View className="flex-row items-center justify-between gap-3">
                              <View className="flex-1">
                                <Text
                                  numberOfLines={1}
                                  className="text-[15px] leading-[20px] font-semibold text-text-primary"
                                >
                                  {prod.name}
                                </Text>
                                <Text className="mt-0.5 text-[12px] leading-[16px] text-text-secondary">
                                  {variant
                                    ? `${formatMinor(variant.priceMinor)} ${
                                        variant.currency
                                      } • ${variant.stockOnHand} in stock`
                                    : 'No variants'}
                                </Text>
                              </View>

                              <Switch
                                value={prod.enabled}
                                accessibilityLabel={`Toggle ${prod.name} visibility`}
                                onValueChange={(enabled: boolean) =>
                                  toggleProductMutation.mutate({
                                    productId: prod.id,
                                    enabled,
                                  })
                                }
                              />
                            </View>
                          </Card>
                        );
                      })
                    )}
                  </View>
                ) : null}

                {/* TAB 3: PAYOUTS */}
                {activeTab === 'payouts' ? (
                  payouts.length === 0 ? (
                    <Card>
                      <Empty
                        icon={
                          <Ionicons
                            name="wallet-outline"
                            size={28}
                            color={colors.brand[700]}
                          />
                        }
                        title="No payouts scheduled yet"
                        description="Completed escrow orders release automatically to your wallet."
                        className="py-6"
                      />
                    </Card>
                  ) : (
                    payouts.map((payout) => (
                      <Card key={payout.id}>
                        <View className="flex-row items-center justify-between gap-2">
                          <View className="flex-1">
                            <Text className="text-[14px] leading-[19px] font-bold text-text-primary">
                              Order #{payout.orderCode}
                            </Text>
                            <Text className="mt-0.5 text-[12px] leading-[16px] text-text-secondary">
                              {payout.status === 'released'
                                ? `Released ${new Date(
                                    payout.releasedAt ??
                                      payout.scheduledReleaseAt,
                                  ).toLocaleDateString()}`
                                : `Scheduled ${new Date(
                                    payout.scheduledReleaseAt,
                                  ).toLocaleDateString()}`}
                            </Text>
                          </View>

                          <View className="items-end">
                            <Text className="text-[14px] leading-[19px] font-bold text-status-success">
                              +{formatMinor(payout.netMinor)} {payout.currency}
                            </Text>
                            <Text className="mt-0.5 text-[11px] leading-[14px] capitalize text-text-secondary">
                              {payout.status.replace('_', ' ')}
                            </Text>
                          </View>
                        </View>
                      </Card>
                    ))
                  )
                ) : null}
              </View>
            </View>
          </ScrollView>

          {/* Fulfil Order Bottom Sheet */}
          <BottomSheet
            ref={fulfilSheetRef}
            mode="modal"
            snapPoints={['52%']}
            initialIndex={-1}
            enableDynamicSizing
            title={
              fulfilOrderTarget
                ? `Ship Order #${fulfilOrderTarget.code}`
                : 'Ship Order'
            }
            onClose={closeFulfilSheet}
            onChange={(idx) => {
              if (idx === -1) {
                setFulfilOrderTarget(null);
                setSheetError(null);
              }
            }}
            footerButton={
              <BoxButton
                label="Confirm Shipment"
                variant="primary"
                size="lg"
                fullWidth
                loading={fulfilMutation.isPending}
                onPress={() => fulfilMutation.mutate()}
              />
            }
          >
            <View className="gap-3 pb-2">
              <Input
                label="Carrier"
                value={carrierInput}
                onChangeText={(val) => {
                  setCarrierInput(val);
                  setSheetError(null);
                }}
                placeholder="e.g. UPS, USPS, DHL"
              />

              <Input
                label="Tracking Number"
                value={trackingInput}
                onChangeText={(val) => {
                  setTrackingInput(val);
                  setSheetError(null);
                }}
                placeholder="Enter tracking code"
                error={sheetError ?? undefined}
              />
            </View>
          </BottomSheet>

          {/* Create Product Bottom Sheet */}
          <BottomSheet
            ref={addProductSheetRef}
            mode="modal"
            snapPoints={['75%', '92%']}
            initialIndex={-1}
            enableDynamicSizing={false}
            title="New Product Listing"
            onClose={closeAddProductSheet}
            onChange={(idx) => {
              if (idx === -1) {
                setSheetError(null);
              }
            }}
            footerButton={
              <BoxButton
                label="Publish Product"
                variant="primary"
                size="lg"
                fullWidth
                loading={createProductMutation.isPending}
                onPress={() => createProductMutation.mutate()}
              />
            }
          >
            <View className="gap-3 pb-4">
              <Input
                label="Product Name"
                value={prodName}
                onChangeText={(val) => {
                  setProdName(val);
                  setSheetError(null);
                }}
                placeholder="e.g. Ceramic Pour-Over Mug"
              />

              <Input
                label="SKU"
                value={prodSku}
                onChangeText={(val) => {
                  setProdSku(val);
                  setSheetError(null);
                }}
                placeholder="e.g. MUG-001"
                autoCapitalize="characters"
              />

              <View className="flex-row gap-2.5">
                <Input
                  label="Price (USDC)"
                  value={prodPrice}
                  onChangeText={(val) => {
                    setProdPrice(val);
                    setSheetError(null);
                  }}
                  placeholder="24.00"
                  keyboardType="decimal-pad"
                  containerClassName="flex-1"
                />

                <Input
                  label="Stock"
                  value={prodStock}
                  onChangeText={(val) => {
                    setProdStock(val);
                    setSheetError(null);
                  }}
                  placeholder="10"
                  keyboardType="number-pad"
                  clearable={false}
                  containerClassName="w-28"
                />
              </View>

              <Input
                label="Description (Optional)"
                value={prodDesc}
                onChangeText={(val) => {
                  setProdDesc(val);
                  setSheetError(null);
                }}
                placeholder="Describe materials, dimensions, or shipping details..."
                multiline
                error={sheetError ?? undefined}
              />
            </View>
          </BottomSheet>
        </>
      )}

      <ToastOverlay
        visible={Boolean(toastMessage)}
        message={toastMessage ?? ''}
        icon="success"
        onDismiss={() => setToastMessage(null)}
      />
    </View>
  );
}

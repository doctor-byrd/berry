import React, { useCallback, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Product } from '@project/platform-sdk';
import {
  BoxButton,
  Card,
  Empty,
  IconButton,
  ListHeader,
  Spinner,
  ToastOverlay,
  TopNavigation,
} from '../../../components/ui';
import { platform, queryClient } from '../../../lib/api';
import { colors } from '../../../lib/design';

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

export default function SellerStorefrontScreen() {
  const { sellerId } = useLocalSearchParams<{ sellerId: string }>();
  const router = useRouter();
  const [addingProductId, setAddingProductId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const sellerQuery = useQuery({
    queryKey: ['commerce', 'seller', sellerId],
    queryFn: () => platform.commerce.getSeller(sellerId!),
    enabled: Boolean(sellerId),
  });

  const productsQuery = useQuery({
    queryKey: ['commerce', 'products', sellerId, 'storefront'],
    queryFn: () =>
      platform.commerce.listProducts({ sellerId: sellerId!, limit: 50 }),
    enabled: Boolean(sellerId),
  });

  const cartQuery = useQuery({
    queryKey: ['commerce', 'cart'],
    queryFn: () => platform.commerce.getCart(),
  });

  const addCartMutation = useMutation({
    mutationFn: async (product: Product) => {
      const variant =
        product.variants.find((v) => v.inStock) ?? product.variants[0];
      if (!variant) throw new Error('Unavailable');
      setAddingProductId(product.id);
      return platform.commerce.addCartItem({
        sellerId: product.sellerId,
        productVariantId: variant.id,
        quantity: 1,
      });
    },
    onSuccess: (updated, product) => {
      queryClient.setQueryData(['commerce', 'cart'], updated);
      setToastMessage(`Added ${product.name} to cart`);
    },
    onSettled: () => setAddingProductId(null),
  });

  const chatMutation = useMutation({
    mutationFn: async () => {
      if (!sellerQuery.data) throw new Error('Seller unavailable');
      return platform.comm.createOrGetDm({
        peerUserId: sellerQuery.data.userId,
      });
    },
    onSuccess: (room) => router.push(`/chats/${room.id}` as never),
  });

  const handleRefresh = useCallback(() => {
    void Promise.all([sellerQuery.refetch(), productsQuery.refetch()]);
  }, [sellerQuery, productsQuery]);

  const seller = sellerQuery.data;
  const products = productsQuery.data?.items ?? [];
  const cartCount = cartQuery.data?.totalItemCount ?? 0;

  return (
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title={seller?.storeName ?? 'Storefront'}
        bordered
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace('/commerce' as never)
        }
        rightSlot={
          <View className="relative">
            <IconButton
              accessibilityLabel="Cart"
              onPress={() => router.push('/commerce/cart' as never)}
              icon={
                <Ionicons
                  name="cart-outline"
                  size={23}
                  color={colors.text.primary}
                />
              }
            />
            {cartCount > 0 ? (
              <View
                pointerEvents="none"
                className="absolute top-1 right-1 min-w-[17px] h-[17px] items-center justify-center rounded-full bg-status-danger px-1 border border-surface-primary"
              >
                <Text className="text-[10px] leading-[12px] font-bold text-text-inverse">
                  {cartCount > 99 ? '99+' : cartCount}
                </Text>
              </View>
            ) : null}
          </View>
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={sellerQuery.isRefetching || productsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {/* Seller Storefront Banner Card */}
          <Card>
            <View className="flex-row items-center gap-3.5">
              <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-squircle border border-border-hairline bg-brand-50">
                {seller?.logoUrl ? (
                  <Image
                    source={{ uri: seller.logoUrl }}
                    accessibilityLabel={seller.storeName}
                    className="h-16 w-16"
                    resizeMode="cover"
                  />
                ) : (
                  <Text className="text-[20px] font-bold text-brand-700">
                    {(seller?.storeName ?? 'SH').slice(0, 2).toUpperCase()}
                  </Text>
                )}
              </View>

              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-[18px] leading-[24px] font-bold text-text-primary"
                >
                  {seller?.storeName ?? 'Loading shop...'}
                </Text>
                <Text
                  numberOfLines={1}
                  className="mt-0.5 text-[12px] leading-[16px] text-text-secondary"
                >
                  @{seller?.slug ?? 'store'} • {products.length} items
                </Text>
              </View>

              <BoxButton
                label="Chat"
                variant="tinted"
                size="xs"
                loading={chatMutation.isPending}
                disabled={!seller}
                leftIcon={
                  <Ionicons
                    name="chatbubble-outline"
                    size={14}
                    color={colors.brand[700]}
                  />
                }
                onPress={() => chatMutation.mutate()}
                className="rounded-full px-3.5"
              />
            </View>

            {seller?.description ? (
              <Text className="mt-3 text-[13px] leading-[19px] text-text-secondary">
                {seller.description}
              </Text>
            ) : null}
          </Card>
          {/* Storefront Product Grid */}
          {productsQuery.isLoading ? (
            <View className="py-12 items-center">
              <Spinner size="lg" tone="brand" />
            </View>
          ) : products.length === 0 ? (
            <Card>
              <Empty
                icon={
                  <Ionicons
                    name="storefront-outline"
                    size={28}
                    color={colors.brand[700]}
                  />
                }
                title="No products listed yet"
                description="Check back soon for new items from this storefront."
                className="py-6"
              />
            </Card>
          ) : (
            <View>
              <ListHeader
                title="Products"
                count={products.length}
                variant="section"
                className="bg-transparent px-0.5 pt-1 pb-2.5"
              />

              <View className="flex-row flex-wrap justify-between">
                {products.map((product) => {
                  const primaryVariant = product.variants[0];
                  const inStock = product.variants.some((v) => v.inStock);
                  const isAdding = addingProductId === product.id;

                  return (
                    <Card
                      key={product.id}
                      style={{ width: '48.5%' }}
                      className="mb-3"
                      bodyClassName="p-0"
                    >
                      <Pressable
                        onPress={() =>
                          router.push(
                            `/commerce/products/${product.sellerId}/${product.id}` as never,
                          )
                        }
                      >
                        <View className="h-36 w-full items-center justify-center bg-surface-secondary">
                          {product.featuredAssetUrl ? (
                            <Image
                              source={{ uri: product.featuredAssetUrl }}
                              accessibilityLabel={product.name}
                              className="h-full w-full"
                              resizeMode="cover"
                            />
                          ) : (
                            <Ionicons
                              name="image-outline"
                              size={32}
                              color={colors.text.muted}
                            />
                          )}
                        </View>

                        <View className="p-3 pb-2">
                          <Text
                            numberOfLines={1}
                            className="text-[14px] leading-[19px] font-semibold text-text-primary"
                          >
                            {product.name}
                          </Text>
                          <Text className="mt-1 text-[14px] leading-[19px] font-bold text-brand-700">
                            {primaryVariant
                              ? `${formatMinor(primaryVariant.priceMinor)} ${
                                  primaryVariant.currency
                                }`
                              : 'Unavailable'}
                          </Text>
                        </View>
                      </Pressable>

                      <View className="px-3 pb-3">
                        <BoxButton
                          label={inStock ? '+ Add to Cart' : 'Out of Stock'}
                          variant="tinted"
                          size="xs"
                          fullWidth
                          loading={isAdding}
                          disabled={!inStock}
                          onPress={() => addCartMutation.mutate(product)}
                        />
                      </View>
                    </Card>
                  );
                })}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      <ToastOverlay
        visible={Boolean(toastMessage)}
        message={toastMessage ?? ''}
        icon="success"
        onDismiss={() => setToastMessage(null)}
      />
    </View>
  );
}

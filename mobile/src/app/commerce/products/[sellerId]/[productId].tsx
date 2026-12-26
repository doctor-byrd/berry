import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ProductVariant } from '@project/platform-sdk';
import {
  BoxButton,
  Card,
  Chip,
  ChipGroup,
  IconButton,
  Pagination,
  Spinner,
  ToastOverlay,
  TopNavigation,
} from '../../../../components/ui';
import { platform } from '../../../../lib/api';
import { colors } from '../../../../lib/design';

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

export default function ProductDetailScreen() {
  const { sellerId, productId } = useLocalSearchParams<{
    sellerId: string;
    productId: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null,
  );
  const [quantity, setQuantity] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [buyNowAfterAdd, setBuyNowAfterAdd] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const productQuery = useQuery({
    queryKey: ['commerce', 'product', sellerId, productId],
    queryFn: () => platform.commerce.getProduct(sellerId!, productId!),
    enabled: Boolean(sellerId && productId),
  });

  const sellerQuery = useQuery({
    queryKey: ['commerce', 'seller', sellerId],
    queryFn: () => platform.commerce.getSeller(sellerId!),
    enabled: Boolean(sellerId),
  });

  const cartQuery = useQuery({
    queryKey: ['commerce', 'cart'],
    queryFn: () => platform.commerce.getCart(),
  });

  const product = productQuery.data;

  useEffect(() => {
    if (product && product.variants.length > 0 && !selectedVariantId) {
      const firstAvailable =
        product.variants.find((v) => v.inStock) ?? product.variants[0];
      setSelectedVariantId(firstAvailable.id);
    }
  }, [product, selectedVariantId]);

  const selectedVariant: ProductVariant | undefined = useMemo(() => {
    if (!product) return undefined;
    return (
      product.variants.find((v) => v.id === selectedVariantId) ??
      product.variants[0]
    );
  }, [product, selectedVariantId]);

  const images = useMemo(() => {
    if (!product) return [];
    const list = [...product.assetUrls];
    if (product.featuredAssetUrl && !list.includes(product.featuredAssetUrl)) {
      list.unshift(product.featuredAssetUrl);
    }
    return list;
  }, [product]);

  const addToCartMutation = useMutation({
    mutationFn: () =>
      platform.commerce.addCartItem({
        sellerId: sellerId!,
        productVariantId: selectedVariant!.id,
        quantity,
      }),
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(['commerce', 'cart'], updatedCart);
      if (buyNowAfterAdd) {
        setBuyNowAfterAdd(false);
        router.push('/commerce/cart' as never);
      } else {
        setToastMessage(`Added ${quantity} to cart`);
      }
    },
  });

  const chatSellerMutation = useMutation({
    mutationFn: () => {
      const sellerUserId = sellerQuery.data?.userId;
      if (!sellerUserId) {
        throw new Error('Seller contact unavailable');
      }
      return platform.comm.createOrGetDm({ peerUserId: sellerUserId });
    },
    onSuccess: (room) => {
      router.push(`/chats/${room.id}` as never);
    },
  });

  const cartItemCount = cartQuery.data?.totalItemCount ?? 0;
  const maxQty = Math.max(1, selectedVariant?.stockOnHand ?? 1);
  const canPurchase = Boolean(selectedVariant && selectedVariant.inStock);

  return (
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title={product?.name ?? 'Product Details'}
        bordered
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/commerce')
        }
        rightSlot={
          <View className="relative">
            <IconButton
              accessibilityLabel="Open cart"
              onPress={() => router.push('/commerce/cart' as never)}
              icon={
                <Ionicons
                  name="cart-outline"
                  size={23}
                  color={colors.text.primary}
                />
              }
            />
            {cartItemCount > 0 ? (
              <View
                pointerEvents="none"
                className="absolute top-1 right-1 min-w-[17px] h-[17px] items-center justify-center rounded-full bg-status-danger px-1 border border-surface-primary"
              >
                <Text className="text-[10px] leading-[12px] font-bold text-text-inverse">
                  {cartItemCount > 99 ? '99+' : cartItemCount}
                </Text>
              </View>
            ) : null}
          </View>
        }
      />

      {productQuery.isLoading || !product ? (
        <View className="flex-1 items-center justify-center">
          <Spinner size="lg" tone="brand" />
        </View>
      ) : (
        <>
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 24 }}
          >
            <View className="w-full max-w-[680px] self-center">
              {/* Image Gallery */}
              <View className="border-b border-border-hairline bg-surface-primary">
                <View className="relative h-72 w-full items-center justify-center overflow-hidden bg-surface-secondary">
                  {images[activeImageIdx] ? (
                    <Image
                      source={{ uri: images[activeImageIdx] }}
                      accessibilityLabel={product.name}
                      className="h-full w-full"
                      resizeMode="cover"
                    />
                  ) : (
                    <Ionicons
                      name="bag-handle-outline"
                      size={48}
                      color={colors.text.muted}
                    />
                  )}

                  {images.length > 1 ? (
                    <View className="absolute bottom-3 right-3">
                      <Pagination
                        currentIndex={activeImageIdx}
                        total={images.length}
                        variant="counter"
                        overMedia
                      />
                    </View>
                  ) : null}
                </View>

                {images.length > 1 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ padding: 12, gap: 8 }}
                  >
                    {images.map((uri, idx) => (
                      <Pressable
                        key={`${uri}-${idx}`}
                        onPress={() => setActiveImageIdx(idx)}
                        className={`h-14 w-14 overflow-hidden rounded-lg border-2 ${
                          idx === activeImageIdx
                            ? 'border-brand-700'
                            : 'border-border-hairline'
                        }`}
                      >
                        <Image
                          source={{ uri }}
                          accessibilityLabel={`${product.name} preview ${idx + 1}`}
                          className="h-full w-full"
                          resizeMode="cover"
                        />
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}
                {/* Price & Title Block */}
                <View className="border-t border-border-hairline p-4">
                  <View className="flex-row items-baseline justify-between gap-2">
                    <View className="flex-row items-baseline gap-1.5">
                      <Text className="text-[26px] leading-[32px] font-bold text-brand-700">
                        {selectedVariant
                          ? formatMinor(selectedVariant.priceMinor)
                          : '—'}
                      </Text>
                      {selectedVariant ? (
                        <Text className="text-[14px] leading-[18px] font-bold text-brand-700">
                          {selectedVariant.currency}
                        </Text>
                      ) : null}
                    </View>

                    {selectedVariant ? (
                      <View
                        className={`rounded-full px-2.5 py-1 ${
                          selectedVariant.inStock
                            ? 'bg-status-success/10'
                            : 'bg-status-danger/10'
                        }`}
                      >
                        <Text
                          className={`text-[11px] leading-[14px] font-bold ${
                            selectedVariant.inStock
                              ? 'text-status-success'
                              : 'text-status-danger'
                          }`}
                        >
                          {selectedVariant.inStock
                            ? `${selectedVariant.stockOnHand} in stock`
                            : 'Out of stock'}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text className="mt-2 text-[20px] leading-[26px] font-bold text-text-primary">
                    {product.name}
                  </Text>

                  {product.description ? (
                    <Text className="mt-2 text-[14px] leading-[20px] text-text-secondary">
                      {product.description}
                    </Text>
                  ) : null}
                </View>
              </View>

              {/* Variant & Quantity Selector Card */}
              <View className="px-4 pt-3 gap-3">
                <Card>
                  <View className="gap-3.5">
                    <View>
                      <Text className="mb-2 text-[14px] leading-[19px] font-bold text-text-primary">
                        Select Option
                      </Text>
                      <ChipGroup layout="wrap">
                        {product.variants.map((variant) => (
                          <Chip
                            key={variant.id}
                            label={variant.name}
                            selected={selectedVariant?.id === variant.id}
                            disabled={!variant.inStock}
                            onPress={() => {
                              setSelectedVariantId(variant.id);
                              setQuantity(1);
                            }}
                          />
                        ))}
                      </ChipGroup>
                    </View>

                    <View className="flex-row items-center justify-between border-t border-border-subtle pt-3">
                      <Text className="text-[14px] leading-[19px] font-bold text-text-primary">
                        Quantity
                      </Text>

                      <View className="flex-row items-center gap-3">
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Decrease quantity"
                          onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                          disabled={quantity <= 1}
                          className={`h-8 w-8 items-center justify-center rounded-full bg-surface-secondary active:bg-surface-tertiary ${
                            quantity <= 1 ? 'opacity-40' : ''
                          }`}
                        >
                          <Ionicons
                            name="remove"
                            size={16}
                            color={colors.text.primary}
                          />
                        </Pressable>

                        <Text className="min-w-[20px] text-center text-[15px] leading-[20px] font-bold text-text-primary">
                          {quantity}
                        </Text>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Increase quantity"
                          onPress={() =>
                            setQuantity((q) => Math.min(maxQty, q + 1))
                          }
                          disabled={quantity >= maxQty}
                          className={`h-8 w-8 items-center justify-center rounded-full bg-surface-secondary active:bg-surface-tertiary ${
                            quantity >= maxQty ? 'opacity-40' : ''
                          }`}
                        >
                          <Ionicons
                            name="add"
                            size={16}
                            color={colors.text.primary}
                          />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </Card>

                {/* Storefront & Chat Card */}
                <Card>
                  <View className="flex-row items-center justify-between gap-2">
                    <Pressable
                      onPress={() =>
                        router.push(
                          `/commerce/sellers/${product.sellerId}` as never,
                        )
                      }
                      className="flex-1 flex-row items-center gap-3 mr-2 active:opacity-75"
                    >
                      <View className="h-11 w-11 items-center justify-center rounded-squircle bg-brand-50">
                        <Ionicons
                          name="storefront-outline"
                          size={20}
                          color={colors.brand[700]}
                        />
                      </View>
                      <View className="flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-[15px] leading-[20px] font-bold text-text-primary"
                        >
                          {product.sellerName}
                        </Text>
                        <Text className="text-[12px] leading-[16px] text-text-secondary">
                          View storefront & catalog
                        </Text>
                      </View>
                    </Pressable>

                    <BoxButton
                      label="Chat"
                      variant="tinted"
                      size="xs"
                      loading={chatSellerMutation.isPending}
                      leftIcon={
                        <Ionicons
                          name="chatbubble-outline"
                          size={14}
                          color={colors.brand[700]}
                        />
                      }
                      onPress={() => chatSellerMutation.mutate()}
                      className="rounded-full px-3.5"
                    />
                  </View>
                </Card>
              </View>
            </View>
          </ScrollView>

          {/* Sticky Bottom Action Bar (Secondary Left / Primary Right per spec) */}
          <View
            style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            className="border-t border-border-hairline bg-surface-primary px-4 pt-3"
          >
            <View className="w-full max-w-[680px] self-center flex-row items-center gap-2.5">
              <BoxButton
                label="Add to Cart"
                variant="tinted"
                size="lg"
                disabled={!canPurchase || addToCartMutation.isPending}
                loading={addToCartMutation.isPending && !buyNowAfterAdd}
                onPress={() => {
                  setBuyNowAfterAdd(false);
                  addToCartMutation.mutate();
                }}
                className="flex-1"
              />

              <BoxButton
                label="Buy Now"
                variant="primary"
                size="lg"
                disabled={!canPurchase || addToCartMutation.isPending}
                loading={addToCartMutation.isPending && buyNowAfterAdd}
                onPress={() => {
                  setBuyNowAfterAdd(true);
                  addToCartMutation.mutate();
                }}
                className="flex-1"
              />
            </View>
          </View>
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

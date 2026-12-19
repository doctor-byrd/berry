import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Button, Flex, Icon } from '@ant-design/react-native';
import { ProductVariant } from '@project/platform-sdk';
import { platform } from '../../../../lib/api';
import { colors, spacing } from '../../../../lib/design';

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
    <View className="flex-1 bg-[#F5F6F8]">
      {/* Custom Header */}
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
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/commerce')
            }
            accessibilityLabel="Back to catalog"
            className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
          >
            <Icon name="left" size={20} color={colors.text.primary} />
          </Pressable>

          <Text
            numberOfLines={1}
            className="text-[16px] font-bold text-[#111827] flex-1 text-center mx-2"
          >
            {product?.name ?? 'Product Details'}
          </Text>

          <Pressable
            onPress={() => router.push('/commerce/cart' as never)}
            accessibilityLabel="Open cart"
            className="w-9 h-9 rounded-full items-center justify-center relative active:bg-[#F5F6F8]"
          >
            <Icon
              name="shopping-cart"
              size={22}
              color={colors.text.primary}
            />
            {cartItemCount > 0 ? (
              <View className="absolute -top-0.5 -right-0.5">
                <Badge
                  text={cartItemCount}
                  overflowCount={99}
                  styles={{
                    textDom: {
                      backgroundColor: colors.status.danger,
                      minWidth: 16,
                      height: 16,
                      borderRadius: 8,
                      paddingHorizontal: 3,
                    },
                    text: {
                      color: colors.text.inverse,
                      fontSize: 9,
                      fontWeight: '700',
                    },
                  }}
                />
              </View>
            ) : null}
          </Pressable>
        </Flex>
      </View>

      {productQuery.isLoading || !product ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
        </View>
      ) : (
        <>
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 24 }}
          >
            <View className="w-full max-w-[680px] self-center">
              {/* Image Gallery */}
              <View className="bg-[#FFFFFF] border-b border-[#E5E7EB]">
                <View className="w-full h-72 bg-[#F5F6F8] items-center justify-center overflow-hidden">
                  {images[activeImageIdx] ? (
                    <Image
                      source={{ uri: images[activeImageIdx] }}
                      accessibilityLabel={product.name}
                      className="w-full h-full"
                      resizeMode="cover"
                    />
                  ) : (
                    <Icon
                      name="shopping"
                      size={48}
                      color={colors.text.muted}
                    />
                  )}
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
                        className={`w-14 h-14 rounded-xl overflow-hidden border-2 ${
                          idx === activeImageIdx
                            ? 'border-[#7214B8]'
                            : 'border-[#E5E7EB]'
                        }`}
                      >
                        <Image
                          source={{ uri }}
                          accessibilityLabel={`${product.name} preview ${idx + 1}`}
                          className="w-full h-full"
                          resizeMode="cover"
                        />
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}

                {/* Price & Title Block */}
                <View className="p-4 border-t border-[#E5E7EB]">
                  <Flex justify="between" align="baseline">
                    <Flex align="baseline" className="gap-1.5">
                      <Text className="text-[26px] font-bold text-[#7214B8]">
                        {selectedVariant
                          ? formatMinor(selectedVariant.priceMinor)
                          : '—'}
                      </Text>
                      {selectedVariant ? (
                        <Text className="text-[14px] font-bold text-[#7214B8]">
                          {selectedVariant.currency}
                        </Text>
                      ) : null}
                    </Flex>
                    {selectedVariant ? (
                      <View
                        className={`px-2.5 py-1 rounded-full ${
                          selectedVariant.inStock
                            ? 'bg-[#ECFDF5]'
                            : 'bg-[#FEF2F2]'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-bold ${
                            selectedVariant.inStock
                              ? 'text-[#10B981]'
                              : 'text-[#EF4444]'
                          }`}
                        >
                          {selectedVariant.inStock
                            ? `${selectedVariant.stockOnHand} in stock`
                            : 'Out of stock'}
                        </Text>
                      </View>
                    ) : null}
                  </Flex>

                  <Text className="text-[20px] font-bold text-[#111827] mt-2 leading-[26px]">
                    {product.name}
                  </Text>

                  {product.description ? (
                    <Text className="text-[14px] text-[#6B7280] mt-2 leading-[20px]">
                      {product.description}
                    </Text>
                  ) : null}
                </View>
              </View>

              {/* Variant & Quantity Selector Card */}
              <View className="mx-4 mt-3 bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4 gap-3.5">
                <View>
                  <Text className="text-[14px] font-bold text-[#111827] mb-2">
                    Select Option
                  </Text>
                  <Flex wrap="wrap" align="center" className="gap-2">
                    {product.variants.map((variant) => {
                      const isSelected = selectedVariant?.id === variant.id;
                      return (
                        <Pressable
                          key={variant.id}
                          onPress={() => {
                            setSelectedVariantId(variant.id);
                            setQuantity(1);
                          }}
                          className={`px-3.5 py-2 rounded-xl border ${
                            isSelected
                              ? 'bg-[#F6EBFE] border-[#7214B8]'
                              : 'bg-[#FFFFFF] border-[#E5E7EB]'
                          } ${!variant.inStock ? 'opacity-50' : ''}`}
                        >
                          <Text
                            className={`text-[13px] ${
                              isSelected
                                ? 'font-bold text-[#560591]'
                                : 'font-medium text-[#111827]'
                            }`}
                          >
                            {variant.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </Flex>
                </View>

                <Flex
                  justify="between"
                  align="center"
                  className="pt-3 border-t border-[#F3F4F6]"
                >
                  <Text className="text-[14px] font-bold text-[#111827]">
                    Quantity
                  </Text>

                  <Flex align="center" className="gap-3">
                    <Pressable
                      onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center active:bg-[#EBEDF0]"
                    >
                      <Icon name="minus" size={14} color={colors.text.primary} />
                    </Pressable>

                    <Text className="text-[15px] font-bold text-[#111827] min-w-[20px] text-center">
                      {quantity}
                    </Text>

                    <Pressable
                      onPress={() =>
                        setQuantity((q) => Math.min(maxQty, q + 1))
                      }
                      disabled={quantity >= maxQty}
                      className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center active:bg-[#EBEDF0]"
                    >
                      <Icon name="plus" size={14} color={colors.text.primary} />
                    </Pressable>
                  </Flex>
                </Flex>
              </View>

              {/* Storefront & Chat Card */}
              <View className="mx-4 mt-3 bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
                <Flex justify="between" align="center">
                  <Pressable
                    onPress={() =>
                      router.push(`/commerce/sellers/${product.sellerId}` as never)
                    }
                    className="flex-row items-center gap-3 flex-1 mr-2"
                  >
                    <View className="w-11 h-11 rounded-xl bg-[#F6EBFE] items-center justify-center">
                      <Icon name="shop" size={20} color={colors.brand[700]} />
                    </View>
                    <View className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-[15px] font-bold text-[#111827]"
                      >
                        {product.sellerName}
                      </Text>
                      <Text className="text-[12px] text-[#6B7280]">
                        View storefront & catalog
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => chatSellerMutation.mutate()}
                    disabled={chatSellerMutation.isPending}
                    className="bg-[#F6EBFE] px-3 py-2 rounded-xl flex-row items-center gap-1.5 active:opacity-80"
                  >
                    <Icon
                      name="message"
                      size={15}
                      color={colors.brand[700]}
                    />
                    <Text className="text-[12px] font-semibold text-[#560591]">
                      Chat
                    </Text>
                  </Pressable>
                </Flex>
              </View>
            </View>
          </ScrollView>

          {/* Sticky Bottom Action Bar */}
          <View
            style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            className="bg-[#FFFFFF] border-t border-[#E5E7EB] px-4 pt-3"
          >
            <Flex
              align="center"
              className="gap-2.5 w-full max-w-[680px] self-center"
            >
              <View className="flex-1">
                <Button
                  disabled={!canPurchase || addToCartMutation.isPending}
                  loading={addToCartMutation.isPending && !buyNowAfterAdd}
                  onPress={() => {
                    setBuyNowAfterAdd(false);
                    addToCartMutation.mutate();
                  }}
                  style={{
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: colors.brand[50],
                    borderColor: colors.brand[50],
                  }}
                >
                  <Text className="text-[14px] font-semibold text-[#560591]">
                    Add to Cart
                  </Text>
                </Button>
              </View>

              <View className="flex-1">
                <Button
                  type="primary"
                  disabled={!canPurchase || addToCartMutation.isPending}
                  loading={addToCartMutation.isPending && buyNowAfterAdd}
                  onPress={() => {
                    setBuyNowAfterAdd(true);
                    addToCartMutation.mutate();
                  }}
                  style={{
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: colors.brand[700],
                    borderColor: colors.brand[700],
                  }}
                >
                  <Text className="text-[14px] font-semibold text-[#FFFFFF]">
                    Buy Now
                  </Text>
                </Button>
              </View>
            </Flex>
          </View>
        </>
      )}
    </View>
  );
}

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ProductVariant } from '@project/platform-sdk';
import { Box } from '../../../../components/ui/box';
import { VStack } from '../../../../components/ui/vstack';
import { HStack } from '../../../../components/ui/hstack';
import { Heading } from '../../../../components/ui/heading';
import { Text } from '../../../../components/ui/text';
import { Pressable } from '../../../../components/ui/pressable';
import { Image } from '../../../../components/ui/image';
import { Button, ButtonText } from '../../../../components/ui/button';
import { platform, queryClient } from '../../../../lib/api';
import { colors, tw } from '../../../../lib/design';

const SCREEN_WIDTH = Dimensions.get('window').width;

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

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null,
  );
  const [quantity, setQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [addedBanner, setAddedBanner] = useState(false);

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
  const seller = sellerQuery.data;

  const selectedVariant: ProductVariant | undefined = useMemo(() => {
    if (!product || product.variants.length === 0) return undefined;
    if (selectedVariantId) {
      const match = product.variants.find((v) => v.id === selectedVariantId);
      if (match) return match;
    }
    return product.variants.find((v) => v.inStock) ?? product.variants[0];
  }, [product, selectedVariantId]);

  const galleryUrls = useMemo(() => {
    if (!product) return [];
    const list: string[] = [];
    if (product.featuredAssetUrl) list.push(product.featuredAssetUrl);
    for (const url of product.assetUrls) {
      if (!list.includes(url)) list.push(url);
    }
    return list;
  }, [product]);

  const addToCartMutation = useMutation({
    mutationFn: async (opts: { redirectToCart: boolean }) => {
      if (!product || !selectedVariant) {
        throw new Error('Please select an available variant.');
      }
      const updated = await platform.commerce.addCartItem({
        sellerId: product.sellerId,
        productVariantId: selectedVariant.id,
        quantity,
      });
      return { updated, redirectToCart: opts.redirectToCart };
    },
    onSuccess: ({ updated, redirectToCart }) => {
      queryClient.setQueryData(['commerce', 'cart'], updated);
      if (redirectToCart) {
        router.push('/commerce/cart' as never);
      } else {
        setAddedBanner(true);
        setTimeout(() => setAddedBanner(false), 2200);
      }
    },
  });

  const chatSellerMutation = useMutation({
    mutationFn: async () => {
      if (!seller) throw new Error('Seller profile unavailable.');
      return platform.comm.createOrGetDm({ peerUserId: seller.userId });
    },
    onSuccess: (room) => {
      router.push(`/chats/${room.id}` as never);
    },
  });

  const cartCount = cartQuery.data?.totalItemCount ?? 0;

  return (
    <Box className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Header */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center justify-between">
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

          <Text
            numberOfLines={1}
            className="text-[16px] font-bold text-[#111827] flex-1 text-center mx-2"
          >
            {product?.name ?? 'Product Details'}
          </Text>

          <Pressable
            onPress={() => router.push('/commerce/cart' as never)}
            accessibilityLabel="Cart"
            className="w-9 h-9 rounded-full items-center justify-center relative active:bg-[#F5F6F8]"
          >
            <Ionicons
              name="cart-outline"
              size={23}
              color={colors.text.primary}
            />
            {cartCount > 0 ? (
              <Box className="absolute -top-0.5 -right-0.5 bg-[#EF4444] rounded-full min-w-[18px] h-[18px] px-1 items-center justify-center">
                <Text className="text-[10px] font-bold text-[#FFFFFF]">
                  {cartCount > 99 ? '99+' : cartCount}
                </Text>
              </Box>
            ) : null}
          </Pressable>
        </HStack>
      </Box>

      {productQuery.isLoading ? (
        <Box className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
        </Box>
      ) : !product ? (
        <Box className="flex-1 items-center justify-center px-6">
          <Text className="text-[15px] font-semibold text-[#111827]">
            Product not found
          </Text>
        </Box>
      ) : (
        <>
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 28, gap: 12 }}
          >
            {/* Image Gallery */}
            <Box className="bg-[#FFFFFF] relative">
              {galleryUrls.length > 0 ? (
                <>
                  <ScrollView
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    onMomentumScrollEnd={(e) => {
                      const idx = Math.round(
                        e.nativeEvent.contentOffset.x / SCREEN_WIDTH,
                      );
                      setActiveImageIndex(idx);
                    }}
                  >
                    {galleryUrls.map((uri) => (
                      <Box
                        key={uri}
                        style={{ width: SCREEN_WIDTH, height: 320 }}
                        className="bg-[#F5F6F8]"
                      >
                        <Image
                          source={{ uri }}
                          alt={product.name}
                          className="w-full h-full"
                          resizeMode="cover"
                        />
                      </Box>
                    ))}
                  </ScrollView>

                  {galleryUrls.length > 1 ? (
                    <Box className="absolute bottom-3 right-3 bg-[#111827]/70 px-2.5 py-1 rounded-full">
                      <Text className="text-[11px] font-semibold text-[#FFFFFF]">
                        {activeImageIndex + 1} / {galleryUrls.length}
                      </Text>
                    </Box>
                  ) : null}
                </>
              ) : (
                <Box className="w-full h-72 bg-[#F5F6F8] items-center justify-center">
                  <Ionicons
                    name="image-outline"
                    size={48}
                    color={colors.text.muted}
                  />
                </Box>
              )}

              {/* Price & Title Block */}
              <VStack className="p-4 border-t border-[#E5E7EB]">
                <HStack className="items-baseline justify-between">
                  <HStack className="items-baseline gap-1.5">
                    <Heading className="text-[26px] font-bold text-[#7214B8]">
                      {selectedVariant
                        ? formatMinor(selectedVariant.priceMinor)
                        : '—'}
                    </Heading>
                    {selectedVariant ? (
                      <Text className="text-[14px] font-bold text-[#7214B8]">
                        {selectedVariant.currency}
                      </Text>
                    ) : null}
                  </HStack>

                  {selectedVariant ? (
                    <Box
                      className={`px-2.5 py-0.5 rounded-full ${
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
                    </Box>
                  ) : null}
                </HStack>

                <Heading className="text-[18px] font-bold text-[#111827] mt-1.5">
                  {product.name}
                </Heading>

                <HStack className="items-center gap-1.5 mt-2">
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={15}
                    color={colors.status.success}
                  />
                  <Text className="text-[12px] text-[#6B7280]">
                    Escrow protected • Funds released after delivery
                  </Text>
                </HStack>
              </VStack>
            </Box>

            {/* Variant Selector & Quantity */}
            <Box className="bg-[#FFFFFF] border-y border-[#E5E7EB] p-4">
              <Text className="text-[14px] font-bold text-[#111827] mb-2.5">
                Select Option
              </Text>

              <HStack className="flex-wrap gap-2 mb-4">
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
                          : 'bg-[#F5F6F8] border-[#E5E7EB]'
                      }`}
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
              </HStack>

              {/* Quantity Stepper */}
              <HStack className="items-center justify-between pt-3 border-t border-[#F3F4F6]">
                <Text className="text-[14px] font-semibold text-[#111827]">
                  Quantity
                </Text>

                <HStack className="items-center gap-3">
                  <Pressable
                    onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="w-8 h-8 rounded-lg bg-[#F5F6F8] items-center justify-center"
                  >
                    <Ionicons
                      name="remove"
                      size={18}
                      color={
                        quantity <= 1 ? colors.text.muted : colors.text.primary
                      }
                    />
                  </Pressable>

                  <Text className="text-[15px] font-bold text-[#111827] w-6 text-center">
                    {quantity}
                  </Text>

                  <Pressable
                    onPress={() =>
                      setQuantity((q) =>
                        Math.min(selectedVariant?.stockOnHand ?? 99, q + 1),
                      )
                    }
                    disabled={
                      !selectedVariant?.inStock ||
                      quantity >= (selectedVariant?.stockOnHand ?? 99)
                    }
                    className="w-8 h-8 rounded-lg bg-[#F5F6F8] items-center justify-center"
                  >
                    <Ionicons
                      name="add"
                      size={18}
                      color={colors.text.primary}
                    />
                  </Pressable>
                </HStack>
              </HStack>
            </Box>

            {/* Seller Storefront Card */}
            <Box className="bg-[#FFFFFF] border-y border-[#E5E7EB] p-4">
              <HStack className="items-center justify-between">
                <Pressable
                  onPress={() =>
                    router.push(`/commerce/sellers/${product.sellerId}` as never)
                  }
                  className="flex-row items-center gap-3 flex-1 mr-2"
                >
                  <Box className="w-11 h-11 rounded-2xl bg-[#F6EBFE] items-center justify-center overflow-hidden">
                    {seller?.logoUrl ? (
                      <Image
                        source={{ uri: seller.logoUrl }}
                        alt={product.sellerName}
                        className="w-11 h-11"
                        resizeMode="cover"
                      />
                    ) : (
                      <Text className="text-[15px] font-bold text-[#7214B8]">
                        {product.sellerName.slice(0, 2).toUpperCase()}
                      </Text>
                    )}
                  </Box>

                  <VStack className="flex-1">
                    <Text
                      numberOfLines={1}
                      className="text-[15px] font-bold text-[#111827]"
                    >
                      {seller?.storeName ?? product.sellerName}
                    </Text>
                    <Text className="text-[12px] text-[#6B7280]">
                      Verified Marketplace Seller
                    </Text>
                  </VStack>
                </Pressable>

                <Pressable
                  onPress={() =>
                    router.push(`/commerce/sellers/${product.sellerId}` as never)
                  }
                  className="border border-[#7214B8] px-3 py-1.5 rounded-full active:bg-[#F6EBFE]"
                >
                  <Text className="text-[12px] font-semibold text-[#7214B8]">
                    Visit Shop
                  </Text>
                </Pressable>
              </HStack>
            </Box>

            {/* Description Card */}
            <Box className="bg-[#FFFFFF] border-y border-[#E5E7EB] p-4">
              <Heading className="text-[15px] font-bold text-[#111827] mb-1.5">
                Description
              </Heading>
              <Text className="text-[14px] text-[#6B7280] leading-[21px]">
                {product.description || 'No description provided.'}
              </Text>
            </Box>
          </ScrollView>

          {addedBanner ? (
            <Box className="mx-4 mb-2 bg-[#111827] rounded-xl px-4 py-2.5 flex-row items-center justify-between">
              <Text className="text-[13px] font-semibold text-[#FFFFFF]">
                Added to your cart
              </Text>
              <Pressable onPress={() => router.push('/commerce/cart' as never)}>
                <Text className="text-[13px] font-bold text-[#D49EFC]">
                  View Cart
                </Text>
              </Pressable>
            </Box>
          ) : null}

          {/* Sticky Bottom Action Bar */}
          <Box
            style={{ paddingBottom: Math.max(insets.bottom, 10) }}
            className="bg-[#FFFFFF] border-t border-[#E5E7EB] px-4 pt-2.5"
          >
            <HStack className="items-center gap-2.5">
              <Pressable
                onPress={() => chatSellerMutation.mutate()}
                disabled={!seller || chatSellerMutation.isPending}
                accessibilityLabel="Chat with Seller"
                className="w-12 h-12 rounded-xl border border-[#E5E7EB] items-center justify-center active:bg-[#F5F6F8]"
              >
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={21}
                  color={colors.text.primary}
                />
              </Pressable>

              <Button
                onPress={() =>
                  addToCartMutation.mutate({ redirectToCart: false })
                }
                isDisabled={
                  !selectedVariant?.inStock || addToCartMutation.isPending
                }
                className={`${tw.button.secondary} flex-1`}
              >
                <ButtonText className={tw.button.secondaryText}>
                  Add to Cart
                </ButtonText>
              </Button>

              <Button
                onPress={() =>
                  addToCartMutation.mutate({ redirectToCart: true })
                }
                isDisabled={
                  !selectedVariant?.inStock || addToCartMutation.isPending
                }
                className={`${tw.button.primary} flex-1`}
              >
                {addToCartMutation.isPending ? (
                  <ActivityIndicator color={colors.text.inverse} />
                ) : (
                  <ButtonText className={tw.button.primaryText}>
                    Buy Now
                  </ButtonText>
                )}
              </Button>
            </HStack>
          </Box>
        </>
      )}
    </Box>
  );
}

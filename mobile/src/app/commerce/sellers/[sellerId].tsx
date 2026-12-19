import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Flex, Icon } from '@ant-design/react-native';
import { Product } from '@project/platform-sdk';
import { platform, queryClient } from '../../../lib/api';
import { colors, spacing } from '../../../lib/design';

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
  const insets = useSafeAreaInsets();
  const [addingProductId, setAddingProductId] = useState<string | null>(null);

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
    onSuccess: (updated) => {
      queryClient.setQueryData(['commerce', 'cart'], updated);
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
    <View className="flex-1 bg-[#F5F6F8]">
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
              router.canGoBack()
                ? router.back()
                : router.replace('/commerce' as never)
            }
            accessibilityLabel="Back"
            className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
          >
            <Icon name="left" size={20} color={colors.text.primary} />
          </Pressable>

          <Text
            numberOfLines={1}
            className="text-[16px] font-bold text-[#111827] flex-1 text-center mx-2"
          >
            {seller?.storeName ?? 'Storefront'}
          </Text>

          <Pressable
            onPress={() => router.push('/commerce/cart' as never)}
            accessibilityLabel="Cart"
            className="w-9 h-9 rounded-full items-center justify-center relative active:bg-[#F5F6F8]"
          >
            <Icon
              name="shopping-cart"
              size={22}
              color={colors.text.primary}
            />
            {cartCount > 0 ? (
              <View className="absolute -top-0.5 -right-0.5">
                <Badge
                  text={cartCount}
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
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
            <Flex align="center" className="gap-3.5">
              <View className="w-16 h-16 rounded-2xl bg-[#F6EBFE] items-center justify-center overflow-hidden">
                {seller?.logoUrl ? (
                  <Image
                    source={{ uri: seller.logoUrl }}
                    accessibilityLabel={seller.storeName}
                    className="w-16 h-16"
                    resizeMode="cover"
                  />
                ) : (
                  <Text className="text-[20px] font-bold text-[#7214B8]">
                    {(seller?.storeName ?? 'SH').slice(0, 2).toUpperCase()}
                  </Text>
                )}
              </View>

              <View className="flex-1">
                <Text className="text-[18px] font-bold text-[#111827]">
                  {seller?.storeName ?? 'Loading shop...'}
                </Text>
                <Text className="text-[12px] text-[#6B7280] mt-0.5">
                  @{seller?.slug ?? 'store'} • {products.length} items
                </Text>
              </View>

              <Pressable
                onPress={() => chatMutation.mutate()}
                disabled={!seller || chatMutation.isPending}
                className="bg-[#F6EBFE] px-3.5 py-2 rounded-full flex-row items-center gap-1.5 active:opacity-80"
              >
                <Icon
                  name="message"
                  size={15}
                  color={colors.brand[700]}
                />
                <Text className="text-[12px] font-bold text-[#560591]">
                  Chat
                </Text>
              </Pressable>
            </Flex>

            {seller?.description ? (
              <Text className="text-[13px] text-[#6B7280] mt-3 leading-[19px]">
                {seller.description}
              </Text>
            ) : null}
          </View>

          {/* Storefront Product Grid */}
          {productsQuery.isLoading ? (
            <View className="py-12 items-center">
              <ActivityIndicator size="large" color={colors.brand[700]} />
            </View>
          ) : products.length === 0 ? (
            <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] py-12 px-4 items-center">
              <Text className="text-[14px] font-semibold text-[#111827]">
                No products listed yet
              </Text>
            </View>
          ) : (
            <Flex wrap="wrap" justify="between">
              {products.map((product) => {
                const primaryVariant = product.variants[0];
                const inStock = product.variants.some((v) => v.inStock);
                const isAdding = addingProductId === product.id;

                return (
                  <View
                    key={product.id}
                    style={{ width: '48.5%' }}
                    className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden mb-3"
                  >
                    <Pressable
                      onPress={() =>
                        router.push(
                          `/commerce/products/${product.sellerId}/${product.id}` as never,
                        )
                      }
                    >
                      <View className="w-full h-36 bg-[#F5F6F8] items-center justify-center">
                        {product.featuredAssetUrl ? (
                          <Image
                            source={{ uri: product.featuredAssetUrl }}
                            accessibilityLabel={product.name}
                            className="w-full h-full"
                            resizeMode="cover"
                          />
                        ) : (
                          <Icon
                            name="picture"
                            size={32}
                            color={colors.text.muted}
                          />
                        )}
                      </View>

                      <View className="p-3 pb-2">
                        <Text
                          numberOfLines={1}
                          className="text-[14px] font-semibold text-[#111827]"
                        >
                          {product.name}
                        </Text>
                        <Text className="text-[14px] font-bold text-[#7214B8] mt-1">
                          {primaryVariant
                            ? `${formatMinor(primaryVariant.priceMinor)} ${
                                primaryVariant.currency
                              }`
                            : 'Unavailable'}
                        </Text>
                      </View>
                    </Pressable>

                    <View className="px-3 pb-3">
                      <Pressable
                        onPress={() => addCartMutation.mutate(product)}
                        disabled={!inStock || isAdding}
                        className={`h-8 rounded-xl items-center justify-center ${
                          inStock ? 'bg-[#F6EBFE]' : 'bg-[#F5F6F8]'
                        }`}
                      >
                        {isAdding ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.brand[700]}
                          />
                        ) : (
                          <Text
                            className={`text-[12px] font-bold ${
                              inStock ? 'text-[#560591]' : 'text-[#9CA3AF]'
                            }`}
                          >
                            {inStock ? '+ Add to Cart' : 'Out of Stock'}
                          </Text>
                        )}
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </Flex>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

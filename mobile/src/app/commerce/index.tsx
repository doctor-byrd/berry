import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Product, SellerProfile } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Image } from '../../components/ui/image';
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

export default function CommerceCatalogScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState('');
  const [selectedSellerId, setSelectedSellerId] = useState<string | undefined>(
    undefined,
  );
  const [addingProductId, setAddingProductId] = useState<string | null>(null);

  const trimmedSearch = searchText.trim();

  const sellersQuery = useQuery({
    queryKey: ['commerce', 'sellers'],
    queryFn: () => platform.commerce.listSellers({ limit: 25 }),
  });

  const productsQuery = useQuery({
    queryKey: ['commerce', 'products', selectedSellerId, trimmedSearch],
    queryFn: () =>
      platform.commerce.listProducts({
        sellerId: selectedSellerId,
        search: trimmedSearch.length > 0 ? trimmedSearch : undefined,
        limit: 40,
      }),
  });

  const cartQuery = useQuery({
    queryKey: ['commerce', 'cart'],
    queryFn: () => platform.commerce.getCart(),
  });

  const addCartMutation = useMutation({
    mutationFn: async (product: Product) => {
      const defaultVariant =
        product.variants.find((v) => v.inStock) ?? product.variants[0];
      if (!defaultVariant) {
        throw new Error('No variant available for this product.');
      }
      setAddingProductId(product.id);
      return platform.commerce.addCartItem({
        sellerId: product.sellerId,
        productVariantId: defaultVariant.id,
        quantity: 1,
      });
    },
    onSuccess: (updatedCart) => {
      queryClient.setQueryData(['commerce', 'cart'], updatedCart);
    },
    onSettled: () => {
      setAddingProductId(null);
    },
  });

  const handleRefresh = useCallback(() => {
    void Promise.all([
      sellersQuery.refetch(),
      productsQuery.refetch(),
      cartQuery.refetch(),
    ]);
  }, [sellersQuery, productsQuery, cartQuery]);

  const sellers: SellerProfile[] = sellersQuery.data?.items ?? [];
  const products: Product[] = productsQuery.data?.items ?? [];
  const cartCount = cartQuery.data?.totalItemCount ?? 0;

  return (
    <Box className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Header + Search Pill */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center justify-between">
          <HStack className="items-center gap-2">
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace('/')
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
              Marketplace
            </Heading>
          </HStack>

          <HStack className="items-center gap-2">
            <Pressable
              onPress={() => router.push('/commerce/orders' as never)}
              accessibilityLabel="My Orders"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Ionicons
                name="receipt-outline"
                size={21}
                color={colors.text.primary}
              />
            </Pressable>

            <Pressable
              onPress={() => router.push('/commerce/cart' as never)}
              accessibilityLabel="Shopping Cart"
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
        </HStack>

        <Box className="px-4 pb-3">
          <HStack className={tw.input.searchPill}>
            <Ionicons
              name="search"
              size={16}
              color={colors.text.muted}
              style={{ marginRight: 8 }}
            />
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Search products and storefronts..."
              placeholderTextColor={colors.text.muted}
              className="flex-1 text-[14px] text-[#111827] py-0"
            />
          </HStack>
        </Box>
      </Box>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={productsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        {/* Featured Storefronts Row */}
        {sellers.length > 0 && !trimmedSearch ? (
          <VStack className="gap-2">
            <HStack className="items-center justify-between px-0.5">
              <Heading className="text-[15px] font-bold text-[#111827]">
                Featured Shops
              </Heading>
              <Text className="text-[12px] text-[#6B7280]">
                {sellers.length} verified
              </Text>
            </HStack>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10 }}
            >
              {sellers.map((seller) => (
                <Pressable
                  key={seller.id}
                  onPress={() =>
                    router.push(`/commerce/sellers/${seller.id}` as never)
                  }
                  className="w-36 bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-3 items-center active:bg-[#F5F6F8]"
                >
                  <Box className="w-12 h-12 rounded-2xl bg-[#F6EBFE] items-center justify-center overflow-hidden mb-2">
                    {seller.logoUrl ? (
                      <Image
                        source={{ uri: seller.logoUrl }}
                        alt={seller.storeName}
                        className="w-12 h-12"
                        resizeMode="cover"
                      />
                    ) : (
                      <Text className="text-[16px] font-bold text-[#7214B8]">
                        {seller.storeName.slice(0, 2).toUpperCase()}
                      </Text>
                    )}
                  </Box>

                  <Text
                    numberOfLines={1}
                    className="text-[13px] font-semibold text-[#111827] text-center"
                  >
                    {seller.storeName}
                  </Text>

                  <Box className="mt-1.5 bg-[#F6EBFE] px-2.5 py-0.5 rounded-full">
                    <Text className="text-[10px] font-bold text-[#7214B8]">
                      Visit Shop
                    </Text>
                  </Box>
                </Pressable>
              ))}
            </ScrollView>
          </VStack>
        ) : null}

        {/* In-Place Seller Filter Pills */}
        {sellers.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            <Pressable
              onPress={() => setSelectedSellerId(undefined)}
              className={`rounded-full px-3.5 py-1.5 ${
                selectedSellerId === undefined ? 'bg-[#7214B8]' : 'bg-[#FFFFFF]'
              } border border-[#E5E7EB]`}
            >
              <Text
                className={`text-[12px] ${
                  selectedSellerId === undefined
                    ? 'text-[#FFFFFF] font-semibold'
                    : 'text-[#6B7280] font-medium'
                }`}
              >
                All Products
              </Text>
            </Pressable>

            {sellers.map((seller) => {
              const active = selectedSellerId === seller.id;
              return (
                <Pressable
                  key={seller.id}
                  onPress={() => setSelectedSellerId(seller.id)}
                  className={`rounded-full px-3.5 py-1.5 ${
                    active ? 'bg-[#7214B8]' : 'bg-[#FFFFFF]'
                  } border border-[#E5E7EB]`}
                >
                  <Text
                    className={`text-[12px] ${
                      active
                        ? 'text-[#FFFFFF] font-semibold'
                        : 'text-[#6B7280] font-medium'
                    }`}
                  >
                    {seller.storeName}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Product Grid (Flexbox 2-Column) */}
        {productsQuery.isLoading ? (
          <Box className="py-12 items-center">
            <ActivityIndicator size="large" color={colors.brand[700]} />
          </Box>
        ) : products.length === 0 ? (
          <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] py-12 px-4 items-center">
            <Ionicons
              name="bag-handle-outline"
              size={34}
              color={colors.text.muted}
            />
            <Text className="text-[15px] font-semibold text-[#111827] mt-2">
              No products found
            </Text>
            <Text className="text-[12px] text-[#6B7280] text-center mt-1">
              {trimmedSearch
                ? `No listings matched "${trimmedSearch}".`
                : 'Published marketplace products will appear here.'}
            </Text>
          </Box>
        ) : (
          <HStack className="flex-wrap justify-between">
            {products.map((product) => {
              const primaryVariant = product.variants[0];
              const hasMultipleVariants = product.variants.length > 1;
              const inStock = product.variants.some((v) => v.inStock);
              const isAdding = addingProductId === product.id;
              const detailRoute =
                `/commerce/products/${product.sellerId}/${product.id}` as never;

              return (
                <Box
                  key={product.id}
                  style={{ width: '48.5%' }}
                  className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden mb-3"
                >
                  <Pressable onPress={() => router.push(detailRoute)}>
                    <Box className="w-full h-36 bg-[#F5F6F8] items-center justify-center relative">
                      {product.featuredAssetUrl ? (
                        <Image
                          source={{ uri: product.featuredAssetUrl }}
                          alt={product.name}
                          className="w-full h-full"
                          resizeMode="cover"
                        />
                      ) : (
                        <Ionicons
                          name="image-outline"
                          size={32}
                          color={colors.text.muted}
                        />
                      )}

                      {hasMultipleVariants ? (
                        <Box className="absolute bottom-2 left-2 bg-[#111827]/75 px-2 py-0.5 rounded-full">
                          <Text className="text-[10px] font-semibold text-[#FFFFFF]">
                            {product.variants.length} options
                          </Text>
                        </Box>
                      ) : null}
                    </Box>

                    <VStack className="p-3 pb-2">
                      <Text
                        numberOfLines={1}
                        className="text-[11px] font-medium text-[#7214B8]"
                      >
                        {product.sellerName}
                      </Text>
                      <Text
                        numberOfLines={1}
                        className="text-[14px] font-semibold text-[#111827] mt-0.5"
                      >
                        {product.name}
                      </Text>
                      <Text className="text-[14px] font-bold text-[#111827] mt-1">
                        {primaryVariant
                          ? `${formatMinor(primaryVariant.priceMinor)} ${
                              primaryVariant.currency
                            }`
                          : 'Unavailable'}
                      </Text>
                    </VStack>
                  </Pressable>

                  <Box className="px-3 pb-3">
                    {hasMultipleVariants ? (
                      <Pressable
                        onPress={() => router.push(detailRoute)}
                        className="h-8 rounded-xl items-center justify-center bg-[#F6EBFE] active:bg-[#D49EFC]/40"
                      >
                        <Text className="text-[12px] font-bold text-[#560591]">
                          Choose Option
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={() => addCartMutation.mutate(product)}
                        disabled={!inStock || isAdding}
                        className={`h-8 rounded-xl items-center justify-center ${
                          inStock
                            ? 'bg-[#F6EBFE] active:bg-[#D49EFC]/40'
                            : 'bg-[#F5F6F8]'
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
                    )}
                  </Box>
                </Box>
              );
            })}
          </HStack>
        )}
      </ScrollView>
    </Box>
  );
}

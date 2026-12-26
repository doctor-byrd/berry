import React, { useCallback, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Product, SellerProfile } from '@project/platform-sdk';
import {
  BoxButton,
  Card,
  Chip,
  ChipGroup,
  Empty,
  IconButton,
  SearchBar,
  Spinner,
  ToastOverlay,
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

export default function CommerceCatalogScreen() {
  const router = useRouter();
  const [searchText, setSearchText] = useState('');
  const [selectedSellerId, setSelectedSellerId] = useState<string | undefined>(
    undefined,
  );
  const [addingProductId, setAddingProductId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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
    onSuccess: (updatedCart, product) => {
      queryClient.setQueryData(['commerce', 'cart'], updatedCart);
      setToastMessage(`Added ${product.name} to cart`);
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
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title="Marketplace"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/')
        }
        rightSlot={
          <>
            <IconButton
              accessibilityLabel="My Orders"
              onPress={() => router.push('/commerce/orders' as never)}
              icon={
                <Ionicons
                  name="receipt-outline"
                  size={21}
                  color={colors.text.primary}
                />
              }
            />

            <View className="relative">
              <IconButton
                accessibilityLabel="Shopping Cart"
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
          </>
        }
      />

      <View className="bg-surface-primary border-b border-border-hairline px-4 pb-3">
        <SearchBar
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search products and storefronts..."
          shape="pill"
        />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={productsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center pt-4 gap-3">
          {/* Featured Storefronts Row */}
          {sellers.length > 0 && !trimmedSearch ? (
            <View className="gap-2">
              <View className="flex-row items-center justify-between px-4">
                <Text className="text-[15px] leading-[20px] font-bold text-text-primary">
                  Featured Shops
                </Text>
                <Text className="text-[12px] leading-[16px] text-text-secondary">
                  {sellers.length} verified
                </Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}
              >
                {sellers.map((seller) => (
                  <Card
                    key={seller.id}
                    onPress={() =>
                      router.push(`/commerce/sellers/${seller.id}` as never)
                    }
                    className="w-36"
                    bodyClassName="p-3 items-center"
                  >
                    <View className="mb-2 h-12 w-12 items-center justify-center overflow-hidden rounded-squircle bg-brand-50">
                      {seller.logoUrl ? (
                        <Image
                          source={{ uri: seller.logoUrl }}
                          accessibilityLabel={seller.storeName}
                          className="h-12 w-12"
                          resizeMode="cover"
                        />
                      ) : (
                        <Text className="text-[16px] font-bold text-brand-700">
                          {seller.storeName.slice(0, 2).toUpperCase()}
                        </Text>
                      )}
                    </View>

                    <Text
                      numberOfLines={1}
                      className="text-center text-[13px] leading-[18px] font-semibold text-text-primary"
                    >
                      {seller.storeName}
                    </Text>

                    <View className="mt-1.5 rounded-full bg-brand-50 px-2.5 py-0.5">
                      <Text className="text-[10px] leading-[12px] font-bold text-brand-700">
                        Visit Shop
                      </Text>
                    </View>
                  </Card>
                ))}
              </ScrollView>
            </View>
          ) : null}
          {/* In-Place Seller Filter Chips */}
          {sellers.length > 0 ? (
            <ChipGroup layout="scroll">
              <Chip
                label="All Products"
                selected={selectedSellerId === undefined}
                onPress={() => setSelectedSellerId(undefined)}
              />
              {sellers.map((seller) => (
                <Chip
                  key={seller.id}
                  label={seller.storeName}
                  selected={selectedSellerId === seller.id}
                  onPress={() => setSelectedSellerId(seller.id)}
                />
              ))}
            </ChipGroup>
          ) : null}

          {/* Product Grid (Flexbox 2-Column) */}
          <View className="px-4">
            {productsQuery.isLoading ? (
              <View className="py-12 items-center">
                <Spinner size="lg" tone="brand" />
              </View>
            ) : products.length === 0 ? (
              <Card>
                <Empty
                  icon={
                    <Ionicons
                      name="bag-handle-outline"
                      size={28}
                      color={colors.brand[700]}
                    />
                  }
                  title="No products found"
                  description={
                    trimmedSearch
                      ? `No listings matched "${trimmedSearch}".`
                      : 'Published marketplace products will appear here.'
                  }
                  actionLabel={selectedSellerId ? 'Show All Shops' : undefined}
                  actionVariant="tinted"
                  onAction={
                    selectedSellerId
                      ? () => setSelectedSellerId(undefined)
                      : undefined
                  }
                  className="py-6"
                />
              </Card>
            ) : (
              <View className="flex-row flex-wrap justify-between">
                {products.map((product) => {
                  const primaryVariant = product.variants[0];
                  const hasMultipleVariants = product.variants.length > 1;
                  const inStock = product.variants.some((v) => v.inStock);
                  const isAdding = addingProductId === product.id;
                  const detailRoute =
                    `/commerce/products/${product.sellerId}/${product.id}` as never;

                  return (
                    <Card
                      key={product.id}
                      style={{ width: '48.5%' }}
                      className="mb-3"
                      bodyClassName="p-0"
                    >
                      <Pressable onPress={() => router.push(detailRoute)}>
                        <View className="relative h-36 w-full items-center justify-center bg-surface-secondary">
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

                          {hasMultipleVariants ? (
                            <View className="absolute bottom-2 left-2 rounded-full bg-[#111827]/75 px-2 py-0.5">
                              <Text className="text-[10px] leading-[12px] font-semibold text-text-inverse">
                                {product.variants.length} options
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <View className="p-3 pb-2">
                          <Text
                            numberOfLines={1}
                            className="text-[11px] leading-[14px] font-medium text-brand-700"
                          >
                            {product.sellerName}
                          </Text>
                          <Text
                            numberOfLines={1}
                            className="mt-0.5 text-[14px] leading-[19px] font-semibold text-text-primary"
                          >
                            {product.name}
                          </Text>
                          <Text className="mt-1 text-[14px] leading-[19px] font-bold text-text-primary">
                            {primaryVariant
                              ? `${formatMinor(primaryVariant.priceMinor)} ${
                                  primaryVariant.currency
                                }`
                              : 'Unavailable'}
                          </Text>
                        </View>
                      </Pressable>

                      <View className="px-3 pb-3">
                        {hasMultipleVariants ? (
                          <BoxButton
                            label="Choose Option"
                            variant="tinted"
                            size="xs"
                            fullWidth
                            onPress={() => router.push(detailRoute)}
                          />
                        ) : (
                          <BoxButton
                            label={inStock ? '+ Add to Cart' : 'Out of Stock'}
                            variant="tinted"
                            size="xs"
                            fullWidth
                            loading={isAdding}
                            disabled={!inStock}
                            onPress={() => addCartMutation.mutate(product)}
                          />
                        )}
                      </View>
                    </Card>
                  );
                })}
              </View>
            )}
          </View>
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

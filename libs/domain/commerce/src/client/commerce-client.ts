import { HttpClient, Paged, PageOpts } from '@project/sdk-core';
import { CommerceContract } from '../contracts/commerce.contract';
import {
  AddCartItemInput,
  CheckoutInput,
  CheckoutResult,
  CheckoutResultSchema,
  CreateSellerProductInput,
  FulfilOrderInput,
  OnboardSellerInput,
  Order,
  OrderDispute,
  OrderDisputeSchema,
  OrderSchema,
  PagedOrdersSchema,
  PagedProductsSchema,
  PagedSellerPayoutsSchema,
  PagedSellersSchema,
  Product,
  ProductQuery,
  ProductSchema,
  RequestReturnInput,
  SellerPayout,
  SellerProfile,
  SellerProfileSchema,
  UnifiedCart,
  UnifiedCartSchema,
  UpdateCartItemInput,
  UpdateSellerProductInput,
} from '../types/commerce.dto';

export class CommerceClient implements CommerceContract {
  constructor(private readonly http: HttpClient) {}

  listSellers(q?: PageOpts): Promise<Paged<SellerProfile>> {
    return this.http.get('/v1/commerce/sellers', {
      query: { cursor: q?.cursor, limit: q?.limit },
      schema: PagedSellersSchema,
    });
  }

  getSeller(sellerId: string): Promise<SellerProfile> {
    return this.http.get(
      `/v1/commerce/sellers/${encodeURIComponent(sellerId)}`,
      { schema: SellerProfileSchema },
    );
  }

  listProducts(q?: ProductQuery): Promise<Paged<Product>> {
    return this.http.get('/v1/commerce/products', {
      query: {
        cursor: q?.cursor,
        limit: q?.limit,
        sellerId: q?.sellerId,
        search: q?.search,
      },
      schema: PagedProductsSchema,
    });
  }

  getProduct(sellerId: string, productId: string): Promise<Product> {
    return this.http.get(
      `/v1/commerce/sellers/${encodeURIComponent(sellerId)}/products/${encodeURIComponent(productId)}`,
      { schema: ProductSchema },
    );
  }

  getCart(): Promise<UnifiedCart> {
    return this.http.get('/v1/commerce/cart', {
      schema: UnifiedCartSchema,
    });
  }

  addCartItem(input: AddCartItemInput): Promise<UnifiedCart> {
    return this.http.post('/v1/commerce/cart/items', input, {
      schema: UnifiedCartSchema,
    });
  }

  updateCartItem(input: UpdateCartItemInput): Promise<UnifiedCart> {
    return this.http.patch(
      `/v1/commerce/cart/items/${encodeURIComponent(input.lineId)}`,
      { sellerId: input.sellerId, quantity: input.quantity },
      { schema: UnifiedCartSchema },
    );
  }

  removeCartItem(sellerId: string, lineId: string): Promise<UnifiedCart> {
    return this.http.delete(
      `/v1/commerce/cart/items/${encodeURIComponent(lineId)}`,
      {
        query: { sellerId },
        schema: UnifiedCartSchema,
      },
    );
  }

  checkout(
    input: CheckoutInput & { idempotencyKey: string },
  ): Promise<CheckoutResult> {
    const { idempotencyKey, ...body } = input;
    return this.http.post('/v1/commerce/checkout', body, {
      idempotencyKey,
      schema: CheckoutResultSchema,
    });
  }

  listBuyerOrders(q?: PageOpts): Promise<Paged<Order>> {
    return this.http.get('/v1/commerce/orders', {
      query: { cursor: q?.cursor, limit: q?.limit },
      schema: PagedOrdersSchema,
    });
  }

  getBuyerOrder(orderId: string): Promise<Order> {
    return this.http.get(
      `/v1/commerce/orders/${encodeURIComponent(orderId)}`,
      { schema: OrderSchema },
    );
  }

  requestReturn(
    orderId: string,
    input: RequestReturnInput,
  ): Promise<OrderDispute> {
    return this.http.post(
      `/v1/commerce/orders/${encodeURIComponent(orderId)}/return`,
      input,
      { schema: OrderDisputeSchema },
    );
  }

  onboardSeller(input: OnboardSellerInput): Promise<SellerProfile> {
    return this.http.post('/v1/commerce/sellers/onboard', input, {
      schema: SellerProfileSchema,
    });
  }

  getMySellerProfile(): Promise<SellerProfile> {
    return this.http.get('/v1/commerce/seller/me', {
      schema: SellerProfileSchema,
    });
  }

  createProduct(input: CreateSellerProductInput): Promise<Product> {
    return this.http.post('/v1/commerce/seller/products', input, {
      schema: ProductSchema,
    });
  }

  updateProduct(
    productId: string,
    input: UpdateSellerProductInput,
  ): Promise<Product> {
    return this.http.patch(
      `/v1/commerce/seller/products/${encodeURIComponent(productId)}`,
      input,
      { schema: ProductSchema },
    );
  }

  listSellerOrders(q?: PageOpts): Promise<Paged<Order>> {
    return this.http.get('/v1/commerce/seller/orders', {
      query: { cursor: q?.cursor, limit: q?.limit },
      schema: PagedOrdersSchema,
    });
  }

  fulfilOrder(orderId: string, input: FulfilOrderInput): Promise<Order> {
    return this.http.post(
      `/v1/commerce/seller/orders/${encodeURIComponent(orderId)}/fulfil`,
      input,
      { schema: OrderSchema },
    );
  }

  listSellerPayouts(q?: PageOpts): Promise<Paged<SellerPayout>> {
    return this.http.get('/v1/commerce/seller/payouts', {
      query: { cursor: q?.cursor, limit: q?.limit },
      schema: PagedSellerPayoutsSchema,
    });
  }
}

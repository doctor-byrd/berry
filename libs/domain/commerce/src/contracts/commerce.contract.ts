import { Paged, PageOpts } from '@project/sdk-core';
import {
  AddCartItemInput,
  CheckoutInput,
  CheckoutResult,
  CreateSellerProductInput,
  FulfilOrderInput,
  OnboardSellerInput,
  Order,
  OrderDispute,
  Product,
  ProductQuery,
  RequestReturnInput,
  SellerPayout,
  SellerProfile,
  UnifiedCart,
  UpdateCartItemInput,
  UpdateSellerProductInput,
} from '../types/commerce.dto';

export interface CommerceContract {
  // Public / Buyer Discovery & Cart
  listSellers(q?: PageOpts): Promise<Paged<SellerProfile>>;
  getSeller(sellerId: string): Promise<SellerProfile>;
  listProducts(q?: ProductQuery): Promise<Paged<Product>>;
  getProduct(sellerId: string, productId: string): Promise<Product>;
  getCart(): Promise<UnifiedCart>;
  addCartItem(input: AddCartItemInput): Promise<UnifiedCart>;
  updateCartItem(input: UpdateCartItemInput): Promise<UnifiedCart>;
  removeCartItem(sellerId: string, lineId: string): Promise<UnifiedCart>;
  checkout(
    input: CheckoutInput & { idempotencyKey: string },
  ): Promise<CheckoutResult>;
  listBuyerOrders(q?: PageOpts): Promise<Paged<Order>>;
  getBuyerOrder(orderId: string): Promise<Order>;
  requestReturn(
    orderId: string,
    input: RequestReturnInput,
  ): Promise<OrderDispute>;

  // Seller Onboarding & Operations
  onboardSeller(input: OnboardSellerInput): Promise<SellerProfile>;
  getMySellerProfile(): Promise<SellerProfile>;
  createProduct(input: CreateSellerProductInput): Promise<Product>;
  updateProduct(
    productId: string,
    input: UpdateSellerProductInput,
  ): Promise<Product>;
  listSellerOrders(q?: PageOpts): Promise<Paged<Order>>;
  fulfilOrder(orderId: string, input: FulfilOrderInput): Promise<Order>;
  listSellerPayouts(q?: PageOpts): Promise<Paged<SellerPayout>>;
}

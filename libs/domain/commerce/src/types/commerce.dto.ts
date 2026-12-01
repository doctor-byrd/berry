import { z } from 'zod';
import { createPagedSchema, PageOptsSchema } from '@project/sdk-core';

// ============================================================================
// ENUMS & VALUE SCHEMAS
// ============================================================================

export const SellerStatusSchema = z.enum([
  'provisioning',
  'active',
  'suspended',
  'deleted',
]);
export type SellerStatus = z.infer<typeof SellerStatusSchema>;

export const OrderStatusSchema = z.enum([
  'payment_pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'return_requested',
  'refunded',
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const DisputeStatusSchema = z.enum([
  'open',
  'under_review',
  'resolved_refund',
  'resolved_released',
  'closed',
]);
export type DisputeStatus = z.infer<typeof DisputeStatusSchema>;

export const PayoutStatusSchema = z.enum([
  'scheduled',
  'released',
  'held_dispute',
]);
export type PayoutStatus = z.infer<typeof PayoutStatusSchema>;

export const MinorAmountSchema = z
  .string()
  .regex(/^\d+$/, 'Amount must be an integer minor-unit string');

// ============================================================================
// SELLERS & CATALOG DTOs
// ============================================================================

export const OnboardSellerInputSchema = z.object({
  storeName: z.string().min(2).max(100),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  description: z.string().max(500).optional(),
});
export type OnboardSellerInput = z.infer<typeof OnboardSellerInputSchema>;

export const SellerProfileSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  storeName: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  logoUrl: z.string().nullable(),
  status: SellerStatusSchema,
  commissionBps: z.number().int().min(0).max(10000),
  createdAt: z.string(),
});
export type SellerProfile = z.infer<typeof SellerProfileSchema>;

export const PagedSellersSchema = createPagedSchema(SellerProfileSchema);

export const ProductVariantSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  currency: z.string(),
  priceMinor: MinorAmountSchema,
  stockOnHand: z.number().int(),
  inStock: z.boolean(),
});
export type ProductVariant = z.infer<typeof ProductVariantSchema>;

export const ProductSchema = z.object({
  id: z.string(),
  sellerId: z.string().uuid(),
  sellerName: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string(),
  featuredAssetUrl: z.string().nullable(),
  assetUrls: z.array(z.string()),
  variants: z.array(ProductVariantSchema),
  enabled: z.boolean(),
});
export type Product = z.infer<typeof ProductSchema>;

export const PagedProductsSchema = createPagedSchema(ProductSchema);

export const ProductQuerySchema = PageOptsSchema.extend({
  sellerId: z.string().uuid().optional(),
  search: z.string().optional(),
});
export type ProductQuery = z.infer<typeof ProductQuerySchema>;

// ============================================================================
// MULTI-VENDOR SELLER-GROUPED CART DTOs
// ============================================================================

export const AddCartItemInputSchema = z.object({
  sellerId: z.string().uuid(),
  productVariantId: z.string().min(1),
  quantity: z.number().int().min(1).max(99),
});
export type AddCartItemInput = z.infer<typeof AddCartItemInputSchema>;

export const UpdateCartItemInputSchema = z.object({
  sellerId: z.string().uuid(),
  lineId: z.string().min(1),
  quantity: z.number().int().min(0).max(99),
});
export type UpdateCartItemInput = z.infer<typeof UpdateCartItemInputSchema>;

export const CartLineSchema = z.object({
  lineId: z.string(),
  productId: z.string(),
  productVariantId: z.string(),
  productName: z.string(),
  variantName: z.string(),
  thumbnailUrl: z.string().nullable(),
  unitPriceMinor: MinorAmountSchema,
  quantity: z.number().int().min(1),
  lineTotalMinor: MinorAmountSchema,
});
export type CartLine = z.infer<typeof CartLineSchema>;

export const SellerCartGroupSchema = z.object({
  sellerId: z.string().uuid(),
  sellerName: z.string(),
  currency: z.string(),
  lines: z.array(CartLineSchema),
  subtotalMinor: MinorAmountSchema,
  shippingMinor: MinorAmountSchema,
  totalMinor: MinorAmountSchema,
});
export type SellerCartGroup = z.infer<typeof SellerCartGroupSchema>;

export const UnifiedCartSchema = z.object({
  currency: z.string(),
  totalItemCount: z.number().int().min(0),
  grandTotalMinor: MinorAmountSchema,
  groups: z.array(SellerCartGroupSchema),
});
export type UnifiedCart = z.infer<typeof UnifiedCartSchema>;

// ============================================================================
// CHECKOUT, ORDERS, RETURNS & SELLER OPERATIONS DTOs
// ============================================================================

export const ShippingAddressInputSchema = z.object({
  fullName: z.string().min(1),
  streetLine1: z.string().min(1),
  streetLine2: z.string().optional(),
  city: z.string().min(1),
  province: z.string().optional(),
  postalCode: z.string().min(1),
  countryCode: z.string().length(2),
  phoneNumber: z.string().optional(),
});
export type ShippingAddressInput = z.infer<typeof ShippingAddressInputSchema>;

export const CheckoutInputSchema = z.object({
  /** Optional subset of sellerIds to check out; omits or empty checks out all cart groups */
  sellerIds: z.array(z.string().uuid()).optional(),
  shippingAddress: ShippingAddressInputSchema,
  memo: z.string().max(240).optional(),
});
export type CheckoutInput = z.infer<typeof CheckoutInputSchema>;

export const OrderLineSchema = z.object({
  lineId: z.string(),
  productName: z.string(),
  variantName: z.string(),
  thumbnailUrl: z.string().nullable(),
  unitPriceMinor: MinorAmountSchema,
  quantity: z.number().int().min(1),
  lineTotalMinor: MinorAmountSchema,
});
export type OrderLine = z.infer<typeof OrderLineSchema>;

export const OrderSchema = z.object({
  id: z.string(),
  code: z.string(),
  checkoutGroupId: z.string().uuid().nullable(),
  sellerId: z.string().uuid(),
  sellerName: z.string(),
  buyerId: z.string().uuid(),
  status: OrderStatusSchema,
  currency: z.string(),
  totalMinor: MinorAmountSchema,
  feeMinor: MinorAmountSchema,
  netSellerMinor: MinorAmountSchema,
  /** Linked Communications room ID for buyer <-> seller order chat */
  commRoomId: z.string().uuid().nullable(),
  trackingCode: z.string().nullable(),
  lines: z.array(OrderLineSchema),
  createdAt: z.string(),
});
export type Order = z.infer<typeof OrderSchema>;

export const PagedOrdersSchema = createPagedSchema(OrderSchema);

export const CheckoutResultSchema = z.object({
  checkoutGroupId: z.string().uuid(),
  currency: z.string(),
  grandTotalMinor: MinorAmountSchema,
  orders: z.array(OrderSchema),
});
export type CheckoutResult = z.infer<typeof CheckoutResultSchema>;

export const RequestReturnInputSchema = z.object({
  reason: z.string().min(5).max(500),
});
export type RequestReturnInput = z.infer<typeof RequestReturnInputSchema>;

export const OrderDisputeSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string(),
  buyerId: z.string().uuid(),
  sellerId: z.string().uuid(),
  reason: z.string(),
  status: DisputeStatusSchema,
  commRoomId: z.string().uuid().nullable(),
  createdAt: z.string(),
});
export type OrderDispute = z.infer<typeof OrderDisputeSchema>;

// Seller Mutations
export const CreateSellerProductInputSchema = z.object({
  name: z.string().min(2).max(150),
  slug: z.string().min(2).max(150),
  description: z.string().max(2000),
  sku: z.string().min(1).max(80),
  priceMinor: MinorAmountSchema,
  stockOnHand: z.number().int().min(0),
  assetIds: z.array(z.string().uuid()).optional(),
});
export type CreateSellerProductInput = z.infer<
  typeof CreateSellerProductInputSchema
>;

export const UpdateSellerProductInputSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  description: z.string().max(2000).optional(),
  priceMinor: MinorAmountSchema.optional(),
  stockOnHand: z.number().int().min(0).optional(),
  enabled: z.boolean().optional(),
});
export type UpdateSellerProductInput = z.infer<
  typeof UpdateSellerProductInputSchema
>;

export const FulfilOrderInputSchema = z.object({
  carrier: z.string().min(1).max(80),
  trackingCode: z.string().min(1).max(120),
});
export type FulfilOrderInput = z.infer<typeof FulfilOrderInputSchema>;

export const SellerPayoutSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string(),
  orderCode: z.string(),
  currency: z.string(),
  grossMinor: MinorAmountSchema,
  feeMinor: MinorAmountSchema,
  netMinor: MinorAmountSchema,
  status: PayoutStatusSchema,
  scheduledReleaseAt: z.string(),
  releasedAt: z.string().nullable(),
});
export type SellerPayout = z.infer<typeof SellerPayoutSchema>;

export const PagedSellerPayoutsSchema = createPagedSchema(SellerPayoutSchema);

import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { DataSource, In, Repository } from 'typeorm';
import { Queue } from 'bullmq';
import { randomUUID } from 'crypto';
import {
  ApplicationDomains,
  AuthenticatedUser,
  CommerceDispute,
  CommerceDisputeStatus,
  CommerceJobActions,
  CommerceOrder,
  CommerceOrderStatus,
  CommercePayout,
  CommercePayoutStatus,
  DomainCommerceEvents,
  FinanceIntentKind,
  Seller,
  SellerStatus,
} from '@project/shared-types';
import { DefaultSettlementAsset } from '@project/domain-finance';
import { Paged, PageOpts } from '@project/sdk-core';
import {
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
  UpdateSellerProductInput,
} from '@project/domain-commerce';
import { normalizeSlug } from '@project/wasm';
import { ProvisionSellerChannelJobData } from './seller-onboarding.processor';
import { CommerceCartService } from './commerce-cart.service';
import { EventBusService } from '../../core/event-bus.service';
import { BffException } from '../../bff';
import { FinanceService } from '../finance/finance.service';
import { VendureAdminClient } from './vendure-admin.client';
import { VendureShopClient } from './vendure-shop.client';

interface VendureProductNode {
  id: string;
  name: string;
  slug: string;
  description: string;
  enabled: boolean;
  featuredAsset?: { preview?: string } | null;
  assets?: Array<{ preview?: string }>;
  variants: Array<{
    id: string;
    sku: string;
    name: string;
    priceWithTax: number;
    stockOnHand?: number;
    stockLevel?: string;
  }>;
}

@Injectable()
export class CommerceService {
  private readonly logger = new Logger(CommerceService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly vendureAdmin: VendureAdminClient,
    private readonly vendureShop: VendureShopClient,
    private readonly cartService: CommerceCartService,
    private readonly financeService: FinanceService,
    private readonly eventBus: EventBusService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    @InjectRepository(Seller)
    private readonly sellerRepo: Repository<Seller>,
    @InjectRepository(CommerceOrder)
    private readonly orderRepo: Repository<CommerceOrder>,
    @InjectRepository(CommercePayout)
    private readonly payoutRepo: Repository<CommercePayout>,
    @InjectRepository(CommerceDispute)
    private readonly disputeRepo: Repository<CommerceDispute>,
    @InjectQueue(CommerceJobActions.PROVISION_SELLER_CHANNEL)
    private readonly onboardQueue: Queue<ProvisionSellerChannelJobData>,
    @InjectQueue(CommerceJobActions.RELEASE_SELLER_PAYOUT)
    private readonly payoutQueue: Queue<{ payoutId: string }>,
  ) {}

  // ==========================================================================
  // PUBLIC / BUYER DISCOVERY (WITH VALKEY CACHE-ASIDE)
  // ==========================================================================

  async listSellers(q?: PageOpts): Promise<Paged<SellerProfile>> {
    const limit = Math.min(q?.limit ?? 20, 100);
    const qb = this.sellerRepo
      .createQueryBuilder('s')
      .where('s.status = :status', { status: SellerStatus.ACTIVE })
      .orderBy('s.createdAt', 'DESC')
      .limit(limit + 1);

    if (q?.cursor) {
      qb.andWhere('s.createdAt < :cursorDate', {
        cursorDate: new Date(q.cursor),
      });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;

    return {
      items: pageRows.map((s) => this.toSellerProfile(s)),
      nextCursor: hasMore
        ? pageRows[pageRows.length - 1].createdAt.toISOString()
        : null,
      hasMore,
    };
  }

  async getSeller(sellerId: string): Promise<SellerProfile> {
    const seller = await this.sellerRepo.findOne({ where: { id: sellerId } });
    if (!seller || seller.status === SellerStatus.DELETED) {
      throw new BffException('SELLER_NOT_FOUND', 'Seller not found', 404);
    }
    return this.toSellerProfile(seller);
  }

  async listProducts(q?: ProductQuery): Promise<Paged<Product>> {
    const limit = Math.min(q?.limit ?? 20, 50);
    const cacheKey = `commerce:products:${q?.sellerId ?? 'all'}:${q?.search ?? ''}:${q?.cursor ?? '0'}:${limit}`;
    const cached = await this.cacheManager.get<Paged<Product>>(cacheKey);
    if (cached) return cached;

    const sellers = q?.sellerId
      ? await this.sellerRepo.find({
          where: { id: q.sellerId, status: SellerStatus.ACTIVE },
        })
      : await this.sellerRepo.find({
          where: { status: SellerStatus.ACTIVE },
          take: 15,
        });

    const PRODUCTS_QUERY = `
      query ListProducts($options: ProductListOptions) {
        products(options: $options) {
          items {
            id
            name
            slug
            description
            enabled
            featuredAsset { preview }
            assets { preview }
            variants {
              id
              sku
              name
              priceWithTax
              stockLevel
            }
          }
        }
      }
    `;

    const allProducts: Product[] = [];
    await Promise.all(
      sellers.map(async (seller) => {
        if (!seller.channelToken) return;
        try {
          const res = await this.vendureShop.execute<{
            products: { items: VendureProductNode[] };
          }>({
            query: PRODUCTS_QUERY,
            variables: {
              options: {
                take: limit,
                filter: q?.search ? { name: { contains: q.search } } : undefined,
              },
            },
            channelToken: seller.channelToken,
          });

          for (const node of res.data.products?.items ?? []) {
            allProducts.push(this.toProductDto(node, seller));
          }
        } catch (err) {
          this.logger.warn(
            `Failed to query products for seller [${seller.id}]: ${
              err instanceof Error ? err.message : err
            }`,
          );
        }
      }),
    );

    const paged: Paged<Product> = {
      items: allProducts.slice(0, limit),
      nextCursor: null,
      hasMore: allProducts.length > limit,
    };

    await this.cacheManager.set(cacheKey, paged, 60_000); // 60s catalog cache
    return paged;
  }

  async getProduct(sellerId: string, productId: string): Promise<Product> {
    const seller = await this.getActiveSeller(sellerId);
    const PRODUCT_QUERY = `
      query GetProduct($id: ID!) {
        product(id: $id) {
          id
          name
          slug
          description
          enabled
          featuredAsset { preview }
          assets { preview }
          variants {
            id
            sku
            name
            priceWithTax
            stockLevel
          }
        }
      }
    `;

    const res = await this.vendureShop.execute<{
      product: VendureProductNode | null;
    }>({
      query: PRODUCT_QUERY,
      variables: { id: productId },
      channelToken: seller.channelToken!,
    });

    if (!res.data.product) {
      throw new BffException('PRODUCT_NOT_FOUND', 'Product not found', 404);
    }

    return this.toProductDto(res.data.product, seller);
  }

  // ==========================================================================
  // MULTI-SELLER CHECKOUT ORCHESTRATION (FINANCE ESCROW + VENDURE ORDERS)
  // ==========================================================================

  async checkout(
    actor: AuthenticatedUser,
    input: CheckoutInput,
    idempotencyKey: string,
    traceId?: string,
  ): Promise<CheckoutResult> {
    const unifiedCart = await this.cartService.getCart(actor.userId);
    const targetGroups =
      input.sellerIds && input.sellerIds.length > 0
        ? unifiedCart.groups.filter((g) => input.sellerIds!.includes(g.sellerId))
        : unifiedCart.groups;

    if (targetGroups.length === 0) {
      throw new BffException(
        'CART_EMPTY',
        'No active cart items found for checkout',
        400,
      );
    }

    // Verify buyer cannot purchase from their own seller storefront
    for (const group of targetGroups) {
      const seller = await this.getActiveSeller(group.sellerId);
      if (seller.userId === actor.userId) {
        throw new BffException(
          'SELF_PURCHASE_NOT_ALLOWED',
          'You cannot purchase items from your own storefront',
          400,
        );
      }
    }

    const checkoutGroupId = randomUUID();
    const placedOrders: Order[] = [];
    let grandTotalMinor = 0n;

    for (const group of targetGroups) {
      const seller = await this.getActiveSeller(group.sellerId);
      const { identity, shopToken } = await this.cartService.getChannelSession(
        actor.userId,
        seller,
      );

      // 1. Create a Finance PaymentIntent scoped to this seller's sub-order
      const intent = await this.financeService.createIntent(
        seller.userId,
        {
          kind: FinanceIntentKind.COMMERCE_ORDER,
          currency: DefaultSettlementAsset.currency,
          amount: group.totalMinor,
          memo: input.memo || `Order from ${seller.storeName}`,
        },
        traceId,
      );

      // 2. Capture payment from buyer's Finance wallet into seller's wallet (with commission split)
      const transfer = await this.financeService.captureIntent(
        actor,
        intent.id,
        `${idempotencyKey}:${seller.id}`,
        group.totalMinor,
        traceId,
      );

      // 3. Finalize the Vendure Shop Order (Shipping Address -> ArrangingPayment -> PaymentSettled)
      const vendureOrder = await this.completeVendureOrder({
        channelToken: seller.channelToken!,
        shopToken,
        shippingAddress: input.shippingAddress,
        paymentReference: transfer.reference,
      });

      // 4. Persist CommerceOrder, D+1 SellerPayout schedule, and emit outbox event
      const savedOrder = await this.dataSource.transaction(async (manager) => {
        const orderEntity = manager.create(CommerceOrder, {
          checkoutGroupId,
          vendureOrderId: vendureOrder.id,
          vendureOrderCode: vendureOrder.code,
          buyerId: actor.userId,
          sellerId: seller.id,
          financeIntentId: intent.id,
          currency: DefaultSettlementAsset.currency,
          totalMinor: group.totalMinor,
          feeMinor: transfer.fee,
          netSellerMinor: transfer.netAmount,
          status: CommerceOrderStatus.PAID,
          linesSnapshot: group.lines as unknown as Record<string, unknown>[],
        });
        const persistedOrder = await manager.save(CommerceOrder, orderEntity);

        const releaseAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // D+1 payout schedule
        const payoutEntity = manager.create(CommercePayout, {
          orderId: persistedOrder.id,
          sellerId: seller.id,
          currency: DefaultSettlementAsset.currency,
          grossMinor: group.totalMinor,
          feeMinor: transfer.fee,
          netMinor: transfer.netAmount,
          status: CommercePayoutStatus.SCHEDULED,
          scheduledReleaseAt: releaseAt,
        });
        const persistedPayout = await manager.save(
          CommercePayout,
          payoutEntity,
        );

        await this.eventBus.enqueue(manager, {
          type: DomainCommerceEvents.ORDER_PLACED,
          domain: ApplicationDomains.COMMERCE,
          aggregateId: persistedOrder.id,
          actorId: actor.userId,
          traceId,
          payload: {
            orderId: persistedOrder.id,
            orderCode: persistedOrder.vendureOrderCode,
            checkoutGroupId,
            buyerId: actor.userId,
            sellerId: seller.id,
            sellerUserId: seller.userId,
            sellerName: seller.storeName,
            totalMinor: persistedOrder.totalMinor,
            currency: DefaultSettlementAsset.currency,
            payoutId: persistedPayout.id,
          },
        });

        return persistedOrder;
      });

      await this.cartService.clearChannelCartReference(identity);
      placedOrders.push(this.toOrderDto(savedOrder, seller.storeName));
      grandTotalMinor += BigInt(group.totalMinor);
    }

    return {
      checkoutGroupId,
      currency: DefaultSettlementAsset.currency,
      grandTotalMinor: grandTotalMinor.toString(),
      orders: placedOrders,
    };
  }

  // ==========================================================================
  // BUYER ORDERS & RETURNS / DISPUTES
  // ==========================================================================

  async listBuyerOrders(userId: string, q?: PageOpts): Promise<Paged<Order>> {
    const limit = Math.min(q?.limit ?? 20, 100);
    const qb = this.orderRepo
      .createQueryBuilder('o')
      .where('o.buyerId = :userId', { userId })
      .orderBy('o.createdAt', 'DESC')
      .limit(limit + 1);

    if (q?.cursor) {
      qb.andWhere('o.createdAt < :cursorDate', {
        cursorDate: new Date(q.cursor),
      });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const sellerMap = await this.loadSellerNames(
      pageRows.map((o) => o.sellerId),
    );

    return {
      items: pageRows.map((o) =>
        this.toOrderDto(o, sellerMap.get(o.sellerId) ?? 'Store'),
      ),
      nextCursor: hasMore
        ? pageRows[pageRows.length - 1].createdAt.toISOString()
        : null,
      hasMore,
    };
  }

  async getBuyerOrder(userId: string, orderId: string): Promise<Order> {
    const order = await this.orderRepo.findOne({
      where: { id: orderId, buyerId: userId },
    });
    if (!order) {
      throw new BffException('ORDER_NOT_FOUND', 'Order not found', 404);
    }
    const seller = await this.sellerRepo.findOne({
      where: { id: order.sellerId },
    });
    return this.toOrderDto(order, seller?.storeName ?? 'Store');
  }

  async requestReturn(
    userId: string,
    orderId: string,
    input: RequestReturnInput,
    traceId?: string,
  ): Promise<OrderDispute> {
    const order = await this.orderRepo.findOne({
      where: { id: orderId, buyerId: userId },
    });
    if (!order) {
      throw new BffException('ORDER_NOT_FOUND', 'Order not found', 404);
    }

    if (
      order.status !== CommerceOrderStatus.PAID &&
      order.status !== CommerceOrderStatus.SHIPPED &&
      order.status !== CommerceOrderStatus.DELIVERED
    ) {
      throw new BffException(
        'RETURN_NOT_ALLOWED',
        `Cannot request return for order in status "${order.status}"`,
        400,
      );
    }

    const savedDispute = await this.dataSource.transaction(async (manager) => {
      order.status = CommerceOrderStatus.RETURN_REQUESTED;
      await manager.save(CommerceOrder, order);

      // Freeze scheduled payout while dispute is open
      await manager.update(
        CommercePayout,
        { orderId: order.id, status: CommercePayoutStatus.SCHEDULED },
        { status: CommercePayoutStatus.HELD_DISPUTE },
      );

      const dispute = manager.create(CommerceDispute, {
        orderId: order.id,
        buyerId: userId,
        sellerId: order.sellerId,
        reason: input.reason,
        status: CommerceDisputeStatus.OPEN,
        commRoomId: order.commRoomId ?? null,
      });
      const persisted = await manager.save(CommerceDispute, dispute);

      await this.eventBus.enqueue(manager, {
        type: DomainCommerceEvents.DISPUTE_OPENED,
        domain: ApplicationDomains.COMMERCE,
        aggregateId: persisted.id,
        actorId: userId,
        traceId,
        payload: {
          disputeId: persisted.id,
          orderId: order.id,
          orderCode: order.vendureOrderCode,
          buyerId: userId,
          sellerId: order.sellerId,
          reason: input.reason,
        },
      });

      return persisted;
    });

    return {
      id: savedDispute.id,
      orderId: savedDispute.orderId,
      buyerId: savedDispute.buyerId,
      sellerId: savedDispute.sellerId,
      reason: savedDispute.reason,
      status: savedDispute.status,
      commRoomId: savedDispute.commRoomId ?? null,
      createdAt: savedDispute.createdAt.toISOString(),
    };
  }

  // ==========================================================================
  // SELLER ONBOARDING & STOREFRONT OPERATIONS
  // ==========================================================================

  async onboardSeller(
    userId: string,
    input: OnboardSellerInput,
    traceId?: string,
  ): Promise<SellerProfile> {
    const existing = await this.sellerRepo.findOne({ where: { userId } });
    if (existing) {
      throw new BffException(
        'SELLER_ALREADY_EXISTS',
        'A seller storefront already exists for this account',
        409,
      );
    }

    const cleanSlug = await normalizeSlug(input.slug || input.storeName, 60);
    if (!cleanSlug) {
      throw new BffException(
        'INVALID_SELLER_SLUG',
        'Storefront slug must contain alphanumeric characters',
        400,
      );
    }

    const slugTaken = await this.sellerRepo.findOne({
      where: { slug: cleanSlug },
    });
    if (slugTaken) {
      throw new BffException(
        'SELLER_SLUG_TAKEN',
        `Storefront slug "${cleanSlug}" is already taken`,
        409,
      );
    }

    const seller = await this.sellerRepo.save(
      this.sellerRepo.create({
        userId,
        storeName: input.storeName,
        slug: cleanSlug,
        description: input.description ?? null,
        status: SellerStatus.PROVISIONING,
      }),
    );

    await this.onboardQueue.add(
      'provision-seller-channel',
      {
        sellerId: seller.id,
        userId,
        storeName: seller.storeName,
        slug: seller.slug,
        traceId,
      },
      {
        jobId: `seller-onboard-${seller.id}`,
        attempts: 5,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 200,
        removeOnFail: 500,
      },
    );

    return this.toSellerProfile(seller);
  }

  async getMySellerProfile(userId: string): Promise<SellerProfile> {
    const seller = await this.sellerRepo.findOne({ where: { userId } });
    if (!seller) {
      throw new BffException(
        'SELLER_NOT_FOUND',
        'No seller storefront found for current user',
        404,
      );
    }
    return this.toSellerProfile(seller);
  }

  async createProduct(
    userId: string,
    input: CreateSellerProductInput,
  ): Promise<Product> {
    const seller = await this.getSellerByOwner(userId);
    const CREATE_PRODUCT = `
      mutation CreateProduct($input: CreateProductInput!) {
        createProduct(input: $input) {
          id
          name
          slug
          description
          enabled
          featuredAsset { preview }
          assets { preview }
          variants { id sku name priceWithTax stockOnHand }
        }
      }
    `;

    const cleanProductSlug = await normalizeSlug(input.slug || input.name, 80);

    const prodRes = await this.vendureAdmin.execute<{
      createProduct: VendureProductNode;
    }>(
      CREATE_PRODUCT,
      {
        input: {
          translations: [
            {
              languageCode: 'en',
              name: input.name,
              slug: cleanProductSlug,
              description: input.description,
            },
          ],
        },
      },
      seller.channelToken!,
    );

    const productId = prodRes.createProduct.id;

    // Create default variant with price (converted from 6-decimal Stablecoin minor to cents) & stock
    const CREATE_VARIANT = `
      mutation CreateProductVariants($input: [CreateProductVariantInput!]!) {
        createProductVariants(input: $input) {
          id
          sku
          name
          priceWithTax
          stockOnHand
        }
      }
    `;

    const priceCents = Number(BigInt(input.priceMinor) / 10_000n);
    const varRes = await this.vendureAdmin.execute<{
      createProductVariants: VendureProductNode['variants'];
    }>(
      CREATE_VARIANT,
      {
        input: [
          {
            productId,
            sku: input.sku,
            price: priceCents,
            stockOnHand: input.stockOnHand,
            trackInventory: 'FALSE',
            translations: [{ languageCode: 'en', name: input.name }],
          },
        ],
      },
      seller.channelToken!,
    );

    const fullProduct: VendureProductNode = {
      ...prodRes.createProduct,
      variants: varRes.createProductVariants ?? [],
    };

    return this.toProductDto(fullProduct, seller);
  }

  async updateProduct(
    userId: string,
    productId: string,
    input: UpdateSellerProductInput,
  ): Promise<Product> {
    const seller = await this.getSellerByOwner(userId);
    const UPDATE_PRODUCT = `
      mutation UpdateProduct($input: UpdateProductInput!) {
        updateProduct(input: $input) {
          id
          name
          slug
          description
          enabled
          featuredAsset { preview }
          assets { preview }
          variants { id sku name priceWithTax stockOnHand }
        }
      }
    `;

    const res = await this.vendureAdmin.execute<{
      updateProduct: VendureProductNode;
    }>(
      UPDATE_PRODUCT,
      {
        input: {
          id: productId,
          enabled: input.enabled,
          translations:
            input.name || input.description
              ? [
                  {
                    languageCode: 'en',
                    name: input.name,
                    description: input.description,
                  },
                ]
              : undefined,
        },
      },
      seller.channelToken!,
    );

    const existingVariant = res.updateProduct.variants?.find(Boolean);
    
    if (
      existingVariant &&
      (input.priceMinor !== undefined || input.stockOnHand !== undefined)
    ) {
      const UPDATE_VARIANT = `
        mutation UpdateProductVariants($input: [UpdateProductVariantInput!]!) {
          updateProductVariants(input: $input) {
            id
            sku
            name
            priceWithTax
            stockOnHand
          }
        }
      `;
      const varRes = await this.vendureAdmin.execute<{
        updateProductVariants: VendureProductNode['variants'];
      }>(
        UPDATE_VARIANT,
        {
          input: [
            {
              id: existingVariant.id,
              price:
                input.priceMinor !== undefined
                  ? Number(BigInt(input.priceMinor) / 10_000n)
                  : undefined,
              stockOnHand: input.stockOnHand,
            },
          ],
        },
        seller.channelToken!,
      );
      res.updateProduct.variants = varRes.updateProductVariants;
    }

    return this.toProductDto(res.updateProduct, seller);
  }

  async listSellerOrders(userId: string, q?: PageOpts): Promise<Paged<Order>> {
    const seller = await this.getSellerByOwner(userId);
    const limit = Math.min(q?.limit ?? 20, 100);

    const qb = this.orderRepo
      .createQueryBuilder('o')
      .where('o.sellerId = :sellerId', { sellerId: seller.id })
      .orderBy('o.createdAt', 'DESC')
      .limit(limit + 1);

    if (q?.cursor) {
      qb.andWhere('o.createdAt < :cursorDate', {
        cursorDate: new Date(q.cursor),
      });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;

    return {
      items: pageRows.map((o) => this.toOrderDto(o, seller.storeName)),
      nextCursor: hasMore
        ? pageRows[pageRows.length - 1].createdAt.toISOString()
        : null,
      hasMore,
    };
  }

  async fulfilOrder(
    userId: string,
    orderId: string,
    input: FulfilOrderInput,
    traceId?: string,
  ): Promise<Order> {
    const seller = await this.getSellerByOwner(userId);
    const order = await this.orderRepo.findOne({
      where: { id: orderId, sellerId: seller.id },
    });

    if (!order) {
      throw new BffException('ORDER_NOT_FOUND', 'Order not found', 404);
    }

    if (
      order.status !== CommerceOrderStatus.PAID &&
      order.status !== CommerceOrderStatus.PROCESSING
    ) {
      throw new BffException(
        'ORDER_NOT_FULFILLABLE',
        `Cannot fulfil order in status "${order.status}"`,
        400,
      );
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      order.status = CommerceOrderStatus.SHIPPED;
      order.carrier = input.carrier;
      order.trackingCode = input.trackingCode;
      const persisted = await manager.save(CommerceOrder, order);

      await this.eventBus.enqueue(manager, {
        type: DomainCommerceEvents.ORDER_SHIPPED,
        domain: ApplicationDomains.COMMERCE,
        aggregateId: persisted.id,
        actorId: userId,
        traceId,
        payload: {
          orderId: persisted.id,
          orderCode: persisted.vendureOrderCode,
          buyerId: persisted.buyerId,
          sellerId: seller.id,
          sellerName: seller.storeName,
          carrier: input.carrier,
          trackingCode: input.trackingCode,
        },
      });

      return persisted;
    });

    return this.toOrderDto(saved, seller.storeName);
  }

  async listSellerPayouts(
    userId: string,
    q?: PageOpts,
  ): Promise<Paged<SellerPayout>> {
    const seller = await this.getSellerByOwner(userId);
    const limit = Math.min(q?.limit ?? 20, 100);

    const qb = this.payoutRepo
      .createQueryBuilder('p')
      .where('p.sellerId = :sellerId', { sellerId: seller.id })
      .orderBy('p.createdAt', 'DESC')
      .limit(limit + 1);

    if (q?.cursor) {
      qb.andWhere('p.createdAt < :cursorDate', {
        cursorDate: new Date(q.cursor),
      });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;

    const orderIds = pageRows.map((p) => p.orderId);
    const orders =
      orderIds.length > 0
        ? await this.orderRepo.find({ where: { id: In(orderIds) } })
        : [];
    const orderCodeMap = new Map(
      orders.map((o) => [o.id, o.vendureOrderCode]),
    );

    return {
      items: pageRows.map((p) => ({
        id: p.id,
        orderId: p.orderId,
        orderCode: orderCodeMap.get(p.orderId) ?? p.orderId,
        currency: p.currency,
        grossMinor: p.grossMinor,
        feeMinor: p.feeMinor,
        netMinor: p.netMinor,
        status: p.status,
        scheduledReleaseAt: p.scheduledReleaseAt.toISOString(),
        releasedAt: p.releasedAt ? p.releasedAt.toISOString() : null,
      })),
      nextCursor: hasMore
        ? pageRows[pageRows.length - 1].createdAt.toISOString()
        : null,
      hasMore,
    };
  }

  // ==========================================================================
  // PRIVATE HELPERS (VENDURE ORDER FINALIZATION & DTO MAPPERS)
  // ==========================================================================

  private async completeVendureOrder(params: {
    channelToken: string;
    shopToken: string | null;
    shippingAddress: CheckoutInput['shippingAddress'];
    paymentReference: string;
  }): Promise<{ id: string; code: string }> {
    const SET_ADDRESS = `
      mutation SetOrderShippingAddress($input: CreateAddressInput!) {
        setOrderShippingAddress(input: $input) {
          ... on Order { id code state }
          ... on ErrorResult { errorCode message }
        }
      }
    `;

    const addrRes = await this.vendureShop.execute<{
      setOrderShippingAddress: {
        id?: string;
        code?: string;
        errorCode?: string;
        message?: string;
      };
    }>({
      query: SET_ADDRESS,
      variables: { input: params.shippingAddress },
      channelToken: params.channelToken,
      shopToken: params.shopToken,
    });

    const activeToken = addrRes.nextShopToken ?? params.shopToken;

    // 1. Attach customer details required by Vendure before transitioning out of AddingItems
    const SET_CUSTOMER = `
      mutation SetCustomerForOrder($input: CreateCustomerInput!) {
        setCustomerForOrder(input: $input) {
          ... on Order { id code state }
          ... on ErrorResult { errorCode message }
        }
      }
    `;
    await this.vendureShop.execute({
      query: SET_CUSTOMER,
      variables: {
        input: {
          firstName:
            params.shippingAddress.fullName?.split(' ')[0] || 'SuperApp',
          lastName:
            params.shippingAddress.fullName?.split(' ').slice(1).join(' ') ||
            'Buyer',
          emailAddress: `buyer_${params.paymentReference.toLowerCase()}@berry.app`,
        },
      },
      channelToken: params.channelToken,
      shopToken: activeToken,
    });

    // 2. Select eligible shipping method required by Vendure before ArrangingPayment
    const ELIGIBLE_SHIPPING = `
      query EligibleShipping {
        eligibleShippingMethods { id name priceWithTax }
      }
    `;
    const shipMethodsRes = await this.vendureShop.execute<{
      eligibleShippingMethods: Array<{ id: string }>;
    }>({
      query: ELIGIBLE_SHIPPING,
      channelToken: params.channelToken,
      shopToken: activeToken,
    });

    const firstShippingId = shipMethodsRes.data.eligibleShippingMethods?.[0]?.id;
    if (firstShippingId) {
      const SET_SHIPPING_METHOD = `
        mutation SetOrderShippingMethod($id: [ID!]!) {
          setOrderShippingMethod(shippingMethodId: $id) {
            ... on Order { id code state }
            ... on ErrorResult { errorCode message }
          }
        }
      `;
      await this.vendureShop.execute({
        query: SET_SHIPPING_METHOD,
        variables: { id: [firstShippingId] },
        channelToken: params.channelToken,
        shopToken: activeToken,
      });
    }

    const TRANSITION_ARRANGING = `
      mutation TransitionToArrangingPayment {
        transitionOrderToState(state: "ArrangingPayment") {
          ... on Order { id code state }
          ... on OrderStateTransitionError { errorCode message }
        }
      }
    `;

    await this.vendureShop.execute({
      query: TRANSITION_ARRANGING,
      channelToken: params.channelToken,
      shopToken: activeToken,
    });

    const ADD_PAYMENT = `
      mutation AddPaymentToOrder($input: PaymentInput!) {
        addPaymentToOrder(input: $input) {
          ... on Order { id code state }
          ... on ErrorResult { errorCode message }
        }
      }
    `;

    const payRes = await this.vendureShop.execute<{
      addPaymentToOrder: {
        id?: string;
        code?: string;
        errorCode?: string;
        message?: string;
      };
    }>({
      query: ADD_PAYMENT,
      variables: {
        input: {
          method: 'superapp-finance-escrow',
          metadata: { financeReference: params.paymentReference },
        },
      },
      channelToken: params.channelToken,
      shopToken: activeToken,
    });

    if (
      payRes.data.addPaymentToOrder?.errorCode ||
      !payRes.data.addPaymentToOrder?.id
    ) {
      throw new BffException(
        'VENDURE_ORDER_COMPLETION_FAILED',
        payRes.data.addPaymentToOrder?.message ||
          'Failed to finalize order in Vendure',
        502,
      );
    }

    return {
      id: payRes.data.addPaymentToOrder.id,
      code: payRes.data.addPaymentToOrder.code!,
    };
  }

  private async getActiveSeller(sellerId: string): Promise<Seller> {
    const seller = await this.sellerRepo.findOne({ where: { id: sellerId } });
    if (
      !seller ||
      seller.status !== SellerStatus.ACTIVE ||
      !seller.channelToken
    ) {
      throw new BffException(
        'SELLER_UNAVAILABLE',
        'Seller storefront is not active',
        404,
      );
    }
    return seller;
  }

  private async getSellerByOwner(userId: string): Promise<Seller> {
    const seller = await this.sellerRepo.findOne({ where: { userId } });
    if (!seller) {
      throw new BffException(
        'SELLER_NOT_FOUND',
        'No seller storefront found for current user',
        404,
      );
    }
    if (seller.status !== SellerStatus.ACTIVE || !seller.channelToken) {
      throw new BffException(
        'SELLER_NOT_READY',
        `Seller storefront is currently ${seller.status}`,
        403,
      );
    }
    return seller;
  }

  private async loadSellerNames(
    sellerIds: string[],
  ): Promise<Map<string, string>> {
    const unique = [...new Set(sellerIds)];
    if (unique.length === 0) return new Map();
    const sellers = await this.sellerRepo.find({ where: { id: In(unique) } });
    return new Map(sellers.map((s) => [s.id, s.storeName]));
  }

  private toSellerProfile(seller: Seller): SellerProfile {
    return {
      id: seller.id,
      userId: seller.userId,
      storeName: seller.storeName,
      slug: seller.slug,
      description: seller.description ?? null,
      logoUrl: seller.logoUrl ?? null,
      status: seller.status,
      commissionBps: seller.commissionBps,
      createdAt: seller.createdAt.toISOString(),
    };
  }

  private toProductDto(node: VendureProductNode, seller: Seller): Product {
    return {
      id: node.id,
      sellerId: seller.id,
      sellerName: seller.storeName,
      name: node.name,
      slug: node.slug,
      description: node.description ?? '',
      featuredAssetUrl: node.featuredAsset?.preview ?? null,
      assetUrls: (node.assets ?? [])
        .map((a) => a.preview)
        .filter((u): u is string => Boolean(u)),
      enabled: node.enabled,
      variants: (node.variants ?? []).map((v) => {
        const stockOnHand =
          v.stockOnHand ?? (v.stockLevel === 'OUT_OF_STOCK' ? 0 : 10);
        return {
          id: v.id,
          sku: v.sku,
          name: v.name,
          currency: DefaultSettlementAsset.currency,
          priceMinor: (BigInt(Math.round(v.priceWithTax)) * 10_000n).toString(),
          stockOnHand,
          inStock: stockOnHand > 0,
        };
      }),
    };
  }

  private toOrderDto(order: CommerceOrder, sellerName: string): Order {
    return {
      id: order.id,
      code: order.vendureOrderCode,
      checkoutGroupId: order.checkoutGroupId ?? null,
      sellerId: order.sellerId,
      sellerName,
      buyerId: order.buyerId,
      status: order.status,
      currency: order.currency,
      totalMinor: order.totalMinor,
      feeMinor: order.feeMinor,
      netSellerMinor: order.netSellerMinor,
      commRoomId: order.commRoomId ?? null,
      trackingCode: order.trackingCode ?? null,
      lines: (order.linesSnapshot ?? []) as unknown as Order['lines'],
      createdAt: order.createdAt.toISOString(),
    };
  }
}
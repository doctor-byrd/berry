import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CommerceIdentity,
  Seller,
  SellerStatus,
} from '@project/shared-types';
import {
  AddCartItemInput,
  CartLine,
  SellerCartGroup,
  UnifiedCart,
  UpdateCartItemInput,
} from '@project/domain-commerce';
import { DefaultSettlementAsset } from '@project/domain-finance';
import { EncryptionService } from '../../core/encryption.service';
import { BffException } from '../../bff';
import { VendureShopClient } from './vendure-shop.client';

interface VendureActiveOrder {
  id: string;
  code: string;
  subTotal: number;
  shipping: number;
  total: number;
  lines: Array<{
    id: string;
    quantity: number;
    unitPrice: number;
    linePrice: number;
    featuredAsset?: { preview?: string } | null;
    productVariant: {
      id: string;
      name: string;
      product: {
        id: string;
        name: string;
      };
    };
  }>;
}

export interface ChannelCartSession {
  identity: CommerceIdentity;
  shopToken: string | null;
  group: SellerCartGroup | null;
}


const ACTIVE_ORDER_FIELDS = `
  id
  code
  subTotal
  shipping
  total
  lines {
    id
    quantity
    unitPrice
    linePrice
    featuredAsset { preview }
    productVariant {
      id
      name
      product { id name }
    }
  }
`;

@Injectable()
export class CommerceCartService {
  private readonly logger = new Logger(CommerceCartService.name);

  constructor(
    private readonly shopClient: VendureShopClient,
    private readonly encryptionService: EncryptionService,
    @InjectRepository(Seller)
    private readonly sellerRepo: Repository<Seller>,
    @InjectRepository(CommerceIdentity)
    private readonly identityRepo: Repository<CommerceIdentity>,
  ) {}

  /**
   * Fetches all active per-channel Vendure orders for the buyer in parallel
   * and returns a unified cart grouped by seller.
   */
  async getCart(userId: string): Promise<UnifiedCart> {
    const identities = await this.identityRepo.find({ where: { userId } });
    if (identities.length === 0) {
      return {
        currency: DefaultSettlementAsset.currency,
        totalItemCount: 0,
        grandTotalMinor: '0',
        groups: [],
      };
    }

    const groups: SellerCartGroup[] = [];
    let grandTotalMinor = 0n;
    let totalItemCount = 0;

    await Promise.all(
      identities.map(async (identity) => {
        const seller = await this.sellerRepo.findOne({
          where: { id: identity.sellerId, status: SellerStatus.ACTIVE },
        });
        if (!seller || !seller.channelToken) return;

        const group = await this.fetchChannelCartGroup(identity, seller);
        if (group && group.lines.length > 0) {
          groups.push(group);
          grandTotalMinor += BigInt(group.totalMinor);
          totalItemCount += group.lines.reduce((acc, l) => acc + l.quantity, 0);
        }
      }),
    );

    // Deterministic ordering by sellerName so UI sections don't jump on refresh
    groups.sort((a, b) => a.sellerName.localeCompare(b.sellerName));

    return {
      currency: DefaultSettlementAsset.currency,
      totalItemCount,
      grandTotalMinor: grandTotalMinor.toString(),
      groups,
    };
  }

  async addCartItem(
    userId: string,
    input: AddCartItemInput,
  ): Promise<UnifiedCart> {
    const seller = await this.getActiveSeller(input.sellerId);
    const identity = await this.getOrCreateChannelIdentity(userId, seller);
    const shopToken = this.decryptShopToken(identity.shopTokenEncrypted);

    const ADD_ITEM_MUTATION = `
      mutation AddItemToOrder($productVariantId: ID!, $quantity: Int!) {
        addItemToOrder(productVariantId: $productVariantId, quantity: $quantity) {
          ... on Order { ${ACTIVE_ORDER_FIELDS} }
          ... on ErrorResult { errorCode message }
        }
      }
    `;

    const res = await this.shopClient.execute<{
      addItemToOrder: VendureActiveOrder & {
        errorCode?: string;
        message?: string;
      };
    }>({
      query: ADD_ITEM_MUTATION,
      variables: {
        productVariantId: input.productVariantId,
        quantity: input.quantity,
      },
      channelToken: seller.channelToken!,
      shopToken,
    });

    if (res.data.addItemToOrder?.errorCode) {
      throw new BffException(
        res.data.addItemToOrder.errorCode,
        res.data.addItemToOrder.message || 'Unable to add item to cart',
        400,
      );
    }

    await this.persistSessionTokens(
      identity,
      res.nextShopToken,
      res.data.addItemToOrder?.code ?? null,
    );

    return this.getCart(userId);
  }

  async updateCartItem(
    userId: string,
    input: UpdateCartItemInput,
  ): Promise<UnifiedCart> {
    if (input.quantity === 0) {
      return this.removeCartItem(userId, input.sellerId, input.lineId);
    }

    const seller = await this.getActiveSeller(input.sellerId);
    const identity = await this.getOrCreateChannelIdentity(userId, seller);
    const shopToken = this.decryptShopToken(identity.shopTokenEncrypted);

    const ADJUST_LINE_MUTATION = `
      mutation AdjustOrderLine($orderLineId: ID!, $quantity: Int!) {
        adjustOrderLine(orderLineId: $orderLineId, quantity: $quantity) {
          ... on Order { ${ACTIVE_ORDER_FIELDS} }
          ... on ErrorResult { errorCode message }
        }
      }
    `;

    const res = await this.shopClient.execute<{
      adjustOrderLine: VendureActiveOrder & {
        errorCode?: string;
        message?: string;
      };
    }>({
      query: ADJUST_LINE_MUTATION,
      variables: {
        orderLineId: input.lineId,
        quantity: input.quantity,
      },
      channelToken: seller.channelToken!,
      shopToken,
    });

    if (res.data.adjustOrderLine?.errorCode) {
      throw new BffException(
        res.data.adjustOrderLine.errorCode,
        res.data.adjustOrderLine.message || 'Unable to update cart item',
        400,
      );
    }

    await this.persistSessionTokens(
      identity,
      res.nextShopToken,
      res.data.adjustOrderLine?.code ?? null,
    );

    return this.getCart(userId);
  }

  async removeCartItem(
    userId: string,
    sellerId: string,
    lineId: string,
  ): Promise<UnifiedCart> {
    const seller = await this.getActiveSeller(sellerId);
    const identity = await this.getOrCreateChannelIdentity(userId, seller);
    const shopToken = this.decryptShopToken(identity.shopTokenEncrypted);

    const REMOVE_LINE_MUTATION = `
      mutation RemoveOrderLine($orderLineId: ID!) {
        removeOrderLine(orderLineId: $orderLineId) {
          ... on Order { ${ACTIVE_ORDER_FIELDS} }
          ... on ErrorResult { errorCode message }
        }
      }
    `;

    const res = await this.shopClient.execute<{
      removeOrderLine: VendureActiveOrder & {
        errorCode?: string;
        message?: string;
      };
    }>({
      query: REMOVE_LINE_MUTATION,
      variables: { orderLineId: lineId },
      channelToken: seller.channelToken!,
      shopToken,
    });

    await this.persistSessionTokens(
      identity,
      res.nextShopToken,
      res.data.removeOrderLine?.code ?? null,
    );

    return this.getCart(userId);
  }

  /**
   * Used by CommerceService during checkout to inspect a buyer's active channel session.
   */
  async getChannelSession(
    userId: string,
    seller: Seller,
  ): Promise<ChannelCartSession> {
    const identity = await this.getOrCreateChannelIdentity(userId, seller);
    const shopToken = this.decryptShopToken(identity.shopTokenEncrypted);
    const group = await this.fetchChannelCartGroup(identity, seller);
    return { identity, shopToken, group };
  }

  async clearChannelCartReference(identity: CommerceIdentity): Promise<void> {
    identity.activeCartCode = null;
    await this.identityRepo.save(identity);
  }

  // ==========================================================================
  // PRIVATE HELPERS
  // ==========================================================================

  private async fetchChannelCartGroup(
    identity: CommerceIdentity,
    seller: Seller,
  ): Promise<SellerCartGroup | null> {
    const shopToken = this.decryptShopToken(identity.shopTokenEncrypted);
    if (!shopToken) return null;

    const ACTIVE_ORDER_QUERY = `
      query ActiveOrder {
        activeOrder { ${ACTIVE_ORDER_FIELDS} }
      }
    `;

    try {
      const res = await this.shopClient.execute<{
        activeOrder: VendureActiveOrder | null;
      }>({
        query: ACTIVE_ORDER_QUERY,
        channelToken: seller.channelToken!,
        shopToken,
      });

      await this.persistSessionTokens(
        identity,
        res.nextShopToken,
        res.data.activeOrder?.code ?? null,
      );

      const order = res.data.activeOrder;
      if (!order || !order.lines || order.lines.length === 0) {
        return null;
      }

      const lines: CartLine[] = order.lines.map((l) => ({
        lineId: l.id,
        productId: l.productVariant.product.id,
        productVariantId: l.productVariant.id,
        productName: l.productVariant.product.name,
        variantName: l.productVariant.name,
        thumbnailUrl: l.featuredAsset?.preview ?? null,
        unitPriceMinor: this.centsToStablecoinMinor(l.unitPrice),
        quantity: l.quantity,
        lineTotalMinor: this.centsToStablecoinMinor(l.linePrice),
      }));

      return {
        sellerId: seller.id,
        sellerName: seller.storeName,
        currency: DefaultSettlementAsset.currency,
        lines,
        subtotalMinor: this.centsToStablecoinMinor(order.subTotal),
        shippingMinor: this.centsToStablecoinMinor(order.shipping),
        totalMinor: this.centsToStablecoinMinor(order.total),
      };
    } catch (error) {
      this.logger.warn(
        `Failed to fetch activeOrder for user [${identity.userId}] on seller [${seller.id}]: ${
          error instanceof Error ? error.message : error
        }`,
      );
      return null;
    }
  }

  private async getActiveSeller(sellerId: string): Promise<Seller> {
    const seller = await this.sellerRepo.findOne({ where: { id: sellerId } });
    if (!seller || seller.status !== SellerStatus.ACTIVE || !seller.channelToken) {
      throw new BffException(
        'SELLER_UNAVAILABLE',
        'Seller storefront is not active',
        404,
      );
    }
    return seller;
  }

  private async getOrCreateChannelIdentity(
    userId: string,
    seller: Seller,
  ): Promise<CommerceIdentity> {
    let identity = await this.identityRepo.findOne({
      where: { userId, channelId: seller.channelId! },
    });

    if (!identity) {
      identity = this.identityRepo.create({
        userId,
        sellerId: seller.id,
        channelId: seller.channelId!,
      });
      identity = await this.identityRepo.save(identity);
    }

    return identity;
  }

  private decryptShopToken(encrypted?: string | null): string | null {
    if (!encrypted) return null;
    try {
      return this.encryptionService.decryptPii(encrypted);
    } catch {
      return null;
    }
  }

  private async persistSessionTokens(
    identity: CommerceIdentity,
    nextShopToken: string | null,
    activeCartCode: string | null,
  ): Promise<void> {
    let dirty = false;
    if (nextShopToken) {
      identity.shopTokenEncrypted =
        this.encryptionService.encryptPii(nextShopToken);
      dirty = true;
    }
    if (identity.activeCartCode !== activeCartCode) {
      identity.activeCartCode = activeCartCode;
      dirty = true;
    }
    if (dirty) {
      await this.identityRepo.save(identity);
    }
  }

  private centsToStablecoinMinor(cents: number): string {
    return (BigInt(Math.round(cents)) * 10_000n).toString();
  }
}

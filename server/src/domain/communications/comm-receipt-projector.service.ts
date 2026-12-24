import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CommerceDispute,
  CommerceOrder,
  CommRoom,
  DomainMiniappEvents,
  EventEnvelope,
  Seller,
} from '@project/shared-types';
import { EventBusService } from '../../core/event-bus.service';
import { EjabberdAdminClient } from './ejabberd-admin.client';
import { CommunicationsService } from './communication.service';

@Injectable()
export class CommReceiptProjectorService implements OnModuleInit {
  private readonly logger = new Logger(CommReceiptProjectorService.name);

  constructor(
    private readonly eventBus: EventBusService,
    private readonly commService: CommunicationsService,
    private readonly ejabberdClient: EjabberdAdminClient,
    @InjectRepository(CommRoom)
    private readonly roomRepo: Repository<CommRoom>,
    @InjectRepository(CommerceOrder)
    private readonly orderRepo: Repository<CommerceOrder>,
    @InjectRepository(CommerceDispute)
    private readonly disputeRepo: Repository<CommerceDispute>,
    @InjectRepository(Seller)
    private readonly sellerRepo: Repository<Seller>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.eventBus.subscribe<{
      transferId: string;
      reference: string;
      payerId: string;
      payeeId: string;
      currency: string;
      amount: string;
      memo: string | null;
    }>({
      stream: 'FINANCE',
      subject: 'finance.transfer.completed',
      consumerGroup: 'cg-comm-finance-receipts',
      handler: async (envelope) => {
        await this.projectP2pReceipt(envelope);
      },
    });

    await this.eventBus.subscribe<{
      orderId: string;
      orderCode: string;
      buyerId: string;
      sellerId: string;
      sellerUserId: string;
      sellerName: string;
      totalMinor: string;
      currency: string;
    }>({
      stream: 'COMMERCE',
      subject: 'commerce.order.placed',
      consumerGroup: 'cg-comm-order-placed',
      handler: async (envelope) => {
        await this.projectOrderPlaced(envelope);
      },
    });

    await this.eventBus.subscribe<{
      orderId: string;
      orderCode: string;
      buyerId: string;
      sellerId: string;
      sellerName: string;
      carrier: string;
      trackingCode: string;
    }>({
      stream: 'COMMERCE',
      subject: 'commerce.order.shipped',
      consumerGroup: 'cg-comm-order-shipped',
      handler: async (envelope) => {
        await this.projectOrderShipped(envelope);
      },
    });

    await this.eventBus.subscribe<{
      disputeId: string;
      orderId: string;
      orderCode: string;
      buyerId: string;
      sellerId: string;
      reason: string;
    }>({
      stream: 'COMMERCE',
      subject: 'commerce.dispute.opened',
      consumerGroup: 'cg-comm-dispute-opened',
      handler: async (envelope) => {
        await this.projectDisputeOpened(envelope);
      },
    });
  }

  private async projectP2pReceipt(
    envelope: EventEnvelope<{
      transferId: string;
      reference: string;
      payerId: string;
      payeeId: string;
      currency: string;
      amount: string;
      memo: string | null;
    }>,
  ): Promise<void> {
    const { transferId, payerId, payeeId, currency, amount, memo } =
      envelope.payload;

    const room = await this.commService.createOrGetDm(
      payerId,
      { peerUserId: payeeId },
      envelope.traceId,
    );

    await this.ejabberdClient.sendReceiptCardToRoom(room.roomJid, {
      cardType: 'payment_receipt',
      referenceId: transferId,
      title: `Payment Sent (${currency})`,
      subtitle: memo || null,
      amountMinor: amount,
      currency,
      deepLink: `superapp://finance/transfers/${transferId}`,
      timestamp: envelope.occurredAt,
    });

    await this.roomRepo.update(
      { id: room.id },
      { lastActivityAt: new Date() },
    );
  }

  private async projectOrderPlaced(
    envelope: EventEnvelope<{
      orderId: string;
      orderCode: string;
      buyerId: string;
      sellerId: string;
      sellerUserId: string;
      sellerName: string;
      totalMinor: string;
      currency: string;
    }>,
  ): Promise<void> {
    const {
      orderId,
      orderCode,
      buyerId,
      sellerUserId,
      sellerName,
      totalMinor,
      currency,
    } = envelope.payload;

    const room = await this.commService.ensureLinkedOrderRoom({
      orderId,
      orderCode,
      buyerId,
      sellerUserId,
      sellerName,
    });

    await this.orderRepo.update({ id: orderId }, { commRoomId: room.id });

    await this.ejabberdClient.sendReceiptCardToRoom(room.roomJid, {
      cardType: 'order_placed',
      referenceId: orderId,
      title: `Order #${orderCode} Placed`,
      subtitle: `Storefront: ${sellerName}`,
      amountMinor: totalMinor,
      currency,
      deepLink: `superapp://commerce/orders/${orderId}`,
      timestamp: envelope.occurredAt,
    });

    await this.roomRepo.update(
      { id: room.id },
      { lastActivityAt: new Date() },
    );
  }

  private async projectOrderShipped(
    envelope: EventEnvelope<{
      orderId: string;
      orderCode: string;
      buyerId: string;
      sellerId: string;
      sellerName: string;
      carrier: string;
      trackingCode: string;
    }>,
  ): Promise<void> {
    const {
      orderId,
      orderCode,
      buyerId,
      sellerId,
      sellerName,
      carrier,
      trackingCode,
    } = envelope.payload;

    const seller = await this.sellerRepo.findOne({ where: { id: sellerId } });
    if (!seller) return;

    const room = await this.commService.ensureLinkedOrderRoom({
      orderId,
      orderCode,
      buyerId,
      sellerUserId: seller.userId,
      sellerName,
    });

    await this.ejabberdClient.sendReceiptCardToRoom(room.roomJid, {
      cardType: 'order_shipped',
      referenceId: orderId,
      title: `Order #${orderCode} Shipped`,
      subtitle: `${carrier}: ${trackingCode}`,
      amountMinor: null,
      currency: null,
      deepLink: `superapp://commerce/orders/${orderId}`,
      timestamp: envelope.occurredAt,
    });

    await this.roomRepo.update(
      { id: room.id },
      { lastActivityAt: new Date() },
    );
  }

  private async projectDisputeOpened(
    envelope: EventEnvelope<{
      disputeId: string;
      orderId: string;
      orderCode: string;
      buyerId: string;
      sellerId: string;
      reason: string;
    }>,
  ): Promise<void> {
    const { disputeId, orderId, orderCode, buyerId, sellerId, reason } =
      envelope.payload;

    const seller = await this.sellerRepo.findOne({ where: { id: sellerId } });
    if (!seller) return;

    const room = await this.commService.ensureLinkedOrderRoom({
      orderId,
      orderCode,
      buyerId,
      sellerUserId: seller.userId,
      sellerName: seller.storeName,
    });

    await this.disputeRepo.update({ id: disputeId }, { commRoomId: room.id });

    await this.ejabberdClient.sendReceiptCardToRoom(room.roomJid, {
      cardType: 'dispute_opened',
      referenceId: disputeId,
      title: `Return / Dispute Opened (#${orderCode})`,
      subtitle: reason,
      amountMinor: null,
      currency: null,
      deepLink: `superapp://commerce/orders/${orderId}`,
      timestamp: envelope.occurredAt,
    });

    await this.roomRepo.update(
      { id: room.id },
      { lastActivityAt: new Date() },
    );
  }

  private async projectMiniAppReceiptCard(
    envelope: EventEnvelope<{
      appId: string;
      appName: string;
      userId?: string;
      roomId: string;
      title: string;
      body?: string;
      actionUrl?: string;
    }>,
  ): Promise<void> {
    const { appId, appName, roomId, title, body, actionUrl } = envelope.payload;

    const room = await this.roomRepo.findOne({ where: { id: roomId } });
    if (!room || !room.roomJid) {
      this.logger.warn(
        `Skipping miniapp.receipt.card: target XMPP room [${roomId}] not found`,
      );
      return;
    }

    await this.ejabberdClient.sendReceiptCardToRoom(room.roomJid, {
      cardType: 'miniapp_card',
      referenceId: `${appId}:${envelope.id}`,
      title,
      subtitle: body || appName,
      amountMinor: null,
      currency: null,
      deepLink: actionUrl || `superapp://miniapps/${appId}`,
      timestamp: envelope.occurredAt,
    });

    await this.roomRepo.update(
      { id: room.id },
      { lastActivityAt: new Date() },
    );
  }
}

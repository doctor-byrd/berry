import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { DataSource } from 'typeorm';
import { createHmac, timingSafeEqual } from 'crypto';
import { WebhookInbox } from '@project/shared-types';
import { BffException, RequestWithId } from '../../bff';
import { environment } from '../../common/environment';
import { FinanceSettlementService } from './finance-settlement.service';


export interface FireflyWebhookPayload {
  id?: string;
  type?: string;
  txHash?: string;
  blockchainEvent?: {
    txId?: string;
    output?: {
      to?: string;
      from?: string;
      amount?: string;
      logIndex?: number;
    };
  };
  tokenTransfer?: {
    localId?: string;
    to?: string;
    amount?: string;
    txHash?: string;
  };
  confirmations?: number;
  requiredConfirmations?: number;
  status?: 'confirmed' | 'failed';
}

@Controller('v1/finance/webhooks')
export class FinanceChainWebhookController {
  private readonly logger = new Logger(FinanceChainWebhookController.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly settlementService: FinanceSettlementService,
  ) {}

  @Post('firefly')
  @HttpCode(HttpStatus.OK)
  async handleFireflyWebhook(
    @Req() req: RawBodyRequest<Request> & RequestWithId,
    @Headers('x-firefly-signature') fireflySig: string | undefined,
    @Headers('x-webhook-signature') genericSig: string | undefined,
    @Headers('x-event-id') headerEventId: string | undefined,
    @Body() body: FireflyWebhookPayload,
  ): Promise<{ received: boolean; duplicate?: boolean }> {
    const rawBuffer =
      req.rawBody ?? Buffer.from(JSON.stringify(body ?? {}), 'utf8');

    this.verifySignature(rawBuffer, fireflySig ?? genericSig);

    const externalEventId =
      headerEventId ??
      body.id ??
      (body.txHash ? `${body.type ?? 'evt'}:${body.txHash}:${body.confirmations ?? 0}` : undefined);

    if (!externalEventId) {
      throw new BffException(
        'WEBHOOK_MISSING_EVENT_ID',
        'FireFly webhook payload is missing a unique event identifier',
        400,
      );
    }

    const eventType = body.type ?? 'firefly.unknown';

    // 1. Idempotency check in webhook_inbox
    const insertResult = await this.dataSource
      .createQueryBuilder()
      .insert()
      .into(WebhookInbox)
      .values({
        provider: 'firefly',
        externalEventId: String(externalEventId),
        eventType,
        payload: body as unknown as Record<string, unknown>,
      })
      .orIgnore()
      .execute();

    const inserted =
      (insertResult.identifiers?.length ?? 0) > 0 ||
      (insertResult.raw?.length ?? 0) > 0;

    if (!inserted) {
      this.logger.log(
        `Duplicate FireFly webhook ignored: eventId=${externalEventId}`,
      );
      return { received: true, duplicate: true };
    }

    // 2. Route deposit vs. withdrawal confirmation events
    if (
      eventType === 'token_transfer_confirmed' ||
      eventType === 'deposit'
    ) {
      const toAddress =
        body.tokenTransfer?.to ?? body.blockchainEvent?.output?.to;
      const amountMinor =
        body.tokenTransfer?.amount ?? body.blockchainEvent?.output?.amount;
      const txHash =
        body.tokenTransfer?.txHash ??
        body.txHash ??
        body.blockchainEvent?.txId;

      if (toAddress && amountMinor && txHash) {
        await this.settlementService.handleInboundDeposit({
          txHash,
          logIndex: body.blockchainEvent?.output?.logIndex ?? 0,
          toAddress,
          amountMinor,
          confirmations: body.confirmations,
          requiredConfirmations: body.requiredConfirmations,
          traceId: req.requestId,
        });
      }
    } else if (
      eventType === 'token_transfer_failed' ||
      eventType === 'withdrawal_confirmed' ||
      eventType === 'withdrawal_failed'
    ) {
      const derivedStatus =
        body.status ??
        (eventType.endsWith('failed') ? 'failed' : 'confirmed');

      await this.settlementService.handleOutboundWithdrawal({
        fireflyTxId: body.tokenTransfer?.localId ?? body.id,
        txHash: body.tokenTransfer?.txHash ?? body.txHash,
        status: derivedStatus,
        traceId: req.requestId,
      });
    }

    return { received: true };
  }

  private verifySignature(rawBody: Buffer, signatureHeader?: string): void {
    const secret = environment.FIREFLY_WEBHOOK_SECRET;
    if (!secret) {
      throw new BffException(
        'WEBHOOK_MISCONFIGURED',
        'FireFly webhook secret is not configured on server',
        500,
      );
    }

    if (!signatureHeader) {
      throw new BffException(
        'INVALID_WEBHOOK_SIGNATURE',
        'Missing FireFly webhook signature header',
        401,
      );
    }

    const providedHex = signatureHeader.startsWith('sha256=')
      ? signatureHeader.slice(7)
      : signatureHeader;

    const expectedHex = createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    const providedBuf = Buffer.from(providedHex, 'utf8');
    const expectedBuf = Buffer.from(expectedHex, 'utf8');

    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new BffException(
        'INVALID_WEBHOOK_SIGNATURE',
        'Invalid FireFly webhook HMAC signature',
        401,
      );
    }
  }
}

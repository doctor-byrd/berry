import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  Req,
} from '@nestjs/common';
import { RawBodyRequest } from '@nestjs/common';
import { Request } from 'express';
import { DataSource } from 'typeorm';
import { createHmac, timingSafeEqual } from 'crypto';
import {
  AccountStatus,
  User,
  UserRoles,
  WebhookInbox,
} from '@project/shared-types';
import { IdentityProviderWebhookPayload } from '@project/domain-identity';
import { EventBusService } from '../../core/event-bus.service';
import { BffException, RequestWithId } from '../../bff';
import { environment } from '../../common/environment';

@Controller('v1/identity/webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly eventBus: EventBusService,
  ) {}

  @Post('authentik')
  @HttpCode(HttpStatus.OK)
  async handleAuthentikWebhook(
    @Req() req: RawBodyRequest<Request> & RequestWithId,
    @Headers('x-authentik-signature') authentikSig: string | undefined,
    @Headers('x-webhook-signature') genericSig: string | undefined,
    @Headers('x-event-id') headerEventId: string | undefined,
    @Body() body: IdentityProviderWebhookPayload,
  ): Promise<{ received: boolean; duplicate?: boolean }> {
    const rawBuffer =
      req.rawBody ?? Buffer.from(JSON.stringify(body ?? {}), 'utf8');

    this.verifySignature(rawBuffer, authentikSig ?? genericSig);

    const externalEventId =
      headerEventId ?? body.event_id ?? body.id;

    if (!externalEventId) {
      throw new BffException(
        'WEBHOOK_MISSING_EVENT_ID',
        'Webhook payload is missing a unique event identifier',
        400,
      );
    }

    const eventType = body.action ?? body.event ?? 'authentik.unknown';

    return this.dataSource.transaction(async (manager) => {
      // 1. Idempotency check via webhook_inbox unique (provider, external_event_id)
      const insertResult = await manager
        .createQueryBuilder()
        .insert()
        .into(WebhookInbox)
        .values({
          provider: 'authentik',
          externalEventId: String(externalEventId),
          eventType,
          payload: body as unknown as Record<string, unknown>,
        })
        .orIgnore()
        .execute();

      if ((insertResult.identifiers?.length ?? 0) === 0 && (insertResult.raw?.length ?? 0) === 0) {
        this.logger.log(
          `Duplicate Authentik webhook ignored: eventId=${externalEventId}`,
        );
        return { received: true, duplicate: true };
      }

      // 2. Process normalized user lifecycle events into local state + outbox
      await this.routeAuthentikEvent(
        manager,
        eventType,
        body,
        req.requestId,
      );

      return { received: true };
    });
  }

  private async routeAuthentikEvent(
    manager: DataSource['manager'],
    eventType: string,
    body: IdentityProviderWebhookPayload,
    traceId?: string,
  ): Promise<void> {
    const idpUser = body.user;
    const authentikSub = idpUser?.sub ?? (idpUser?.pk ? String(idpUser.pk) : undefined);

    if (!authentikSub) {
      this.logger.debug(
        `Authentik webhook [${eventType}] has no user subject; persisted to inbox only.`,
      );
      return;
    }

    const email = idpUser?.email;
    const displayName = idpUser?.name ?? idpUser?.username ?? null;
    const rawKyc = idpUser?.attributes?.['kyc_tier'];
    const kycTier = typeof rawKyc === 'number' ? rawKyc : undefined;

    if (eventType === 'user_created' || eventType === 'model_created') {
      if (!email) return;

      let user = await manager.findOne(User, {
        where: { authentikSub },
        withDeleted: true,
      });

      if (!user) {
        user = manager.create(User, {
          authentikSub,
          email,
          displayName,
          role: UserRoles.USER,
          status: AccountStatus.PROVISIONING,
          kycTier: kycTier ?? 0,
        });
        user = await manager.save(User, user);

        await this.eventBus.enqueue(manager, {
          type: 'identity.user.created',
          domain: 'identity',
          aggregateId: user.id,
          actorId: user.id,
          traceId,
          payload: {
            userId: user.id,
            authentikSub: user.authentikSub,
            email: user.email,
            displayName: user.displayName,
          },
        });
      }
      return;
    }

    if (eventType === 'user_updated' || eventType === 'model_updated') {
      const user = await manager.findOne(User, { where: { authentikSub } });
      if (!user) return;

      if (email) user.email = email;
      if (displayName !== null) user.displayName = displayName;
      if (kycTier !== undefined) user.kycTier = kycTier;
      if (idpUser?.is_active === false && user.status === AccountStatus.ACTIVE) {
        user.status = AccountStatus.SUSPENDED;
      }

      await manager.save(User, user);

      await this.eventBus.enqueue(manager, {
        type: 'identity.user.updated',
        domain: 'identity',
        aggregateId: user.id,
        actorId: user.id,
        traceId,
        payload: {
          userId: user.id,
          email: user.email,
          displayName: user.displayName,
          kycTier: user.kycTier,
          status: user.status,
        },
      });
    }
  }

  /**
   * Verifies HMAC-SHA256 signature (`sha256=<hex>` or raw `<hex>`) using constant-time comparison.
   */
  private verifySignature(rawBody: Buffer, signatureHeader?: string): void {
    const secret = environment.IDENTITY_WEBHOOK_SECRET;
    if (!secret) {
      throw new BffException(
        'WEBHOOK_MISCONFIGURED',
        'Webhook secret is not configured on server',
        500,
      );
    }

    if (!signatureHeader) {
      throw new BffException(
        'INVALID_WEBHOOK_SIGNATURE',
        'Missing webhook signature header',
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
        'Invalid webhook HMAC signature',
        401,
      );
    }
  }
}

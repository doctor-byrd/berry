import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import {
  Configuration,
  EventsApi,
  PropertymappingsApi
} from '@goauthentik/api';
import { environment } from '../../common/environment';

@Injectable()
export class IdentityBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(IdentityBootstrapService.name);

  private readonly mappingName = 'App BFF HMAC Signature';
  private readonly transportName = 'App BFF Webhook';
  private readonly ruleName = 'App User Lifecycle Rule';

  async onApplicationBootstrap(): Promise<void> {
    const adminToken = environment.IDENTITY_ADMIN_TOKEN;
    if (!adminToken) {
      this.logger.warn(
        'IDENTITY_ADMIN_TOKEN not set; skipping automated Authentik webhook provisioning.',
      );
      return;
    }

    try {
      const basePath = this.resolveAuthentikBaseUrl();
      const config = new Configuration({
        basePath,
        accessToken: adminToken,
      });

      const mappingsApi = new PropertymappingsApi(config);
      const eventsApi = new EventsApi(config);

      // 1. Idempotently create or update the HMAC Notification Mapping
      const mappingPk = await this.ensureNotificationMapping(mappingsApi);

      // 2. Idempotently create or update the Webhook Notification Transport
      const transportPk = await this.ensureWebhookTransport(
        eventsApi,
        mappingPk,
      );

      // 3. Idempotently create or update the Notification Rule
      await this.ensureNotificationRule(eventsApi, transportPk);

      this.logger.log(
        'Authentik webhook mapping, transport, and rule verified/provisioned.',
      );
    } catch (error) {
      // Log error without crashing the BFF if Authentik is temporarily unreachable during boot
      this.logger.error(
        'Failed to auto-provision Authentik webhook configuration',
        error instanceof Error ? error.stack : error,
      );
    }
  }

  private resolveAuthentikBaseUrl(): string {
    // Derive base origin from OIDC_ISSUER_URL (e.g. "http://localhost:9002/application/o/server/" -> "http://localhost:9002/api/v3")
    const issuer = new URL(environment.OIDC_ISSUER_URL);
    return `${issuer.origin}/api/v3`;
  }

  private buildHmacExpression(): string {
    const secret = environment.IDENTITY_WEBHOOK_SECRET;
    return [
      'import hmac',
      'import hashlib',
      'import json',
      '',
      `secret = b"${secret}"`,
      'payload = json.dumps(request.context, separators=(",", ":")).encode("utf-8")',
      'sig = hmac.new(secret, payload, hashlib.sha256).hexdigest()',
      '',
      'return {',
      '    "headers": {',
      '        "x-authentik-signature": f"sha256={sig}",',
      '    }',
      '}',
    ].join('\n');
  }

  private async ensureNotificationMapping(
    mappingsApi: PropertymappingsApi,
  ): Promise<string> {
    const existingList = await mappingsApi.propertymappingsNotificationList({
      name: this.mappingName,
    });

    const expression = this.buildHmacExpression();
    const existing = existingList.results?.find(
      (m) => m.name === this.mappingName,
    );

    if (existing?.pk) {
      await mappingsApi.propertymappingsNotificationPartialUpdate({
        pmUuid: existing.pk,
        patchedNotificationWebhookMappingRequest: {
          name: this.mappingName,
          expression,
        },
      });
      return existing.pk;
    }

    const created = await mappingsApi.propertymappingsNotificationCreate({
      notificationWebhookMappingRequest: {
        name: this.mappingName,
        expression,
      },
    });
    return created.pk;
  }

  private async ensureWebhookTransport(
    eventsApi: EventsApi,
    mappingPk: string,
  ): Promise<string> {
    const webhookUrl = `${environment.BFF_INTERNAL_URL.replace(/\/+$/, '')}/v1/identity/webhooks/authentik`;

    const existingList = await eventsApi.eventsTransportsList({
      name: this.transportName,
    });
    const existing = existingList.results?.find(
      (t) => t.name === this.transportName,
    );

    if (existing?.pk) {
      await eventsApi.eventsTransportsPartialUpdate({
        uuid: existing.pk,
        patchedNotificationTransportRequest: {
          name: this.transportName,
          mode: 'webhook',
          webhookUrl,
          webhookMappingHeaders: mappingPk,
          sendOnce: true,
        },
      });
      return existing.pk;
    }

    const created = await eventsApi.eventsTransportsCreate({
      notificationTransportRequest: {
        name: this.transportName,
        mode: 'webhook',
        webhookUrl,
        webhookMappingHeaders: mappingPk,
        sendOnce: true,
      },
    });
    return created.pk;
  }

  private async ensureNotificationRule(
    eventsApi: EventsApi,
    transportPk: string,
  ): Promise<void> {
    const existingList = await eventsApi.eventsRulesList({
      name: this.ruleName,
    });
    const existing = existingList.results?.find(
      (r) => r.name === this.ruleName,
    );

    if (existing?.pk) {
      await eventsApi.eventsRulesPartialUpdate({
        pbmUuid: existing.pk,
        patchedNotificationRuleRequest: {
          name: this.ruleName,
          transports: [transportPk],
        },
      });
      return;
    }

    await eventsApi.eventsRulesCreate({
      notificationRuleRequest: {
        name: this.ruleName,
        transports: [transportPk],
      },
    });
  }
}

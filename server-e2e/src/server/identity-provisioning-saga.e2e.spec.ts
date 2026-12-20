import { createHmac, randomUUID } from 'crypto';
import * as jwt from 'jsonwebtoken';
import {
  AccountStatus,
  NestJwtClaims,
  User,
  UserRoles,
} from '@project/shared-types';
import {
  createE2ETestContext,
  E2ETestContext,
} from '../support/test-harness';

function signWebhookPayload(rawJson: string): string {
  const secret = process.env.IDENTITY_WEBHOOK_SECRET ?? 'dev_webhook_secret';
  const hex = createHmac('sha256', secret).update(rawJson, 'utf8').digest('hex');
  return `sha256=${hex}`;
}

async function waitForProvisioningComplete(
  ctx: E2ETestContext,
  accessToken: string,
): Promise<object> {
  const deadline = Date.now() + 20_000;
  let lastState: Record<string, any> = {};

  while (deadline - Date.now() >= 0) {
    const res = await ctx.http.get('/v1/identity/me/provisioning', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (res.status === 200 && res.data) {
      lastState = (res.data.provisioning ?? res.data) as Record<string, any>;
      const status = String(lastState.status ?? lastState.overallStatus ?? '');
      const services = lastState.services as
        | Record<string, { status?: string }>
        | undefined;
      const allReady =
        status === 'active' ||
        status === 'completed' ||
        (services !== undefined &&
          Object.values(services).length > 0 &&
          Object.values(services).every(
            (s) => s.status === 'ready' || s.status === 'completed',
          ));

      if (allReady) {
        return lastState;
      }
    }

    await new Promise((r) => setTimeout(r, 250));
  }

  throw new Error(
    `Timed out waiting for multi-service provisioning saga; last state: ${JSON.stringify(lastState)}`,
  );
}

describe('Identity Webhook Ingestion & Multi-Service Provisioning Saga (e2e)', () => {
  let ctx: E2ETestContext;

  beforeAll(async () => {
    ctx = await createE2ETestContext();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('verifies Authentik HMAC signatures, deduplicates events, provisions Blnk/FireFly/Pleroma/ejabberd, and updates KYC tier', async () => {
    const suffix = randomUUID().slice(0, 8);
    const authentikSub = `ak_sub_${randomUUID()}`;
    const email = `saga_${suffix}@test.berry.app`;
    const eventId = `evt_create_${randomUUID()}`;

    const createPayloadObj = {
      event_id: eventId,
      action: 'user_created',
      user: {
        sub: authentikSub,
        email,
        username: `saga_${suffix}`,
        name: `Saga User ${suffix}`,
        is_active: true,
        attributes: {
          kyc_tier: 1,
        },
      },
    };
    const rawCreateBody = JSON.stringify(createPayloadObj);

    // 1. Reject missing or tampered HMAC signature with 401
    const unauthRes = await ctx.http.post(
      '/v1/identity/webhooks/authentik',
      rawCreateBody,
      {
        headers: { 'Content-Type': 'application/json' },
      },
    );
    expect(unauthRes.status).toBe(401);

    const badSigRes = await ctx.http.post(
      '/v1/identity/webhooks/authentik',
      rawCreateBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Authentik-Signature': `sha256=${'0'.repeat(64)}`,
        },
      },
    );
    expect(badSigRes.status).toBe(401);

    // 2. Valid HMAC signature -> 200 & user created in PROVISIONING state
    const validSig = signWebhookPayload(rawCreateBody);
    const webhookRes = await ctx.http.post(
      '/v1/identity/webhooks/authentik',
      rawCreateBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Authentik-Signature': validSig,
        },
      },
    );
    expect(webhookRes.status).toBe(200);
    expect(webhookRes.data.received).toBe(true);
    expect(webhookRes.data.duplicate).toBeUndefined();

    // 3. Replaying same event_id -> idempotent duplicate: true
    const dupRes = await ctx.http.post(
      '/v1/identity/webhooks/authentik',
      rawCreateBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Authentik-Signature': validSig,
        },
      },
    );
    expect(dupRes.status).toBe(200);
    expect(dupRes.data.duplicate).toBe(true);

    const createdUser = await ctx.dataSource
      .getRepository(User)
      .findOneByOrFail({ authentikSub });
    expect(createdUser.email).toBe(email);
    expect(createdUser.kycTier).toBe(1);

    // Sign a user JWT for polling /v1/identity/me/provisioning & /v1/identity/me
    const jwtSecret = process.env.JWT_SECRET ?? 'FOO_BAR';
    const claims: NestJwtClaims = {
      sub: createdUser.id,
      sid: randomUUID(),
      role: UserRoles.USER,
      kycTier: 1,
      scopes: ['*'],
    };
    const userToken = jwt.sign(claims, jwtSecret, { expiresIn: '15m' });

    // 4. Wait for NATS outbox -> ProvisioningCoordinatorService across Blnk, FireFly, Pleroma & ejabberd
    await waitForProvisioningComplete(ctx, userToken);

    const meRes = await ctx.http.get('/v1/identity/me', {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    expect(meRes.status).toBe(200);
    expect(meRes.data.profile.id).toBe(createdUser.id);
    expect(meRes.data.profile.status).toBe(AccountStatus.ACTIVE);

    // 5. Send user_updated webhook to upgrade KYC tier -> 2
    const updatePayloadObj = {
      event_id: `evt_update_${randomUUID()}`,
      action: 'user_updated',
      user: {
        sub: authentikSub,
        email,
        name: `Saga User ${suffix} Verified`,
        is_active: true,
        attributes: {
          kyc_tier: 2,
        },
      },
    };
    const rawUpdateBody = JSON.stringify(updatePayloadObj);
    const updateRes = await ctx.http.post(
      '/v1/identity/webhooks/authentik',
      rawUpdateBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Authentik-Signature': signWebhookPayload(rawUpdateBody),
        },
      },
    );
    expect(updateRes.status).toBe(200);

    const updatedMeRes = await ctx.http.get('/v1/identity/me', {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    expect(updatedMeRes.status).toBe(200);
    expect(updatedMeRes.data.profile.kycTier).toBe(2);
    expect(updatedMeRes.data.profile.displayName).toBe(
      `Saga User ${suffix} Verified`,
    );
  }, 30_000);
});

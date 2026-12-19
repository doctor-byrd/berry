import { randomUUID } from 'crypto';
import {
  createE2ETestContext,
  E2ETestContext,
} from '../support/test-harness';

describe('Security, MiniApp Scopes & InternalServiceGuard (e2e)', () => {
  let ctx: E2ETestContext;

  beforeAll(async () => {
    ctx = await createE2ETestContext();
  });

  afterAll(async () => {
    await ctx.close();
  });

  describe('JwtAuthGuard', () => {
    it('rejects unauthenticated and malformed tokens with 401', async () => {
      const noHeader = await ctx.http.get('/v1/finance/wallet');
      expect(noHeader.status).toBe(401);

      const badToken = await ctx.http.get('/v1/finance/wallet', {
        headers: { Authorization: 'Bearer not-a-valid-jwt' },
      });
      expect(badToken.status).toBe(401);
    });
  });

  describe('MiniappScopesGuard', () => {
    it('allows wildcard SuperApp user tokens across scoped endpoints', async () => {
      const { accessToken } = await ctx.createTestUser({
        initialBalanceMinor: BigInt(5_000_000),
      });

      const walletRes = await ctx.http.get('/v1/finance/wallet', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      expect(walletRes.status).toBe(200);
      expect(walletRes.data.balances[0].available).toBe('5000000');
    });

    it('blocks Mini App JWTs missing required scopes with 403 MINIAPP_INSUFFICIENT_SCOPES', async () => {
      const { user } = await ctx.createTestUser();
      const miniAppToken = ctx.mintMiniAppToken({
        userId: user.id,
        appId: randomUUID(),
        scopes: ['profile:read'],
      });

      const walletRes = await ctx.http.get('/v1/finance/wallet', {
        headers: { Authorization: `Bearer ${miniAppToken}` },
      });
      expect(walletRes.status).toBe(403);
      expect(JSON.stringify(walletRes.data)).toContain(
        'MINIAPP_INSUFFICIENT_SCOPES',
      );
    });

    it('permits Mini App JWTs that carry the required wallet:read scope', async () => {
      const { user } = await ctx.createTestUser({
        initialBalanceMinor: BigInt(2_500_000),
      });
      const miniAppToken = ctx.mintMiniAppToken({
        userId: user.id,
        appId: randomUUID(),
        scopes: ['wallet:read'],
      });

      const walletRes = await ctx.http.get('/v1/finance/wallet', {
        headers: { Authorization: `Bearer ${miniAppToken}` },
      });
      expect(walletRes.status).toBe(200);
      expect(walletRes.data.balances[0].available).toBe('2500000');
    });
  });

  describe('InternalServiceGuard (/v1/finance/internal/ramp-settlement)', () => {
    const endpoint = '/v1/finance/internal/ramp-settlement';

    it('rejects requests carrying a user Bearer token even with valid HMAC headers', async () => {
      const { user, accessToken } = await ctx.createTestUser();
      const body = {
        rampOrderId: `ramp_${randomUUID()}`,
        userId: user.id,
        direction: 'credit_user',
        netAmountMinor: '10000000',
        feeMinor: '0',
        currency: 'USDC',
        providerRef: 'pay_hs_123',
      };

      const hmacHeaders = ctx.signInternalServiceHeaders({
        method: 'POST',
        path: endpoint,
        body,
      });

      const res = await ctx.http.post(endpoint, body, {
        headers: {
          ...hmacHeaders,
          Authorization: `Bearer ${accessToken}`,
          'Idempotency-Key': `ramp:deposit:${randomUUID()}`,
        },
      });
      expect(res.status).toBe(401);
    });

    it('rejects expired timestamps and tampered signatures', async () => {
      const { user } = await ctx.createTestUser();
      const body = {
        rampOrderId: `ramp_${randomUUID()}`,
        userId: user.id,
        direction: 'credit_user',
        netAmountMinor: '10000000',
        feeMinor: '0',
        currency: 'USDC',
        providerRef: 'pay_hs_expired',
      };

      const expiredHeaders = ctx.signInternalServiceHeaders({
        method: 'POST',
        path: endpoint,
        body,
        timestampSec: Math.floor(Date.now() / 1000) - 600,
      });

      const expiredRes = await ctx.http.post(endpoint, body, {
        headers: {
          ...expiredHeaders,
          'Idempotency-Key': `ramp:deposit:${randomUUID()}`,
        },
      });
      expect(expiredRes.status).toBe(401);

      const validHeaders = ctx.signInternalServiceHeaders({
        method: 'POST',
        path: endpoint,
        body,
      });

      const badSigRes = await ctx.http.post(endpoint, body, {
        headers: {
          ...validHeaders,
          'x-service-signature': '0'.repeat(64),
          'Idempotency-Key': `ramp:deposit:${randomUUID()}`,
        },
      });
      expect(badSigRes.status).toBe(401);
    });
  });
});

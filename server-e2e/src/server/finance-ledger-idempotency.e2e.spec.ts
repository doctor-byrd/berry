import { randomUUID } from 'crypto';
import {
  EventOutbox,
  FinanceLedgerRef,
  FinanceTransfer,
} from '@project/shared-types';
import {
  createE2ETestContext,
  E2ETestContext,
} from '../support/test-harness';

async function waitForBalance(
  ctx: E2ETestContext,
  accessToken: string,
  expectedMinor: string,
): Promise<void> {
  const deadline = Date.now() + 5_000;
  let last = '0';
  while (Date.now() < deadline) {
    const res = await ctx.http.get('/v1/finance/wallet', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    last = res.data?.balances?.[0]?.available ?? '0';
    if (last === expectedMinor) {
      return;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  expect(last).toBe(expectedMinor);
}

describe('Finance Ledger, Idempotency & Ramp Treasury Float (e2e)', () => {
  let ctx: E2ETestContext;

  beforeAll(async () => {
    ctx = await createE2ETestContext();
  });

  afterAll(async () => {
    await ctx.close();
  });

  describe('P2P Transfers, IdempotencyInterceptor & referenceId', () => {
    it('enforces Idempotency-Key, replays identical calls, and rejects payload mismatches with 409', async () => {
      const payer = await ctx.createTestUser({
        initialBalanceMinor: BigInt(50_000_000), // 50.000000 USDC
      });
      const payee = await ctx.createTestUser({
        initialBalanceMinor: BigInt(0),
      });

      const rampOrderId = `ramp_off_${randomUUID()}`;
      const idempotencyKey = `p2p_${randomUUID()}`;
      const payload = {
        recipient: payee.user.id,
        currency: 'USDC',
        amount: '15000000', // 15.000000 USDC
        memo: 'Withdraw to Bank ••••4829',
        referenceId: rampOrderId,
        idempotencyKey,
      };

      // 1. Missing Idempotency-Key -> 400
      const missingKeyRes = await ctx.http.post(
        '/v1/finance/transfers',
        payload,
        {
          headers: { Authorization: `Bearer ${payer.accessToken}` },
        },
      );
      expect(missingKeyRes.status).toBe(400);

      // 2. First execution -> 200 & single ledger posting
      const firstRes = await ctx.http.post('/v1/finance/transfers', payload, {
        headers: {
          Authorization: `Bearer ${payer.accessToken}`,
          'Idempotency-Key': idempotencyKey,
        },
      });
      expect(firstRes.status).toBe(200);
      expect(firstRes.data.amount).toBe('15000000');
      expect(firstRes.data.referenceId).toBe(rampOrderId);

      // Verify live Blnk balances updated once
      await waitForBalance(ctx, payer.accessToken, '35000000');
      await waitForBalance(ctx, payee.accessToken, '15000000');

      // Verify Postgres transfer + outbox event recorded atomically
      const savedTransfer = await ctx.dataSource
        .getRepository(FinanceTransfer)
        .findOneByOrFail({ id: firstRes.data.id });
      expect(savedTransfer.referenceId).toBe(rampOrderId);

      const outboxEvents = await ctx.dataSource
        .getRepository(EventOutbox)
        .findBy({ aggregateId: savedTransfer.id });
      expect(outboxEvents.length).toBeGreaterThanOrEqual(1);
      expect(outboxEvents[0].subject).toContain('finance.transfer.completed');

      // 3. Replay identical request with same Idempotency-Key -> cached 200, no double debit
      const replayRes = await ctx.http.post('/v1/finance/transfers', payload, {
        headers: {
          Authorization: `Bearer ${payer.accessToken}`,
          'Idempotency-Key': idempotencyKey,
        },
      });
      expect(replayRes.status).toBe(200);
      expect(replayRes.data.id).toBe(firstRes.data.id);
      await waitForBalance(ctx, payer.accessToken, '35000000');

      // 4. Reuse same Idempotency-Key with altered amount -> 409 conflict
      const mismatchRes = await ctx.http.post(
        '/v1/finance/transfers',
        { ...payload, amount: '20000000' },
        {
          headers: {
            Authorization: `Bearer ${payer.accessToken}`,
            'Idempotency-Key': idempotencyKey,
          },
        },
      );
      expect(mismatchRes.status).toBe(409);
    }, 15_000);

    it('rejects transfers exceeding available wallet balance', async () => {
      const payer = await ctx.createTestUser({
        initialBalanceMinor: BigInt(5_000_000),
      });
      const payee = await ctx.createTestUser();

      const key = `overdraft_${randomUUID()}`;
      const res = await ctx.http.post(
        '/v1/finance/transfers',
        {
          recipient: payee.user.id,
          currency: 'USDC',
          amount: '10000000',
          idempotencyKey: key,
        },
        {
          headers: {
            Authorization: `Bearer ${payer.accessToken}`,
            'Idempotency-Key': key,
          },
        },
      );
      expect(res.status).toBeGreaterThanOrEqual(400);
      await waitForBalance(ctx, payer.accessToken, '5000000');
    }, 15_000);
  });

  describe('QR Payment Intent Lifecycle', () => {
    it('creates, resolves, and captures a dynamic QR intent exactly once', async () => {
      const merchant = await ctx.createTestUser({
        initialBalanceMinor: BigInt(0),
      });
      const buyer = await ctx.createTestUser({
        initialBalanceMinor: BigInt(25_000_000),
      });

      const createRes = await ctx.http.post(
        '/v1/finance/intents',
        {
          kind: 'merchant_qr',
          currency: 'USDC',
          amount: '12500000',
          memo: 'Iced Matcha',
        },
        {
          headers: { Authorization: `Bearer ${merchant.accessToken}` },
        },
      );
      expect(createRes.status).toBe(201);
      const intentId = createRes.data.id;

      const resolveRes = await ctx.http.get(
        `/v1/finance/intents/${intentId}`,
        {
          headers: { Authorization: `Bearer ${buyer.accessToken}` },
        },
      );
      expect(resolveRes.status).toBe(200);
      expect(resolveRes.data.amount).toBe('12500000');

      const captureKey = `cap_${randomUUID()}`;
      const captureRes = await ctx.http.post(
        `/v1/finance/intents/${intentId}/capture`,
        { idempotencyKey: captureKey },
        {
          headers: {
            Authorization: `Bearer ${buyer.accessToken}`,
            'Idempotency-Key': captureKey,
          },
        },
      );
      expect(captureRes.status).toBe(200);
      await waitForBalance(ctx, merchant.accessToken, '12500000');

      // Second capture with a new key fails because intent is already captured
      const secondKey = `cap_${randomUUID()}`;
      const secondCaptureRes = await ctx.http.post(
        `/v1/finance/intents/${intentId}/capture`,
        { idempotencyKey: secondKey },
        {
          headers: {
            Authorization: `Bearer ${buyer.accessToken}`,
            'Idempotency-Key': secondKey,
          },
        },
      );
      expect(secondCaptureRes.status).toBeGreaterThanOrEqual(400);
    }, 15_000);
  });

  describe('Internal Ramp Treasury Float Settlement (/v1/finance/internal/ramp-settlement)', () => {
    const endpoint = '/v1/finance/internal/ramp-settlement';

    it('credits user wallet from @ramp_treasury_float and records fee & ledger ref', async () => {
      const { user, accessToken } = await ctx.createTestUser({
        initialBalanceMinor: BigInt(0),
      });

      const rampOrderId = `ramp_dep_${randomUUID()}`;
      const body = {
        rampOrderId,
        userId: user.id,
        direction: 'credit_user',
        netAmountMinor: '49500000', // 49.500000 USDC
        feeMinor: '500000', // 0.500000 USDC
        currency: 'USDC',
        providerRef: `pay_hs_${randomUUID()}`,
      };

      const headers = {
        ...ctx.signInternalServiceHeaders({
          method: 'POST',
          path: endpoint,
          body,
        }),
        'Idempotency-Key': `ramp:deposit:${rampOrderId}`,
      };

      const res = await ctx.http.post(endpoint, body, { headers });
      expect(res.status).toBe(200);
      expect(res.data.rampOrderId).toBe(rampOrderId);
      expect(res.data.netAmountMinor).toBe('49500000');

      await waitForBalance(ctx, accessToken, '49500000');

      const ledgerRef = await ctx.dataSource
        .getRepository(FinanceLedgerRef)
        .findOneByOrFail({ domainRefId: rampOrderId });
      expect(ledgerRef.domainRefType).toBe('ramp_credit_user');
    }, 15_000);

    it('refunds user wallet from @ramp_merchant + @ramp_fee_revenue on failed off-ramp payout', async () => {
      const { user, accessToken } = await ctx.createTestUser({
        initialBalanceMinor: BigInt(10_000_000),
      });

      const rampOrderId = `ramp_wd_${randomUUID()}`;
      const body = {
        rampOrderId,
        userId: user.id,
        direction: 'refund_user',
        netAmountMinor: '24500000',
        feeMinor: '500000',
        currency: 'USDC',
        providerRef: `payout_hs_failed_${randomUUID()}`,
      };

      const headers = {
        ...ctx.signInternalServiceHeaders({
          method: 'POST',
          path: endpoint,
          body,
        }),
        'Idempotency-Key': `ramp:withdraw:refund:${rampOrderId}`,
      };

      const res = await ctx.http.post(endpoint, body, { headers });
      expect(res.status).toBe(200);

      await waitForBalance(ctx, accessToken, '35000000'); // 10 + 24.5 + 0.5
    }, 15_000);
  });
});

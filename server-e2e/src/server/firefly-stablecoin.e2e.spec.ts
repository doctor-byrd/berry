import { randomBytes, randomUUID } from 'crypto';
import { DefaultSettlementAsset } from '@project/domain-finance';
import {
  createE2ETestContext,
  E2ETestContext,
} from '../support/test-harness';

/**
 * Generates a valid 40-digit EVM address (digits 0-9 are invariant under EIP-55 checksumming).
 */
function randomChecksumEvmAddress(): string {
  const bytes = randomBytes(20);
  let digits = '0x';
  for (let i = 0; i < 40; i++) {
    digits += (bytes[i % 20] % 10).toString();
  }
  return digits;
}

describe('FireFly + Besu Stablecoin Settlement (BFF E2E)', () => {
  let ctx: E2ETestContext;
  const asset = DefaultSettlementAsset;

  async function postInternal<T = Record<string, unknown>>(
    path: string,
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ): Promise<{ status: number; data: T }> {
    const headers: Record<string, string> = {
      ...ctx.signInternalServiceHeaders({
        method: 'POST',
        path,
        body,
      }),
    };
    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }

    const res = await ctx.http.post<T>(path, body, { headers });
    return { status: res.status, data: res.data };
  }

  beforeAll(async () => {
    ctx = await createE2ETestContext();
  }, 60_000);

  afterAll(async () => {
    if (ctx) {
      await ctx.close();
    }
  });

  it('1. ensures settlement token pool & contract via POST /v1/finance/internal/tokens/pool/ensure', async () => {
    const { status, data } = await postInternal(
      '/v1/finance/internal/tokens/pool/ensure',
      {},
    );

    expect(status).toBe(200);
    expect(data).toBeDefined();
    if (data.poolName) {
      expect(data.poolName).toBe(asset.fireflyTokenPool);
    }
    if (data.contractAddress) {
      expect(String(data.contractAddress)).toMatch(/^0x[0-9a-fA-F]{40}$/);
    }
  }, 60_000);

  it('2. credits user via internal ramp-settlement and reflects balance in GET /v1/finance/wallet', async () => {
    const { user, accessToken } = await ctx.createTestUser({
      kycTier: 2,
    });

    const rampOrderId = `e2e_mint_${randomUUID()}`;
    const body = {
      rampOrderId,
      userId: user.id,
      direction: 'credit_user',
      netAmountMinor: '25000000',
      feeMinor: '0',
      currency: asset.currency,
      providerRef: `stripe_pi_${rampOrderId}`,
    };

    const { status } = await postInternal(
      '/v1/finance/internal/ramp-settlement',
      body,
      `e2e:mint:${rampOrderId}`,
    );
    expect(status).toBe(200);

    // Poll GET /v1/finance/wallet until Blnk reflects the 25.000000 USDC credit
    const deadline = Date.now() + 15_000;
    let available = BigInt(0);
    while (Date.now() < deadline) {
      const walletRes = await ctx.http.get('/v1/finance/wallet', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      expect(walletRes.status).toBe(200);
      available = BigInt(walletRes.data?.balances?.[0]?.available ?? '0');
      if (available >= BigInt(25_000_000)) break;
      await new Promise((r) => setTimeout(r, 150));
    }

    expect(available).toBe(BigInt(25_000_000));
  }, 30_000);

  it('3. mints and burns stablecoins via BFF internal token endpoints with idempotency', async () => {
    const targetAddr = randomChecksumEvmAddress();
    const mintKey = `e2e:bff-mint:${randomUUID()}`;

    // 1. Mint 10.000000 USDC to targetAddr via BFF
    const mintBody = {
      toAddress: targetAddr,
      amountMinor: '10000000',
      reason: 'e2e_mint_test',
    };
    const mintRes = await postInternal<{
      operation: string;
      currency: string;
      amountMinor: string;
      targetAddress: string | null;
      fireflyTxId: string;
      executedAt: string;
    }>('/v1/finance/internal/tokens/mint', mintBody, mintKey);

    expect(mintRes.status).toBe(200);
    expect(mintRes.data.operation).toBe('mint');
    expect(mintRes.data.currency).toBe(asset.currency);
    expect(mintRes.data.amountMinor).toBe('10000000');
    expect(mintRes.data.targetAddress).toBe(targetAddr);
    expect(mintRes.data.fireflyTxId).toBeTruthy();

    // 2. Verify @Idempotent() replay returns identical fireflyTxId without re-minting
    const replayRes = await postInternal<{ fireflyTxId: string }>(
      '/v1/finance/internal/tokens/mint',
      mintBody,
      mintKey,
    );
    expect(replayRes.status).toBe(200);
    expect(replayRes.data.fireflyTxId).toBe(mintRes.data.fireflyTxId);

    // 3. Burn those 10.000000 USDC from targetAddr via BFF
    const burnRes = await postInternal<{
      operation: string;
      currency: string;
      amountMinor: string;
      targetAddress: string | null;
      fireflyTxId: string;
    }>(
      '/v1/finance/internal/tokens/burn',
      {
        fromAddress: targetAddr,
        amountMinor: '10000000',
        reason: 'e2e_burn_test',
      },
      `e2e:bff-burn:${randomUUID()}`,
    );

    expect(burnRes.status).toBe(200);
    expect(burnRes.data.operation).toBe('burn');
    expect(burnRes.data.currency).toBe(asset.currency);
    expect(burnRes.data.amountMinor).toBe('10000000');
    expect(burnRes.data.targetAddress).toBe(targetAddr);
    expect(burnRes.data.fireflyTxId).toBeTruthy();
  }, 120_000);

  it('4. freezes and unfreezes an EVM address on-chain via BFF endpoints', async () => {
    const targetAddr = randomChecksumEvmAddress();
    const freezeKey = `e2e:bff-freeze:${randomUUID()}`;

    // 1. Freeze address via BFF
    const freezeRes = await postInternal<{
      action: string;
      address: string | null;
      onChainFrozen: boolean;
      fireflyTxId: string | null;
    }>(
      '/v1/finance/internal/tokens/freeze',
      {
        address: targetAddr,
        reason: 'e2e_compliance_freeze',
      },
      freezeKey,
    );
    expect(freezeRes.status).toBe(200);
    expect(freezeRes.data.action).toBe('freeze');
    expect(freezeRes.data.address).toBe(targetAddr);
    expect(freezeRes.data.onChainFrozen).toBe(true);
    expect(freezeRes.data.fireflyTxId).toBeTruthy();

    // 2. Verify @Idempotent() replay returns the same freeze operation
    const freezeReplay = await postInternal<{ fireflyTxId: string | null }>(
      '/v1/finance/internal/tokens/freeze',
      {
        address: targetAddr,
        reason: 'e2e_compliance_freeze',
      },
      freezeKey,
    );
    expect(freezeReplay.status).toBe(200);
    expect(freezeReplay.data.fireflyTxId).toBe(freezeRes.data.fireflyTxId);

    // 3. Unfreeze address via BFF
    const unfreezeRes = await postInternal<{
      action: string;
      address: string | null;
      onChainFrozen: boolean;
      fireflyTxId: string | null;
    }>(
      '/v1/finance/internal/tokens/unfreeze',
      {
        address: targetAddr,
        reason: 'e2e_compliance_unfreeze',
      },
      `e2e:bff-unfreeze:${randomUUID()}`,
    );
    expect(unfreezeRes.status).toBe(200);
    expect(unfreezeRes.data.action).toBe('unfreeze');
    expect(unfreezeRes.data.address).toBe(targetAddr);
    expect(unfreezeRes.data.onChainFrozen).toBe(false);
    expect(unfreezeRes.data.fireflyTxId).toBeTruthy();
  }, 120_000);

  it('5. freezes and unfreezes a user wallet by userId in Postgres', async () => {
    const { user, accessToken } = await ctx.createTestUser({
      kycTier: 2,
    });

    // Ensure FinanceWallet row exists for the user via GET /v1/finance/wallet
    const walletInit = await ctx.http.get('/v1/finance/wallet', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    expect(walletInit.status).toBe(200);

    // Freeze by userId
    const freezeRes = await postInternal<{
      action: string;
      userId: string | null;
      walletStatus: string | null;
    }>(
      '/v1/finance/internal/tokens/freeze',
      {
        userId: user.id,
        reason: 'e2e_user_wallet_freeze',
      },
      `e2e:bff-user-freeze:${randomUUID()}`,
    );
    expect(freezeRes.status).toBe(200);
    expect(freezeRes.data.action).toBe('freeze');
    expect(freezeRes.data.userId).toBe(user.id);
    expect(freezeRes.data.walletStatus).toBe('frozen');

    // Unfreeze by userId
    const unfreezeRes = await postInternal<{
      action: string;
      userId: string | null;
      walletStatus: string | null;
    }>(
      '/v1/finance/internal/tokens/unfreeze',
      {
        userId: user.id,
        reason: 'e2e_user_wallet_unfreeze',
      },
      `e2e:bff-user-unfreeze:${randomUUID()}`,
    );
    expect(unfreezeRes.status).toBe(200);
    expect(unfreezeRes.data.action).toBe('unfreeze');
    expect(unfreezeRes.data.userId).toBe(user.id);
    expect(unfreezeRes.data.walletStatus).toBe('active');
  }, 30_000);
});

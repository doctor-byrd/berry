import { randomBytes, randomUUID } from 'crypto';
import axios, { AxiosInstance } from 'axios';
import {
  DefaultSettlementAsset,
  PlatformStablecoinInterfaceName,
  PlatformStablecoinInterfaceVersion,
} from '@project/domain-finance';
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

describe('FireFly + Besu Stablecoin Settlement (E2E)', () => {
  let ctx: E2ETestContext;
  let ffHttp: AxiosInstance;
  let stablecoinAddress: string;
  let orgWalletAddress: string;

  const fireflyHost = process.env.FIREFLY_URL ?? 'http://localhost:8000';
  const asset = DefaultSettlementAsset;

  async function waitForFireFlyOp(
    operationId: string,
    timeoutMs = 60_000,
  ): Promise<Record<string, unknown>> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const { data: op } = await ffHttp.get(`/operations/${operationId}`);
      if (op.status === 'Succeeded') {
        return (op.output as Record<string, unknown>) ?? {};
      }
      if (op.status === 'Failed') {
        throw new Error(
          `FireFly operation [${operationId}] failed: ${op.error ?? 'unknown error'}`,
        );
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error(`Timed out waiting for FireFly operation [${operationId}]`);
  }

  async function queryContract(
    method: string,
    input: Record<string, unknown> = {},
  ): Promise<unknown> {
    const { data } = await ffHttp.post(
      `/apis/${PlatformStablecoinInterfaceName}/query/${method}`,
      {
        location: { address: stablecoinAddress },
        input,
      },
    );
    return data?.output;
  }

  async function invokeContract(
    method: string,
    input: Record<string, unknown>,
    idempotencyKey: string,
  ): Promise<string> {
    const { data } = await ffHttp.post(
      `/apis/${PlatformStablecoinInterfaceName}/invoke/${method}`,
      {
        location: { address: stablecoinAddress },
        input,
        idempotencyKey,
      },
    );
    return data.id as string;
  }

  async function queryOnChainBalance(address: string): Promise<bigint> {
    const out = await queryContract('balanceOf', { account: address });
    return BigInt(String(out ?? '0'));
  }

  async function queryOnChainFrozen(address: string): Promise<boolean> {
    const out = await queryContract('isFrozen', { account: address });
    return out === true || out === 'true';
  }

  beforeAll(async () => {
    ctx = await createE2ETestContext();
    ffHttp = axios.create({
      baseURL: `${fireflyHost}/api/v1/namespaces/${asset.fireflyNamespace}`,
      timeout: 30_000,
    });

    const { data: verifiers } = await ffHttp.get('/verifiers');
    const ethVerifier = verifiers?.find(
      (v: { type?: string; value?: string }) =>
        v.type === 'ethereum_address' &&
        typeof v.value === 'string' &&
        /^0x[0-9a-fA-F]{40}$/.test(v.value),
    );
    orgWalletAddress = (
      ethVerifier?.value ?? '0x7d010c9929ae9bd0b6e62f807ee7c20ebc8aa8ca'
    ).toLowerCase();

    // Wait for FireflyClient background bootstrap to bind the 'usdc' pool & interface
    const deadline = Date.now() + 90_000;
    let boundAddress: string | undefined;
    let interfaceId: string | undefined;

    while (Date.now() < deadline) {
      const [{ data: pools }, { data: interfaces }] = await Promise.all([
        ffHttp.get('/tokens/pools'),
        ffHttp.get('/contracts/interfaces'),
      ]);

      const pool = pools?.find(
        (p: { name?: string }) => p.name === asset.fireflyTokenPool,
      );
      const ffi = interfaces?.find(
        (i: { name?: string; version?: string }) =>
          i.name === PlatformStablecoinInterfaceName &&
          i.version === PlatformStablecoinInterfaceVersion,
      );

      const addr =
        (pool?.info?.address as string | undefined) ??
        asset.tokenContractAddress ??
        undefined;

      if (pool && ffi?.id && addr) {
        boundAddress = addr;
        interfaceId = ffi.id;
        break;
      }

      await new Promise((r) => setTimeout(r, 1_000));
    }

    if (!boundAddress || !interfaceId) {
      throw new Error(
        `FireFly token pool [${asset.fireflyTokenPool}] did not converge within 90s`,
      );
    }

    stablecoinAddress = boundAddress;

    // Ensure Contract API is registered for query / invoke endpoints
    const { data: apis } = await ffHttp.get('/apis');
    if (
      !apis?.some(
        (a: { name?: string }) => a.name === PlatformStablecoinInterfaceName,
      )
    ) {
      await ffHttp.post('/apis', {
        name: PlatformStablecoinInterfaceName,
        interface: { id: interfaceId },
        location: { address: stablecoinAddress },
      });
    }
  }, 100_000);

  afterAll(async () => {
    if (ctx) {
      await ctx.close();
    }
  });

  it('1. verifies Stablecoin.sol metadata (USD Coin / USDC, 6 decimals) on Besu', async () => {
    const [nameOut, symbolOut, decimalsOut] = await Promise.all([
      queryContract('name'),
      queryContract('symbol'),
      queryContract('decimals'),
    ]);

    expect(nameOut).toBe(asset.name);
    expect(symbolOut).toBe(asset.currency);
    expect(Number(decimalsOut)).toBe(asset.decimals);
  });

  it('2. credits user via internal ramp-settlement and updates Blnk wallet balance', async () => {
    const { user, accessToken } = await ctx.createTestUser({
      kycTier: 2,
    });

    const rampOrderId = `e2e_mint_${randomUUID()}`;
    const seedPath = '/v1/finance/internal/ramp-settlement';
    const body = {
      rampOrderId,
      userId: user.id,
      direction: 'credit_user',
      netAmountMinor: '25000000',
      feeMinor: '0',
      currency: asset.currency,
      providerRef: `stripe_pi_${rampOrderId}`,
    };

    const res = await ctx.http.post(seedPath, body, {
      headers: {
        ...ctx.signInternalServiceHeaders({
          method: 'POST',
          path: seedPath,
          body,
        }),
        'Idempotency-Key': `e2e:mint:${rampOrderId}`,
      },
    });

    expect(res.status).toBe(200);

    // Poll GET /v1/finance/wallet until Blnk reflects the 25.000000 USDC credit
    const deadline = Date.now() + 10_000;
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

  it('3. mints, transfers, and burns USDC on Besu via FireFly token pool', async () => {
    const recipientAddr = randomChecksumEvmAddress();
    const startOrgBalance = await queryOnChainBalance(orgWalletAddress);

    // 1. Mint 10.000000 USDC into the platform org custody wallet
    const { data: mintTx } = await ffHttp.post('/tokens/mint', {
      pool: asset.fireflyTokenPool,
      amount: '10000000',
      idempotencyKey: `e2e:direct-mint:${randomUUID()}`,
    });
    expect(mintTx.localId).toBeTruthy();

    const mintDeadline = Date.now() + 60_000;
    while (Date.now() < mintDeadline) {
      if (
        (await queryOnChainBalance(orgWalletAddress)) >=
        startOrgBalance + BigInt(10_000_000)
      ) {
        break;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    expect(await queryOnChainBalance(orgWalletAddress)).toBe(
      startOrgBalance + BigInt(10_000_000),
    );

    // 2. Transfer 4.000000 USDC from org wallet to recipientAddr on-chain
    const { data: transferTx } = await ffHttp.post('/tokens/transfer', {
      pool: asset.fireflyTokenPool,
      to: recipientAddr,
      amount: '4000000',
      idempotencyKey: `e2e:direct-transfer:${randomUUID()}`,
    });
    expect(transferTx.localId).toBeTruthy();

    const txDeadline = Date.now() + 60_000;
    while (Date.now() < txDeadline) {
      if ((await queryOnChainBalance(recipientAddr)) >= BigInt(4_000_000)) {
        break;
      }
      await new Promise((r) => setTimeout(r, 500));
    }

    expect(await queryOnChainBalance(recipientAddr)).toBe(BigInt(4_000_000));
    expect(await queryOnChainBalance(orgWalletAddress)).toBe(
      startOrgBalance + BigInt(6_000_000),
    );

    // 3. Burn remaining 6.000000 USDC from org wallet via Stablecoin.sol burn(address,uint256)
    const burnOpId = await invokeContract(
      'burn',
      { from: orgWalletAddress, amount: '6000000' },
      `e2e:direct-burn:${randomUUID()}`,
    );
    await waitForFireFlyOp(burnOpId, 60_000);

    expect(await queryOnChainBalance(orgWalletAddress)).toBe(startOrgBalance);
  }, 120_000);

  it('4. enforces compliance freeze(address) and unfreeze(address) on Stablecoin.sol', async () => {
    const targetAddr = randomChecksumEvmAddress();

    // 1. Freeze targetAddr via Stablecoin.sol contract API
    const freezeOpId = await invokeContract(
      'freeze',
      { account: targetAddr },
      `e2e:freeze:${targetAddr}`,
    );
    await waitForFireFlyOp(freezeOpId, 60_000);

    expect(await queryOnChainFrozen(targetAddr)).toBe(true);

    // 2. Verify on-chain transfer into frozen targetAddr reverts with "Stablecoin: account frozen"
    await expect(
      ffHttp.post('/tokens/transfer', {
        pool: asset.fireflyTokenPool,
        to: targetAddr,
        amount: '1000000',
        idempotencyKey: `e2e:blocked-transfer:${targetAddr}`,
      }),
    ).rejects.toThrow();

    expect(await queryOnChainBalance(targetAddr)).toBe(BigInt(0));

    // 3. Unfreeze targetAddr and confirm transfers succeed again
    const unfreezeOpId = await invokeContract(
      'unfreeze',
      { account: targetAddr },
      `e2e:unfreeze:${targetAddr}`,
    );
    await waitForFireFlyOp(unfreezeOpId, 60_000);

    expect(await queryOnChainFrozen(targetAddr)).toBe(false);

    await ffHttp.post('/tokens/transfer', {
      pool: asset.fireflyTokenPool,
      to: targetAddr,
      amount: '1000000',
      idempotencyKey: `e2e:unfrozen-transfer:${targetAddr}`,
    });

    const unfreezeTxDeadline = Date.now() + 60_000;
    while (Date.now() < unfreezeTxDeadline) {
      if ((await queryOnChainBalance(targetAddr)) >= BigInt(1_000_000)) break;
      await new Promise((r) => setTimeout(r, 500));
    }

    expect(await queryOnChainBalance(targetAddr)).toBe(BigInt(1_000_000));
  }, 120_000);
});

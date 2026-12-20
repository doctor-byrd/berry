import { randomBytes, randomUUID } from 'crypto';
import FireFly from '@hyperledger/firefly-sdk';
import {
  DefaultSettlementAsset,
  PlatformStablecoinInterfaceName,
  PlatformStablecoinInterfaceVersion,
} from '@project/domain-finance';
import {
  FinanceChainAccount,
  FinanceDeposit,
} from '@project/shared-types';
import {
  createE2ETestContext,
  E2ETestContext,
} from '../support/test-harness';

function randomEvmAddress(): string {
  return `0x${randomBytes(20).toString('hex')}`;
}

describe('FireFly + Besu Stablecoin Settlement (E2E)', () => {
  let ctx: E2ETestContext;
  let firefly: FireFly;
  let stablecoinAddress: string;

  const fireflyHost = process.env.FIREFLY_URL ?? 'http://localhost:8000';
  const asset = DefaultSettlementAsset;

  /**
   * Helper to poll a FireFly operation until Besu confirms it.
   */
  async function waitForFireFlyOp(
    operationId: string,
    timeoutMs = 30_000,
  ): Promise<Record<string, unknown>> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const op = await firefly.getOperation(operationId);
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

  /**
   * Helper to query `balanceOf(address)` directly on Stablecoin.sol via FireFly.
   */
  async function queryOnChainBalance(address: string): Promise<bigint> {
    const res = (await firefly.queryContractAPI(
      PlatformStablecoinInterfaceName,
      'balanceOf',
      {
        location: { address: stablecoinAddress },
        input: { account: address },
      },
    )) as { output?: string };

    return BigInt(res?.output ?? '0');
  }

  /**
   * Helper to query `isFrozen(address)` directly on Stablecoin.sol via FireFly.
   */
  async function queryOnChainFrozen(address: string): Promise<boolean> {
    const res = (await firefly.queryContractAPI(
      PlatformStablecoinInterfaceName,
      'isFrozen',
      {
        location: { address: stablecoinAddress },
        input: { account: address },
      },
    )) as { output?: boolean | string };

    return res?.output === true || res?.output === 'true';
  }

  beforeAll(async () => {
    ctx = await createE2ETestContext();
    firefly = new FireFly({
      host: fireflyHost,
      namespace: asset.fireflyNamespace,
    });

    // Wait for FireflyClient's non-blocking background bootstrap to finish binding the 'usdc' pool
    const deadline = Date.now() + 90_000;
    let boundAddress: string | undefined;

    while (Date.now() < deadline) {
      const pools = await firefly.getTokenPools();
      const pool = pools?.find((p) => p.name === asset.fireflyTokenPool);
      const interfaces = await firefly.getContractInterfaces();
      const hasInterface = interfaces?.some(
        (i) =>
          i.name === PlatformStablecoinInterfaceName &&
          i.version === PlatformStablecoinInterfaceVersion,
      );

      const addr =
        (pool?.info?.address as string | undefined) ??
        asset.tokenContractAddress ??
        undefined;

      if (pool && hasInterface && addr) {
        boundAddress = addr;
        break;
      }

      await new Promise((r) => setTimeout(r, 1_000));
    }

    if (!boundAddress) {
      throw new Error(
        `FireFly token pool [${asset.fireflyTokenPool}] did not converge within 90s`,
      );
    }

    stablecoinAddress = boundAddress;
  }, 100_000);

  afterAll(async () => {
    if (ctx) {
      await ctx.close();
    }
  });

  it('1. verifies Stablecoin.sol metadata (USD Coin / USDC, 6 decimals) on Besu', async () => {
    const [nameRes, symbolRes, decimalsRes] = await Promise.all([
      firefly.queryContractAPI(PlatformStablecoinInterfaceName, 'name', {
        location: { address: stablecoinAddress },
      }) as Promise<{ output?: string }>,
      firefly.queryContractAPI(PlatformStablecoinInterfaceName, 'symbol', {
        location: { address: stablecoinAddress },
      }) as Promise<{ output?: string }>,
      firefly.queryContractAPI(PlatformStablecoinInterfaceName, 'decimals', {
        location: { address: stablecoinAddress },
      }) as Promise<{ output?: string | number }>,
    ]);

    expect(nameRes?.output).toBe(asset.name);
    expect(symbolRes?.output).toBe(asset.currency);
    expect(Number(decimalsRes?.output)).toBe(asset.decimals);
  });

  it('2. provisions an on-chain deposit address and mints USDC upon fiat ramp-settlement credit', async () => {
    const { user, accessToken } = await ctx.createTestUser({
      kycTier: 2,
    });

    // Provision deterministic EVM custody address for the user
    const addrRes = await ctx.http.post(
      '/v1/finance/wallet/deposit-address',
      {},
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    expect([200, 201]).toContain(addrRes.status);

    const chainAccount = await ctx.dataSource
      .getRepository(FinanceChainAccount)
      .findOneByOrFail({ ownerId: user.id });

    expect(chainAccount.address).toMatch(/^0x[0-9a-fA-F]{40}$/);

    // Trigger internal fiat deposit settlement ($25.00 = 25_000_000 minor units)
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

    // Poll until on-chain USDC balance reflects the 25.000000 USDC mint
    const deadline = Date.now() + 30_000;
    let onChainBalance = BigInt(0);
    while (Date.now() < deadline) {
      onChainBalance = await queryOnChainBalance(chainAccount.address);
      if (onChainBalance >= BigInt(25_000_000)) break;
      await new Promise((r) => setTimeout(r, 500));
    }

    expect(onChainBalance).toBe(BigInt(25_000_000));

    // Verify deposit record persisted in Postgres
    const deposit = await ctx.dataSource
      .getRepository(FinanceDeposit)
      .findOneBy({ userId: user.id });
    expect(deposit).toBeTruthy();
  }, 45_000);

  it('3. transfers USDC on-chain between addresses and burns USDC on withdrawal', async () => {
    const { user: alice } = await ctx.createTestUser({ kycTier: 2 });
    const { user: bob } = await ctx.createTestUser({ kycTier: 2 });

    const aliceAddr = `0x${randomUUID().replace(/-/g, '').padEnd(40, '1')}`;
    const bobAddr = `0x${randomUUID().replace(/-/g, '').padEnd(40, '2')}`;

    // Mint 10.000000 USDC directly to Alice via FireFly token pool
    const mintTx = await firefly.mintTokens({
      pool: asset.fireflyTokenPool,
      to: aliceAddr,
      amount: '10000000',
      key: `e2e:direct-mint:${alice.id}`,
    });
    expect(mintTx.localId).toBeTruthy();

    // Wait for Alice's 10.000000 USDC mint to mine on Besu
    const mintDeadline = Date.now() + 30_000;
    while (Date.now() < mintDeadline) {
      if ((await queryOnChainBalance(aliceAddr)) >= BigInt(10_000_000)) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    expect(await queryOnChainBalance(aliceAddr)).toBe(BigInt(10_000_000));

    // Transfer 4.000000 USDC from Alice to Bob on-chain
    const transferTx = await firefly.transferTokens({
      pool: asset.fireflyTokenPool,
      from: aliceAddr,
      to: bobAddr,
      amount: '4000000',
      key: `e2e:direct-transfer:${alice.id}:${bob.id}`,
    });
    expect(transferTx.localId).toBeTruthy();

    const txDeadline = Date.now() + 30_000;
    while (Date.now() < txDeadline) {
      if ((await queryOnChainBalance(bobAddr)) >= BigInt(4_000_000)) break;
      await new Promise((r) => setTimeout(r, 500));
    }

    expect(await queryOnChainBalance(aliceAddr)).toBe(BigInt(6_000_000));
    expect(await queryOnChainBalance(bobAddr)).toBe(BigInt(4_000_000));

    // Burn 2.500000 USDC from Bob (withdrawal settlement)
    const burnTx = await firefly.burnTokens({
      pool: asset.fireflyTokenPool,
      from: bobAddr,
      amount: '2500000',
      key: `e2e:direct-burn:${bob.id}`,
    });
    expect(burnTx.localId).toBeTruthy();

    const burnDeadline = Date.now() + 30_000;
    while (Date.now() < burnDeadline) {
      if ((await queryOnChainBalance(bobAddr)) === BigInt(1_500_000)) break;
      await new Promise((r) => setTimeout(r, 500));
    }

    expect(await queryOnChainBalance(bobAddr)).toBe(BigInt(1_500_000));
  }, 60_000);

  it('4. enforces compliance freeze(address) and unfreeze(address) on Stablecoin.sol', async () => {
    const targetAddr = `0x${randomUUID().replace(/-/g, '').padEnd(40, '9')}`;
    const recipientAddr = `0x${randomUUID().replace(/-/g, '').padEnd(40, '8')}`;

    // Mint 5.000000 USDC to targetAddr first
    await firefly.mintTokens({
      pool: asset.fireflyTokenPool,
      to: targetAddr,
      amount: '5000000',
      key: `e2e:freeze-mint:${targetAddr}`,
    });

    const mintDeadline = Date.now() + 30_000;
    while (Date.now() < mintDeadline) {
      if ((await queryOnChainBalance(targetAddr)) >= BigInt(5_000_000)) break;
      await new Promise((r) => setTimeout(r, 500));
    }

    // 1. Freeze targetAddr via Stablecoin.sol contract API
    const freezeRes = await firefly.invokeContractAPI(
      PlatformStablecoinInterfaceName,
      'freeze',
      {
        location: { address: stablecoinAddress },
        input: { account: targetAddr },
        idempotencyKey: `e2e:freeze:${targetAddr}`,
      },
    );
    await waitForFireFlyOp(freezeRes.id);

    expect(await queryOnChainFrozen(targetAddr)).toBe(true);

    // 2. Verify on-chain transfer from frozen account is rejected by Besu
    const blockedTx = await firefly.transferTokens({
      pool: asset.fireflyTokenPool,
      from: targetAddr,
      to: recipientAddr,
      amount: '1000000',
      key: `e2e:blocked-transfer:${targetAddr}`,
    });

    // Wait briefly and confirm recipient received 0 tokens while frozen
    await new Promise((r) => setTimeout(r, 3_000));
    expect(await queryOnChainBalance(recipientAddr)).toBe(BigInt(0));
    expect(await queryOnChainBalance(targetAddr)).toBe(BigInt(5_000_000));

    // 3. Unfreeze targetAddr and confirm transfers succeed again
    const unfreezeRes = await firefly.invokeContractAPI(
      PlatformStablecoinInterfaceName,
      'unfreeze',
      {
        location: { address: stablecoinAddress },
        input: { account: targetAddr },
        idempotencyKey: `e2e:unfreeze:${targetAddr}`,
      },
    );
    await waitForFireFlyOp(unfreezeRes.id);

    expect(await queryOnChainFrozen(targetAddr)).toBe(false);

    await firefly.transferTokens({
      pool: asset.fireflyTokenPool,
      from: targetAddr,
      to: recipientAddr,
      amount: '1000000',
      key: `e2e:unfrozen-transfer:${targetAddr}`,
    });

    const unfreezeTxDeadline = Date.now() + 30_000;
    while (Date.now() < unfreezeTxDeadline) {
      if ((await queryOnChainBalance(recipientAddr)) >= BigInt(1_000_000)) break;
      await new Promise((r) => setTimeout(r, 500));
    }

    expect(await queryOnChainBalance(recipientAddr)).toBe(BigInt(1_000_000));
    expect(await queryOnChainBalance(targetAddr)).toBe(BigInt(4_000_000));
  }, 60_000);
});

import { randomBytes, randomUUID } from 'crypto';
import FireFly from '@hyperledger/firefly-sdk';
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
  let firefly: FireFly;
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
      websocket: {
        reconnectDelay: -1,
      },
    });

    const verifiers = await firefly.getVerifiers();
    const ethVerifier = verifiers?.find(
      (v) =>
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
      const pools = await firefly.getTokenPools();
      const pool = pools?.find((p) => p.name === asset.fireflyTokenPool);
      const interfaces = await firefly.getContractInterfaces();
      const ffi = interfaces?.find(
        (i) =>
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

    // Ensure Contract API is registered for queryContractAPI / invokeContractAPI
    const apis = await firefly.getContractAPIs();
    if (!apis?.some((a) => a.name === PlatformStablecoinInterfaceName)) {
      await firefly.createContractAPI({
        name: PlatformStablecoinInterfaceName,
        interface: { id: interfaceId },
        location: { address: stablecoinAddress },
      });
    }
  }, 100_000);

  afterAll(async () => {
    try {
      (firefly as unknown as { disconnect?: () => void })?.disconnect?.();
    } catch {
      // Ignore cleanup errors
    }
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
    const mintTx = await firefly.mintTokens({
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
    const transferTx = await firefly.transferTokens({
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
    const burnRes = await firefly.invokeContractAPI(
      PlatformStablecoinInterfaceName,
      'burn',
      {
        location: { address: stablecoinAddress },
        input: { from: orgWalletAddress, amount: '6000000' },
        idempotencyKey: `e2e:direct-burn:${randomUUID()}`,
      },
    );
    await waitForFireFlyOp(burnRes.id, 60_000);

    expect(await queryOnChainBalance(orgWalletAddress)).toBe(startOrgBalance);
  }, 120_000);

  it('4. enforces compliance freeze(address) and unfreeze(address) on Stablecoin.sol', async () => {
    const targetAddr = randomChecksumEvmAddress();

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
    await waitForFireFlyOp(freezeRes.id, 60_000);

    expect(await queryOnChainFrozen(targetAddr)).toBe(true);

    // 2. Verify on-chain transfer into frozen targetAddr reverts with "Stablecoin: account frozen"
    await expect(
      firefly.transferTokens({
        pool: asset.fireflyTokenPool,
        to: targetAddr,
        amount: '1000000',
        idempotencyKey: `e2e:blocked-transfer:${targetAddr}`,
      }),
    ).rejects.toThrow(/Stablecoin: account frozen/);

    expect(await queryOnChainBalance(targetAddr)).toBe(BigInt(0));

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
    await waitForFireFlyOp(unfreezeRes.id, 60_000);

    expect(await queryOnChainFrozen(targetAddr)).toBe(false);

    await firefly.transferTokens({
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

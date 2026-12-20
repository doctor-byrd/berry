import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import FireFly from '@hyperledger/firefly-sdk';
import { createHash } from 'crypto';
import { environment } from '../../common/environment';
import { BffException } from '../../bff';
import {
  DefaultSettlementAsset,
  PlatformStablecoinInterfaceName,
  PlatformStablecoinInterfaceVersion,
  StablecoinArtifact,
} from '@project/domain-finance';

export interface DepositAddressResult {
  address: string;
  fireflyIdentity: string;
}

export interface TokenPoolSnapshot {
  poolId: string;
  name: string;
  symbol: string;
  decimals: number;
  contractAddress: string | null;
  isPlatformManaged: boolean;
}

/**
 * Normalizes ABI + EVM bytecode from Remix (`data.bytecode.object`) or Hardhat/Foundry (`bytecode`).
 */
function extractContractBuild(artifact: unknown): {
  abi: Record<string, unknown>[];
  bytecode: string;
} {
  const raw = artifact as {
    abi?: Record<string, unknown>[];
    bytecode?: string | { object?: string };
    data?: { bytecode?: { object?: string } };
  };

  const abi = raw.abi;
  const rawHex =
    typeof raw.bytecode === 'string'
      ? raw.bytecode
      : raw.bytecode?.object ?? raw.data?.bytecode?.object;

  if (!Array.isArray(abi) || !rawHex) {
    throw new Error(
      'Invalid StablecoinArtifact: missing "abi" or compiled "bytecode"',
    );
  }

  const bytecode = rawHex.startsWith('0x') ? rawHex : `0x${rawHex}`;
  return { abi, bytecode };
}

@Injectable()
export class FireflyClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FireflyClient.name);
  private readonly firefly: FireFly;
  private readonly asset = DefaultSettlementAsset;

  private poolSnapshot: TokenPoolSnapshot | null = null;
  private ensurePoolPromise: Promise<TokenPoolSnapshot> | null = null;
  private interfaceRegistered = false;
  private bootstrapTimer: NodeJS.Timeout | null = null;
  private isShuttingDown = false;

  constructor() {
    this.firefly = new FireFly({
      host: environment.FIREFLY_URL,
      namespace: this.asset.fireflyNamespace,
    });
  }

  onModuleInit(): void {
    // Non-blocking: HTTP server starts immediately while FireFly/Besu converges
    this.scheduleBootstrap(0);
  }

  onModuleDestroy(): void {
    this.isShuttingDown = true;
    if (this.bootstrapTimer) {
      clearTimeout(this.bootstrapTimer);
      this.bootstrapTimer = null;
    }
  }

  private scheduleBootstrap(delayMs: number, attempt = 1): void {
    if (this.isShuttingDown || this.poolSnapshot) return;

    this.bootstrapTimer = setTimeout(() => {
      void this.ensureSettlementTokenPool().catch((error: unknown) => {
        if (this.isShuttingDown) return;
        const nextDelayMs = Math.min(30_000, 2_000 * Math.pow(2, attempt - 1));
        this.logger.warn(
          `FireFly token pool bootstrap attempt #${attempt} deferred (${
            error instanceof Error ? error.message : error
          }); retrying in ${nextDelayMs / 1000}s...`,
        );
        this.scheduleBootstrap(nextDelayMs, attempt + 1);
      });
    }, delayMs);

    // Allow Node/Jest to exit cleanly without waiting on a background retry timer
    this.bootstrapTimer.unref?.();
  }

  private assertPlatformManaged(operation: string): void {
    if (!this.asset.isPlatformManaged) {
      throw new BffException(
        'UNSUPPORTED_TOKEN_OPERATION',
        `Cannot execute ${operation} on external third-party asset ${this.asset.currency}`,
        400,
      );
    }
  }

  /**
   * Resolves the FireFly organization's Ethereum signing address (lowercased).
   */
  private async resolveOrgWalletAddress(): Promise<string> {
    const verifiers = await this.firefly.getVerifiers();
    const ethVerifier = verifiers?.find(
      (v) =>
        v.type === 'ethereum_address' &&
        typeof v.value === 'string' &&
        /^0x[0-9a-fA-F]{40}$/.test(v.value),
    );
    return (
      ethVerifier?.value ?? '0x7d010c9929ae9bd0b6e62f807ee7c20ebc8aa8ca'
    ).toLowerCase();
  }

  /**
   * Polls a FireFly contract deployment operation until Besu mines it
   * and returns the deployed contract address.
   */
  private async waitForDeployedAddress(
    operationId: string,
    timeoutMs = 90_000,
  ): Promise<string> {
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
      const op = await this.firefly.getOperation(operationId);

      if (op.status === 'Succeeded') {
        const output = op.output as
          | { contractLocation?: { address?: string }; address?: string }
          | undefined;
        const address =
          output?.contractLocation?.address ?? output?.address ?? null;

        if (address) {
          return address;
        }
      }

      if (op.status === 'Failed') {
        throw new Error(
          `Contract deployment operation [${operationId}] failed: ${
            op.error ?? 'unknown error'
          }`,
        );
      }

      await new Promise((r) => setTimeout(r, 500));
    }

    throw new Error(
      `Timed out waiting for FireFly deployment operation [${operationId}]`,
    );
  }

  /**
   * Checks FireFly operation history for an already-succeeded Stablecoin.sol
   * deployment so restarts never deploy duplicate contracts.
   */
  private async findExistingDeployedStablecoin(): Promise<string | undefined> {
    const ops = await this.firefly.getOperations({
      type: 'blockchain_deploy',
      status: 'Succeeded',
      limit: '10',
    });

    const match = ops?.find((op) => {
      const input = op.input as { input?: unknown } | undefined;
      const output = op.output as
        | { contractLocation?: { address?: string }; address?: string }
        | undefined;
      const args = input?.input;
      const address =
        output?.contractLocation?.address ?? output?.address ?? null;

      return (
        Array.isArray(args) &&
        args[0] === this.asset.name &&
        args[1] === this.asset.currency &&
        typeof address === 'string' &&
        address.length > 0
      );
    });

    if (!match) return undefined;

    const output = match.output as
      | { contractLocation?: { address?: string }; address?: string }
      | undefined;
    const address =
      output?.contractLocation?.address ?? output?.address ?? undefined;

    if (address) {
      this.logger.log(
        `Reusing previously deployed Stablecoin.sol on Besu at [${address}]`,
      );
    }

    return address;
  }

  /**
   * Idempotently registers the Stablecoin ABI with FireFly by converting
   * the Solidity ABI into a FireFly Interface (FFI) before saving.
   */
  private async ensureContractInterface(
    abi: Record<string, unknown>[],
    contractAddress?: string | null,
  ): Promise<void> {
    if (this.interfaceRegistered) return;

    try {
      const interfaces = await this.firefly.getContractInterfaces();
      let ffi = interfaces?.find(
        (i) =>
          i.name === PlatformStablecoinInterfaceName &&
          i.version === PlatformStablecoinInterfaceVersion,
      );

      if (!ffi) {
        const generated = await this.firefly.generateContractInterface({
          name: PlatformStablecoinInterfaceName,
          version: PlatformStablecoinInterfaceVersion,
          input: { abi },
        });
        ffi = await this.firefly.createContractInterface(generated);
      }

      if (contractAddress && ffi?.id) {
        const apis = await this.firefly.getContractAPIs();
        if (!apis?.some((a) => a.name === PlatformStablecoinInterfaceName)) {
          await this.firefly.createContractAPI({
            name: PlatformStablecoinInterfaceName,
            interface: { id: ffi.id },
            location: { address: contractAddress },
          });
        }
      }

      this.interfaceRegistered = true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('409') || msg.toLowerCase().includes('already exists')) {
        this.interfaceRegistered = true;
        return;
      }
      throw error;
    }
  }

  /**
   * Idempotently ensures the settlement ERC-20 token pool exists in FireFly.
   * Deduplicates concurrent callers via `ensurePoolPromise`.
   */
  async ensureSettlementTokenPool(): Promise<TokenPoolSnapshot> {
    if (this.poolSnapshot) return this.poolSnapshot;
    if (this.ensurePoolPromise) return this.ensurePoolPromise;

    this.ensurePoolPromise = this.doEnsureSettlementTokenPool().finally(() => {
      this.ensurePoolPromise = null;
    });

    return this.ensurePoolPromise;
  }

  private async doEnsureSettlementTokenPool(): Promise<TokenPoolSnapshot> {
    const { abi } = extractContractBuild(StablecoinArtifact);
    const pools = await this.firefly.getTokenPools();
    const existing = pools?.find((p) => p.name === this.asset.fireflyTokenPool);

    if (existing) {
      const existingAddress =
        (existing.info?.address as string | undefined) ??
        this.asset.tokenContractAddress;

      if (this.asset.isPlatformManaged) {
        await this.ensureContractInterface(abi, existingAddress);
      }

      this.poolSnapshot = {
        poolId: existing.id,
        name: existing.name,
        symbol: existing.symbol,
        decimals: existing.decimals ?? this.asset.decimals,
        contractAddress: existingAddress,
        isPlatformManaged: this.asset.isPlatformManaged,
      };

      this.logger.log(
        `FireFly token pool [${this.poolSnapshot.name}] verified at [${existingAddress ?? 'untracked'}]`,
      );
      return this.poolSnapshot;
    }

    let contractAddress = this.asset.tokenContractAddress;

    if (!contractAddress) {
      if (!this.asset.isPlatformManaged) {
        throw new BffException(
          'CONTRACT_ADDRESS_REQUIRED',
          `tokenContractAddress must be configured when isPlatformManaged is false`,
          500,
        );
      }

      contractAddress = (await this.findExistingDeployedStablecoin()) ?? null;

      if (!contractAddress) {
        const { bytecode } = extractContractBuild(StablecoinArtifact);

        this.logger.log(
          `Deploying Stablecoin.sol (${this.asset.name} / ${this.asset.currency}) to Besu via FireFly...`,
        );

        const deployTx = await this.firefly.deployContract({
          definition: abi,
          contract: bytecode,
          input: [this.asset.name, this.asset.currency],
        });

        contractAddress = await this.waitForDeployedAddress(deployTx.id, 90_000);
        this.logger.log(
          `Stablecoin.sol deployed on Besu at [${contractAddress}]`,
        );
      }
    }

    if (this.asset.isPlatformManaged) {
      await this.ensureContractInterface(abi, contractAddress);
    }

    const created = await this.firefly.createTokenPool({
      name: this.asset.fireflyTokenPool,
      symbol: this.asset.currency,
      type: 'fungible',
      config: {
        address: contractAddress,
        decimals: this.asset.decimals,
      },
    });

    this.poolSnapshot = {
      poolId: created.id,
      name: created.name,
      symbol: created.symbol,
      decimals: created.decimals ?? this.asset.decimals,
      contractAddress,
      isPlatformManaged: this.asset.isPlatformManaged,
    };

    this.logger.log(
      `FireFly token pool [${this.poolSnapshot.name}] bound to [${contractAddress}]`,
    );

    return this.poolSnapshot;
  }

  /**
   * Mints platform-managed stablecoins into a target address (defaults to FireFly org wallet).
   */
  async mintTokens(params: {
    toAddress?: string;
    amountMinor: string;
    idempotencyKey: string;
  }): Promise<{ fireflyTxId: string; txHash: string | null }> {
    this.assertPlatformManaged('mintTokens');
    try {
      const pool = await this.ensureSettlementTokenPool();
      const tx = await this.firefly.mintTokens({
        pool: pool.name,
        amount: params.amountMinor,
        to: params.toAddress,
        idempotencyKey: params.idempotencyKey,
      });

      return {
        fireflyTxId: tx.localId,
        txHash: tx.blockchainEvent ?? null,
      };
    } catch (error) {
      this.logger.error(
        `FireFly mintTokens failed: ${
          error instanceof Error ? error.message : error
        }`,
      );
      throw new BffException('TOKEN_MINT_FAILED', 'Failed to mint tokens', 502);
    }
  }

  /**
   * Burns platform-managed stablecoins from a holder or treasury address.
   */
  async burnTokens(params: {
    fromAddress?: string;
    amountMinor: string;
    idempotencyKey: string;
  }): Promise<{ fireflyTxId: string; txHash: string | null }> {
    this.assertPlatformManaged('burnTokens');
    try {
      const pool = await this.ensureSettlementTokenPool();
      if (!pool.contractAddress) {
        throw new BffException(
          'CONTRACT_ADDRESS_MISSING',
          `Token pool [${pool.name}] has no resolved contract address`,
          503,
        );
      }

      const fromAddress =
        params.fromAddress ?? (await this.resolveOrgWalletAddress());

      const res = await this.firefly.invokeContractAPI(
        PlatformStablecoinInterfaceName,
        'burn',
        {
          location: { address: pool.contractAddress },
          input: {
            from: fromAddress,
            amount: params.amountMinor,
          },
          idempotencyKey: params.idempotencyKey,
        },
      );

      return {
        fireflyTxId: res.id,
        txHash: null,
      };
    } catch (error) {
      if (error instanceof BffException) throw error;
      this.logger.error(
        `FireFly burnTokens failed: ${
          error instanceof Error ? error.message : error
        }`,
      );
      throw new BffException('TOKEN_BURN_FAILED', 'Failed to burn tokens', 502);
    }
  }

  /**
   * Freezes an address on Stablecoin.sol (`freeze(address account)`).
   */
  async freezeAccount(params: {
    targetAddress: string;
    idempotencyKey: string;
  }): Promise<{ txId: string }> {
    this.assertPlatformManaged('freezeAccount');
    const pool = await this.ensureSettlementTokenPool();

    if (!pool.contractAddress) {
      throw new BffException(
        'CONTRACT_ADDRESS_MISSING',
        `Token pool [${pool.name}] has no resolved contract address`,
        503,
      );
    }

    try {
      const res = await this.firefly.invokeContractAPI(
        PlatformStablecoinInterfaceName,
        'freeze',
        {
          location: { address: pool.contractAddress },
          input: { account: params.targetAddress },
          idempotencyKey: params.idempotencyKey,
        },
      );

      return { txId: res.id };
    } catch (error) {
      this.logger.error(
        `FireFly freezeAccount failed for [${params.targetAddress}]: ${
          error instanceof Error ? error.message : error
        }`,
      );
      throw new BffException(
        'ACCOUNT_FREEZE_FAILED',
        'Failed to freeze account',
        502,
      );
    }
  }

  /**
   * Unfreezes a previously frozen address on Stablecoin.sol (`unfreeze(address account)`).
   */
  async unfreezeAccount(params: {
    targetAddress: string;
    idempotencyKey: string;
  }): Promise<{ txId: string }> {
    this.assertPlatformManaged('unfreezeAccount');
    const pool = await this.ensureSettlementTokenPool();

    if (!pool.contractAddress) {
      throw new BffException(
        'CONTRACT_ADDRESS_MISSING',
        `Token pool [${pool.name}] has no resolved contract address`,
        503,
      );
    }

    try {
      const res = await this.firefly.invokeContractAPI(
        PlatformStablecoinInterfaceName,
        'unfreeze',
        {
          location: { address: pool.contractAddress },
          input: { account: params.targetAddress },
          idempotencyKey: params.idempotencyKey,
        },
      );

      return { txId: res.id };
    } catch (error) {
      this.logger.error(
        `FireFly unfreezeAccount failed for [${params.targetAddress}]: ${
          error instanceof Error ? error.message : error
        }`,
      );
      throw new BffException(
        'ACCOUNT_UNFREEZE_FAILED',
        'Failed to unfreeze account',
        502,
      );
    }
  }

  /**
   * Queries `isFrozen(address account)` view function on Stablecoin.sol.
   */
  async isAccountFrozen(targetAddress: string): Promise<boolean> {
    const pool = await this.ensureSettlementTokenPool();
    if (!pool.contractAddress) return false;

    const res = await this.firefly.queryContractAPI(
      PlatformStablecoinInterfaceName,
      'isFrozen',
      {
        location: { address: pool.contractAddress },
        input: { account: targetAddress },
      },
    );

    const output = res as { output?: boolean | string };
    return output?.output === true || output?.output === 'true';
  }

  /**
   * Allocates or derives a deterministic EVM deposit address for a user.
   */
  async provisionUserDepositAddress(userId: string): Promise<DepositAddressResult> {
    try {
      const verifiers = await this.firefly.getVerifiers();
      const orgVerifier = verifiers?.[0];

      const deterministicHex = createHash('sha256')
        .update(`superapp:deposit:${userId}`)
        .digest('hex')
        .slice(0, 40);

      const address = `0x${deterministicHex}`;
      const fireflyIdentity = orgVerifier?.identity ?? `did:firefly:user:${userId}`;

      return { address, fireflyIdentity };
    } catch (error) {
      this.logger.error(
        `FireFly deposit address provisioning failed for user [${userId}]`,
        error instanceof Error ? error.stack : error,
      );
      throw new BffException(
        'CHAIN_PROVISIONING_FAILED',
        'Unable to allocate on-chain deposit address',
        502,
      );
    }
  }

  /**
   * Submits an ERC-20 stablecoin transfer from the platform hot wallet via FireFly.
   */
  async submitTokenTransfer(params: {
    toAddress: string;
    amountMinor: string;
    idempotencyKey: string;
  }): Promise<{ fireflyTxId: string; txHash: string | null }> {
    try {
      const pool = await this.ensureSettlementTokenPool();
      const transfer = await this.firefly.transferTokens({
        pool: pool.name,
        to: params.toAddress,
        amount: params.amountMinor,
        idempotencyKey: params.idempotencyKey,
      });

      return {
        fireflyTxId: transfer.localId,
        txHash: transfer.blockchainEvent ?? null,
      };
    } catch (error) {
      this.logger.error(
        `FireFly token transfer failed: ${
          error instanceof Error ? error.message : error
        }`,
      );
      throw new BffException(
        'WITHDRAWAL_SUBMISSION_FAILED',
        'Failed to submit on-chain withdrawal transaction',
        502,
      );
    }
  }
}

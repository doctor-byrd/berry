import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  DomainFinanceEvents,
  FinanceChainAccount,
  FinanceChainAccountRole,
  FinanceWallet,
  FinanceWalletStatus,
} from '@project/shared-types';
import {
  AccountFreezeRequest,
  AccountFreezeResult,
  DefaultSettlementAsset,
  TokenBurnRequest,
  TokenMintRequest,
  TokenPoolStatusResult,
  TokenSupplyOperationResult,
} from '@project/domain-finance';
import { EventBusService } from '../../core/event-bus.service';
import { BffException } from '../../bff';
import { FireflyClient } from './firefly.client';

@Injectable()
export class FinanceTokenService {
  private readonly logger = new Logger(FinanceTokenService.name);
  private readonly asset = DefaultSettlementAsset;

  constructor(
    private readonly dataSource: DataSource,
    private readonly fireflyClient: FireflyClient,
    private readonly eventBus: EventBusService,
    @InjectRepository(FinanceWallet)
    private readonly walletRepo: Repository<FinanceWallet>,
    @InjectRepository(FinanceChainAccount)
    private readonly chainRepo: Repository<FinanceChainAccount>,
  ) {}

  /**
   * Idempotently ensures the platform settlement token pool & contract are deployed.
   */
  async ensureTokenPool(): Promise<TokenPoolStatusResult> {
    return this.fireflyClient.ensureSettlementTokenPool();
  }

  /**
   * Mints platform-managed stablecoins on-chain via FireFly (defaults to org hot wallet).
   */
  async mintTokens(
    input: TokenMintRequest,
    idempotencyKey: string,
    traceId?: string,
  ): Promise<TokenSupplyOperationResult> {
    this.requireIdempotencyKey(idempotencyKey);
    const amountMinor = this.parsePositiveMinorAmount(input.amountMinor);

    const { fireflyTxId, txHash } = await this.fireflyClient.mintTokens({
      toAddress: input.toAddress,
      amountMinor: amountMinor.toString(),
      idempotencyKey,
    });

    const executedAt = new Date();

    await this.dataSource.transaction(async (manager) => {
      await this.eventBus.enqueue(manager, {
        type: DomainFinanceEvents.TOKEN_MINTED,
        domain: 'finance',
        aggregateId: fireflyTxId,
        traceId,
        payload: {
          currency: this.asset.currency,
          amountMinor: amountMinor.toString(),
          toAddress: input.toAddress ?? null,
          reason: input.reason ?? null,
          fireflyTxId,
          txHash,
        },
      });
    });

    this.logger.log(
      `Minted ${amountMinor} ${this.asset.currency} minor units (to=${
        input.toAddress ?? 'org-hot-wallet'
      }, fireflyTxId=${fireflyTxId})`,
    );

    return {
      operation: 'mint',
      currency: this.asset.currency,
      amountMinor: amountMinor.toString(),
      targetAddress: input.toAddress ?? null,
      fireflyTxId,
      txHash,
      executedAt: executedAt.toISOString(),
    };
  }

  /**
   * Burns platform-managed stablecoins on-chain via FireFly (defaults to org hot wallet).
   */
  async burnTokens(
    input: TokenBurnRequest,
    idempotencyKey: string,
    traceId?: string,
  ): Promise<TokenSupplyOperationResult> {
    this.requireIdempotencyKey(idempotencyKey);
    const amountMinor = this.parsePositiveMinorAmount(input.amountMinor);

    const { fireflyTxId, txHash } = await this.fireflyClient.burnTokens({
      fromAddress: input.fromAddress,
      amountMinor: amountMinor.toString(),
      idempotencyKey,
    });

    const executedAt = new Date();

    await this.dataSource.transaction(async (manager) => {
      await this.eventBus.enqueue(manager, {
        type: DomainFinanceEvents.TOKEN_BURNED,
        domain: 'finance',
        aggregateId: fireflyTxId,
        traceId,
        payload: {
          currency: this.asset.currency,
          amountMinor: amountMinor.toString(),
          fromAddress: input.fromAddress ?? null,
          reason: input.reason ?? null,
          fireflyTxId,
          txHash,
        },
      });
    });

    this.logger.log(
      `Burned ${amountMinor} ${this.asset.currency} minor units (from=${
        input.fromAddress ?? 'org-hot-wallet'
      }, fireflyTxId=${fireflyTxId})`,
    );

    return {
      operation: 'burn',
      currency: this.asset.currency,
      amountMinor: amountMinor.toString(),
      targetAddress: input.fromAddress ?? null,
      fireflyTxId,
      txHash,
      executedAt: executedAt.toISOString(),
    };
  }

  /**
   * Freezes a user wallet in Postgres AND/OR their EVM address on Stablecoin.sol.
   */
  async freezeAccount(
    input: AccountFreezeRequest,
    idempotencyKey: string,
    traceId?: string,
  ): Promise<AccountFreezeResult> {
    return this.applyAccountFreezeState('freeze', input, idempotencyKey, traceId);
  }

  /**
   * Unfreezes a user wallet in Postgres AND/OR their EVM address on Stablecoin.sol.
   */
  async unfreezeAccount(
    input: AccountFreezeRequest,
    idempotencyKey: string,
    traceId?: string,
  ): Promise<AccountFreezeResult> {
    return this.applyAccountFreezeState('unfreeze', input, idempotencyKey, traceId);
  }

  /**
   * Queries live on-chain freeze status on Stablecoin.sol for a userId or address.
   */
  async getOnChainFreezeStatus(params: {
    userId?: string;
    address?: string;
  }): Promise<{ userId: string | null; address: string | null; isFrozen: boolean }> {
    const target = await this.resolveFreezeTarget(params);
    if (!target.address) {
      return { userId: target.userId, address: null, isFrozen: false };
    }

    const isFrozen = await this.fireflyClient.isAccountFrozen(target.address);
    return {
      userId: target.userId,
      address: target.address,
      isFrozen,
    };
  }

  // ==========================================================================
  // PRIVATE HELPERS
  // ==========================================================================

  private async applyAccountFreezeState(
    action: 'freeze' | 'unfreeze',
    input: AccountFreezeRequest,
    idempotencyKey: string,
    traceId?: string,
  ): Promise<AccountFreezeResult> {
    this.requireIdempotencyKey(idempotencyKey);

    if (!input.userId && !input.address) {
      throw new BffException(
        'INVALID_FREEZE_TARGET',
        'Either userId or address must be provided',
        400,
      );
    }

    const target = await this.resolveFreezeTarget(input);

    if (!target.userId && !target.address) {
      throw new BffException(
        'FREEZE_TARGET_NOT_FOUND',
        'Could not resolve a wallet or on-chain address for the requested target',
        404,
      );
    }

    // 1. Execute on-chain freeze/unfreeze first when an EVM address is available
    let fireflyTxId: string | null = null;
    if (target.address) {
      if (action === 'freeze') {
        const res = await this.fireflyClient.freezeAccount({
          targetAddress: target.address,
          idempotencyKey,
        });
        fireflyTxId = res.txId;
      } else {
        const res = await this.fireflyClient.unfreezeAccount({
          targetAddress: target.address,
          idempotencyKey,
        });
        fireflyTxId = res.txId;
      }
    }

    // 2. Update Postgres FinanceWallet status & emit audit event atomically
    const nextWalletStatus =
      action === 'freeze'
        ? FinanceWalletStatus.FROZEN
        : FinanceWalletStatus.ACTIVE;

    let updatedWalletStatus: FinanceWalletStatus | null = null;

    await this.dataSource.transaction(async (manager) => {
      if (target.userId) {
        const wallet = await manager.findOne(FinanceWallet, {
          where: {
            ownerId: target.userId,
            currency: this.asset.currency,
          },
        });

        if (wallet) {
          wallet.status = nextWalletStatus;
          await manager.save(FinanceWallet, wallet);
          updatedWalletStatus = wallet.status;
        }
      }

      const aggregateId = target.userId ?? target.address!;
      await this.eventBus.enqueue(manager, {
        type:
          action === 'freeze'
            ? DomainFinanceEvents.ACCOUNT_FROZEN
            : DomainFinanceEvents.ACCOUNT_UNFROZEN,
        domain: 'finance',
        aggregateId,
        traceId,
        payload: {
          action,
          userId: target.userId,
          address: target.address,
          walletStatus: updatedWalletStatus,
          fireflyTxId,
          reason: input.reason ?? null,
        },
      });
    });

    const updatedAt = new Date();
    this.logger.warn(
      `Account ${action} executed (userId=${target.userId ?? 'none'}, address=${
        target.address ?? 'none'
      }, walletStatus=${updatedWalletStatus ?? 'n/a'}, fireflyTxId=${
        fireflyTxId ?? 'none'
      })`,
    );

    return {
      action,
      userId: target.userId,
      address: target.address,
      walletStatus: updatedWalletStatus,
      onChainFrozen: action === 'freeze' && Boolean(target.address),
      fireflyTxId,
      updatedAt: updatedAt.toISOString(),
    };
  }

  private async resolveFreezeTarget(params: {
    userId?: string;
    address?: string;
  }): Promise<{ userId: string | null; address: string | null }> {
    let userId: string | null = params.userId ?? null;
    let address: string | null = params.address ?? null;

    if (userId && !address) {
      const chainAccount = await this.chainRepo.findOne({
        where: {
          ownerId: userId,
          chain: this.asset.chain,
          role: FinanceChainAccountRole.USER_DEPOSIT,
        },
      });
      address = chainAccount?.address ?? null;
    } else if (address && !userId) {
      const chainAccount = await this.chainRepo
        .createQueryBuilder('ca')
        .where('LOWER(ca.address) = :addr', { addr: address.toLowerCase() })
        .andWhere('ca.chain = :chain', { chain: this.asset.chain })
        .getOne();
      userId = chainAccount?.ownerId ?? null;
    }

    return { userId, address };
  }

  private requireIdempotencyKey(key: string | undefined): void {
    if (!key || !key.trim()) {
      throw new BffException(
        'MISSING_IDEMPOTENCY_KEY',
        'Idempotency-Key header is required',
        400,
      );
    }
  }

  private parsePositiveMinorAmount(raw: string): bigint {
    if (!/^\d+$/.test(raw)) {
      throw new BffException(
        'INVALID_AMOUNT',
        'Amount must be a positive integer string in minor units',
        400,
      );
    }
    const val = BigInt(raw);
    if (val <= 0n) {
      throw new BffException(
        'INVALID_AMOUNT',
        'Amount must be greater than zero',
        400,
      );
    }
    return val;
  }
}

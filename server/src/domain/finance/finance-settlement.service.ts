import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  DomainFinanceEvents,
  FinanceChainAccount,
  FinanceChainAccountRole,
  FinanceDeposit,
  FinanceLedgerRef,
  FinanceOnChainStatus,
  FinanceWallet,
  FinanceWithdrawal,
} from '@project/shared-types';
import { DefaultSettlementAsset } from '@project/domain-finance';
import { BlnkClient } from './blnk.client';
import { EventBusService } from '../../core/event-bus.service';


export interface InboundDepositEvent {
  txHash: string;
  logIndex?: number;
  toAddress: string;
  currency?: string;
  amountMinor: string;
  confirmations?: number;
  requiredConfirmations?: number;
  traceId?: string;
}

export interface OutboundWithdrawalEvent {
  fireflyTxId?: string;
  txHash?: string;
  status: 'confirmed' | 'failed';
  traceId?: string;
}

@Injectable()
export class FinanceSettlementService {
  private readonly logger = new Logger(FinanceSettlementService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly blnkClient: BlnkClient,
    private readonly eventBus: EventBusService,
    @InjectRepository(FinanceChainAccount)
    private readonly chainRepo: Repository<FinanceChainAccount>,
    @InjectRepository(FinanceDeposit)
    private readonly depositRepo: Repository<FinanceDeposit>,
    @InjectRepository(FinanceWallet)
    private readonly walletRepo: Repository<FinanceWallet>,
    @InjectRepository(FinanceWithdrawal)
    private readonly withdrawalRepo: Repository<FinanceWithdrawal>,
  ) {}

  /**
   * Tracks inbound on-chain deposits and credits the user's Blnk wallet
   * once required block confirmations are reached.
   */
  async handleInboundDeposit(event: InboundDepositEvent): Promise<void> {
    const chain = DefaultSettlementAsset.chain;
    const currency = event.currency || DefaultSettlementAsset.currency;
    const logIndex = event.logIndex ?? 0;
    const normalizedAddress = event.toAddress.toLowerCase();

    const chainAccount = await this.chainRepo
      .createQueryBuilder('ca')
      .where('LOWER(ca.address) = :addr', { addr: normalizedAddress })
      .andWhere('ca.chain = :chain', { chain })
      .andWhere('ca.role = :role', { role: FinanceChainAccountRole.USER_DEPOSIT })
      .getOne();

    if (!chainAccount || !chainAccount.ownerId) {
      this.logger.debug(
        `Ignoring transfer to non-user address [${event.toAddress}] (tx=${event.txHash})`,
      );
      return;
    }

    const userId = chainAccount.ownerId;
    const requiredConfirmations = event.requiredConfirmations ?? DefaultSettlementAsset.requiredConfirmations;
    const confirmations = event.confirmations ?? requiredConfirmations;

    let deposit = await this.depositRepo.findOne({
      where: { chain, txHash: event.txHash, logIndex },
    });

    if (deposit?.status === FinanceOnChainStatus.CREDITED) {
      return; // Already settled
    }

    if (!deposit) {
      deposit = this.depositRepo.create({
        userId,
        chain,
        address: chainAccount.address,
        txHash: event.txHash,
        logIndex,
        currency,
        amountMinor: event.amountMinor,
        confirmations,
        requiredConfirmations,
        status:
          confirmations >= requiredConfirmations
            ? FinanceOnChainStatus.CONFIRMING
            : FinanceOnChainStatus.DETECTED,
      });
      deposit = await this.depositRepo.save(deposit);
    } else {
      deposit.confirmations = confirmations;
      if (deposit.status === FinanceOnChainStatus.DETECTED) {
        deposit.status = FinanceOnChainStatus.CONFIRMING;
      }
      deposit = await this.depositRepo.save(deposit);
    }

    if (confirmations < requiredConfirmations) {
      this.logger.log(
        `Deposit [${deposit.id}] confirming (${confirmations}/${requiredConfirmations})`,
      );
      return;
    }

    // Credit user's Blnk wallet once confirmation threshold is met
    const wallet = await this.walletRepo.findOne({
      where: { ownerId: userId, currency },
    });
    if (!wallet) {
      this.logger.error(
        `Cannot credit deposit [${deposit.id}]: no ${currency} wallet for user [${userId}]`,
      );
      return;
    }

    const reference = `dep_${chain}_${event.txHash}_${logIndex}`;
    const blnkTxnId = await this.blnkClient.recordTransaction({
      source: '@World',
      destination: wallet.blnkAccountId,
      amountMinor: BigInt(event.amountMinor),
      currency,
      reference,
      description: `On-chain deposit (${event.txHash})`,
      metaData: {
        deposit_id: deposit.id,
        user_id: userId,
        tx_hash: event.txHash,
      },
    });

    await this.dataSource.transaction(async (manager) => {
      deposit!.status = FinanceOnChainStatus.CREDITED;
      deposit!.blnkTxnId = blnkTxnId;
      await manager.save(FinanceDeposit, deposit!);

      await manager.save(
        FinanceLedgerRef,
        manager.create(FinanceLedgerRef, {
          blnkTxnId,
          domainRefType: 'finance_deposit',
          domainRefId: deposit!.id,
          amountMinor: event.amountMinor,
          currency,
        }),
      );

      await this.eventBus.enqueue(manager, {
        type: DomainFinanceEvents.DEPOSIT_CREDITED,
        domain: 'finance',
        aggregateId: deposit!.id,
        actorId: userId,
        traceId: event.traceId,
        payload: {
          depositId: deposit!.id,
          userId,
          currency,
          amount: event.amountMinor,
          txHash: event.txHash,
        },
      });
    });

    this.logger.log(
      `Credited deposit [${deposit.id}] (${event.amountMinor} ${currency}) to user [${userId}]`,
    );
  }

  /**
   * Finalizes or rolls back an inflight Blnk hold when FireFly reports
   * outbound withdrawal confirmation or failure.
   */
  async handleOutboundWithdrawal(
    event: OutboundWithdrawalEvent,
  ): Promise<void> {
    const withdrawal = event.fireflyTxId
      ? await this.withdrawalRepo.findOne({
          where: { fireflyTxId: event.fireflyTxId },
        })
      : event.txHash
        ? await this.withdrawalRepo.findOne({
            where: { txHash: event.txHash },
          })
        : null;

    if (!withdrawal) {
      this.logger.warn(
        `No matching withdrawal found for FireFly callback (fireflyTxId=${event.fireflyTxId}, txHash=${event.txHash})`,
      );
      return;
    }

    if (
      withdrawal.status === FinanceOnChainStatus.CONFIRMED ||
      withdrawal.status === FinanceOnChainStatus.FAILED
    ) {
      return; // Already finalized
    }

    if (event.status === 'confirmed') {
      if (withdrawal.blnkHoldTxnId) {
        await this.blnkClient.updateInflightTransaction(
          withdrawal.blnkHoldTxnId,
          'commit',
        );
      }

      await this.dataSource.transaction(async (manager) => {
        withdrawal.status = FinanceOnChainStatus.CONFIRMED;
        if (event.txHash) withdrawal.txHash = event.txHash;
        await manager.save(FinanceWithdrawal, withdrawal);

        await this.eventBus.enqueue(manager, {
          type: DomainFinanceEvents.WITHDRAWAL_CONFIRMED,
          domain: 'finance',
          aggregateId: withdrawal.id,
          actorId: withdrawal.userId,
          traceId: event.traceId,
          payload: {
            withdrawalId: withdrawal.id,
            userId: withdrawal.userId,
            currency: withdrawal.currency,
            amount: withdrawal.amountMinor,
            txHash: withdrawal.txHash ?? null,
          },
        });
      });

      this.logger.log(`Withdrawal [${withdrawal.id}] confirmed on-chain.`);
    } else {
      if (withdrawal.blnkHoldTxnId) {
        await this.blnkClient.updateInflightTransaction(
          withdrawal.blnkHoldTxnId,
          'void',
        );
      }

      await this.dataSource.transaction(async (manager) => {
        withdrawal.status = FinanceOnChainStatus.FAILED;
        await manager.save(FinanceWithdrawal, withdrawal);

        await this.eventBus.enqueue(manager, {
          type: DomainFinanceEvents.WITHDRAWAL_FAILED,
          domain: 'finance',
          aggregateId: withdrawal.id,
          actorId: withdrawal.userId,
          traceId: event.traceId,
          payload: {
            withdrawalId: withdrawal.id,
            userId: withdrawal.userId,
            currency: withdrawal.currency,
            amount: withdrawal.amountMinor,
          },
        });
      });

      this.logger.warn(
        `Withdrawal [${withdrawal.id}] failed on-chain; Blnk inflight hold voided.`,
      );
    }
  }
}

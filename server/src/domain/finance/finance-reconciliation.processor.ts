import { Processor, WorkerHost, InjectQueue } from '@nestjs/bullmq';
import { Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Job, Queue } from 'bullmq';
import {
  DomainFinanceEvents,
  FinanceDeposit,
  FinanceJobActions,
  FinanceOnChainStatus,
  FinanceReconciliationRun,
  FinanceWallet,
  FinanceWalletStatus,
  FinanceWithdrawal,
} from '@project/shared-types';
import { DefaultSettlementAsset } from '@project/domain-finance';
import { BlnkClient } from './blnk.client';
import { EventBusService } from '../../core/event-bus.service';
import { NotificationGateway } from '../../core/notification.gateway';


@Processor(FinanceJobActions.RECONCILE_LEDGER)
export class FinanceReconciliationProcessor
  extends WorkerHost
  implements OnModuleInit
{
  private readonly logger = new Logger(FinanceReconciliationProcessor.name);

  constructor(
    private readonly blnkClient: BlnkClient,
    private readonly eventBus: EventBusService,
    private readonly notificationGateway: NotificationGateway,
    @InjectRepository(FinanceWallet)
    private readonly walletRepo: Repository<FinanceWallet>,
    @InjectRepository(FinanceDeposit)
    private readonly depositRepo: Repository<FinanceDeposit>,
    @InjectRepository(FinanceWithdrawal)
    private readonly withdrawalRepo: Repository<FinanceWithdrawal>,
    @InjectRepository(FinanceReconciliationRun)
    private readonly reconRepo: Repository<FinanceReconciliationRun>,
    @InjectQueue(FinanceJobActions.RECONCILE_LEDGER)
    private readonly reconQueue: Queue,
  ) {
    super();
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.reconQueue.upsertJobScheduler(
        'hourly-finance-reconciliation',
        {
          pattern: '15 * * * *', // Every hour at :15
        },
        {
          name: 'reconcile-ledger',
          data: {},
          opts: {
            removeOnComplete: 100,
            removeOnFail: 200,
          },
        },
      );
      this.logger.log(
        'Verified hourly repeatable schedule for RECONCILE_LEDGER (:15 past each hour).',
      );
    } catch (error) {
      this.logger.error(
        'Failed to register RECONCILE_LEDGER job scheduler',
        error instanceof Error ? error.stack : error,
      );
    }
  }

  async process(job: Job): Promise<void> {
    const chain = DefaultSettlementAsset.chain;
    const currency = DefaultSettlementAsset.currency;

    this.logger.log(
      `Running Blnk <-> Chain reconciliation [job=${job.id}, chain=${chain}, currency=${currency}]`,
    );

    // 1. Aggregate total liabilities across all active Blnk wallets
    const wallets = await this.walletRepo.find({
      where: {
        currency,
        status: In([FinanceWalletStatus.ACTIVE, FinanceWalletStatus.FROZEN]),
      },
    });

    let blnkTotalMinor = 0n;
    for (const wallet of wallets) {
      const snap = await this.blnkClient.getBalance(wallet.blnkAccountId);
      blnkTotalMinor += snap.balanceMinor;
    }

    // 2. Aggregate net settled on-chain backing (credited deposits - confirmed withdrawals)
    const depositSumRow = await this.depositRepo
      .createQueryBuilder('d')
      .select('COALESCE(SUM(d.amount_minor), 0)', 'total')
      .where('d.chain = :chain', { chain })
      .andWhere('d.currency = :currency', { currency })
      .andWhere('d.status = :status', { status: FinanceOnChainStatus.CREDITED })
      .getRawOne<{ total: string }>();

    const withdrawalSumRow = await this.withdrawalRepo
      .createQueryBuilder('w')
      .select('COALESCE(SUM(w.amount_minor), 0)', 'total')
      .where('w.chain = :chain', { chain })
      .andWhere('w.currency = :currency', { currency })
      .andWhere('w.status = :status', {
        status: FinanceOnChainStatus.CONFIRMED,
      })
      .getRawOne<{ total: string }>();

    const creditedDepositsMinor = BigInt(depositSumRow?.total ?? '0');
    const confirmedWithdrawalsMinor = BigInt(withdrawalSumRow?.total ?? '0');
    const chainTotalMinor = creditedDepositsMinor - confirmedWithdrawalsMinor;

    const deltaMinor = blnkTotalMinor - chainTotalMinor;
    const isMatched = deltaMinor === 0n;

    // 3. Persist immutable reconciliation audit record
    const run = this.reconRepo.create({
      chain,
      currency,
      blockHeight: String(Math.floor(Date.now() / 1000)),
      blnkTotalMinor: blnkTotalMinor.toString(),
      chainTotalMinor: chainTotalMinor.toString(),
      deltaMinor: deltaMinor.toString(),
      status: isMatched ? 'matched' : 'mismatch',
    });
    const savedRun = await this.reconRepo.save(run);

    if (!isMatched) {
      this.logger.error(
        `CRITICAL RECONCILIATION MISMATCH [run=${savedRun.id}]: blnk=${blnkTotalMinor} vs chain=${chainTotalMinor} (delta=${deltaMinor})`,
      );

      await this.eventBus.enqueueStandalone({
        type: DomainFinanceEvents.RECONCILIATION_MISMATCH,
        domain: 'finance',
        aggregateId: savedRun.id,
        payload: {
          runId: savedRun.id,
          chain,
          currency,
          blnkTotalMinor: blnkTotalMinor.toString(),
          chainTotalMinor: chainTotalMinor.toString(),
          deltaMinor: deltaMinor.toString(),
        },
      });

      this.notificationGateway.broadcastToRoles(
        'role:admin',
        DomainFinanceEvents.RECONCILIATION_ALERT,
        {
          runId: savedRun.id,
          chain,
          currency,
          deltaMinor: deltaMinor.toString(),
          detectedAt: savedRun.createdAt,
        },
      );
    } else {
      this.logger.log(
        `Reconciliation matched [run=${savedRun.id}]: ${blnkTotalMinor} ${currency} minor units across ${wallets.length} wallets.`,
      );
    }
  }
}

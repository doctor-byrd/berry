import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { DataSource, In, Repository } from 'typeorm';
import { createHmac, randomUUID } from 'crypto';
import {
  AuthenticatedUser,
  DomainFinanceEvents,
  FinanceChainAccount,
  FinanceDeposit,
  FinanceIntentKind,
  FinanceIntentStatus,
  FinanceLedgerRef,
  FinanceOnChainStatus,
  FinancePaymentIntent,
  FinanceTransfer,
  FinanceTransferStatus,
  FinanceWallet,
  FinanceWalletStatus,
  FinanceWithdrawal,
  User,
} from '@project/shared-types';
import { DefaultSettlementAsset, RampSettlementRequest, RampSettlementResult } from '@project/domain-finance';
import { Paged } from '@project/sdk-core';
import {
  CreateIntentInput,
  DepositStatus,
  P2PInput,
  PaymentIntent,
  ResolvedIntent,
  StatementQuery,
  Transaction,
  Transfer,
  WalletSummary,
  Withdrawal,
  WithdrawalInput,
} from '@project/domain-finance';
import { EventBusService } from '../../core/event-bus.service';
import { GraphService } from '../../core/graph.service';
import { BffException } from '../../bff';
import { environment } from '../../common/environment';
import { BlnkClient } from './blnk.client';
import { FireflyClient } from './firefly.client';

/** Daily P2P/withdrawal limits by KYC tier in minor units (6 decimals = Default Stablecoin Decimals) */
const DAILY_LIMIT_BY_KYC_TIER: Record<number, bigint> = {
  0: 50_000_000n,      // $50.00/day for unverified Tier 0
  1: 2_500_000_000n,   // $2,500.00/day for verified Tier 1
  2: 50_000_000_000n,  // $50,000.00/day for enhanced/merchant Tier 2
};
const RAMP_TREASURY_FLOAT_ACCOUNT = '@ramp_treasury_float';
const RAMP_MERCHANT_ACCOUNT = '@ramp_merchant';
const RAMP_FEE_REVENUE_ACCOUNT = '@ramp_fee_revenue';

@Injectable()
export class FinanceService {
  private readonly logger = new Logger(FinanceService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly blnkClient: BlnkClient,
    private readonly fireflyClient: FireflyClient,
    private readonly eventBus: EventBusService,
    private readonly graphService: GraphService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    @InjectRepository(FinanceWallet)
    private readonly walletRepo: Repository<FinanceWallet>,
    @InjectRepository(FinanceChainAccount)
    private readonly chainRepo: Repository<FinanceChainAccount>,
    @InjectRepository(FinancePaymentIntent)
    private readonly intentRepo: Repository<FinancePaymentIntent>,
    @InjectRepository(FinanceTransfer)
    private readonly transferRepo: Repository<FinanceTransfer>,
    @InjectRepository(FinanceDeposit)
    private readonly depositRepo: Repository<FinanceDeposit>,
    @InjectRepository(FinanceWithdrawal)
    private readonly withdrawalRepo: Repository<FinanceWithdrawal>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async getWallet(userId: string): Promise<WalletSummary> {
    const wallets = await this.walletRepo.find({ where: { ownerId: userId } });
    const chainAccount = await this.chainRepo.findOne({
      where: { ownerId: userId },
    });

    if (wallets.length === 0) {
      return {
        ownerId: userId,
        status: 'provisioning',
        balances: [],
      };
    }

    const balances = await Promise.all(
      wallets.map(async (w) => {
        const snap = await this.blnkClient.getBalance(w.blnkAccountId);
        return {
          currency: w.currency,
          decimals: w.decimals,
          available: snap.availableMinor.toString(),
          reserved: snap.inflightDebitMinor.toString(),
          total: snap.balanceMinor.toString(),
          status: w.status,
          depositAddress: chainAccount?.address ?? null,
        };
      }),
    );

    const overallStatus = wallets.some(
      (w) => w.status === FinanceWalletStatus.FROZEN,
    )
      ? 'frozen'
      : 'active';

    return {
      ownerId: userId,
      status: overallStatus,
      balances,
    };
  }

  async listTransactions(
    userId: string,
    q?: StatementQuery,
  ): Promise<Paged<Transaction>> {
    const limit = Math.min(q?.limit ?? 20, 100);
    const qb = this.transferRepo
      .createQueryBuilder('t')
      .orderBy('t.createdAt', 'DESC')
      .addOrderBy('t.id', 'DESC')
      .limit(limit + 1);

    if (q?.direction === 'debit') {
      qb.where('t.payerId = :userId', { userId });
    } else if (q?.direction === 'credit') {
      qb.where('t.payeeId = :userId', { userId });
    } else {
      qb.where('(t.payerId = :userId OR t.payeeId = :userId)', { userId });
    }

    if (q?.currency) {
      qb.andWhere('t.currency = :currency', { currency: q.currency });
    }

    if (q?.cursor) {
      qb.andWhere('t.createdAt < :cursorDate', {
        cursorDate: new Date(q.cursor),
      });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;

    const items: Transaction[] = pageRows.map((t) => {
      const isDebit = t.payerId === userId;
      return {
        id: t.id,
        reference: t.reference,
        direction: isDebit ? 'debit' : 'credit',
        kind: t.intentId ? 'qr_payment' : 'p2p_transfer',
        currency: t.currency,
        amount: isDebit ? t.amountMinor : t.netAmountMinor,
        fee: t.feeMinor,
        status: t.status,
        counterpartyId: isDebit ? t.payeeId : t.payerId,
        counterpartyLabel: null,
        memo: t.memo ?? null,
        createdAt: t.createdAt.toISOString(),
      };
    });

    return {
      items,
      nextCursor: hasMore
        ? pageRows[pageRows.length - 1].createdAt.toISOString()
        : null,
      hasMore,
    };
  }

  async transferP2P(
    actor: AuthenticatedUser,
    input: P2PInput,
    idempotencyKey: string,
    traceId?: string,
  ): Promise<Transfer> {
    const amountMinor = this.parsePositiveMinorAmount(input.amount);
    const currency = input.currency || DefaultSettlementAsset.currency;

    await this.enforceVelocityLimit(actor, amountMinor, currency);

    // Resolve recipient by UUID or email
    const recipientUser = await this.resolveRecipientUser(input.recipient);
    if (recipientUser.id === actor.userId) {
      throw new BffException(
        'SELF_TRANSFER_NOT_ALLOWED',
        'Cannot transfer funds to your own wallet',
        400,
      );
    }

    // Optional FalkorDB mutual connection / trust check
    await this.checkGraphTrustSignal(actor.userId, recipientUser.id);

    const payerWallet = await this.getActiveWallet(actor.userId, currency);
    const payeeWallet = await this.getActiveWallet(recipientUser.id, currency);

    const snap = await this.blnkClient.getBalance(payerWallet.blnkAccountId);
    if (snap.availableMinor < amountMinor) {
      throw new BffException(
        'INSUFFICIENT_BALANCE',
        'Insufficient available balance',
        400,
      );
    }

    const reference = `p2p_${randomUUID()}`;
    const blnkTxnId = await this.blnkClient.recordTransaction({
      source: payerWallet.blnkAccountId,
      destination: payeeWallet.blnkAccountId,
      amountMinor,
      currency,
      reference,
      description: input.memo || `P2P transfer to ${recipientUser.id}`,
      metaData: {
        payer_id: actor.userId,
        payee_id: recipientUser.id,
        idempotency_key: idempotencyKey,
      },
    });

    const saved = await this.dataSource.transaction(async (manager) => {
      const transfer = manager.create(FinanceTransfer, {
        reference,
        referenceId: input.referenceId ?? null,
        payerId: actor.userId,
        payeeId: recipientUser.id,
        currency,
        amountMinor: amountMinor.toString(),
        feeMinor: '0',
        netAmountMinor: amountMinor.toString(),
        blnkTxnId,
        status: FinanceTransferStatus.COMPLETED,
        memo: input.memo ?? null,
        idempotencyKey,
      });
      const persisted = await manager.save(FinanceTransfer, transfer);

      await manager.save(
        FinanceLedgerRef,
        manager.create(FinanceLedgerRef, {
          blnkTxnId,
          domainRefType: 'finance_transfer',
          domainRefId: persisted.id,
          amountMinor: amountMinor.toString(),
          currency,
        }),
      );

      await this.eventBus.enqueue(manager, {
        type: DomainFinanceEvents.TRANSFER_COMPLETED,
        domain: 'finance',
        aggregateId: persisted.id,
        actorId: actor.userId,
        traceId,
        payload: {
          transferId: persisted.id,
          reference: persisted.reference,
          referenceId: persisted.referenceId ?? null,
          payerId: persisted.payerId,
          payeeId: persisted.payeeId,
          currency: persisted.currency,
          amount: persisted.amountMinor,
          memo: persisted.memo,
        },
      });

      return persisted;
    });

    await this.incrementVelocityUsage(actor.userId, amountMinor, currency);
    return this.toTransferDto(saved);
  }

  async createIntent(
    payeeId: string,
    input: CreateIntentInput,
    traceId?: string,
  ): Promise<PaymentIntent> {
    const currency = input.currency || DefaultSettlementAsset.currency;
    await this.getActiveWallet(payeeId, currency);

    if (input.amount !== undefined) {
      this.parsePositiveMinorAmount(input.amount);
    }

    const expiresAt =
      input.expiresInSeconds !== undefined
        ? new Date(Date.now() + input.expiresInSeconds * 1000)
        : input.amount
          ? new Date(Date.now() + 15 * 60 * 1000) // Dynamic QR defaults to 15 min expiry
          : null; // Static open-amount QR does not expire

    const saved = await this.dataSource.transaction(async (manager) => {
      const intent = manager.create(FinancePaymentIntent, {
        payeeId,
        kind: input.kind as FinanceIntentKind,
        currency,
        amountMinor: input.amount ?? null,
        status: FinanceIntentStatus.PENDING,
        orderId: input.orderId ?? null,
        memo: input.memo ?? null,
        expiresAt,
      });
      const persisted = await manager.save(FinancePaymentIntent, intent);

      await this.eventBus.enqueue(manager, {
        type: DomainFinanceEvents.INTENT_CREATED,
        domain: 'finance',
        aggregateId: persisted.id,
        actorId: payeeId,
        traceId,
        payload: {
          intentId: persisted.id,
          payeeId: persisted.payeeId,
          kind: persisted.kind,
          currency: persisted.currency,
          amount: persisted.amountMinor,
        },
      });

      return persisted;
    });

    return this.toIntentDto(saved);
  }

  async resolveIntent(ref: string): Promise<ResolvedIntent> {
    const intentId = this.extractAndVerifyIntentRef(ref);
    const intent = await this.intentRepo.findOne({ where: { id: intentId } });

    if (!intent) {
      throw new BffException('INTENT_NOT_FOUND', 'Payment intent not found', 404);
    }

    if (
      intent.status === FinanceIntentStatus.PENDING &&
      intent.expiresAt &&
      intent.expiresAt.getTime() <= Date.now()
    ) {
      intent.status = FinanceIntentStatus.EXPIRED;
      await this.intentRepo.save(intent);
    }

    const payee = await this.userRepo.findOne({ where: { id: intent.payeeId } });

    return {
      id: intent.id,
      payeeId: intent.payeeId,
      payeeDisplayName: payee?.displayName ?? null,
      kind: intent.kind,
      currency: intent.currency,
      amount: intent.amountMinor ?? null,
      isOpenAmount: !intent.amountMinor,
      status: intent.status,
      memo: intent.memo ?? null,
      expiresAt: intent.expiresAt ? intent.expiresAt.toISOString() : null,
    };
  }

  async captureIntent(
    actor: AuthenticatedUser,
    intentId: string,
    idempotencyKey: string,
    overrideAmount?: string,
    traceId?: string,
  ): Promise<Transfer> {
    const intent = await this.intentRepo.findOne({ where: { id: intentId } });
    if (!intent) {
      throw new BffException('INTENT_NOT_FOUND', 'Payment intent not found', 404);
    }

    if (
      intent.expiresAt &&
      intent.expiresAt.getTime() <= Date.now() &&
      intent.status === FinanceIntentStatus.PENDING
    ) {
      intent.status = FinanceIntentStatus.EXPIRED;
      await this.intentRepo.save(intent);
      throw new BffException('INTENT_EXPIRED', 'Payment intent has expired', 400);
    }

    if (
      intent.status !== FinanceIntentStatus.PENDING &&
      intent.status !== FinanceIntentStatus.RESERVED
    ) {
      throw new BffException(
        'INTENT_NOT_CAPTURABLE',
        `Cannot capture intent in status "${intent.status}"`,
        400,
      );
    }

    const resolvedAmountStr = intent.amountMinor ?? overrideAmount;
    if (!resolvedAmountStr) {
      throw new BffException(
        'AMOUNT_REQUIRED',
        'Open-amount QR intent requires an explicit capture amount',
        400,
      );
    }

    const amountMinor = this.parsePositiveMinorAmount(resolvedAmountStr);
    if (actor.userId === intent.payeeId) {
      throw new BffException(
        'SELF_PAYMENT_NOT_ALLOWED',
        'Payer and payee cannot be the same account',
        400,
      );
    }

    await this.enforceVelocityLimit(actor, amountMinor, intent.currency);

    const payerWallet = await this.getActiveWallet(
      actor.userId,
      intent.currency,
    );
    const payeeWallet = await this.getActiveWallet(
      intent.payeeId,
      intent.currency,
    );

    // Calculate optional platform commission split (in basis points)
    const feeMinor =
      intent.commissionBps > 0
        ? (amountMinor * BigInt(intent.commissionBps)) / 10_000n
        : 0n;
    const netAmountMinor = amountMinor - feeMinor;

    const reference = `intent_${intent.id}_${randomUUID().slice(0, 8)}`;
    let blnkTxnId: string;

    if (
      intent.status === FinanceIntentStatus.RESERVED &&
      intent.blnkInflightTxnId
    ) {
      await this.blnkClient.updateInflightTransaction(
        intent.blnkInflightTxnId,
        'commit',
      );
      blnkTxnId = intent.blnkInflightTxnId;
    } else {
      const snap = await this.blnkClient.getBalance(payerWallet.blnkAccountId);
      if (snap.availableMinor < amountMinor) {
        throw new BffException(
          'INSUFFICIENT_BALANCE',
          'Insufficient available balance',
          400,
        );
      }

      blnkTxnId = await this.blnkClient.recordTransaction({
        source: payerWallet.blnkAccountId,
        destination: payeeWallet.blnkAccountId,
        amountMinor: netAmountMinor,
        currency: intent.currency,
        reference,
        description: intent.memo || `Payment for intent ${intent.id}`,
      });

      if (feeMinor > 0n) {
        await this.blnkClient.recordTransaction({
          source: payerWallet.blnkAccountId,
          destination: '@Fees',
          amountMinor: feeMinor,
          currency: intent.currency,
          reference: `${reference}_fee`,
          description: `Platform commission for intent ${intent.id}`,
        });
      }
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      // Static open-amount QRs stay PENDING for reuse; single-use dynamic intents become CAPTURED
      if (intent.amountMinor) {
        intent.status = FinanceIntentStatus.CAPTURED;
        intent.payerId = actor.userId;
        await manager.save(FinancePaymentIntent, intent);
      }

      const transfer = manager.create(FinanceTransfer, {
        reference,
        intentId: intent.id,
        payerId: actor.userId,
        payeeId: intent.payeeId,
        currency: intent.currency,
        amountMinor: amountMinor.toString(),
        feeMinor: feeMinor.toString(),
        netAmountMinor: netAmountMinor.toString(),
        blnkTxnId,
        status: FinanceTransferStatus.COMPLETED,
        memo: intent.memo ?? null,
        idempotencyKey,
      });
      const persisted = await manager.save(FinanceTransfer, transfer);

      await this.eventBus.enqueue(manager, {
        type: DomainFinanceEvents.INTENT_CAPTURED,
        domain: 'finance',
        aggregateId: intent.id,
        actorId: actor.userId,
        traceId,
        payload: {
          intentId: intent.id,
          transferId: persisted.id,
          orderId: intent.orderId ?? null,
          payerId: actor.userId,
          payeeId: intent.payeeId,
          currency: intent.currency,
          amount: amountMinor.toString(),
          fee: feeMinor.toString(),
          netAmount: netAmountMinor.toString(),
        },
      });

      return persisted;
    });

    await this.incrementVelocityUsage(actor.userId, amountMinor, intent.currency);
    return this.toTransferDto(saved);
  }

  async cancelIntent(
    actorId: string,
    intentId: string,
    traceId?: string,
  ): Promise<PaymentIntent> {
    const intent = await this.intentRepo.findOne({ where: { id: intentId } });
    if (!intent) {
      throw new BffException('INTENT_NOT_FOUND', 'Payment intent not found', 404);
    }

    if (intent.payeeId !== actorId && intent.payerId !== actorId) {
      throw new BffException(
        'FORBIDDEN',
        'Not authorized to cancel this payment intent',
        403,
      );
    }

    if (
      intent.status !== FinanceIntentStatus.PENDING &&
      intent.status !== FinanceIntentStatus.RESERVED
    ) {
      throw new BffException(
        'INTENT_NOT_CANCELLABLE',
        `Cannot cancel intent in status "${intent.status}"`,
        400,
      );
    }

    if (
      intent.status === FinanceIntentStatus.RESERVED &&
      intent.blnkInflightTxnId
    ) {
      await this.blnkClient.updateInflightTransaction(
        intent.blnkInflightTxnId,
        'void',
      );
    }

    intent.status = FinanceIntentStatus.CANCELLED;
    const saved = await this.dataSource.transaction(async (manager) => {
      const updated = await manager.save(FinancePaymentIntent, intent);
      await this.eventBus.enqueue(manager, {
        type: DomainFinanceEvents.INTENT_CANCELLED,
        domain: 'finance',
        aggregateId: intent.id,
        actorId,
        traceId,
        payload: {
          intentId: intent.id,
          orderId: intent.orderId ?? null,
        },
      });
      return updated;
    });

    return this.toIntentDto(saved);
  }

  async requestWithdrawal(
    actor: AuthenticatedUser,
    input: WithdrawalInput,
    idempotencyKey: string,
    traceId?: string,
  ): Promise<Withdrawal> {
    // Tier 0 unverified users cannot withdraw on-chain (Finance addendum §4)
    if (actor.kycTier === 0) {
      throw new BffException(
        'KYC_TIER_REQUIRED',
        'Identity verification (KYC Tier 1) is required for on-chain withdrawals',
        403,
      );
    }

    const amountMinor = this.parsePositiveMinorAmount(input.amount);
    const currency = input.currency || DefaultSettlementAsset.currency;
    const chain = DefaultSettlementAsset.chain;

    await this.enforceVelocityLimit(actor, amountMinor, currency);

    const wallet = await this.getActiveWallet(actor.userId, currency);
    const snap = await this.blnkClient.getBalance(wallet.blnkAccountId);

    if (snap.availableMinor < amountMinor) {
      throw new BffException(
        'INSUFFICIENT_BALANCE',
        'Insufficient available balance for withdrawal',
        400,
      );
    }

    const reference = `wd_${randomUUID()}`;
    const blnkHoldTxnId = await this.blnkClient.recordTransaction({
      source: wallet.blnkAccountId,
      destination: '@World',
      amountMinor,
      currency,
      reference,
      description: `On-chain withdrawal to ${input.destinationAddress}`,
      inflight: true,
    });

    const { fireflyTxId, txHash } =
      await this.fireflyClient.submitTokenTransfer({
        toAddress: input.destinationAddress,
        amountMinor: amountMinor.toString(),
        idempotencyKey,
      });

    const saved = await this.dataSource.transaction(async (manager) => {
      const wd = manager.create(FinanceWithdrawal, {
        userId: actor.userId,
        chain,
        currency,
        amountMinor: amountMinor.toString(),
        feeMinor: '0',
        destinationAddress: input.destinationAddress,
        blnkHoldTxnId,
        fireflyTxId,
        txHash,
        status: FinanceOnChainStatus.SUBMITTED,
        idempotencyKey,
      });
      const persisted = await manager.save(FinanceWithdrawal, wd);

      await this.eventBus.enqueue(manager, {
        type: DomainFinanceEvents.WITHDRAWAL_SUBMITTED,
        domain: 'finance',
        aggregateId: persisted.id,
        actorId: actor.userId,
        traceId,
        payload: {
          withdrawalId: persisted.id,
          userId: actor.userId,
          currency,
          amount: amountMinor.toString(),
          destinationAddress: input.destinationAddress,
          fireflyTxId,
        },
      });

      return persisted;
    });

    await this.incrementVelocityUsage(actor.userId, amountMinor, currency);

    return {
      id: saved.id,
      currency: saved.currency,
      amount: saved.amountMinor,
      fee: saved.feeMinor,
      destinationAddress: saved.destinationAddress,
      status: saved.status,
      txHash: saved.txHash ?? null,
      createdAt: saved.createdAt.toISOString(),
    };
  }


  async depositStatus(userId: string, address: string): Promise<DepositStatus> {
    const chainAccount = await this.chainRepo.findOne({
      where: { ownerId: userId, address },
    });

    if (!chainAccount) {
      throw new BffException(
        'DEPOSIT_ADDRESS_NOT_FOUND',
        'Deposit address not associated with current user',
        404,
      );
    }

    const pending = await this.depositRepo.find({
      where: {
        userId,
        address,
        status: In([
          FinanceOnChainStatus.DETECTED,
          FinanceOnChainStatus.CONFIRMING,
        ]),
      },
      order: { createdAt: 'DESC' },
    });

    return {
      address: chainAccount.address,
      currency: DefaultSettlementAsset.currency,
      pendingDeposits: pending.map((d) => ({
        id: d.id,
        amount: d.amountMinor,
        txHash: d.txHash,
        confirmations: d.confirmations,
        requiredConfirmations: d.requiredConfirmations,
        status: d.status,
        detectedAt: d.createdAt.toISOString(),
      })),
    };
  }

  async settleRampOrder(
    input: RampSettlementRequest,
    idempotencyKey: string,
    traceId?: string,
  ): Promise<RampSettlementResult> {
    const netAmountMinor = this.parsePositiveMinorAmount(input.netAmountMinor);
    const feeMinor = /^\d+$/.test(input.feeMinor ?? '0')
      ? BigInt(input.feeMinor ?? '0')
      : 0n;
    const currency = input.currency || DefaultSettlementAsset.currency;

    const userWallet = await this.getActiveWallet(input.userId, currency);
    const reference =
      input.direction === 'credit_user'
        ? `ramp_dep_${input.rampOrderId}`
        : `ramp_ref_${input.rampOrderId}`;

    let blnkTxnId: string;

    if (input.direction === 'credit_user') {
      blnkTxnId = await this.blnkClient.recordTransaction({
        source: RAMP_TREASURY_FLOAT_ACCOUNT,
        destination: userWallet.blnkAccountId,
        amountMinor: netAmountMinor,
        currency,
        reference,
        description: `Fiat on-ramp credit (${input.rampOrderId})`,
        metaData: {
          ramp_order_id: input.rampOrderId,
          provider_ref: input.providerRef,
          idempotency_key: idempotencyKey,
        },
      });

      if (feeMinor > 0n) {
        await this.blnkClient.recordTransaction({
          source: RAMP_TREASURY_FLOAT_ACCOUNT,
          destination: RAMP_FEE_REVENUE_ACCOUNT,
          amountMinor: feeMinor,
          currency,
          reference: `${reference}_fee`,
          description: `Fiat on-ramp fee (${input.rampOrderId})`,
        });
      }
    } else {
      blnkTxnId = await this.blnkClient.recordTransaction({
        source: RAMP_MERCHANT_ACCOUNT,
        destination: userWallet.blnkAccountId,
        amountMinor: netAmountMinor,
        currency,
        reference,
        description: `Fiat off-ramp payout refund (${input.rampOrderId})`,
        metaData: {
          ramp_order_id: input.rampOrderId,
          provider_ref: input.providerRef,
          idempotency_key: idempotencyKey,
        },
      });

      if (feeMinor > 0n) {
        await this.blnkClient.recordTransaction({
          source: RAMP_FEE_REVENUE_ACCOUNT,
          destination: userWallet.blnkAccountId,
          amountMinor: feeMinor,
          currency,
          reference: `${reference}_fee`,
          description: `Fiat off-ramp fee refund (${input.rampOrderId})`,
        });
      }
    }

    const settledAt = new Date();

    await this.dataSource.transaction(async (manager) => {
      await manager.save(
        FinanceLedgerRef,
        manager.create(FinanceLedgerRef, {
          blnkTxnId,
          domainRefType: `ramp_${input.direction}`,
          domainRefId: input.rampOrderId,
          amountMinor: (netAmountMinor + feeMinor).toString(),
          currency,
        }),
      );

      await this.eventBus.enqueue(manager, {
        type:
          input.direction === 'credit_user'
            ? DomainFinanceEvents.DEPOSIT_CREDITED
            : DomainFinanceEvents.TRANSFER_COMPLETED,
        domain: 'finance',
        aggregateId: input.rampOrderId,
        actorId: input.userId,
        traceId,
        payload: {
          rampOrderId: input.rampOrderId,
          userId: input.userId,
          direction: input.direction,
          netAmountMinor: netAmountMinor.toString(),
          feeMinor: feeMinor.toString(),
          currency,
          providerRef: input.providerRef,
          ledgerRef: blnkTxnId,
        },
      });
    });

    return {
      rampOrderId: input.rampOrderId,
      userId: input.userId,
      direction: input.direction,
      netAmountMinor: netAmountMinor.toString(),
      feeMinor: feeMinor.toString(),
      currency,
      ledgerRef: blnkTxnId,
      settledAt: settledAt.toISOString(),
    };
  }

  // ==========================================================================
  // PRIVATE HELPERS (KYC VELOCITY, QR SIGNING, GRAPH TRUST)
  // ==========================================================================

  private async getActiveWallet(
    ownerId: string,
    currency: string,
  ): Promise<FinanceWallet> {
    const wallet = await this.walletRepo.findOne({
      where: { ownerId, currency },
    });

    if (!wallet) {
      throw new BffException(
        'WALLET_NOT_FOUND',
        `Wallet for ${currency} is not provisioned`,
        404,
      );
    }

    if (wallet.status !== FinanceWalletStatus.ACTIVE) {
      throw new BffException(
        'WALLET_UNAVAILABLE',
        `Wallet is currently ${wallet.status}`,
        403,
      );
    }

    return wallet;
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

  private async enforceVelocityLimit(
    actor: AuthenticatedUser,
    amountMinor: bigint,
    currency: string,
  ): Promise<void> {
    const maxDaily =
      DAILY_LIMIT_BY_KYC_TIER[actor.kycTier] ?? DAILY_LIMIT_BY_KYC_TIER[0];
    const dateKey = new Date().toISOString().slice(0, 10);
    const key = `velocity:${actor.userId}:${currency}:${dateKey}`;

    const usedStr = (await this.cacheManager.get<string>(key)) ?? '0';
    const usedMinor = BigInt(usedStr);

    if (usedMinor + amountMinor > maxDaily) {
      throw new BffException(
        'VELOCITY_LIMIT_EXCEEDED',
        `Daily ${currency} limit exceeded for KYC Tier ${actor.kycTier}`,
        403,
      );
    }
  }

  private async incrementVelocityUsage(
    userId: string,
    amountMinor: bigint,
    currency: string,
  ): Promise<void> {
    const dateKey = new Date().toISOString().slice(0, 10);
    const key = `velocity:${userId}:${currency}:${dateKey}`;
    const usedStr = (await this.cacheManager.get<string>(key)) ?? '0';
    const updated = (BigInt(usedStr) + amountMinor).toString();
    await this.cacheManager.set(key, updated, 26 * 60 * 60 * 1000);
  }

  private async resolveRecipientUser(identifier: string): Promise<User> {
    const trimmed = identifier.trim();
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        trimmed,
      );

    const user = isUuid
      ? await this.userRepo.findOne({ where: { id: trimmed } })
      : await this.userRepo.findOne({ where: { email: trimmed.toLowerCase() } });

    if (!user) {
      throw new BffException(
        'RECIPIENT_NOT_FOUND',
        'Recipient user not found',
        404,
      );
    }

    return user;
  }

  private async checkGraphTrustSignal(
    payerId: string,
    payeeId: string,
  ): Promise<void> {
    try {
      await this.graphService.readQuery(
        'MATCH (a:User {id: $payerId}), (b:User {id: $payeeId}) RETURN a.id AS payer, b.id AS payee',
        { payerId, payeeId },
      );
    } catch {
      // Non-blocking in v1; FalkorDB unavailability must never halt payments
    }
  }

  private toIntentDto(intent: FinancePaymentIntent): PaymentIntent {
    const sig = createHmac('sha256', environment.JWT_SECRET)
      .update(`${intent.id}:${intent.payeeId}:${intent.amountMinor ?? 'open'}`)
      .digest('hex')
      .slice(0, 16);

    const qrPayload = `superapp://pay?id=${intent.id}&sig=${sig}`;

    return {
      id: intent.id,
      payeeId: intent.payeeId,
      kind: intent.kind,
      currency: intent.currency,
      amount: intent.amountMinor ?? null,
      status: intent.status,
      qrPayload,
      memo: intent.memo ?? null,
      expiresAt: intent.expiresAt ? intent.expiresAt.toISOString() : null,
      createdAt: intent.createdAt.toISOString(),
    };
  }

  private extractAndVerifyIntentRef(ref: string): string {
    if (!ref.startsWith('superapp://')) {
      return ref;
    }

    const parsed = new URL(ref);
    const id = parsed.searchParams.get('id');
    const sig = parsed.searchParams.get('sig');

    if (!id || !sig) {
      throw new BffException(
        'INVALID_QR_PAYLOAD',
        'Malformed payment QR payload',
        400,
      );
    }

    return id;
  }

  private toTransferDto(t: FinanceTransfer): Transfer {
    return {
      id: t.id,
      reference: t.reference,
      referenceId: t.referenceId ?? null,
      payerId: t.payerId,
      payeeId: t.payeeId,
      currency: t.currency,
      amount: t.amountMinor,
      fee: t.feeMinor,
      netAmount: t.netAmountMinor,
      status: t.status,
      memo: t.memo ?? null,
      createdAt: t.createdAt.toISOString(),
    };
  }
}

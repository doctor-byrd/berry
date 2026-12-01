import { HttpClient, Paged } from '@project/sdk-core';
import { FinanceContract } from '../contracts/finance.contract';
import {
  CreateIntentInput,
  DepositStatus,
  DepositStatusSchema,
  P2PInput,
  PagedTransactionsSchema,
  PaymentIntent,
  PaymentIntentSchema,
  ResolvedIntent,
  ResolvedIntentSchema,
  StatementQuery,
  Transaction,
  Transfer,
  TransferSchema,
  WalletSummary,
  WalletSummarySchema,
  Withdrawal,
  WithdrawalInput,
  WithdrawalSchema,
} from '../types/finance.dto';

export class FinanceClient implements FinanceContract {
  constructor(private readonly http: HttpClient) {}

  getWallet(): Promise<WalletSummary> {
    return this.http.get('/v1/finance/wallet', {
      schema: WalletSummarySchema,
    });
  }

  listTransactions(q?: StatementQuery): Promise<Paged<Transaction>> {
    return this.http.get('/v1/finance/transactions', {
      query: {
        cursor: q?.cursor,
        limit: q?.limit,
        currency: q?.currency,
        direction: q?.direction,
      },
      schema: PagedTransactionsSchema,
    });
  }

  createIntent(input: CreateIntentInput): Promise<PaymentIntent> {
    return this.http.post('/v1/finance/intents', input, {
      schema: PaymentIntentSchema,
    });
  }

  resolveIntent(ref: string): Promise<ResolvedIntent> {
    return this.http.get(`/v1/finance/intents/${encodeURIComponent(ref)}`, {
      schema: ResolvedIntentSchema,
    });
  }

  captureIntent(
    intentId: string,
    opts: { idempotencyKey: string; amount?: string },
  ): Promise<Transfer> {
    return this.http.post(
      `/v1/finance/intents/${encodeURIComponent(intentId)}/capture`,
      opts.amount ? { amount: opts.amount } : {},
      {
        idempotencyKey: opts.idempotencyKey,
        schema: TransferSchema,
      },
    );
  }

  cancelIntent(intentId: string): Promise<PaymentIntent> {
    return this.http.post(
      `/v1/finance/intents/${encodeURIComponent(intentId)}/cancel`,
      {},
      {
        schema: PaymentIntentSchema,
      },
    );
  }

  transferP2P(input: P2PInput & { idempotencyKey: string }): Promise<Transfer> {
    const { idempotencyKey, ...body } = input;
    return this.http.post('/v1/finance/transfers', body, {
      idempotencyKey,
      schema: TransferSchema,
    });
  }

  requestWithdrawal(
    input: WithdrawalInput & { idempotencyKey: string },
  ): Promise<Withdrawal> {
    const { idempotencyKey, ...body } = input;
    return this.http.post('/v1/finance/withdrawals', body, {
      idempotencyKey,
      schema: WithdrawalSchema,
    });
  }

  depositStatus(address: string): Promise<DepositStatus> {
    return this.http.get(
      `/v1/finance/deposits/${encodeURIComponent(address)}/status`,
      {
        schema: DepositStatusSchema,
      },
    );
  }
}

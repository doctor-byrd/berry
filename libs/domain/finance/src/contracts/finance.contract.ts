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
} from '../types/finance.dto';

export interface FinanceContract {
  getWallet(): Promise<WalletSummary>;
  listTransactions(q?: StatementQuery): Promise<Paged<Transaction>>;
  createIntent(input: CreateIntentInput): Promise<PaymentIntent>;
  resolveIntent(ref: string): Promise<ResolvedIntent>;
  captureIntent(
    intentId: string,
    opts: { idempotencyKey: string; amount?: string },
  ): Promise<Transfer>;
  cancelIntent(intentId: string): Promise<PaymentIntent>;
  transferP2P(input: P2PInput & { idempotencyKey: string }): Promise<Transfer>;
  requestWithdrawal(
    input: WithdrawalInput & { idempotencyKey: string },
  ): Promise<Withdrawal>;
  depositStatus(address: string): Promise<DepositStatus>;
}

import { z } from 'zod';
import { createPagedSchema, PageOptsSchema } from '@project/sdk-core';

// ============================================================================
// SHARED ENUMS & VALUE SCHEMAS
// ============================================================================

export const WalletStatusSchema = z.enum([
  'provisioning',
  'active',
  'frozen',
  'closed',
]);
export type WalletStatus = z.infer<typeof WalletStatusSchema>;

export const IntentKindSchema = z.enum([
  'p2p',
  'merchant_qr',
  'commerce_order',
  'miniapp',
]);
export type IntentKind = z.infer<typeof IntentKindSchema>;

export const IntentStatusSchema = z.enum([
  'pending',
  'reserved',
  'captured',
  'cancelled',
  'expired',
]);
export type IntentStatus = z.infer<typeof IntentStatusSchema>;

/** Shared Commerce <-> Finance escrow saga states (Finance.md §9) */
export const EscrowSagaStateSchema = z.enum([
  'reserved',
  'captured',
  'released',
  'refunded',
]);
export type EscrowSagaState = z.infer<typeof EscrowSagaStateSchema>;

export const TransferStatusSchema = z.enum([
  'pending',
  'completed',
  'failed',
  'reversed',
]);
export type TransferStatus = z.infer<typeof TransferStatusSchema>;

export const OnChainStatusSchema = z.enum([
  'detected',
  'confirming',
  'credited',
  'submitted',
  'confirmed',
  'failed',
]);
export type OnChainStatus = z.infer<typeof OnChainStatusSchema>;

/** Integer minor-unit string (e.g. "5000000" = 5.00 USDC at 6 decimals) */
export const MinorAmountSchema = z.string().regex(/^\d+$/, 'Amount must be an integer minor-unit string');

// ============================================================================
// WALLET & STATEMENT DTOs
// ============================================================================

export const CurrencyBalanceSchema = z.object({
  currency: z.string().min(2).max(16),
  decimals: z.number().int().min(0).max(18),
  /** Spendable balance in minor units */
  available: MinorAmountSchema,
  /** Funds held in active escrow reservations (e.g. pending Commerce checkouts) */
  reserved: MinorAmountSchema,
  /** Total balance (available + reserved) */
  total: MinorAmountSchema,
  status: WalletStatusSchema,
  depositAddress: z.string().nullable(),
});
export type CurrencyBalance = z.infer<typeof CurrencyBalanceSchema>;

export const WalletSummarySchema = z.object({
  ownerId: z.string().uuid(),
  status: WalletStatusSchema,
  balances: z.array(CurrencyBalanceSchema),
});
export type WalletSummary = z.infer<typeof WalletSummarySchema>;

export const StatementQuerySchema = PageOptsSchema.extend({
  currency: z.string().optional(),
  direction: z.enum(['credit', 'debit']).optional(),
});
export type StatementQuery = z.infer<typeof StatementQuerySchema>;

export const TransactionSchema = z.object({
  id: z.string().uuid(),
  reference: z.string(),
  direction: z.enum(['credit', 'debit']),
  kind: z.enum([
    'p2p_transfer',
    'qr_payment',
    'commerce_checkout',
    'commerce_payout',
    'deposit',
    'withdrawal',
    'refund',
    'fee',
  ]),
  currency: z.string(),
  amount: MinorAmountSchema,
  fee: MinorAmountSchema,
  status: TransferStatusSchema,
  counterpartyId: z.string().nullable(),
  counterpartyLabel: z.string().nullable(),
  memo: z.string().nullable(),
  createdAt: z.string(),
});
export type Transaction = z.infer<typeof TransactionSchema>;

export const PagedTransactionsSchema = createPagedSchema(TransactionSchema);

// ============================================================================
// P2P TRANSFERS & PAYMENT INTENTS (QR / CHECKOUT)
// ============================================================================

export const P2PInputSchema = z.object({
  /** Recipient internal user UUID or @handle */
  recipient: z.string().min(1),
  currency: z.string().default('USDC'),
  amount: MinorAmountSchema,
  memo: z.string().max(240).optional(),
});
export type P2PInput = z.infer<typeof P2PInputSchema>;

export const TransferSchema = z.object({
  id: z.string().uuid(),
  reference: z.string(),
  payerId: z.string().uuid(),
  payeeId: z.string().uuid(),
  currency: z.string(),
  amount: MinorAmountSchema,
  fee: MinorAmountSchema,
  netAmount: MinorAmountSchema,
  status: TransferStatusSchema,
  memo: z.string().nullable(),
  createdAt: z.string(),
});
export type Transfer = z.infer<typeof TransferSchema>;

export const CreateIntentInputSchema = z.object({
  kind: IntentKindSchema.default('merchant_qr'),
  currency: z.string().default('USDC'),
  /** Required for dynamic QR/checkout; omitted for open-amount static QR */
  amount: MinorAmountSchema.optional(),
  orderId: z.string().uuid().optional(),
  memo: z.string().max(240).optional(),
  expiresInSeconds: z.number().int().min(30).max(86400).optional(),
});
export type CreateIntentInput = z.infer<typeof CreateIntentInputSchema>;

export const PaymentIntentSchema = z.object({
  id: z.string().uuid(),
  payeeId: z.string().uuid(),
  kind: IntentKindSchema,
  currency: z.string(),
  amount: MinorAmountSchema.nullable(),
  status: IntentStatusSchema,
  /** Signed QR payload string or deep-link URL ready for QR rendering */
  qrPayload: z.string(),
  memo: z.string().nullable(),
  expiresAt: z.string().nullable(),
  createdAt: z.string(),
});
export type PaymentIntent = z.infer<typeof PaymentIntentSchema>;

export const ResolvedIntentSchema = z.object({
  id: z.string().uuid(),
  payeeId: z.string().uuid(),
  payeeDisplayName: z.string().nullable(),
  kind: IntentKindSchema,
  currency: z.string(),
  amount: MinorAmountSchema.nullable(),
  isOpenAmount: z.boolean(),
  status: IntentStatusSchema,
  memo: z.string().nullable(),
  expiresAt: z.string().nullable(),
});
export type ResolvedIntent = z.infer<typeof ResolvedIntentSchema>;

// ============================================================================
// ON-CHAIN DEPOSITS & WITHDRAWALS
// ============================================================================

export const DepositStatusSchema = z.object({
  address: z.string(),
  currency: z.string(),
  pendingDeposits: z.array(
    z.object({
      id: z.string().uuid(),
      amount: MinorAmountSchema,
      txHash: z.string(),
      confirmations: z.number().int().min(0),
      requiredConfirmations: z.number().int().min(1),
      status: OnChainStatusSchema,
      detectedAt: z.string(),
    }),
  ),
});
export type DepositStatus = z.infer<typeof DepositStatusSchema>;

export const WithdrawalInputSchema = z.object({
  currency: z.string().default('USDC'),
  amount: MinorAmountSchema,
  destinationAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid EVM address'),
});
export type WithdrawalInput = z.infer<typeof WithdrawalInputSchema>;

export const WithdrawalSchema = z.object({
  id: z.string().uuid(),
  currency: z.string(),
  amount: MinorAmountSchema,
  fee: MinorAmountSchema,
  destinationAddress: z.string(),
  status: OnChainStatusSchema,
  txHash: z.string().nullable(),
  createdAt: z.string(),
});
export type Withdrawal = z.infer<typeof WithdrawalSchema>;

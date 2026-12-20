import { z } from 'zod';
import { createPagedSchema, PageOptsSchema, MinorAmountSchema } from '@project/sdk-core';

// ============================================================================
// SHARED ENUMS & VALUE SCHEMAS
// ============================================================================

export interface SettlementAssetConfig {
  /** Ledger & API currency ticker (e.g. 'USDC', 'USDT', 'EURC') */
  readonly currency: string;
  /** Human-readable display name */
  readonly name: string;
  /** Token decimal places (6 for payment stablecoins) */
  readonly decimals: number;
  /** Blnk minor-unit precision multiplier (10 ** decimals, e.g. 1_000_000) */
  readonly precision: number;
  /** Blnk primary General Ledger name */
  readonly ledgerName: string;
  /** True when the platform deploys and administers the token contract */
  readonly isPlatformManaged: boolean;
  /** Target blockchain network identifier ('besu' in dev/test, 'ethereum' in prod) */
  readonly chain: string;
  /** Optional EVM chain ID (e.g. 1337 for Besu, 1 for Ethereum Mainnet) */
  readonly chainId?: number;
  /** Optional ERC-20 contract address (null when deployed/managed via FireFly) */
  readonly tokenContractAddress: string | null;
  /** Hyperledger FireFly namespace */
  readonly fireflyNamespace: string;
  /** Hyperledger FireFly token pool name */
  readonly fireflyTokenPool: string;
  /** Block confirmations required before crediting inbound deposits */
  readonly requiredConfirmations: number;
}

export const DefaultSettlementAsset: SettlementAssetConfig = {
  currency: 'USDC',
  name: 'USD Coin',
  decimals: 6,
  precision: 1_000_000,
  ledgerName: 'App Main Ledger',
  isPlatformManaged: true,
  chain: 'besu',
  chainId: 3151908,
  tokenContractAddress: null,
  fireflyNamespace: 'default',
  fireflyTokenPool: 'usdc',
  requiredConfirmations: 1,
} as const;

export const PlatformStablecoinInterfaceName = 'app-stablecoin';
export const PlatformStablecoinInterfaceVersion = '1.0.0';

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
  currency: z.string().default(DefaultSettlementAsset.currency),
  amount: MinorAmountSchema,
  memo: z.string().max(240).optional(),
  /** Optional external correlation ID (e.g. rampOrderId) persisted on the transfer */
  referenceId: z.string().max(128).optional(),
});
export type P2PInput = z.infer<typeof P2PInputSchema>;

export const TransferSchema = z.object({
  id: z.string().uuid(),
  reference: z.string(),
  referenceId: z.string().nullable().optional(),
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
  currency: z.string().default(DefaultSettlementAsset.currency),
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
  currency: z.string().default(DefaultSettlementAsset.currency),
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

// ============================================================================
// INTERNAL PLATFORM STABLECOIN LIFECYCLE DTOs
// ============================================================================

const EvmAddressSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid EVM address');

export const TokenPoolStatusResultSchema = z.object({
  poolId: z.string(),
  name: z.string(),
  symbol: z.string(),
  decimals: z.number().int(),
  contractAddress: z.string().nullable(),
  isPlatformManaged: z.boolean(),
});
export type TokenPoolStatusResult = z.infer<typeof TokenPoolStatusResultSchema>;

export const TokenMintRequestSchema = z.object({
  /** Target EVM address (defaults to FireFly org hot wallet when omitted) */
  toAddress: EvmAddressSchema.optional(),
  amountMinor: MinorAmountSchema,
  reason: z.string().max(240).optional(),
});
export type TokenMintRequest = z.infer<typeof TokenMintRequestSchema>;

export const TokenBurnRequestSchema = z.object({
  /** Source EVM address to burn from (defaults to FireFly org hot wallet when omitted) */
  fromAddress: EvmAddressSchema.optional(),
  amountMinor: MinorAmountSchema,
  reason: z.string().max(240).optional(),
});
export type TokenBurnRequest = z.infer<typeof TokenBurnRequestSchema>;

export const TokenSupplyOperationResultSchema = z.object({
  operation: z.enum(['mint', 'burn']),
  currency: z.string(),
  amountMinor: MinorAmountSchema,
  targetAddress: z.string().nullable(),
  fireflyTxId: z.string(),
  txHash: z.string().nullable(),
  executedAt: z.string(),
});
export type TokenSupplyOperationResult = z.infer<
  typeof TokenSupplyOperationResultSchema
>;

export const AccountFreezeRequestSchema = z
  .object({
    /** Berry user UUID (freezes both FinanceWallet in DB and FinanceChainAccount on-chain) */
    userId: z.string().uuid().optional(),
    /** Raw EVM address (freezes on-chain, and updates matching FinanceWallet if linked) */
    address: EvmAddressSchema.optional(),
    reason: z.string().max(240).optional(),
  })
  .refine((data) => Boolean(data.userId || data.address), {
    message: 'Either userId or address must be provided',
  });
export type AccountFreezeRequest = z.infer<typeof AccountFreezeRequestSchema>;

export const AccountFreezeResultSchema = z.object({
  action: z.enum(['freeze', 'unfreeze']),
  userId: z.string().uuid().nullable(),
  address: z.string().nullable(),
  walletStatus: WalletStatusSchema.nullable(),
  onChainFrozen: z.boolean(),
  fireflyTxId: z.string().nullable(),
  updatedAt: z.string(),
});
export type AccountFreezeResult = z.infer<typeof AccountFreezeResultSchema>;

// ============================================================================
// INTERNAL FIAT RAMP TREASURY FLOAT SETTLEMENT DTOs
// ============================================================================

export const RampSettlementDirectionSchema = z.enum([
  'credit_user',
  'refund_user',
]);
export type RampSettlementDirection = z.infer<
  typeof RampSettlementDirectionSchema
>;

export const RampSettlementRequestSchema = z.object({
  rampOrderId: z.string().min(1).max(128),
  userId: z.string().uuid(),
  direction: RampSettlementDirectionSchema,
  netAmountMinor: MinorAmountSchema,
  feeMinor: MinorAmountSchema.default('0'),
  currency: z.string().default(DefaultSettlementAsset.currency),
  providerRef: z.string().min(1).max(128),
});
export type RampSettlementRequest = z.infer<typeof RampSettlementRequestSchema>;

export const RampSettlementResultSchema = z.object({
  rampOrderId: z.string(),
  userId: z.string().uuid(),
  direction: RampSettlementDirectionSchema,
  netAmountMinor: MinorAmountSchema,
  feeMinor: MinorAmountSchema,
  currency: z.string(),
  ledgerRef: z.string(),
  settledAt: z.string(),
});
export type RampSettlementResult = z.infer<typeof RampSettlementResultSchema>;

import { Column, CreateDateColumn, DeleteDateColumn, Entity, PrimaryColumn, UpdateDateColumn, Index, OneToMany, ManyToOne, JoinColumn } from "typeorm";
import { 
  UserRoles, 
  AssetCategory, 
  AssetVisibility, 
  OutboxStatus, 
  AccountStatus, 
  DownstreamService, 
  ProvisioningStepState, 
  WalletOwnerType,
  FinanceWalletStatus,
  FinanceIntentKind,
  FinanceIntentStatus,
  FinanceTransferStatus,
  FinanceChainAccountRole,
  FinanceOnChainStatus,
  SellerStatus,
  CommerceOrderStatus,
  CommerceDisputeStatus,
  CommercePayoutStatus,
  SocialAccountStatus,
  CommRoomKind,
  CommMemberRole,
  CommCallKind,
  CommCallStatus,
  MiniAppStatus,
  MiniAppVersionStatus,
} from "./shared-types";
import { DefaultSettlementAsset } from '@project/domain-finance';

// ============================================================================
// BASE ENTITIES
// ============================================================================

/**
 * Standard Base Entity with Soft Delete capabilities.
 * Use for: Users, Tenants, Agent Profiles, Phone Numbers, etc.
 */
export abstract class BaseEntity {
  @PrimaryColumn({ type: 'uuid', default: () => 'gen_random_uuid()' })
  id: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt: Date | null;
}

/**
 * Immutable Base Entity without Soft Delete.
 * Use for: Call Sessions, Messages, Transcripts, Billing Logs.
 * Telecom compliance and billing require these records to remain permanently queryable.
 */
export abstract class ImmutableBaseEntity {
  @PrimaryColumn({ type: 'uuid', default: () => 'gen_random_uuid()' })
  id: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

@Entity({ name: 'users' })
export class User extends BaseEntity {
  @Column({ name: 'authentik_sub', type: 'varchar', length: 255, unique: true })
  authentikSub!: string;

  @Column({ name: 'email', type: 'varchar', length: 150, unique: true })
  email!: string;

  @Column({ name: 'display_name', type: 'varchar', length: 120, nullable: true })
  displayName!: string | null;

  @Column({
    name: 'role',
    type: 'enum',
    enum: UserRoles,
    default: UserRoles.USER,
  })
  role!: UserRoles;

  @Column({
    name: 'status',
    type: 'enum',
    enum: AccountStatus,
    default: AccountStatus.PROVISIONING,
  })
  status!: AccountStatus;

  /** KYC compliance tier (0 = unverified, 1 = verified individual, 2 = enhanced/merchant) */
  @Column({ name: 'kyc_tier', type: 'int', default: 0 })
  kycTier!: number;
}

@Entity({ name: 'user_external_accounts' })
@Index('uq_user_external_account_user_svc', ['userId', 'service'], { unique: true })
@Index('uq_user_external_account_svc_ext', ['service', 'externalId'], { unique: true })
export class UserExternalAccount extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({
    name: 'service',
    type: 'enum',
    enum: DownstreamService,
  })
  service!: DownstreamService;

  @Column({ name: 'external_id', type: 'varchar', length: 255 })
  externalId!: string;

  @Column({ name: 'metadata', type: 'jsonb', nullable: true })
  metadata?: Record<string, unknown> | null;

  @Column({ name: 'status', type: 'varchar', length: 40, default: 'active' })
  status!: string;

  @Column({ name: 'provisioned_at', type: 'timestamp with time zone', default: () => 'NOW()' })
  provisionedAt!: Date;
}

@Entity({ name: 'user_provisionings' })
@Index('uq_user_provisioning_user_svc', ['userId', 'service'], { unique: true })
export class UserProvisioning extends ImmutableBaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({
    name: 'service',
    type: 'enum',
    enum: DownstreamService,
  })
  service!: DownstreamService;

  @Column({
    name: 'state',
    type: 'enum',
    enum: ProvisioningStepState,
    default: ProvisioningStepState.PENDING,
  })
  state!: ProvisioningStepState;

  @Column({ name: 'attempts', type: 'int', default: 0 })
  attempts!: number;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError?: string | null;
}

@Entity({ name: 'auth_sessions' })
@Index('idx_auth_sessions_user_id', ['userId'])
@Index('idx_auth_sessions_family_id', ['familyId'])
export class AuthSession extends ImmutableBaseEntity {
  @Column({ name: 'family_id', type: 'uuid' })
  familyId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'hashed_refresh_token', type: 'varchar', length: 255, unique: true })
  hashedRefreshToken!: string;

  @Column({ name: 'authentik_tokens_encrypted', type: 'text', nullable: true })
  authentikTokensEncrypted?: string | null;

  @Column({ name: 'expires_at', type: 'timestamp with time zone' })
  expiresAt!: Date;

  @Column({ name: 'revoked_at', type: 'timestamp with time zone', nullable: true })
  revokedAt?: Date | null;
}

@Entity({ name: 'webhook_inbox' })
@Index('uq_webhook_inbox_provider_event', ['provider', 'externalEventId'], { unique: true })
export class WebhookInbox {
  @PrimaryColumn({ type: 'uuid', default: () => 'gen_random_uuid()' })
  id!: string;

  @Column({ name: 'provider', type: 'varchar', length: 60 })
  provider!: string;

  @Column({ name: 'external_event_id', type: 'varchar', length: 255 })
  externalEventId!: string;

  @Column({ name: 'event_type', type: 'varchar', length: 120 })
  eventType!: string;

  @Column({ name: 'payload', type: 'jsonb' })
  payload!: Record<string, unknown>;

  @CreateDateColumn({ name: 'received_at', type: 'timestamp with time zone' })
  receivedAt!: Date;
}

@Entity({ name: 'asset_metadata' })
export class AssetMetadata extends BaseEntity {

  @Column({
    type: 'varchar',
    length: 50,
  })
  category!: AssetCategory | string;

  @Column({ name: 'asset_key', unique: true })
  assetKey!: string;

  @Column()
  filename!: string;

  @Column({ name: 'mime_type' })
  mimeType!: string;

  @Column({ name: 'file_size', type: 'bigint' })
  fileSize!: number;

  @Column({
    type: 'varchar',
    length: 20,
    default: AssetVisibility.PUBLIC,
  })
  visibility!: AssetVisibility | string;

  @Column({ name: 'owner_id', nullable: true })
  ownerId?: string;

  @Column({ type: 'jsonb', nullable: true })
  tags?: Record<string, unknown>;
}


// GLOBAL OPERATIONS CONSTANTS
@Entity('system_config')
export class SystemConfig {
  @Column({ type: 'varchar', length: 100, primary: true })
  key!: string;

  @Column({ type: 'text', nullable: true })
  valueText?: string;

  @Column({
    type: 'numeric',
    precision: 28,
    scale: 6,
    nullable: true,
    transformer: { to: (v: string) => v, from: (v: string) => v }
  })
  valueNumeric?: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'uuid', nullable: true })
  updatedBy?: string;

  @UpdateDateColumn({ type: 'timestamp with time zone' })
  updatedAt!: Date;
}

// ============================================================================
// TRANSACTIONAL OUTBOX & CONSUMER IDEMPOTENCY ENTITIES
// ============================================================================

@Entity({ name: 'event_outbox' })
@Index('idx_event_outbox_pending_poll', ['status', 'nextAttemptAt', 'createdAt'])
export class EventOutbox {
  @PrimaryColumn({ type: 'uuid' })
  id!: string;

  @Column({ name: 'subject', type: 'varchar', length: 150 })
  subject!: string;

  @Column({ name: 'domain', type: 'varchar', length: 50 })
  domain!: string;

  @Column({ name: 'aggregate_id', type: 'varchar', length: 150 })
  aggregateId!: string;

  @Column({ name: 'envelope', type: 'jsonb' })
  envelope!: Record<string, unknown>;

  @Column({
    name: 'status',
    type: 'enum',
    enum: OutboxStatus,
    default: OutboxStatus.PENDING,
  })
  status!: OutboxStatus;

  @Column({ name: 'attempts', type: 'int', default: 0 })
  attempts!: number;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError?: string | null;

  @Column({
    name: 'next_attempt_at',
    type: 'timestamp with time zone',
    default: () => 'NOW()',
  })
  nextAttemptAt!: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp with time zone' })
  createdAt!: Date;

  @Column({ name: 'published_at', type: 'timestamp with time zone', nullable: true })
  publishedAt?: Date | null;
}

@Entity({ name: 'events_processed' })
@Index('idx_events_processed_consumer_event', ['consumerGroup', 'eventId'], { unique: true })
export class EventsProcessed {
  @PrimaryColumn({ type: 'uuid', default: () => 'gen_random_uuid()' })
  id!: string;

  @Column({ name: 'consumer_group', type: 'varchar', length: 120 })
  consumerGroup!: string;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId!: string;

  @Column({ name: 'subject', type: 'varchar', length: 150 })
  subject!: string;

  @CreateDateColumn({ name: 'processed_at', type: 'timestamp with time zone' })
  processedAt!: Date;
}

// ============================================================================
// FINANCE DOMAIN ENTITIES (Finance.md §5)
// ============================================================================

@Entity({ name: 'finance_wallets' })
@Index('uq_finance_wallets_owner_currency', ['ownerId', 'currency'], { unique: true })
export class FinanceWallet extends BaseEntity {
  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId!: string;

  @Column({
    name: 'owner_type',
    type: 'enum',
    enum: WalletOwnerType,
    default: WalletOwnerType.USER,
  })
  ownerType!: WalletOwnerType;

  @Column({ name: 'blnk_account_id', type: 'varchar', length: 150, unique: true })
  blnkAccountId!: string;

  @Column({ name: 'currency', type: 'varchar', length: 16, default: DefaultSettlementAsset.currency })
  currency!: string;

  @Column({ name: 'decimals', type: 'int', default: 6 })
  decimals!: number;

  @Column({
    name: 'status',
    type: 'enum',
    enum: FinanceWalletStatus,
    default: FinanceWalletStatus.ACTIVE,
  })
  status!: FinanceWalletStatus;
}

@Entity({ name: 'finance_ledger_refs' })
@Index('uq_finance_ledger_refs_blnk_txn', ['blnkTxnId'], { unique: true })
@Index('idx_finance_ledger_refs_domain_ref', ['domainRefType', 'domainRefId'])
export class FinanceLedgerRef extends ImmutableBaseEntity {
  @Column({ name: 'blnk_txn_id', type: 'varchar', length: 150 })
  blnkTxnId!: string;

  @Column({ name: 'domain_ref_type', type: 'varchar', length: 60 })
  domainRefType!: string;

  @Column({ name: 'domain_ref_id', type: 'varchar', length: 150 })
  domainRefId!: string;

  @Column({ name: 'amount_minor', type: 'bigint' })
  amountMinor!: string;

  @Column({ name: 'currency', type: 'varchar', length: 16 })
  currency!: string;
}

@Entity({ name: 'finance_payment_intents' })
@Index('idx_finance_intents_payee_status', ['payeeId', 'status'])
@Index('idx_finance_intents_order_id', ['orderId'])
export class FinancePaymentIntent extends BaseEntity {
  @Column({ name: 'payee_id', type: 'uuid' })
  payeeId!: string;

  @Column({ name: 'payer_id', type: 'uuid', nullable: true })
  payerId?: string | null;

  @Column({
    name: 'kind',
    type: 'enum',
    enum: FinanceIntentKind,
    default: FinanceIntentKind.MERCHANT_QR,
  })
  kind!: FinanceIntentKind;

  @Column({ name: 'currency', type: 'varchar', length: 16, default: DefaultSettlementAsset.currency })
  currency!: string;

  /** Null for open-amount static QR intents */
  @Column({ name: 'amount_minor', type: 'bigint', nullable: true })
  amountMinor?: string | null;

  @Column({
    name: 'status',
    type: 'enum',
    enum: FinanceIntentStatus,
    default: FinanceIntentStatus.PENDING,
  })
  status!: FinanceIntentStatus;

  /** Optional commission rate in basis points (e.g. 500 = 5.00%) */
  @Column({ name: 'commission_bps', type: 'int', default: 0 })
  commissionBps!: number;

  @Column({ name: 'order_id', type: 'uuid', nullable: true })
  orderId?: string | null;

  @Column({ name: 'blnk_inflight_txn_id', type: 'varchar', length: 150, nullable: true })
  blnkInflightTxnId?: string | null;

  @Column({ name: 'memo', type: 'varchar', length: 240, nullable: true })
  memo?: string | null;

  @Column({ name: 'expires_at', type: 'timestamp with time zone', nullable: true })
  expiresAt?: Date | null;
}

@Entity({ name: 'finance_transfers' })
@Index('idx_finance_transfers_payer', ['payerId', 'createdAt'])
@Index('idx_finance_transfers_payee', ['payeeId', 'createdAt'])
@Index('idx_finance_transfers_reference_id', ['referenceId'])
export class FinanceTransfer extends ImmutableBaseEntity {
  @Column({ name: 'reference', type: 'varchar', length: 80, unique: true })
  reference!: string;

  /** Optional external correlation ID (e.g. rampOrderId) */
  @Column({ name: 'reference_id', type: 'varchar', length: 128, nullable: true })
  referenceId?: string | null;

  @Column({ name: 'intent_id', type: 'uuid', nullable: true })
  intentId?: string | null;

  @Column({ name: 'payer_id', type: 'uuid' })
  payerId!: string;

  @Column({ name: 'payee_id', type: 'uuid' })
  payeeId!: string;

  @Column({ name: 'currency', type: 'varchar', length: 16, default: DefaultSettlementAsset.currency })
  currency!: string;

  @Column({ name: 'amount_minor', type: 'bigint' })
  amountMinor!: string;

  @Column({ name: 'fee_minor', type: 'bigint', default: '0' })
  feeMinor!: string;

  @Column({ name: 'net_amount_minor', type: 'bigint' })
  netAmountMinor!: string;

  @Column({ name: 'blnk_txn_id', type: 'varchar', length: 150, nullable: true })
  blnkTxnId?: string | null;

  @Column({
    name: 'status',
    type: 'enum',
    enum: FinanceTransferStatus,
    default: FinanceTransferStatus.COMPLETED,
  })
  status!: FinanceTransferStatus;

  @Column({ name: 'memo', type: 'varchar', length: 240, nullable: true })
  memo?: string | null;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128, nullable: true })
  idempotencyKey?: string | null;
}

@Entity({ name: 'finance_chain_accounts' })
@Index('uq_finance_chain_accounts_owner_chain', ['ownerId', 'chain'], { unique: true })
export class FinanceChainAccount extends BaseEntity {
  @Column({ name: 'owner_id', type: 'uuid', nullable: true })
  ownerId?: string | null;

  @Column({ name: 'chain', type: 'varchar', length: 40 })
  chain!: string;

  @Column({ name: 'address', type: 'varchar', length: 100, unique: true })
  address!: string;

  @Column({ name: 'firefly_identity', type: 'varchar', length: 200, nullable: true })
  fireflyIdentity?: string | null;

  @Column({
    name: 'role',
    type: 'enum',
    enum: FinanceChainAccountRole,
    default: FinanceChainAccountRole.USER_DEPOSIT,
  })
  role!: FinanceChainAccountRole;
}

@Entity({ name: 'finance_deposits' })
@Index('uq_finance_deposits_chain_tx_log', ['chain', 'txHash', 'logIndex'], { unique: true })
export class FinanceDeposit extends ImmutableBaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'chain', type: 'varchar', length: 40 })
  chain!: string;

  @Column({ name: 'address', type: 'varchar', length: 100 })
  address!: string;

  @Column({ name: 'tx_hash', type: 'varchar', length: 120 })
  txHash!: string;

  @Column({ name: 'log_index', type: 'int', default: 0 })
  logIndex!: number;

  @Column({ name: 'currency', type: 'varchar', length: 16 })
  currency!: string;

  @Column({ name: 'amount_minor', type: 'bigint' })
  amountMinor!: string;

  @Column({ name: 'confirmations', type: 'int', default: 0 })
  confirmations!: number;

  @Column({ name: 'required_confirmations', type: 'int', default: 12 })
  requiredConfirmations!: number;

  @Column({
    name: 'status',
    type: 'enum',
    enum: FinanceOnChainStatus,
    default: FinanceOnChainStatus.DETECTED,
  })
  status!: FinanceOnChainStatus;

  @Column({ name: 'blnk_txn_id', type: 'varchar', length: 150, nullable: true })
  blnkTxnId?: string | null;
}

@Entity({ name: 'finance_withdrawals' })
@Index('idx_finance_withdrawals_user_status', ['userId', 'status'])
export class FinanceWithdrawal extends ImmutableBaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'chain', type: 'varchar', length: 40 })
  chain!: string;

  @Column({ name: 'currency', type: 'varchar', length: 16 })
  currency!: string;

  @Column({ name: 'amount_minor', type: 'bigint' })
  amountMinor!: string;

  @Column({ name: 'fee_minor', type: 'bigint', default: '0' })
  feeMinor!: string;

  @Column({ name: 'destination_address', type: 'varchar', length: 100 })
  destinationAddress!: string;

  @Column({ name: 'blnk_hold_txn_id', type: 'varchar', length: 150, nullable: true })
  blnkHoldTxnId?: string | null;

  @Column({ name: 'firefly_tx_id', type: 'varchar', length: 150, nullable: true })
  fireflyTxId?: string | null;

  @Column({ name: 'tx_hash', type: 'varchar', length: 120, nullable: true })
  txHash?: string | null;

  @Column({
    name: 'status',
    type: 'enum',
    enum: FinanceOnChainStatus,
    default: FinanceOnChainStatus.SUBMITTED,
  })
  status!: FinanceOnChainStatus;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128, nullable: true })
  idempotencyKey?: string | null;
}

@Entity({ name: 'finance_reconciliation_runs' })
export class FinanceReconciliationRun extends ImmutableBaseEntity {
  @Column({ name: 'chain', type: 'varchar', length: 40 })
  chain!: string;

  @Column({ name: 'currency', type: 'varchar', length: 16 })
  currency!: string;

  @Column({ name: 'block_height', type: 'bigint' })
  blockHeight!: string;

  @Column({ name: 'blnk_total_minor', type: 'bigint' })
  blnkTotalMinor!: string;

  @Column({ name: 'chain_total_minor', type: 'bigint' })
  chainTotalMinor!: string;

  @Column({ name: 'delta_minor', type: 'bigint' })
  deltaMinor!: string;

  @Column({ name: 'status', type: 'varchar', length: 40 })
  status!: string;
}

// ============================================================================
// COMMERCE DOMAIN ENTITIES (Commerce.md §4–7)
// ============================================================================

@Entity({ name: 'sellers' })
@Index('uq_sellers_user_id', ['userId'], { unique: true })
@Index('uq_sellers_slug', ['slug'], { unique: true })
export class Seller extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'store_name', type: 'varchar', length: 120 })
  storeName!: string;

  @Column({ name: 'slug', type: 'varchar', length: 80 })
  slug!: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string | null;

  @Column({ name: 'logo_url', type: 'varchar', length: 500, nullable: true })
  logoUrl?: string | null;

  /** Vendure Channel ID */
  @Column({ name: 'channel_id', type: 'varchar', length: 80, unique: true, nullable: true })
  channelId?: string | null;

  /** Vendure `vendure-token` header value for this seller's Channel */
  @Column({ name: 'channel_token', type: 'varchar', length: 120, unique: true, nullable: true })
  channelToken?: string | null;

  /** Vendure root Collection ID for this seller's catalog */
  @Column({ name: 'root_collection_id', type: 'varchar', length: 80, nullable: true })
  rootCollectionId?: string | null;

  /** Platform commission rate in basis points (e.g., 500 = 5.00%) */
  @Column({ name: 'commission_bps', type: 'int', default: 500 })
  commissionBps!: number;

  @Column({
    name: 'status',
    type: 'enum',
    enum: SellerStatus,
    default: SellerStatus.PROVISIONING,
  })
  status!: SellerStatus;
}

@Entity({ name: 'commerce_identities' })
@Index('uq_commerce_identities_user_channel', ['userId', 'channelId'], { unique: true })
export class CommerceIdentity extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'seller_id', type: 'uuid' })
  sellerId!: string;

  @Column({ name: 'channel_id', type: 'varchar', length: 80 })
  channelId!: string;

  @Column({ name: 'vendure_customer_id', type: 'varchar', length: 80, nullable: true })
  vendureCustomerId?: string | null;

  /** AES-256-GCM encrypted Vendure Shop API bearer token for this channel session */
  @Column({ name: 'shop_token_encrypted', type: 'text', nullable: true })
  shopTokenEncrypted?: string | null;

  /** Active Vendure order code for the buyer's cart in this channel */
  @Column({ name: 'active_cart_code', type: 'varchar', length: 80, nullable: true })
  activeCartCode?: string | null;
}

@Entity({ name: 'commerce_orders' })
@Index('idx_commerce_orders_buyer', ['buyerId', 'createdAt'])
@Index('idx_commerce_orders_seller', ['sellerId', 'createdAt'])
@Index('idx_commerce_orders_checkout_group', ['checkoutGroupId'])
export class CommerceOrder extends BaseEntity {
  @Column({ name: 'checkout_group_id', type: 'uuid', nullable: true })
  checkoutGroupId?: string | null;

  @Column({ name: 'vendure_order_id', type: 'varchar', length: 80, unique: true })
  vendureOrderId!: string;

  @Column({ name: 'vendure_order_code', type: 'varchar', length: 80, unique: true })
  vendureOrderCode!: string;

  @Column({ name: 'buyer_id', type: 'uuid' })
  buyerId!: string;

  @Column({ name: 'seller_id', type: 'uuid' })
  sellerId!: string;

  @Column({ name: 'finance_intent_id', type: 'uuid', nullable: true })
  financeIntentId?: string | null;

  @Column({ name: 'comm_room_id', type: 'uuid', nullable: true })
  commRoomId?: string | null;

  @Column({ name: 'currency', type: 'varchar', length: 16, default: DefaultSettlementAsset.currency })
  currency!: string;

  @Column({ name: 'total_minor', type: 'bigint' })
  totalMinor!: string;

  @Column({ name: 'fee_minor', type: 'bigint', default: '0' })
  feeMinor!: string;

  @Column({ name: 'net_seller_minor', type: 'bigint' })
  netSellerMinor!: string;

  @Column({
    name: 'status',
    type: 'enum',
    enum: CommerceOrderStatus,
    default: CommerceOrderStatus.PAID,
  })
  status!: CommerceOrderStatus;

  @Column({ name: 'carrier', type: 'varchar', length: 80, nullable: true })
  carrier?: string | null;

  @Column({ name: 'tracking_code', type: 'varchar', length: 120, nullable: true })
  trackingCode?: string | null;

  @Column({ name: 'lines_snapshot', type: 'jsonb', default: () => "'[]'" })
  linesSnapshot!: Record<string, unknown>[];
}

@Entity({ name: 'commerce_payouts' })
@Index('idx_commerce_payouts_seller', ['sellerId', 'createdAt'])
@Index('uq_commerce_payouts_order', ['orderId'], { unique: true })
export class CommercePayout extends BaseEntity {
  @Column({ name: 'order_id', type: 'uuid' })
  orderId!: string;

  @Column({ name: 'seller_id', type: 'uuid' })
  sellerId!: string;

  @Column({ name: 'currency', type: 'varchar', length: 16, default: DefaultSettlementAsset.currency })
  currency!: string;

  @Column({ name: 'gross_minor', type: 'bigint' })
  grossMinor!: string;

  @Column({ name: 'fee_minor', type: 'bigint' })
  feeMinor!: string;

  @Column({ name: 'net_minor', type: 'bigint' })
  netMinor!: string;

  @Column({
    name: 'status',
    type: 'enum',
    enum: CommercePayoutStatus,
    default: CommercePayoutStatus.SCHEDULED,
  })
  status!: CommercePayoutStatus;

  @Column({ name: 'scheduled_release_at', type: 'timestamp with time zone' })
  scheduledReleaseAt!: Date;

  @Column({ name: 'released_at', type: 'timestamp with time zone', nullable: true })
  releasedAt?: Date | null;
}

@Entity({ name: 'commerce_disputes' })
@Index('idx_commerce_disputes_order', ['orderId'])
export class CommerceDispute extends BaseEntity {
  @Column({ name: 'order_id', type: 'uuid' })
  orderId!: string;

  @Column({ name: 'buyer_id', type: 'uuid' })
  buyerId!: string;

  @Column({ name: 'seller_id', type: 'uuid' })
  sellerId!: string;

  @Column({ name: 'reason', type: 'text' })
  reason!: string;

  @Column({
    name: 'status',
    type: 'enum',
    enum: CommerceDisputeStatus,
    default: CommerceDisputeStatus.OPEN,
  })
  status!: CommerceDisputeStatus;

  @Column({ name: 'comm_room_id', type: 'uuid', nullable: true })
  commRoomId?: string | null;
}

// ============================================================================
// SOCIAL DOMAIN ENTITIES (Social.md §4–6)
// ============================================================================

@Entity({ name: 'social_accounts' })
@Index('uq_social_accounts_user_id', ['userId'], { unique: true })
@Index('uq_social_accounts_handle', ['handle'], { unique: true })
@Index('uq_social_accounts_pleroma_id', ['pleromaAccountId'], { unique: true })
export class SocialAccount extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  /** Pleroma internal account identifier */
  @Column({ name: 'pleroma_account_id', type: 'varchar', length: 80 })
  pleromaAccountId!: string;

  /** Unique lowercase handle without leading '@' (e.g. "alice_92") */
  @Column({ name: 'handle', type: 'varchar', length: 64 })
  handle!: string;

  /** AES-256-GCM encrypted Pleroma user OAuth bearer token */
  @Column({ name: 'access_token_encrypted', type: 'text' })
  accessTokenEncrypted!: string;

  @Column({
    name: 'status',
    type: 'enum',
    enum: SocialAccountStatus,
    default: SocialAccountStatus.ACTIVE,
  })
  status!: SocialAccountStatus;
}

@Entity({ name: 'social_post_meta' })
@Index('uq_social_post_meta_status_id', ['pleromaStatusId'], { unique: true })
@Index('idx_social_post_meta_author', ['authorUserId', 'createdAt'])
export class SocialPostMeta extends BaseEntity {
  @Column({ name: 'pleroma_status_id', type: 'varchar', length: 80 })
  pleromaStatusId!: string;

  @Column({ name: 'author_user_id', type: 'uuid' })
  authorUserId!: string;

  /** Optional shoppable product tag linking post to Commerce */
  @Column({ name: 'tagged_seller_id', type: 'uuid', nullable: true })
  taggedSellerId?: string | null;

  @Column({ name: 'tagged_product_id', type: 'varchar', length: 80, nullable: true })
  taggedProductId?: string | null;

  @Column({ name: 'tagged_product_snapshot', type: 'jsonb', nullable: true })
  taggedProductSnapshot?: Record<string, unknown> | null;
}

// ============================================================================
// COMMUNICATIONS DOMAIN ENTITIES (Communications.md §4–7)
// ============================================================================

@Entity({ name: 'comm_identities' })
@Index('uq_comm_identities_user_id', ['userId'], { unique: true })
@Index('uq_comm_identities_jid', ['jid'], { unique: true })
export class CommIdentity extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  /** Localpart username in ejabberd (e.g., "u_9a8b7c") */
  @Column({ name: 'xmpp_username', type: 'varchar', length: 80, unique: true })
  xmppUsername!: string;

  /** Full bare JID (e.g., "u_9a8b7c@chat.superapp.local") */
  @Column({ name: 'jid', type: 'varchar', length: 200 })
  jid!: string;

  /** AES-256-GCM encrypted app-scoped XMPP password */
  @Column({ name: 'password_encrypted', type: 'text' })
  passwordEncrypted!: string;
}

@Entity({ name: 'comm_rooms' })
@Index('uq_comm_rooms_room_jid', ['roomJid'], { unique: true })
@Index('uq_comm_rooms_livekit_name', ['livekitRoomName'], { unique: true })
@Index('idx_comm_rooms_linked_order', ['linkedOrderId'])
@Index('idx_comm_rooms_owner_app', ['ownerAppId', 'kind'])
export class CommRoom extends BaseEntity {
  /** Full MUC room JID for chat rooms (null for kind = 'data') */
  @Column({ name: 'room_jid', type: 'varchar', length: 255, nullable: true })
  roomJid?: string | null;

  /** LiveKit SFU room name for Data Rooms (e.g., "data_{uuid}") */
  @Column({ name: 'livekit_room_name', type: 'varchar', length: 150, nullable: true })
  livekitRoomName?: string | null;

  @Column({
    name: 'kind',
    type: 'enum',
    enum: CommRoomKind,
    default: CommRoomKind.DM,
  })
  kind!: CommRoomKind;

  /** Canonical deterministic key for 1:1 DMs ("dm:{smallerUserId}:{largerUserId}") */
  @Column({ name: 'dm_pair_key', type: 'varchar', length: 120, unique: true, nullable: true })
  dmPairKey?: string | null;

  @Column({ name: 'title', type: 'varchar', length: 150, nullable: true })
  title?: string | null;

  @Column({ name: 'linked_order_id', type: 'uuid', nullable: true })
  linkedOrderId?: string | null;

  /** Optional Mini App ID owning this Data Room (null for first-party platform rooms) */
  @Column({ name: 'owner_app_id', type: 'uuid', nullable: true })
  ownerAppId?: string | null;

  @Column({ name: 'data_mode', type: 'varchar', length: 24, nullable: true })
  dataMode?: 'p2p' | 'authoritative' | null;

  @Column({ name: 'visibility', type: 'varchar', length: 16, default: 'private' })
  visibility!: 'public' | 'private';

  @Column({ name: 'max_participants', type: 'int', default: 16 })
  maxParticipants!: number;

  @Column({ name: 'status', type: 'varchar', length: 24, default: 'active' })
  status!: 'active' | 'closed';

  @Column({ name: 'last_activity_at', type: 'timestamp with time zone', default: () => 'CURRENT_TIMESTAMP' })
  lastActivityAt!: Date;
}

@Entity({ name: 'comm_room_members' })
@Index('uq_comm_room_members_room_user', ['roomId', 'userId'], { unique: true })
@Index('idx_comm_room_members_user', ['userId'])
export class CommRoomMember extends BaseEntity {
  @Column({ name: 'room_id', type: 'uuid' })
  roomId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({
    name: 'role',
    type: 'enum',
    enum: CommMemberRole,
    default: CommMemberRole.MEMBER,
  })
  role!: CommMemberRole;
}

@Entity({ name: 'comm_call_sessions' })
@Index('idx_comm_call_sessions_room', ['roomId', 'status'])
export class CommCallSession extends BaseEntity {
  @Column({ name: 'room_id', type: 'uuid' })
  roomId!: string;

  @Column({ name: 'livekit_room_name', type: 'varchar', length: 150, unique: true })
  livekitRoomName!: string;

  @Column({
    name: 'kind',
    type: 'enum',
    enum: CommCallKind,
    default: CommCallKind.AUDIO,
  })
  kind!: CommCallKind;

  @Column({
    name: 'status',
    type: 'enum',
    enum: CommCallStatus,
    default: CommCallStatus.ACTIVE,
  })
  status!: CommCallStatus;

  @Column({ name: 'initiated_by', type: 'uuid' })
  initiatedBy!: string;

  @Column({ name: 'ended_at', type: 'timestamp with time zone', nullable: true })
  endedAt?: Date | null;
}

@Entity({ name: 'comm_sticker_packs' })
export class CommStickerPack extends BaseEntity {
  @Column({ name: 'title', type: 'varchar', length: 100 })
  title!: string;

  @Column({ name: 'author', type: 'varchar', length: 100 })
  author!: string;

  @Column({ name: 'thumbnail_asset_id', type: 'uuid' })
  thumbnailAssetId!: string;

  @Column({ name: 'thumbnail_url', type: 'text' })
  thumbnailUrl!: string;

  @Column({ name: 'is_animated', type: 'boolean', default: false })
  isAnimated!: boolean;

  @Column({ name: 'is_free', type: 'boolean', default: true })
  isFree!: boolean;

  @Column({ name: 'price_cents', type: 'int', default: 0 })
  priceCents!: number;

  @Column({ name: 'is_published', type: 'boolean', default: true })
  isPublished!: boolean;

  @OneToMany(() => CommSticker, (sticker) => sticker.pack, { cascade: true })
  stickers!: CommSticker[];
}

@Entity({ name: 'comm_stickers' })
@Index('idx_comm_stickers_pack_id', ['packId'])
export class CommSticker extends BaseEntity {
  @Column({ name: 'pack_id', type: 'uuid' })
  packId!: string;

  @ManyToOne(() => CommStickerPack, (pack) => pack.stickers, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'pack_id' })
  pack!: CommStickerPack;

  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'asset_url', type: 'text' })
  assetUrl!: string;

  @Column({ name: 'alt_text', type: 'varchar', length: 120, default: '' })
  altText!: string;

  @Column({ name: 'emoji_tags', type: 'text', array: true, default: '{}' })
  emojiTags!: string[];

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;
}

@Entity({ name: 'comm_user_sticker_packs' })
@Index('uq_comm_user_sticker_packs_user_pack', ['userId', 'packId'], {
  unique: true,
})
@Index('idx_comm_user_sticker_packs_user_id', ['userId'])
export class CommUserStickerPack extends ImmutableBaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'pack_id', type: 'uuid' })
  packId!: string;

  @ManyToOne(() => CommStickerPack, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pack_id' })
  pack!: CommStickerPack;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;
}

// ============================================================================
// MINI APP PLATFORM ENTITIES (MiniApps.md §4–7)
// ============================================================================

@Entity({ name: 'mini_apps' })
@Index('uq_mini_apps_slug', ['slug'], { unique: true })
@Index('idx_mini_apps_developer', ['developerUserId'])
export class MiniApp extends BaseEntity {
  @Column({ name: 'slug', type: 'varchar', length: 80 })
  slug!: string;

  @Column({ name: 'developer_user_id', type: 'uuid' })
  developerUserId!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'tagline', type: 'varchar', length: 160, nullable: true })
  tagline?: string | null;

  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string | null;

  @Column({ name: 'icon_url', type: 'varchar', length: 500, nullable: true })
  iconUrl?: string | null;

  @Column({ name: 'category', type: 'varchar', length: 60, default: 'utilities' })
  category!: string;

  @Column({ name: 'requested_scopes', type: 'jsonb', default: () => "'[]'" })
  requestedScopes!: string[];

  @Column({ name: 'latest_version', type: 'varchar', length: 40, nullable: true })
  latestVersion?: string | null;

  @Column({ name: 'is_official', type: 'boolean', default: false })
  isOfficial!: boolean;

  @Column({
    name: 'status',
    type: 'enum',
    enum: MiniAppStatus,
    default: MiniAppStatus.DRAFT,
  })
  status!: MiniAppStatus;
}

@Entity({ name: 'mini_app_versions' })
@Index('uq_mini_app_versions_app_ver', ['appId', 'version'], { unique: true })
export class MiniAppVersion extends BaseEntity {
  @Column({ name: 'app_id', type: 'uuid' })
  appId!: string;

  @Column({ name: 'version', type: 'varchar', length: 40 })
  version!: string;

  /** MinIO object key for the uploaded `.zip` bundle */
  @Column({ name: 'bundle_object_key', type: 'varchar', length: 500 })
  bundleObjectKey!: string;

  @Column({ name: 'bundle_sha256', type: 'varchar', length: 64, nullable: true })
  bundleSha256?: string | null;

  /** Ed25519 base64 signature over `${appId}:${version}:${bundleSha256}` */
  @Column({ name: 'manifest_signature', type: 'text', nullable: true })
  manifestSignature?: string | null;

  @Column({ name: 'release_notes', type: 'text', nullable: true })
  releaseNotes?: string | null;

  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason?: string | null;

  @Column({
    name: 'status',
    type: 'enum',
    enum: MiniAppVersionStatus,
    default: MiniAppVersionStatus.VALIDATING,
  })
  status!: MiniAppVersionStatus;

  /** SHA-256 hex digest of `server/hooks.wasm` when serverHooks are declared */
  @Column({ name: 'wasm_module_sha256', type: 'varchar', length: 64, nullable: true })
  wasmModuleSha256?: string | null;

  /** Validated `serverHooks` block from manifest.json (limits + event/dataroom subscriptions) */
  @Column({ name: 'server_hooks_config', type: 'jsonb', nullable: true })
  serverHooksConfig?: Record<string, unknown> | null;
}

@Entity({ name: 'mini_app_grants' })
@Index('uq_mini_app_grants_user_app', ['userId', 'appId'], { unique: true })
export class MiniAppGrant extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'app_id', type: 'uuid' })
  appId!: string;

  @Column({ name: 'granted_scopes', type: 'jsonb', default: () => "'[]'" })
  grantedScopes!: string[];
}

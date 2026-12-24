export function sharedTypes(): string {
  return 'shared-types';
}

export enum UserRoles {
  USER = 'user',
  SELLER = 'seller',
  ADMIN = 'admin',
}

export enum AccountStatus {
  PROVISIONING = 'provisioning',
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  DELETED_PENDING = 'deleted_pending',
  DELETED = 'deleted',
}


export enum DownstreamService {
  VENDURE = 'vendure',
  BLNK = 'blnk',
  FIREFLY = 'firefly',
  PLEROMA = 'pleroma',
  EJABBERD = 'ejabberd',
  LIVEKIT = 'livekit',
  FALKORDB = 'falkordb',
}

export enum ProvisioningStepState {
  PENDING = 'pending',
  RUNNING = 'running',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  BLOCKED = 'blocked',
}

/**
 * Verified principal attached to `req.user` by JwtAuthGuard (Nest-signed JWT).
 */
export interface AuthenticatedUser {
  userId: string;
  sessionId: string;
  role: UserRoles;
  kycTier: number;
  scopes: string[];
  /** Present when request originates from a Mini App scoped JWT */
  miniAppId?: string;
}

// Define core job actions
export enum CoreJobActions {
  SEND_NOTIFICATION = 'send-notification',
  SEND_EMAIL = 'send-email',
  SET_CONFIGURATION = 'set-configuration',
  SEND_PUSH_NOTIFICATION = 'send-push-notification', // FCM / APNs / VoIP push delivery (from Communications addendum)
  CLEANUP_EVENT_TABLES = 'cleanup-event-tables',     // Scheduled purge of old PUBLISHED event_outbox & events_processed rows
  DEAD_LETTER_ALERT = 'dead-letter-alert',           // Ops alerting / webhook dispatch when dlq.* receives an exhausted event
}

/**
 * Identity domain background jobs (Identity.md §5 & §6).
 */
export enum IdentityJobActions {
  PROVISION_USER_SERVICE = 'identity-provision-user-service', // Per-downstream-service account creation with backoff
  EXECUTE_USER_DELETION = 'identity-execute-user-deletion',   // 30-day delayed grace-period cascade deletion
}

/**
 * Finance domain background jobs (Finance.md §4, §5, §6 & Commerce.md §6).
 */
export enum FinanceJobActions {
  EXPIRE_PAYMENT_INTENT = 'finance-expire-payment-intent',         // Delayed job expiring unpaid QR/invoice intents
  SWEEP_STALE_RESERVATIONS = 'finance-sweep-stale-reservations',   // Reconciles authorized-but-unplaced order holds
  RECONCILE_LEDGER = 'finance-reconcile-ledger',                   // Scheduled Blnk <-> FireFly chain balance diff loop
  EXECUTE_WITHDRAWAL = 'finance-execute-withdrawal',               // Async FireFly on-chain payout execution
}

/**
 * Commerce domain background jobs (Commerce.md §3, §6, §7).
 */
export enum CommerceJobActions {
  PROVISION_SELLER_CHANNEL = 'commerce-provision-seller-channel', // Vendure Channel + root Collection creation
  RELEASE_SELLER_PAYOUT = 'commerce-release-seller-payout',       // Delayed D+1 payout trigger after order.fulfilled
  PURGE_DELETED_SELLER = 'commerce-purge-deleted-seller',         // Post-grace-period hard purge of disabled seller
}

/**
 * Communications domain background jobs (Communications.md §5 & §6).
 */
export enum CommunicationsJobActions {
  PROCESS_MEDIA_EGRESS = 'communications-process-media-egress', // LiveKit recording export verification to MinIO
}

/**
 * Social domain background jobs (Social.md §3 & §6).
 */
export enum SocialJobActions {
  PURGE_DEACTIVATED_ACCOUNT = 'social-purge-deactivated-account', // Post-grace-period Pleroma & FalkorDB cleanup
}

/**
 * Mini App domain background jobs (Mini-App.md §2 & §7).
 */
export enum MiniAppJobActions {
  VALIDATE_BUNDLE = 'miniapp-validate-bundle', // Async static security & CVE scan on uploaded bundle.zip
}


/**
 * Session payload attached to the request after successful
 * OpenID Connect authentication against Authentik.
 */
export interface OidcUser {
    /** Subject identifier from Authentik (`sub` claim / userinfo) */
    userId: string;
    email: string;
    role?: string;
}

/**
 * Asset categories for organizing resources in S3/MinIO.
 * Maps to bucket folder structure: /{category}/{subPath}
 */
export enum AssetCategory {
  IMAGE = 'image',
  AUDIO = 'audio',
  VIDEO = 'video',
  MISC = 'misc',
  COMM = 'comm',
}

/**
 * Asset visibility levels for access control.
 */
export enum AssetVisibility {
  PUBLIC = 'public',        // Accessible without auth (presigned or anonymous)
  AUTHENTICATED = 'authenticated',  // Requires valid user session
  ADMIN_ONLY = 'admin_only',        // Restricted to admins
}

/**
 * NotificationPayload interface
 * Stores metadata about notifications.
 */
export interface NotificationPayload {
  recipientId: string;      // The target User or Account profile UUID
  eventSignature: string;   // e.g., 'call.initiated'
  title: string;            // Generic title metadata indicator
  message: string;          // Human-readable alert body string
  metadata?: any;           // Context variables (transactionIds, amounts, currencies)
}

//User entity interface
export interface IUser {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRoles;
  resetToken: string | null;
  resetTokenExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/**
 * AssetMetadata interface
 * Stores metadata about uploaded assets in Storage.
 */
export interface IAssetMetadata {
  id: string;
  category: AssetCategory;
  assetKey: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  visibility: AssetVisibility;
  ownerId?: string;
  tags?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// EVENT BUS & TRANSACTIONAL OUTBOX TYPES
// ============================================================================

export enum OutboxStatus {
  PENDING = 'pending',
  PUBLISHED = 'published',
  FAILED = 'failed',
}

/**
 * Standardized NATS JetStream event envelope across all domains.
 * Aligns with Identity/Finance/Commerce/Social/Communications/MiniApp contracts
 * and future Apache SeaTunnel -> Apache Doris ingestion.
 */
export interface EventEnvelope<TPayload = Record<string, unknown>> {
  /** ULID or UUID v4 unique event identifier (used for consumer deduplication) */
  id: string;
  /** Dot-delimited subject/event type (e.g., 'identity.user.created') */
  type: string;
  /** Origin domain name (e.g., 'identity', 'finance', 'commerce') */
  domain: string;
  /** ISO-8601 UTC timestamp when the domain state change occurred */
  occurredAt: string;
  /** Primary entity ID for partitioning/ordering (e.g., internal userId, orderId) */
  aggregateId: string;
  /** Optional acting user UUID (standardized for audit & future Doris analytics) */
  actorId?: string;
  /** Distributed tracing correlation ID (`x-request-id`) */
  traceId?: string;
  /** Schema version for forward-compatible payload evolution */
  version: number;
  /** Domain-specific event payload */
  payload: TPayload;
}

export interface EnqueueEventOptions {
  type: string;
  domain: string;
  aggregateId: string;
  payload: Record<string, unknown>;
  actorId?: string;
  traceId?: string;
  version?: number;
  /** Optional deterministic ID for idempotent outbox writes */
  eventId?: string;
}

export enum ApplicationDomains {
  COMMUNICATIONS = 'communications',
  COMMERCE = 'commerce',
  FINANCE = 'finance',
  MINIAPPS = 'miniapps',
  IDENTITY = 'identity',
  SOCIAL = 'social',
}

export enum DomainCommunicationEvents {
  ROOM_CREATED = 'communications.room.created',
  CALL_STARTED = 'communications.call.started',
  CALL_ENDED = 'communications.call.ended',
}

export enum DomainCommerceEvents {
  ORDER_PLACED = 'commerce.order.placed',
  DISPUTE_OPENED = 'commerce.dispute.opened',
  ORDER_SHIPPED = 'commerce.order.shipped',
  SELLER_PROVISIONED = 'commerce.seller.provisioned',
  PAYOUT_RELEASED = 'commerce.payout.released',
}

export enum DomainFinanceEvents {
  RECONCILIATION_ALERT = 'finance.reconciliation.alert',
  RECONCILIATION_MISMATCH = 'finance.reconciliation.mismatch',
  DEPOSIT_CREDITED = 'finance.deposit.credited',
  WITHDRAWAL_CONFIRMED = 'finance.withdrawal.confirmed',
  WITHDRAWAL_FAILED = 'finance.withdrawal.failed',
  WITHDRAWAL_SUBMITTED = 'finance.withdrawal.submitted',
  TRANSFER_COMPLETED = 'finance.transfer.completed',
  INTENT_CREATED = 'finance.intent.created',
  INTENT_CAPTURED = 'finance.intent.captured',
  INTENT_CANCELLED = 'finance.intent.cancelled',
  TOKEN_MINTED = 'finance.token.minted',
  TOKEN_BURNED = 'finance.token.burned',
  ACCOUNT_FROZEN = 'finance.account.frozen',
  ACCOUNT_UNFROZEN = 'finance.account.unfrozen',
}

export enum DomainSocialEvents {
  FOLLOW_CHANGED = 'social.follow.changed',
  POST_CREATED = 'social.post.created',
}

export enum DomainIdentityEvents {
  USER_CREATED = 'identity.user.created',
  USER_DELETE_REQUESTED = 'identity.user.delete_requested',
  USER_PROVISIONED = 'identity.user.provisioned',
  USER_UPDATED = 'identity.user.updated',
}

export enum DomainMiniappEvents {
  VERSION_PUBLISHED = 'miniapp.version.published',
  RECEIPT_CARD = 'miniapp.receipt.card',
}

export interface EventCleanupJobData {
  outboxRetentionDays?: number;
  processedRetentionDays?: number;
  batchSize?: number;
}

export interface NestJwtClaims {
  sub: string;
  sid: string;
  role: UserRoles;
  kycTier?: number;
  scopes?: string[];
  app_id?: string;
}

export interface ProvisionServiceJobData {
  userId: string;
  service: DownstreamService;
  email: string;
  displayName: string | null;
}

// ============================================================================
// FINANCE DOMAIN ENUMS (Finance.md §5 & §9)
// ============================================================================

export enum WalletOwnerType {
  USER = 'user',
  MERCHANT = 'merchant',
  PLATFORM = 'platform',
}

export enum FinanceWalletStatus {
  PROVISIONING = 'provisioning',
  ACTIVE = 'active',
  FROZEN = 'frozen',
  CLOSED = 'closed',
}

export enum FinanceIntentKind {
  P2P = 'p2p',
  MERCHANT_QR = 'merchant_qr',
  COMMERCE_ORDER = 'commerce_order',
  MINIAPP = 'miniapp',
}

export enum FinanceIntentStatus {
  PENDING = 'pending',
  RESERVED = 'reserved',
  CAPTURED = 'captured',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
}

export enum FinanceTransferStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
  REVERSED = 'reversed',
}

export enum FinanceChainAccountRole {
  USER_DEPOSIT = 'user_deposit',
  HOT_WALLET = 'hot_wallet',
  COLD_TREASURY = 'cold_treasury',
}

export enum FinanceOnChainStatus {
  DETECTED = 'detected',
  CONFIRMING = 'confirming',
  CREDITED = 'credited',
  SUBMITTED = 'submitted',
  CONFIRMED = 'confirmed',
  FAILED = 'failed',
}

// ============================================================================
// COMMERCE DOMAIN ENUMS (Commerce.md §4–7)
// ============================================================================

export enum SellerStatus {
  PROVISIONING = 'provisioning',
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  DELETED = 'deleted',
}

export enum CommerceOrderStatus {
  PAYMENT_PENDING = 'payment_pending',
  PAID = 'paid',
  PROCESSING = 'processing',
  SHIPPED = 'shipped',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled',
  RETURN_REQUESTED = 'return_requested',
  REFUNDED = 'refunded',
}

export enum CommerceDisputeStatus {
  OPEN = 'open',
  UNDER_REVIEW = 'under_review',
  RESOLVED_REFUND = 'resolved_refund',
  RESOLVED_RELEASED = 'resolved_released',
  CLOSED = 'closed',
}

export enum CommercePayoutStatus {
  SCHEDULED = 'scheduled',
  RELEASED = 'released',
  HELD_DISPUTE = 'held_dispute',
}

// ============================================================================
// SOCIAL DOMAIN ENUMS (Social.md §4–6)
// ============================================================================

export enum SocialAccountStatus {
  PROVISIONING = 'provisioning',
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  DEACTIVATED = 'deactivated',
}

// ============================================================================
// COMMUNICATIONS DOMAIN ENUMS (Communications.md §4–7)
// ============================================================================

export enum CommRoomKind {
  DM = 'dm',
  GROUP = 'group',
  ORDER = 'order',
  SUPPORT = 'support',
  DATA = 'data',
}

export enum CommMemberRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  MEMBER = 'member',
  SPECTATOR = 'spectator'
}

export enum CommCallKind {
  AUDIO = 'audio',
  VIDEO = 'video',
}

export enum CommCallStatus {
  RINGING = 'ringing',
  ACTIVE = 'active',
  ENDED = 'ended',
}

export enum CommDataRoomMode {
  P2P = 'p2p',
  AUTHORITATIVE = 'authoritative',
}

export enum CommDataRoomStatus {
  ACTIVE = 'active',
  CLOSED = 'closed',
}

// ============================================================================
// MINI APP PLATFORM ENUMS (MiniApps.md §4–7)
// ============================================================================

export enum MiniAppStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  ARCHIVED = 'archived',
}

export enum MiniAppVersionStatus {
  VALIDATING = 'validating',
  PUBLISHED = 'published',
  REJECTED = 'rejected',
  DEPRECATED = 'deprecated',
}

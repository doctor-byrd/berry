export function sharedTypes(): string {
  return 'shared-types';
}

export enum UserRoles {
  USER = 'user',
  ADMIN = 'admin',
}


// Define core job actions
export enum CoreJobActions {
  SEND_NOTIFICATION = 'send-notification',
  SEND_EMAIL = 'send-email',
  SET_CONFIGURATION = 'set-configuration',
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

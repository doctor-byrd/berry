import { UserRoles, AssetCategory, AssetVisibility, OutboxStatus } from "./shared-types";
import { Column, CreateDateColumn, DeleteDateColumn, Entity, PrimaryColumn, UpdateDateColumn, Index } from "typeorm";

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

    @Column({ name: 'email', type: 'varchar', length: 100, unique: true, nullable: false })
    email: string;

    @Column({ name: 'password_hash', type: 'varchar', length: 250, nullable: true })
    passwordHash: string | null;

    @Column({
        name: 'role',
        type: 'enum',
        enum: UserRoles,
        default: UserRoles.USER,
    })
    role: UserRoles;

    @Column({ name: 'external_id', type: 'varchar', length: 255, unique: true, nullable: true })
    externalId: string | null;

    @Column({ name: 'reset_token', type: 'varchar', length: 255, nullable: true })
    resetToken: string | null;

    @Column({ name: 'reset_token_expires_at', type: 'timestamp', nullable: true })
    resetTokenExpiresAt: Date | null;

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

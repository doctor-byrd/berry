import { environment } from "./environment";
import { RetentionPolicy, StorageType, DiscardPolicy  } from 'nats';

// Database options
export enum DatabaseOptions {
    DATABASE_TYPE = 'postgres'
}

// Define max number of concurrent jobs to process
export enum QueueConcurrency {
    EMAILS = 10,
    NOTIFICATIONS = 10,
    REPORTS = 10,
}

// Define BullMQ configurations
export enum BullMQOptions {
    ATTEMPTS = 3,
    BACKOFF_TYPE = 'exponential',
    BACKOFF_DELAY = 1000,
    REMOVE_ON_COMPLETE_COUNT = 1000,
    REMOVE_ON_FAIL_COUNT = 5000,
}

// Define encryption options
export enum EncryptionOptions {
    SALT_ROUNDS = 10,
}

// Pagination configs
export enum PaginationOptions {
    DEFAULT_ORIGIN = '',
    DEFAULT_LIMIT = 20,
    DEFAULT_MAX_LIMIT = 100,
}

// Default JWT expiry options
export enum JWT_EXPIRY_OPTIONS {
  FIFTEEN_MINUTES = '15m'
}

// Default rate limit options
export enum RateLimitDefaultOptions {
    ONE_SECOND = 1000,
    ONE_MINUTE = 60000,
    LIMIT = 100,
}

// Default Redis TTL options
export enum CacheTTLDefaultOptions {
    ONE_MINUTE = 60000,
}

// Default NATS Jetstream options
export const GeneralAppStreamConfig = {
      name: 'APP_STREAM',                 // A non-business specific generic stream name
      subjects: ['app.>'],                // Matches any topic starting with "app." (e.g., app.users, app.logs)
      retention: RetentionPolicy.Limits,  // Keeps messages based on limit thresholds [2]
      max_msgs: 1000000,              // Retains the last one million records before purging old data [2]
}

// Define auth options
export const AuthOptions = {
    ISSUER_URL: environment.OIDC_ISSUER_URL,
    CLIENT_ID: environment.OIDC_CLIENT_ID,
    CLIENT_SECRET: environment.OIDC_CLIENT_SECRET,
    REDIRECT_URI: environment.OIDC_REDIRECT_URI,
    POST_LOGOUT_REDIRECT_URI: environment.OIDC_POST_LOGOUT_REDIRECT_URI,
    SCOPES: (environment.OIDC_SCOPES).split(' '),
};

// Default S3 options, uses MinIO
export const DevS3Options = {
    ENDPOINT: 'localhost',
    PORT: 9000,
    ACCESS_KEY: 'dev_minio_admin',
    SECRET_KEY: 'dev_minio_password',
    SSL: false,
    BUCKET_NAME: 'hub-assets'
} as const

export const DomainStreamConfigs = [
  GeneralAppStreamConfig,
  {
    name: 'IDENTITY',
    subjects: ['identity.>'],
    retention: RetentionPolicy.Limits,
    storage: StorageType.File,
    discard: DiscardPolicy.Old,
    max_msgs: 2_000_000,
    max_age: 30 * 24 * 60 * 60 * 1_000_000_000, // 30 days in nanoseconds
  },
  {
    name: 'PROVISIONING',
    subjects: ['provisioning.>'],
    retention: RetentionPolicy.Limits,
    storage: StorageType.File,
    discard: DiscardPolicy.Old,
    max_msgs: 2_000_000,
    max_age: 30 * 24 * 60 * 60 * 1_000_000_000,
  },
  {
    name: 'FINANCE',
    subjects: ['finance.>'],
    retention: RetentionPolicy.Limits,
    storage: StorageType.File,
    discard: DiscardPolicy.Old,
    max_msgs: 5_000_000,
    max_age: 90 * 24 * 60 * 60 * 1_000_000_000, // 90 days retention for audit/replay
  },
  {
    name: 'COMMERCE',
    subjects: ['commerce.>'],
    retention: RetentionPolicy.Limits,
    storage: StorageType.File,
    discard: DiscardPolicy.Old,
    max_msgs: 5_000_000,
    max_age: 60 * 24 * 60 * 60 * 1_000_000_000,
  },
  {
    name: 'COMMUNICATIONS',
    subjects: ['communications.>'],
    retention: RetentionPolicy.Limits,
    storage: StorageType.File,
    discard: DiscardPolicy.Old,
    max_msgs: 2_000_000,
    max_age: 14 * 24 * 60 * 60 * 1_000_000_000,
  },
  {
    name: 'SOCIAL',
    subjects: ['social.>'],
    retention: RetentionPolicy.Limits,
    storage: StorageType.File,
    discard: DiscardPolicy.Old,
    max_msgs: 5_000_000,
    max_age: 30 * 24 * 60 * 60 * 1_000_000_000,
  },
  {
    name: 'MINIAPP',
    subjects: ['miniapp.>'],
    retention: RetentionPolicy.Limits,
    storage: StorageType.File,
    discard: DiscardPolicy.Old,
    max_msgs: 2_000_000,
    max_age: 30 * 24 * 60 * 60 * 1_000_000_000,
  },
  {
    name: 'DLQ',
    subjects: ['dlq.>'],
    retention: RetentionPolicy.Limits,
    storage: StorageType.File,
    discard: DiscardPolicy.Old,
    max_msgs: 1_000_000,
    max_age: 90 * 24 * 60 * 60 * 1_000_000_000,
  },
];

// Default ledger options
export const DefaultLedgerOptions = {
    LEDGER_NAME: 'App Main Ledger',
    DEFAULT_CURRENCY: 'USDC',
    DEFAULT_PRECISION: 1_000_000, // 6 decimals
} as const

// Default finance processor options
export const DefaultFinanceProcessorOptions = {
  FIREFLY_NAMESPACE: "default",
  FIREFLY_TOKEN_POOL:"usdc",
  PRIMARY_CHAIN:"besu"
} as const
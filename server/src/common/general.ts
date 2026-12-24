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
    LIMIT = 1000,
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

// Define Bootstrap Auth Options
export enum BootsrapAuthOptions {
  PROVIDER_NAME = 'Default',
  APP_NAME = 'Server',
  APP_SLUG = 'server',
  AUTH_FLOW_SLUG = 'default-provider-implicit-consent',
  MAPPING_NAME = 'App BFF HMAC Signature',
  TRANSPORT_NAME = 'App BFF Webhook',
  RULE_NAME = 'App User Lifecycle Rule'
}

// Default S3 options, uses MinIO
export const DevS3Options = {
    ENDPOINT: 'localhost',
    PORT: 9000,
    ACCESS_KEY: 'dev_minio_admin',
    SECRET_KEY: 'dev_minio_password',
    SSL: false,
    BUCKET_NAME: 'hub-assets'
} as const

export const InternalServiceGuardDefaultOptions = {
  DEFAULT_SERVICE_ID: 'ramp-service',
  WASM_RUNNER_SERVICE_ID: 'wasm-runner',
  MAX_CLOCK_SKEW_SECONDS: 300,
};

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

function extractOrigin(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:19000',
  'http://localhost:19006',
  'http://localhost:8081',
  'http://localhost:3000',
  'http://127.0.0.1:19000',
  'http://127.0.0.1:3000',
];

const ENV_DERIVED_ORIGINS = [
  extractOrigin(environment.BFF_INTERNAL_URL),
  extractOrigin(environment.OIDC_ISSUER_URL),
  extractOrigin(environment.OIDC_REDIRECT_URI),
  extractOrigin(
    environment.STORAGE_ENDPOINT && environment.STORAGE_PORT
      ? `${environment.STORAGE_ENDPOINT}:${environment.STORAGE_PORT}`
      : environment.STORAGE_ENDPOINT,
  ),
  extractOrigin(environment.PLEROMA_URL),
  extractOrigin(environment.VENDURE_SHOP_API_URL),
  ...(environment.CORS_ORIGINS
    ? environment.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : []),
].filter((origin): origin is string => Boolean(origin));

export const CorsOptions = {
  origin: Array.from(new Set([...DEFAULT_DEV_ORIGINS, ...ENV_DERIVED_ORIGINS])),
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'Idempotency-Key',
    'X-Request-Id',
  ],
  credentials: true,
};

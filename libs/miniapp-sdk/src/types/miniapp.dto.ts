import { z } from 'zod';
import { createPagedSchema, PageOptsSchema } from '@project/sdk-core';

// ============================================================================
// SCOPES, STATUSES & MANIFEST SCHEMAS
// ============================================================================

export const MiniAppScopeSchema = z.enum([
  'profile:read',
  'wallet:read',
  'finance:pay',
  'commerce:read',
  'social:share',
  'comm:notify',
  'comm:realtime',
]);
export type MiniAppScope = z.infer<typeof MiniAppScopeSchema>;

export const MiniAppStatusSchema = z.enum([
  'draft',
  'active',
  'suspended',
  'archived',
]);
export type MiniAppStatus = z.infer<typeof MiniAppStatusSchema>;

export const MiniAppVersionStatusSchema = z.enum([
  'validating',
  'published',
  'rejected',
  'deprecated',
]);
export type MiniAppVersionStatus = z.infer<typeof MiniAppVersionStatusSchema>;

// ============================================================================
// CATALOG, BUNDLE LAUNCH & USER CONSENT GRANTS
// ============================================================================

export const MiniAppSummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  developerUserId: z.string().uuid(),
  name: z.string(),
  tagline: z.string().nullable(),
  description: z.string().nullable(),
  iconUrl: z.string().nullable(),
  category: z.string(),
  status: MiniAppStatusSchema,
  isOfficial: z.boolean().default(false),
  latestVersion: z.string().nullable(),
  requestedScopes: z.array(MiniAppScopeSchema),
  createdAt: z.string(),
});
export type MiniAppSummary = z.infer<typeof MiniAppSummarySchema>;

export const PagedMiniAppsSchema = createPagedSchema(MiniAppSummarySchema);

export const MiniAppQuerySchema = PageOptsSchema.extend({
  category: z.string().optional(),
  search: z.string().optional(),
});
export type MiniAppQuery = z.infer<typeof MiniAppQuerySchema>;

export const MiniAppGrantSchema = z.object({
  appId: z.string().uuid(),
  grantedScopes: z.array(MiniAppScopeSchema),
  grantedAt: z.string(),
});
export type MiniAppGrant = z.infer<typeof MiniAppGrantSchema>;

export const GrantConsentInputSchema = z.object({
  scopes: z.array(MiniAppScopeSchema),
});
export type GrantConsentInput = z.infer<typeof GrantConsentInputSchema>;

export const MiniAppLaunchBundleSchema = z.object({
  app: MiniAppSummarySchema,
  version: z.string(),
  bundleDownloadUrl: z.string(),
  bundleSha256: z.string(),
  /** Ed25519 signature (base64) over `${app.id}:${version}:${bundleSha256}` */
  manifestSignature: z.string(),
  /** Host public key (SPKI PEM or base64) so mobile host verifies signature offline */
  signingPublicKey: z.string(),
  grantedScopes: z.array(MiniAppScopeSchema),
  /** Short-lived Mini-App-scoped JWT (`aud: 'miniapp'`) */
  scopedAccessToken: z.string(),
  expiresAt: z.string(),
});
export type MiniAppLaunchBundle = z.infer<typeof MiniAppLaunchBundleSchema>;

export const ServerHookSubscriptionSchema = z.object({
  event: z.string().min(1),
  handler: z.string().min(1),
  requiredScopes: z.array(MiniAppScopeSchema).default([]),
  mode: z.enum(['async', 'realtime']).default('async'),
});
export type ServerHookSubscription = z.infer<typeof ServerHookSubscriptionSchema>;

export const ServerHooksManifestSchema = z.object({
  runtime: z.literal('wasm-worker-v1').default('wasm-worker-v1'),
  module: z.string().min(1).default('server/hooks.wasm'),
  moduleSha256: z.string().regex(/^[a-f0-9]{64}$/i),
  limits: z
    .object({
      maxMemoryMb: z.number().int().min(1).max(64).default(16),
      maxExecutionMs: z.number().int().min(5).max(500).default(50),
    })
    .default({
      maxMemoryMb: 16,
      maxExecutionMs: 50,
    }),
  subscriptions: z.array(ServerHookSubscriptionSchema).min(1),
});
export type ServerHooksManifest = z.infer<typeof ServerHooksManifestSchema>;

export const MiniAppManifestSchema = z.object({
  manifestVersion: z.string().default('1.0.0'),
  appId: z.string().min(3).max(80),
  name: z.string().min(2).max(100),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Must be semver (e.g. 1.0.0)'),
  entryPoint: z.string().default('index.html'),
  scopes: z.array(MiniAppScopeSchema).default([]),
  iconPath: z.string().optional(),
  allowedDomains: z.array(z.string()).default([]),
  serverHooks: ServerHooksManifestSchema.optional(),
});
export type MiniAppManifest = z.infer<typeof MiniAppManifestSchema>;

// ============================================================================
// DEVELOPER PORTAL / BUNDLE SUBMISSION DTOs
// ============================================================================

export const RegisterMiniAppInputSchema = z.object({
  slug: z
    .string()
    .min(3)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  name: z.string().min(2).max(100),
  tagline: z.string().max(140).optional(),
  description: z.string().max(2000).optional(),
  category: z.string().min(2).max(50).default('utilities'),
  requestedScopes: z.array(MiniAppScopeSchema).default([]),
});
export type RegisterMiniAppInput = z.infer<typeof RegisterMiniAppInputSchema>;

export const SubmitMiniAppVersionInputSchema = z.object({
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  /** Asset ID of the uploaded `.zip` bundle in MinIO (`StorageController`) */
  bundleAssetId: z.string().uuid(),
  releaseNotes: z.string().max(1000).optional(),
});
export type SubmitMiniAppVersionInput = z.infer<
  typeof SubmitMiniAppVersionInputSchema
>;

export const MiniAppVersionDtoSchema = z.object({
  id: z.string().uuid(),
  appId: z.string().uuid(),
  version: z.string(),
  status: MiniAppVersionStatusSchema,
  bundleSha256: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  createdAt: z.string(),
});
export type MiniAppVersionDto = z.infer<typeof MiniAppVersionDtoSchema>;

// ============================================================================
// HOST <-> GUEST WEBVIEW BRIDGE PROTOCOL
// ============================================================================

export const BridgeTopicSchema = z.enum([
  'superapp:getContext',
  'superapp:getWallet',
  'superapp:requestPayment',
  'superapp:shareToFeed',
  'superapp:createDataRoom',
  'superapp:joinDataRoom',
  'superapp:listDataRooms',
  'superapp:sendData',
  'superapp:leaveDataRoom',
  'superapp:wasm',
  'superapp:close',
]);
export type BridgeTopic = z.infer<typeof BridgeTopicSchema>;

const SafeNumericString = z.string().min(1).max(128);
const SafeTextString = z.string().max(65_536);

export const WasmBridgePayloadSchema = z.discriminatedUnion('fn', [
  // Ledger (Minor-Unit Math & Formatting)
  z.object({
    fn: z.literal('addMinorUnits'),
    a: SafeNumericString,
    b: SafeNumericString,
  }),
  z.object({
    fn: z.literal('subMinorUnits'),
    a: SafeNumericString,
    b: SafeNumericString,
  }),
  z.object({
    fn: z.literal('compareMinorUnits'),
    a: SafeNumericString,
    b: SafeNumericString,
  }),
  z.object({
    fn: z.literal('formatMinorUnits'),
    minorStr: SafeNumericString,
    decimals: z.number().int().min(0).max(36),
    symbol: z.string().max(16).optional(),
  }),
  z.object({
    fn: z.literal('parseMajorToMinor'),
    majorStr: SafeNumericString,
    decimals: z.number().int().min(0).max(36),
  }),
  z.object({
    fn: z.literal('splitMinorEqual'),
    totalMinor: SafeNumericString,
    count: z.number().int().min(1).max(1_000),
  }),

  // Codec (Hashing & Checksums over UTF-8 text or Base64 bytes)
  z.object({
    fn: z.literal('sha256Hex'),
    data: SafeTextString,
    encoding: z.enum(['utf8', 'base64']).default('utf8'),
  }),
  z.object({
    fn: z.literal('crc32Hex'),
    data: SafeTextString,
    encoding: z.enum(['utf8', 'base64']).default('utf8'),
  }),
  z.object({
    fn: z.literal('fnv1a64Hex'),
    data: SafeTextString,
    encoding: z.enum(['utf8', 'base64']).default('utf8'),
  }),

  // Deterministic PRNG & Shuffling (LiveKit Data Rooms / Raffles)
  z.object({
    fn: z.literal('seededIntRange'),
    seed: z.string().min(1).max(256),
    index: z.number().int().min(0).max(1_000_000),
    min: z.number().int(),
    max: z.number().int(),
  }),
  z.object({
    fn: z.literal('deterministicShuffleIndices'),
    seed: z.string().min(1).max(256),
    length: z.number().int().min(1).max(1_000),
  }),

  // Text & Social Helpers
  z.object({
    fn: z.literal('countCodePoints'),
    text: SafeTextString,
  }),
  z.object({
    fn: z.literal('extractHashtags'),
    text: SafeTextString,
  }),
  z.object({
    fn: z.literal('normalizeSlug'),
    input: z.string().max(512),
    maxLen: z.number().int().min(1).max(128).default(64),
  }),
]);
export type WasmBridgePayload = z.infer<typeof WasmBridgePayloadSchema>;

export const GetWalletResponseSchema = z.object({
  ownerId: z.string(),
  availableMinor: z.string().regex(/^\d+$/),
  reservedMinor: z.string().regex(/^\d+$/),
  currency: z.string().min(2).max(12),
  decimals: z.number().int().min(0).max(18),
  status: z.enum(['active', 'frozen', 'provisioning']),
});
export type GetWalletResponse = z.infer<typeof GetWalletResponseSchema>;

export const RequestPaymentPayloadSchema = z.object({
  amountMinor: z.string().regex(/^\d+$/, 'Must be integer minor units'),
  currency: z.string().min(2).max(12).optional(),
  memo: z.string().max(240).optional(),
  orderId: z.string().max(128).optional(),
  /** Optional external correlation ID (e.g., rampOrderId) persisted on the Blnk transfer */
  referenceId: z.string().max(128).optional(),
  /** Optional explicit recipient user ID (used by official first-party Mini Apps such as Ramp) */
  payeeUserId: z.string().uuid().optional(),
});
export type RequestPaymentPayload = z.infer<typeof RequestPaymentPayloadSchema>;

export const SendDataBridgePayloadSchema = z.object({
  roomId: z.string().uuid(),
  topic: z.string().min(1).max(120),
  schemaId: z.string().max(120).optional(),
  /** Base64-encoded Protobuf bytes (`Uint8Array`) */
  payloadBase64: z.string(),
  reliable: z.boolean().default(true),
  targetUserIds: z.array(z.string().uuid()).optional(),
});
export type SendDataBridgePayload = z.infer<typeof SendDataBridgePayloadSchema>;

export interface BridgeEventMessage<TData = unknown> {
  event: 'comm:dataReceived' | 'comm:dataRoomClosed';
  data: TData;
}

export interface BridgeRequestMessage<TPayload = unknown> {
  requestId: string;
  topic: BridgeTopic;
  payload?: TPayload;
}

export interface BridgeResponseMessage<TData = unknown> {
  requestId: string;
  ok: boolean;
  data?: TData;
  error?: {
    code: string;
    message: string;
  };
}

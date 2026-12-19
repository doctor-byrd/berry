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

export const MiniAppManifestSchema = z.object({
  appId: z.string().min(3).max(80),
  name: z.string().min(2).max(100),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'Must be semver (e.g. 1.0.0)'),
  entryPoint: z.string().default('index.html'),
  scopes: z.array(MiniAppScopeSchema).default([]),
  iconPath: z.string().optional(),
  allowedDomains: z.array(z.string()).default([]),
});
export type MiniAppManifest = z.infer<typeof MiniAppManifestSchema>;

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
  'superapp:close',
]);
export type BridgeTopic = z.infer<typeof BridgeTopicSchema>;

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

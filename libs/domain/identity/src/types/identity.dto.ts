import { z } from 'zod';

export const UserStatusSchema = z.enum([
  'provisioning',
  'active',
  'suspended',
  'deleted_pending',
  'deleted',
]);
export type UserStatus = z.infer<typeof UserStatusSchema>;

export const FeatureProvisionStateSchema = z.enum([
  'pending',
  'ready',
  'failed',
]);
export type FeatureProvisionState = z.infer<typeof FeatureProvisionStateSchema>;

export const AuthorizeUrlParamsSchema = z.object({
  redirectUri: z.string().url(),
  codeChallenge: z.string().optional(),
  prompt: z.enum(['login', 'consent']).optional(),
  screenHint: z.enum(['login', 'signup']).optional(),
});
export type AuthorizeUrlParams = z.infer<typeof AuthorizeUrlParamsSchema>;

export const AuthorizeUrlResponseSchema = z.object({
  authorizeUrl: z.string().url(),
  state: z.string().min(1),
});
export type AuthorizeUrlResponse = z.infer<typeof AuthorizeUrlResponseSchema>;

export const ExchangeCodeBodySchema = z.object({
  code: z.string().min(1),
  codeVerifier: z.string().min(1),
  redirectUri: z.string().url(),
});
export type ExchangeCodeBody = z.infer<typeof ExchangeCodeBodySchema>;

export const UserProfileSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  displayName: z.string().nullable(),
  role: z.string(),
  kycTier: z.number().int().min(0).default(0),
  status: UserStatusSchema,
  createdAt: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const SessionBundleSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
  profile: UserProfileSchema,
});
export type SessionBundle = z.infer<typeof SessionBundleSchema>;

export const SessionSummarySchema = z.object({
  sessionId: z.string().uuid(),
  scopes: z.array(z.string()),
  profile: UserProfileSchema,
});
export type SessionSummary = z.infer<typeof SessionSummarySchema>;

export const ProvisioningStateSchema = z.object({
  status: UserStatusSchema,
  features: z.object({
    finance: FeatureProvisionStateSchema,
    commerce: FeatureProvisionStateSchema,
    social: FeatureProvisionStateSchema,
    communications: FeatureProvisionStateSchema,
  }),
});
export type ProvisioningState = z.infer<typeof ProvisioningStateSchema>;

export const RequestDeletionResponseSchema = z.object({
  graceEndsAt: z.string(),
});
export type RequestDeletionResponse = z.infer<typeof RequestDeletionResponseSchema>;

export interface AuthorizeUrlQueryDto {
  redirectUri: string;
  codeChallenge: string;
  prompt?: 'login' | 'consent';
  screenHint?: 'login' | 'signup';
}

export interface ExchangeCodeRequestDto {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}

export interface RefreshTokenRequestDto {
  refreshToken: string;
}

export interface IdentityProviderWebhookPayload {
  id?: string;
  event_id?: string;
  action?: string;
  event?: string;
  user?: {
    pk?: string | number;
    sub?: string;
    email?: string;
    name?: string;
    username?: string;
    is_active?: boolean;
    attributes?: Record<string, unknown>;
  };
  context?: Record<string, unknown>;
}

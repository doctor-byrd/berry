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
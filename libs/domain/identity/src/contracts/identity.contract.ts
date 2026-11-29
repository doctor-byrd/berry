import {
  AuthorizeUrlParams,
  AuthorizeUrlResponse,
  ExchangeCodeBody,
  ProvisioningState,
  RequestDeletionResponse,
  SessionBundle,
  SessionSummary,
} from '../types/identity.dto';

export interface IdentityContract {
  getAuthorizeUrl(params: AuthorizeUrlParams): Promise<AuthorizeUrlResponse>;
  exchangeCode(body: ExchangeCodeBody): Promise<SessionBundle>;
  refresh(refreshToken: string): Promise<SessionBundle>;
  logout(refreshToken: string): Promise<void>;
  session(): Promise<SessionSummary>;
  provisioningStatus(): Promise<ProvisioningState>;
  requestDeletion(): Promise<RequestDeletionResponse>;
  reactivate(): Promise<SessionBundle>;
}

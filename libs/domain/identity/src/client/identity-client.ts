import { HttpClient } from '@project/sdk-core';
import { IdentityContract } from '../contracts/identity.contract';
import {
  AuthorizeUrlParams,
  AuthorizeUrlResponse,
  AuthorizeUrlResponseSchema,
  ExchangeCodeBody,
  ProvisioningState,
  ProvisioningStateSchema,
  RequestDeletionResponse,
  RequestDeletionResponseSchema,
  SessionBundle,
  SessionBundleSchema,
  SessionSummary,
  SessionSummarySchema,
} from '../types/identity.dto';

export class IdentityClient implements IdentityContract {
  constructor(private readonly http: HttpClient) {}

  getAuthorizeUrl(params: AuthorizeUrlParams): Promise<AuthorizeUrlResponse> {
    return this.http.get('/v1/identity/auth/url', {
      query: {
        redirectUri: params.redirectUri,
        codeChallenge: params.codeChallenge,
        prompt: params.prompt,
        screenHint: params.screenHint,
      },
      skipAuth: true,
      schema: AuthorizeUrlResponseSchema,
    });
  }

  exchangeCode(body: ExchangeCodeBody): Promise<SessionBundle> {
    return this.http.post('/v1/identity/auth/token', body, {
      skipAuth: true,
      schema: SessionBundleSchema,
    });
  }

  refresh(refreshToken: string): Promise<SessionBundle> {
    return this.http.post(
      '/v1/identity/auth/refresh',
      { refreshToken },
      {
        skipAuth: true,
        schema: SessionBundleSchema,
      },
    );
  }

  logout(refreshToken: string): Promise<void> {
    return this.http.post('/v1/identity/auth/logout', { refreshToken });
  }

  session(): Promise<SessionSummary> {
    return this.http.get('/v1/identity/me', {
      schema: SessionSummarySchema,
    });
  }

  provisioningStatus(): Promise<ProvisioningState> {
    return this.http.get('/v1/identity/me/provisioning', {
      schema: ProvisioningStateSchema,
    });
  }

  requestDeletion(): Promise<RequestDeletionResponse> {
    return this.http.delete('/v1/identity/me', {
      schema: RequestDeletionResponseSchema,
    });
  }

  reactivate(): Promise<SessionBundle> {
    return this.http.post('/v1/identity/me/reactivate', undefined, {
      schema: SessionBundleSchema,
    });
  }
}

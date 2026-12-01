import {
  HttpClient,
  HttpClientConfig,
  TokenStorage,
} from '@project/sdk-core';
import { IdentityClient } from '@project/domain-identity';
import { FinanceClient } from '@project/domain-finance';
import { CommerceClient } from '@project/domain-commerce';
import { SocialClient } from '@project/domain-social';
import { CommunicationsClient } from '@project/domain-communications';
import { MiniAppsClient } from '@project/miniapp-sdk';

export interface PlatformClientConfig {
  baseUrl: string;
  tokenStorage: TokenStorage;
  onSessionExpired?: () => void | Promise<void>;
  fetchImpl?: typeof fetch;
}

export interface PlatformClient {
  http: HttpClient;
  identity: IdentityClient;
  finance: FinanceClient;
  commerce: CommerceClient;
  social: SocialClient;
  comm: CommunicationsClient;
  miniapps: MiniAppsClient;
}

/**
 * Single entrypoint for Expo / React Native and web clients.
 * Shares one HttpClient instance (with single-flight 401 token refresh)
 * across all six SuperApp domains.
 */
export function createPlatformClient(
  config: PlatformClientConfig,
): PlatformClient {
  const httpConfig: HttpClientConfig = {
    baseUrl: config.baseUrl,
    tokenStorage: config.tokenStorage,
    onRefreshTokens: async (refreshToken: string) => {
      try {
        const response = await (config.fetchImpl ?? fetch)(
          `${config.baseUrl.replace(/\/+$/, '')}/v1/identity/auth/refresh`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
          },
        );
        if (!response.ok) {
          throw new Error(`Session refresh failed (${response.status})`);
        }
        const envelope = (await response.json()) as {
          ok?: boolean;
          data?: { accessToken: string; refreshToken: string };
        };
        if (!envelope.ok || !envelope.data) {
          throw new Error('Invalid refresh response envelope');
        }
        return envelope.data;
      } catch (err) {
        await config.onSessionExpired?.();
        throw err;
      }
    },
    fetchImpl: config.fetchImpl,
  };

  const http = new HttpClient(httpConfig);

  return {
    http,
    identity: new IdentityClient(http),
    finance: new FinanceClient(http),
    commerce: new CommerceClient(http),
    social: new SocialClient(http),
    comm: new CommunicationsClient(http),
    miniapps: new MiniAppsClient(http),
  };
}

// Re-export core & domain SDK types so mobile imports from one package
export * from '@project/sdk-core';
export * from '@project/domain-identity';
export * from '@project/domain-finance';
export * from '@project/domain-commerce';
export * from '@project/domain-social';
export * from '@project/domain-communications';
export * from '@project/miniapp-sdk';
export * from './lib/platform-sdk';

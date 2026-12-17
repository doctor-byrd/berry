import { Inject, Injectable, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { createRestAPIClient, mastodon } from 'masto';
import { environment } from '../../common/environment';
import { BffException } from '../../bff';

@Injectable()
export class PleromaClient {
  private readonly logger = new Logger(PleromaClient.name);
  private static readonly APP_CREDS_CACHE_KEY = 'social:pleroma:app_creds';

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  private get baseUrl(): string {
    if (!environment.PLEROMA_URL) {
      throw new BffException(
        'PLEROMA_NOT_CONFIGURED',
        'PLEROMA_URL is not configured',
        500,
      );
    }
    return environment.PLEROMA_URL.replace(/\/+$/, '');
  }

  /**
   * Returns a typed masto.js REST client scoped to the given user or app access token.
   */
  public client(accessToken?: string): mastodon.rest.Client {
    return createRestAPIClient({
      url: this.baseUrl,
      accessToken,
    });
  }

  /**
   * Registers (or retrieves from cache) the BFF OAuth application on Pleroma.
   */
  private async getOrRegisterOAuthApp(forceRefresh = false): Promise<{
    clientId: string;
    clientSecret: string;
  }> {
    if (!forceRefresh) {
      const cached = await this.cacheManager.get<{
        clientId: string;
        clientSecret: string;
      }>(PleromaClient.APP_CREDS_CACHE_KEY);
      if (cached?.clientId && cached?.clientSecret) {
        return cached;
      }
    }

    const app = await this.client().v1.apps.create({
      clientName: 'App Platform BFF',
      redirectUris: 'urn:ietf:wg:oauth:2.0:oob',
      scopes: 'read write follow push',
    });

    if (!app.clientId || !app.clientSecret) {
      throw new BffException(
        'PLEROMA_APP_REG_FAILED',
        'Pleroma did not return OAuth client credentials',
        502,
      );
    }

    const creds = {
      clientId: app.clientId,
      clientSecret: app.clientSecret,
    };

    await this.cacheManager.set(PleromaClient.APP_CREDS_CACHE_KEY, creds, 0);
    return creds;
  }

  /**
   * Obtains an application-level OAuth token via `client_credentials`.
   */
  private async getAppAccessToken(forceRefresh = false): Promise<string> {
    const { clientId, clientSecret } =
      await this.getOrRegisterOAuthApp(forceRefresh);

    const form = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: 'urn:ietf:wg:oauth:2.0:oob',
      grant_type: 'client_credentials',
      scope: 'read write follow push',
    });

    const tokenRes = await fetch(`${this.baseUrl}/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: form.toString(),
    });

    if (!tokenRes.ok) {
      if (!forceRefresh) {
        return this.getAppAccessToken(true);
      }
      const errText = await tokenRes.text().catch(() => '');
      throw new BffException(
        'PLEROMA_APP_TOKEN_FAILED',
        `Failed to obtain Pleroma app token (${tokenRes.status}): ${errText}`,
        502,
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      throw new BffException(
        'PLEROMA_APP_TOKEN_FAILED',
        'Pleroma /oauth/token response missing access_token',
        502,
      );
    }

    return tokenData.access_token;
  }

  /**
   * Provisions an active Pleroma user account and returns its ID + immediately usable user OAuth token.
   */
  async provisionUserAccount(params: {
    handle: string;
    email: string;
    displayName: string;
  }): Promise<{ accountId: string; accessToken: string }> {
    const generatedPassword = crypto.randomUUID() + 'Aa1!';
    const appToken = await this.getAppAccessToken();

    // 1. Register the user account via Mastodon Client API using the app client_credentials token
    const regRes = await fetch(`${this.baseUrl}/api/v1/accounts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${appToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        username: params.handle,
        email: params.email,
        password: generatedPassword,
        agreement: true,
        locale: 'en',
      }),
    });

    if (!regRes.ok) {
      const errText = await regRes.text().catch(() => '');
      this.logger.warn(
        `Pleroma POST /api/v1/accounts failed (${regRes.status}): ${errText}`,
      );
      throw new BffException(
        'PLEROMA_PROVISION_FAILED',
        `Pleroma account creation failed (${regRes.status})`,
        regRes.status === 409 || regRes.status === 422 ? regRes.status : 502,
      );
    }

    const tokenData = (await regRes.json()) as { access_token?: string };
    const accessToken = tokenData.access_token;
    if (!accessToken) {
      throw new BffException(
        'PLEROMA_PROVISION_FAILED',
        'Pleroma did not return an access token',
        502,
      );
    }

    // 2. Verify credentials with the newly minted user token to resolve accountId
    const userClient = this.client(accessToken);
    const me = await userClient.v1.accounts.verifyCredentials();

    // 3. Apply initial display name
    if (params.displayName) {
      await userClient.v1.accounts.updateCredentials({
        displayName: params.displayName,
      });
    }

    return { accountId: me.id, accessToken };
  }

  /**
   * Uploads a binary buffer to Pleroma media storage via masto.js v2 media API.
   */
  async uploadMediaBuffer(params: {
    token: string;
    buffer: Buffer;
    filename: string;
    mimeType: string;
    description?: string;
  }): Promise<mastodon.v1.MediaAttachment> {
    const blob = new Blob([new Uint8Array(params.buffer)], {
      type: params.mimeType,
    });
    return this.client(params.token).v2.media.create({
      file: blob,
      description: params.description,
    });
  }
}

import { Inject, Injectable, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { environment } from '../../common/environment';
import { BffException } from '../../bff';

export interface GtsAccount {
  id: string;
  username: string;
  acct: string;
  display_name: string;
  note: string;
  avatar: string;
  header: string;
  followers_count: number;
  following_count: number;
  statuses_count: number;
}

export interface GtsRelationship {
  id: string;
  following: boolean;
  followed_by: boolean;
  blocking: boolean;
  muting: boolean;
}

export interface GtsMediaAttachment {
  id: string;
  type: 'image' | 'video' | 'audio' | 'unknown';
  url: string;
  preview_url: string | null;
  description: string | null;
}

export interface GtsStatus {
  id: string;
  created_at: string;
  content: string;
  visibility: 'public' | 'unlisted' | 'private' | 'direct';
  in_reply_to_id: string | null;
  reblog: GtsStatus | null;
  account: GtsAccount;
  media_attachments: GtsMediaAttachment[];
  tags: Array<{ name: string }>;
  favourites_count: number;
  reblogs_count: number;
  replies_count: number;
  favourited?: boolean;
  reblogged?: boolean;
  bookmarked?: boolean;
}

export interface GtsStatusContext {
  ancestors: GtsStatus[];
  descendants: GtsStatus[];
}

@Injectable()
export class GotosocialClient {
  private readonly logger = new Logger(GotosocialClient.name);
  private static readonly APP_CREDS_CACHE_KEY = 'social:gotosocial:app_creds';

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  private get baseUrl(): string {
    return environment.GOTOSOCIAL_URL.replace(/\/+$/, '');
  }


  private async getOrRegisterOAuthApp(forceRefresh = false): Promise<{
    clientId: string;
    clientSecret: string;
  }> {
    if (!forceRefresh) {
      const cached = await this.cacheManager.get<{
        clientId: string;
        clientSecret: string;
      }>(GotosocialClient.APP_CREDS_CACHE_KEY);
      if (cached?.clientId && cached?.clientSecret) {
        return cached;
      }
    }

    const appRes = await fetch(`${this.baseUrl}/api/v1/apps`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_name: 'App Platform BFF',
        redirect_uris: 'urn:ietf:wg:oauth:2.0:oob',
        scopes: 'read write follow push',
      }),
    });

    if (!appRes.ok) {
      const errText = await appRes.text().catch(() => '');
      throw new BffException(
        'GOTOSOCIAL_APP_REG_FAILED',
        `Failed to register GoToSocial OAuth app (${appRes.status}): ${errText}`,
        502,
      );
    }

    const appData = (await appRes.json()) as {
      client_id: string;
      client_secret: string;
    };

    const creds = {
      clientId: appData.client_id,
      clientSecret: appData.client_secret,
    };

    await this.cacheManager.set(GotosocialClient.APP_CREDS_CACHE_KEY, creds, 0);
    return creds;
  }

  /**
   * Provisions a GoToSocial user account & scoped OAuth token via Client API.
   */
  async provisionUserAccount(params: {
    handle: string;
    email: string;
    displayName: string;
  }): Promise<{ accountId: string; accessToken: string }> {
    const generatedPassword = crypto.randomUUID() + 'Aa1!';

    // 1. Register the account via POST /api/v1/accounts using GOTOSOCIAL_ADMIN_TOKEN
    const tokenRes = await this.request<{ access_token?: string }>(
      '/api/v1/accounts',
      {
        method: 'POST',
        token: environment.GOTOSOCIAL_ADMIN_TOKEN,
        body: {
          username: params.handle,
          email: params.email,
          password: generatedPassword,
          agreement: true,
          reason: 'Automated platform BFF user account provisioning',
        },
      },
    );

    const accessToken = tokenRes.access_token;
    if (!accessToken) {
      throw new BffException(
        'GOTOSOCIAL_PROVISION_FAILED',
        'GoToSocial did not return an access token',
        502,
      );
    }

    // 2. Resolve the newly created account ID via admin search
    const matches = await this.request<GtsAccount[]>(
      '/api/v1/accounts/search',
      {
        method: 'GET',
        token: environment.GOTOSOCIAL_ADMIN_TOKEN,
        query: { q: params.handle, limit: 5 },
      },
    );

    const account = matches.find(
      (a) => a.username.toLowerCase() === params.handle.toLowerCase(),
    );

    if (!account?.id) {
      throw new BffException(
        'GOTOSOCIAL_PROVISION_FAILED',
        `GoToSocial account [${params.handle}] not found after creation`,
        502,
      );
    }

    return { accountId: account.id, accessToken };
  }

  async request<T>(
    path: string,
    opts: {
      method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
      token: string;
      query?: Record<string, string | number | boolean | undefined>;
      body?: Record<string, unknown>;
    },
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (opts.query) {
      for (const [k, v] of Object.entries(opts.query)) {
        if (v !== undefined && v !== null && v !== '') {
          url.searchParams.set(k, String(v));
        }
      }
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${opts.token}`,
      Accept: 'application/json',
    };

    if (opts.body) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(url.toString(), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      this.logger.warn(
        `GoToSocial ${opts.method ?? 'GET'} ${path} failed (${response.status}): ${errText}`,
      );
      throw new BffException(
        'SOCIAL_UPSTREAM_ERROR',
        `Social engine request failed (${response.status})`,
        response.status === 401 || response.status === 403 || response.status >= 500
          ? 502
          : response.status,
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  /**
   * Uploads a binary media buffer (fetched from MinIO) to GoToSocial `/api/v2/media`.
   */
  async uploadMediaBuffer(params: {
    token: string;
    buffer: Buffer;
    filename: string;
    mimeType: string;
    description?: string;
  }): Promise<GtsMediaAttachment> {
    const form = new FormData();
    const blob = new Blob([new Uint8Array(params.buffer)], {
      type: params.mimeType,
    });
    form.append('file', blob, params.filename);
    if (params.description) {
      form.append('description', params.description);
    }

    const response = await fetch(`${this.baseUrl}/api/v2/media`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.token}`,
      },
      body: form,
    });

    if (!response.ok) {
      throw new BffException(
        'SOCIAL_MEDIA_UPLOAD_FAILED',
        'Failed to attach media to post',
        502,
      );
    }

    return (await response.json()) as GtsMediaAttachment;
  }
}

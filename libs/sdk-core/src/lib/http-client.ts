import { z } from 'zod';
import { ApiResult, SdkError } from './errors';
import { AuthTokens, TokenStorage } from './storage';

export interface RequestOptions<TResponse = unknown> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
  /** Optional Idempotency-Key header (required for Finance mutations) */
  idempotencyKey?: string;
  /** Skip Bearer token injection (e.g. public auth URL / code exchange endpoints) */
  skipAuth?: boolean;
  /** Optional Zod schema to validate and parse `data` at runtime */
  schema?: z.ZodType<TResponse>;
  signal?: AbortSignal;
}

export interface HttpClientConfig {
  baseUrl: string;
  tokenStorage?: TokenStorage;
  /** Optional override for custom token retrieval */
  getToken?: () => Promise<string | null>;
  /** Called automatically on 401 when a refreshToken is available */
  onRefreshTokens?: (refreshToken: string) => Promise<AuthTokens>;
  /** Fired if token refresh fails so the UI can redirect to login */
  onAuthFailure?: () => void | Promise<void>;
  fetchImpl?: typeof fetch;
}

export class HttpClient {
  private readonly baseUrl: string;
  private readonly tokenStorage?: TokenStorage;
  private readonly getTokenOverride?: () => Promise<string | null>;
  private readonly onRefreshTokens?: (refreshToken: string) => Promise<AuthTokens>;
  private readonly onAuthFailure?: () => void | Promise<void>;
  private readonly fetchFn: typeof fetch;

  // Single-flight refresh mutex + queued waiters
  private refreshPromise: Promise<string | null> | null = null;

  constructor(config: HttpClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.tokenStorage = config.tokenStorage;
    this.getTokenOverride = config.getToken;
    this.onRefreshTokens = config.onRefreshTokens;
    this.onAuthFailure = config.onAuthFailure;
    this.fetchFn = config.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  async request<TResponse = void>(
    options: RequestOptions<TResponse>,
  ): Promise<TResponse> {
    return this.executeRequest<TResponse>(options, false);
  }

  get<TResponse>(
    path: string,
    opts?: Omit<RequestOptions<TResponse>, 'method' | 'path'>,
  ): Promise<TResponse> {
    return this.request<TResponse>({ ...opts, method: 'GET', path });
  }

  post<TResponse>(
    path: string,
    body?: unknown,
    opts?: Omit<RequestOptions<TResponse>, 'method' | 'path' | 'body'>,
  ): Promise<TResponse> {
    return this.request<TResponse>({ ...opts, method: 'POST', path, body });
  }

  patch<TResponse>(
    path: string,
    body?: unknown,
    opts?: Omit<RequestOptions<TResponse>, 'method' | 'path' | 'body'>,
  ): Promise<TResponse> {
    return this.request<TResponse>({ ...opts, method: 'PATCH', path, body });
  }

  delete<TResponse>(
    path: string,
    opts?: Omit<RequestOptions<TResponse>, 'method' | 'path'>,
  ): Promise<TResponse> {
    return this.request<TResponse>({ ...opts, method: 'DELETE', path });
  }

  private async executeRequest<TResponse>(
    options: RequestOptions<TResponse>,
    isRetry: boolean,
  ): Promise<TResponse> {
    const url = this.buildUrl(options.path, options.query);
    const requestId = this.generateRequestId();

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'x-request-id': requestId,
      ...options.headers,
    };

    if (options.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    const isFormData =
      typeof FormData !== 'undefined' && options.body instanceof FormData;
    if (options.body !== undefined && !isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    if (!options.skipAuth) {
      const token = await this.resolveAccessToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    let response: Response;
    try {
      response = await this.fetchFn(url, {
        method: options.method ?? 'GET',
        headers,
        body:
          options.body === undefined
            ? undefined
            : isFormData
              ? (options.body as FormData)
              : JSON.stringify(options.body),
        signal: options.signal,
      });
    } catch (networkErr) {
      throw new SdkError({
        code: 'NETWORK_ERROR',
        message:
          networkErr instanceof Error
            ? networkErr.message
            : 'Network request failed',
        requestId,
      });
    }

    // Handle 401 with single-flight refresh + replay
    if (
      response.status === 401 &&
      !isRetry &&
      !options.skipAuth &&
      this.onRefreshTokens &&
      this.tokenStorage
    ) {
      const newAccessToken = await this.queueTokenRefresh();
      if (newAccessToken) {
        return this.executeRequest<TResponse>(options, true);
      }
    }

    const serverRequestId = response.headers.get('x-request-id') ?? requestId;

    if (response.status === 204) {
      return undefined as TResponse;
    }

    let rawJson: unknown;
    try {
      rawJson = await response.json();
    } catch {
      if (!response.ok) {
        throw new SdkError({
          code: `HTTP_${response.status}`,
          message: response.statusText || 'Request failed',
          status: response.status,
          requestId: serverRequestId,
        });
      }
      return undefined as TResponse;
    }

    // Unwrap BFF ApiResult<T> envelope if present
    if (this.isApiResult(rawJson)) {
      if (rawJson.ok === false && 'error' in rawJson) {
        throw new SdkError({
          ...rawJson.error,
          status: rawJson.error.status ?? response.status,
          requestId: rawJson.error.requestId ?? serverRequestId,
        });
      }
      if (rawJson.ok === true && 'data' in rawJson) {
        return this.validatePayload(rawJson.data, options.schema, serverRequestId);
      }
    }

    if (!response.ok) {
      const errObj = rawJson as Record<string, unknown>;
      throw new SdkError({
        code: typeof errObj?.['code'] === 'string' ? errObj?.['code'] : `HTTP_${response.status}`,
        message:
          typeof errObj?.['message'] === 'string'
            ? errObj?.['message']
            : response.statusText || 'Request failed',
        details: errObj?.['details'],
        status: response.status,
        requestId: serverRequestId,
      });
    }

    return this.validatePayload(rawJson, options.schema, serverRequestId);
  }

  private validatePayload<TResponse>(
    data: unknown,
    schema: z.ZodType<TResponse> | undefined,
    requestId: string,
  ): TResponse {
    if (!schema) {
      return data as TResponse;
    }

    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      throw new SdkError({
        code: 'RESPONSE_VALIDATION_ERROR',
        message: 'Server response failed SDK schema validation',
        details: parsed.error.flatten(),
        requestId,
      });
    }
    return parsed.data;
  }

  private async resolveAccessToken(): Promise<string | null> {
    if (this.getTokenOverride) {
      return this.getTokenOverride();
    }
    if (this.tokenStorage) {
      const tokens = await this.tokenStorage.getTokens();
      return tokens?.accessToken ?? null;
    }
    return null;
  }

  /**
   * Ensures only one refresh request runs when multiple concurrent calls receive 401.
   */
  private async queueTokenRefresh(): Promise<string | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const current = await this.tokenStorage?.getTokens();
        if (!current?.refreshToken || !this.onRefreshTokens) {
          return null;
        }

        const updated = await this.onRefreshTokens(current.refreshToken);
        await this.tokenStorage?.setTokens(updated);
        return updated.accessToken;
      } catch {
        await this.tokenStorage?.clearTokens();
        if (this.onAuthFailure) {
          await this.onAuthFailure();
        }
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private buildUrl(
    path: string,
    query?: Record<string, string | number | boolean | undefined | null>,
  ): string {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${normalizedPath}`);

    if (query) {
      for (const [key, val] of Object.entries(query)) {
        if (val !== undefined && val !== null) {
          url.searchParams.set(key, String(val));
        }
      }
    }

    return url.toString();
  }

  private isApiResult(val: unknown): val is ApiResult<unknown> {
    return (
      typeof val === 'object' &&
      val !== null &&
      'ok' in val &&
      typeof (val as { ok: unknown }).ok === 'boolean'
    );
  }

  private generateRequestId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

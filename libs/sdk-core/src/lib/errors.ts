export interface SdkErrorPayload {
  code: string;
  message: string;
  details?: unknown;
  requestId?: string;
  status?: number;
}

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: SdkErrorPayload };

/**
 * Normalized error thrown by all @project/domain-* clients.
 * Designed to be caught cleanly in TanStack Query `onError` handlers.
 */
export class SdkError extends Error {
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;
  readonly status?: number;

  constructor(payload: SdkErrorPayload) {
    super(payload.message);
    this.name = 'SdkError';
    this.code = payload.code;
    this.details = payload.details;
    this.requestId = payload.requestId;
    this.status = payload.status;
    Object.setPrototypeOf(this, SdkError.prototype);
  }

  static isSdkError(err: unknown): err is SdkError {
    return err instanceof SdkError || (typeof err === 'object' && err !== null && (err as { name?: string }).name === 'SdkError');
  }
}

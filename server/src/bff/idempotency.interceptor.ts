import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
  SetMetadata,
  UseInterceptors,
  applyDecorators,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Observable, from, of, throwError } from 'rxjs';
import { catchError, mergeMap } from 'rxjs/operators';
import { createHash } from 'crypto';
import { AuthenticatedUser } from '@project/shared-types';
import { BffException } from './bff.exception';
import { RequestWithId } from './request-id.middleware';

export const IDEMPOTENT_OPTIONS_KEY = 'bff:idempotent_options';

export interface IdempotentOptions {
  /** Whether Idempotency-Key header is mandatory (default: true) */
  required?: boolean;
  /** Cache TTL in milliseconds (default: 24 hours) */
  ttlMs?: number;
}

interface StoredIdempotencyRecord {
  status: 'in_flight' | 'completed';
  requestHash: string;
  response?: unknown;
}

/**
 * Decorator for mutating BFF endpoints (Finance transfers, Commerce checkouts, etc.).
 * Enforces Idempotency-Key header validation, concurrent duplicate blocking,
 * payload hash verification, and 24-hour deterministic response replay via Valkey.
 */
export function Idempotent(options: IdempotentOptions = {}) {
  return applyDecorators(
    SetMetadata(IDEMPOTENT_OPTIONS_KEY, {
      required: options.required ?? true,
      ttlMs: options.ttlMs ?? 24 * 60 * 60 * 1000,
    }),
    UseInterceptors(IdempotencyInterceptor),
  );
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    const options = this.reflector.getAllAndOverride<IdempotentOptions>(
      IDEMPOTENT_OPTIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!options) {
      return next.handle();
    }

    const req = context
      .switchToHttp()
      .getRequest<RequestWithId & { user?: AuthenticatedUser }>();

    const rawKey = req.header('idempotency-key')?.trim();

    if (!rawKey) {
      if (options.required !== false) {
        throw new BffException(
          'IDEMPOTENCY_KEY_REQUIRED',
          'Header "Idempotency-Key" is required for this operation',
          400,
        );
      }
      return next.handle();
    }

    if (rawKey.length > 128) {
      throw new BffException(
        'INVALID_IDEMPOTENCY_KEY',
        'Idempotency-Key must not exceed 128 characters',
        400,
      );
    }

    const principal = req.user?.userId ?? 'anonymous';
    const routeSignature = `${req.method}:${req.route?.path ?? req.path}`;
    const cacheKey = `idemp:${principal}:${routeSignature}:${rawKey}`;
    const requestHash = this.computeRequestHash(req.body);
    const ttlMs = options.ttlMs ?? 24 * 60 * 60 * 1000;

    return from(this.cacheManager.get<StoredIdempotencyRecord>(cacheKey)).pipe(
      mergeMap((existing) => {
        if (existing) {
          if (existing.requestHash !== requestHash) {
            throw new BffException(
              'IDEMPOTENCY_KEY_REUSE_MISMATCH',
              'Idempotency-Key was already used with a different request payload',
              409,
            );
          }

          if (existing.status === 'in_flight') {
            throw new BffException(
              'IDEMPOTENCY_IN_FLIGHT',
              'A request with this Idempotency-Key is currently being processed',
              409,
            );
          }

          return of(existing.response);
        }

        const inFlightRecord: StoredIdempotencyRecord = {
          status: 'in_flight',
          requestHash,
        };

        return from(
          this.cacheManager.set(cacheKey, inFlightRecord, 60_000),
        ).pipe(
          mergeMap(() =>
            next.handle().pipe(
              mergeMap((response) => {
                const completedRecord: StoredIdempotencyRecord = {
                  status: 'completed',
                  requestHash,
                  response,
                };
                return from(
                  this.cacheManager.set(cacheKey, completedRecord, ttlMs),
                ).pipe(mergeMap(() => of(response)));
              }),
              catchError((err) =>
                from(this.cacheManager.del(cacheKey)).pipe(
                  mergeMap(() => throwError(() => err)),
                ),
              ),
            ),
          ),
        );
      }),
    );
  }

  private computeRequestHash(body: unknown): string {
    const serialized = JSON.stringify(body ?? {});
    return createHash('sha256').update(serialized).digest('hex');
  }
}

import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiResult } from '@project/sdk-core';
import { RequestWithId } from './request-id.middleware';

/**
 * Wraps successful responses on `/v1/*` routes into the canonical
 * `ApiResult<T>` envelope (`{ ok: true, data }`).
 * Legacy `/api/*` routes pass through unchanged during incremental migration.
 */
@Injectable()
export class ApiResultInterceptor<T>
  implements NestInterceptor<T, ApiResult<T> | T>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiResult<T> | T> {
    const req = context.switchToHttp().getRequest<RequestWithId>();
    const path = req.originalUrl ?? req.url ?? '';

    // Only wrap versioned BFF routes (/v1/... or /api/v1/...)
    const isBffRoute = /^(\/api)?\/v1(\/|$)/.test(path);
    if (!isBffRoute) {
      return next.handle();
    }

    return next.handle().pipe(
      map((data) => {
        // Avoid double-wrapping if a handler already returned ApiResult
        if (
          typeof data === 'object' &&
          data !== null &&
          'ok' in data &&
          typeof (data as { ok: unknown }).ok === 'boolean'
        ) {
          return data as unknown as ApiResult<T>;
        }

        return {
          ok: true,
          data: (data === undefined ? null : data) as T,
        };
      }),
    );
  }
}

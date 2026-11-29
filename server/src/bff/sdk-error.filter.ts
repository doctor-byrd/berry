import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiResult } from '@project/sdk-core';
import { BffException } from './bff.exception';
import { RequestWithId } from './request-id.middleware';

@Catch()
export class SdkErrorExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(SdkErrorExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<RequestWithId>();
    const res = ctx.getResponse<Response>();

    const requestId = req.requestId ?? req.header('x-request-id');

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = 'An unexpected internal error occurred';
    let details: unknown = undefined;

    if (exception instanceof BffException) {
      status = exception.getStatus();
      code = exception.code;
      message = exception.message;
      details = exception.details;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const responseBody = exception.getResponse();

      if (typeof responseBody === 'string') {
        code = this.statusToDefaultCode(status);
        message = responseBody;
      } else if (typeof responseBody === 'object' && responseBody !== null) {
        const body = responseBody as Record<string, unknown>;
        code =
          typeof body.code === 'string'
            ? body.code
            : this.statusToDefaultCode(status);

        // Handle class-validator array messages cleanly
        if (Array.isArray(body.message)) {
          code = 'VALIDATION_ERROR';
          message = 'Request validation failed';
          details = body.message;
        } else if (typeof body.message === 'string') {
          message = body.message;
          details = body.details;
        } else {
          message = exception.message;
        }
      }
    } else {
      // Log full stack trace for unhandled 500 errors without leaking internals to client
      this.logger.error(
        `Unhandled exception [requestId=${requestId}] on ${req.method} ${req.url}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const payload: ApiResult<never> = {
      ok: false,
      error: {
        code,
        message,
        details,
        requestId,
        status,
      },
    };

    res.status(status).json(payload);
  }

  private statusToDefaultCode(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'RATE_LIMITED';
      default:
        return `HTTP_${status}`;
    }
  }
}

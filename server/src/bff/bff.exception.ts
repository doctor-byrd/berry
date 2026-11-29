import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Domain-level exception thrown by NestJS BFF services/guards.
 * Automatically serialized by SdkErrorExceptionFilter into ApiResult<never>.
 */
export class BffException extends HttpException {
  readonly code: string;
  readonly details?: unknown;

  constructor(
    code: string,
    message: string,
    status: HttpStatus | number = HttpStatus.BAD_REQUEST,
    details?: unknown,
  ) {
    super({ code, message, details }, status);
    this.code = code;
    this.details = details;
  }
}

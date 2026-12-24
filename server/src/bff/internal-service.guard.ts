import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import type { Request } from 'express';
import { environment } from '../common/environment';
import { InternalServiceGuardDefaultOptions } from '../common/general';

const ALLOWED_SERVICE_IDS = new Set([
  InternalServiceGuardDefaultOptions.DEFAULT_SERVICE_ID,
  InternalServiceGuardDefaultOptions.WASM_RUNNER_SERVICE_ID,
]);
const MAX_CLOCK_SKEW_SECONDS = InternalServiceGuardDefaultOptions.MAX_CLOCK_SKEW_SECONDS; // 5 minutes

@Injectable()
export class InternalServiceGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();

    // Explicitly reject any request carrying a user or Mini App bearer JWT
    if (req.headers.authorization) {
      throw new UnauthorizedException(
        'User or Mini App tokens are not permitted on internal service routes',
      );
    }

    const serviceId = req.header('x-service-id');
    const timestamp = req.header('x-service-timestamp');
    const signature = req.header('x-service-signature');

    if (!serviceId || !timestamp || !signature) {
      throw new UnauthorizedException(
        'Missing internal service authentication headers',
      );
    }

    if (!ALLOWED_SERVICE_IDS.has(serviceId)) {
      throw new UnauthorizedException(`Unknown service ID: ${serviceId}`);
    }

    const tsSec = Number.parseInt(timestamp, 10);
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      Number.isNaN(tsSec) ||
      Math.abs(nowSec - tsSec) > MAX_CLOCK_SKEW_SECONDS
    ) {
      throw new UnauthorizedException('Internal service timestamp expired');
    }

    // Derive a service-specific signing key from the existing JWT_SECRET (zero new env vars)
    const derivedKey = createHmac('sha256', environment.JWT_SECRET)
      .update(`internal-service:${serviceId}`)
      .digest();

    const bodyPayload =
      typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    const canonical = `${serviceId}:${timestamp}:${req.method.toUpperCase()}:${req.originalUrl}:${bodyPayload}`;

    const expectedHex = createHmac('sha256', derivedKey)
      .update(canonical)
      .digest('hex');

    const providedBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedHex, 'utf8');

    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new UnauthorizedException('Invalid internal service signature');
    }

    return true;
  }
}

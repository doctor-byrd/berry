import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { MiniAppScope } from '@project/miniapp-sdk';
import { BffException } from '../../bff';
import { environment } from '../../common/environment';

export const MINIAPP_SCOPES_KEY = 'miniapp_required_scopes';

export const RequireScopes = (...scopes: MiniAppScope[]) =>
  SetMetadata(MINIAPP_SCOPES_KEY, scopes);

export interface MiniAppTokenClaims {
  sub: string;
  aud: string;
  appId: string;
  scopes: MiniAppScope[];
}

@Injectable()
export class MiniappScopesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredScopes =
      this.reflector.getAllAndOverride<MiniAppScope[]>(MINIAPP_SCOPES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    const req = context.switchToHttp().getRequest<
      Request & { miniappClaims?: MiniAppTokenClaims }
    >();
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new BffException(
        'MINIAPP_TOKEN_MISSING',
        'Missing Mini App scoped bearer token',
        401,
      );
    }

    const token = authHeader.slice(7);
    let claims: MiniAppTokenClaims;

    try {
      claims = this.jwtService.verify<MiniAppTokenClaims>(token, {
        secret: environment.JWT_SECRET,
        audience: 'miniapp',
      });
    } catch {
      throw new BffException(
        'MINIAPP_TOKEN_INVALID',
        'Invalid or expired Mini App scoped token',
        401,
      );
    }

    const grantedSet = new Set(claims.scopes ?? []);
    const missing = requiredScopes.filter((s) => !grantedSet.has(s));
    if (missing.length > 0) {
      throw new BffException(
        'MINIAPP_INSUFFICIENT_SCOPES',
        `Missing required Mini App scope(s): ${missing.join(', ')}`,
        403,
      );
    }

    req.miniappClaims = claims;
    return true;
  }
}

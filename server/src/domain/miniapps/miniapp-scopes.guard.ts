import {
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MiniAppScope } from '@project/miniapp-sdk';
import { AuthenticatedUser } from '@project/shared-types';
import { BffException } from '../../bff';
import { JwtAuthGuard } from '../identity/jwt-auth.guard';

export const MINIAPP_SCOPES_KEY = 'miniapp_required_scopes';

export const RequireScopes = (...scopes: MiniAppScope[]) =>
  SetMetadata(MINIAPP_SCOPES_KEY, scopes);

@Injectable()
export class MiniappScopesGuard extends JwtAuthGuard {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const isAuthenticated = await super.canActivate(context);
    if (!isAuthenticated) {
      return false;
    }

    const requiredScopes =
      this.reflector.getAllAndOverride<MiniAppScope[]>(MINIAPP_SCOPES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (requiredScopes.length === 0) {
      return true;
    }

    const req = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    const grantedScopes = req.user?.scopes ?? [];

    // First-party SuperApp sessions carry wildcard '*' scope
    if (grantedScopes.includes('*')) {
      return true;
    }

    const grantedSet = new Set(grantedScopes);
    const missing = requiredScopes.filter((s) => !grantedSet.has(s));
    if (missing.length > 0) {
      throw new BffException(
        'MINIAPP_INSUFFICIENT_SCOPES',
        `Missing required Mini App scope(s): ${missing.join(', ')}`,
        403,
      );
    }

    return true;
  }
}

import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { AuthenticatedUser, UserRoles, NestJwtClaims } from '@project/shared-types';
import { environment } from '../../common/environment';


@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: environment.JWT_SECRET,
    });
  }

  async validate(payload: NestJwtClaims): Promise<AuthenticatedUser> {
    if (!payload?.sub || !payload?.sid) {
      throw new UnauthorizedException('Invalid session token claims');
    }

    // Fast-path Valkey denylist check for revoked sessions or Mini App scoped JWTs
    const isRevoked = await this.cacheManager.get<boolean>(
      `revoked:sid:${payload.sid}`,
    );
    if (isRevoked) {
      throw new UnauthorizedException('Session has been revoked');
    }

    return {
      userId: payload.sub,
      sessionId: payload.sid,
      role: payload.role ?? UserRoles.USER,
      kycTier: payload.kycTier ?? 0,
      scopes: payload.scopes ?? ['*'],
      miniAppId: payload.app_id,
    };
  }
}

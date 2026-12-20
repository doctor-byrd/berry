import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { DataSource, IsNull, Repository } from 'typeorm';
import { randomBytes, randomUUID } from 'crypto';
import {
  AccountStatus,
  AuthSession,
  DomainIdentityEvents,
  User,
  UserRoles,
} from '@project/shared-types';
import {
  RequestDeletionResponse,
  SessionBundle,
  UserProfile,
} from '@project/domain-identity';
import { OidcService } from './oidc.service';
import { BffException } from '../../bff';
import { EncryptionService } from '../../core/encryption.service';
import { EventBusService } from '../../core/event-bus.service';

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TOKEN_TTL_DAYS = 30;
const DELETION_GRACE_DAYS = 30;

@Injectable()
export class IdentityAuthService {
  private readonly logger = new Logger(IdentityAuthService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly oidcService: OidcService,
    private readonly jwtService: JwtService,
    private readonly encryptionService: EncryptionService,
    private readonly eventBus: EventBusService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(AuthSession)
    private readonly sessionRepo: Repository<AuthSession>,
  ) {}

  async exchangeCode(
    body: { code: string; codeVerifier: string; redirectUri: string },
    traceId?: string,
  ): Promise<SessionBundle> {
    const tokenSet = await this.oidcService.exchangeCode(body);
    const claims = tokenSet.claims();

    const authentikSub = claims?.sub;
    const email = claims?.email;
    const displayName =
      (claims?.name as string | undefined) ??
      (claims?.preferred_username as string | undefined) ??
      null;

    if (!authentikSub || !email) {
      throw new BffException(
        'OIDC_MISSING_CLAIMS',
        'Identity provider did not return required sub/email claims',
        401,
      );
    }

    const encryptedIdpTokens = this.encryptionService.encryptPii(
      JSON.stringify({
        access_token: tokenSet.access_token,
        refresh_token: tokenSet.refresh_token,
        id_token: tokenSet.id_token,
      }),
    );

    const user = await this.dataSource.transaction(async (manager) => {
      let existing = await manager.findOne(User, {
        where: { authentikSub },
        withDeleted: true,
      });

      if (!existing) {
        existing = manager.create(User, {
          authentikSub,
          email,
          displayName,
          role: UserRoles.USER,
          status: AccountStatus.PROVISIONING,
          kycTier: 0,
        });
        existing = await manager.save(User, existing);

        await this.eventBus.enqueue(manager, {
          type: DomainIdentityEvents.USER_CREATED,
          domain: 'identity',
          aggregateId: existing.id,
          actorId: existing.id,
          traceId,
          payload: {
            userId: existing.id,
            authentikSub: existing.authentikSub,
            email: existing.email,
            displayName: existing.displayName,
          },
        });

        this.logger.log(`Created new user [${existing.id}] and enqueued provisioning saga.`);
      } else {
        if (
          existing.status === AccountStatus.SUSPENDED ||
          existing.status === AccountStatus.DELETED
        ) {
          throw new BffException(
            'ACCOUNT_UNAVAILABLE',
            `Account is ${existing.status}`,
            403,
          );
        }

        if (existing.email !== email || existing.displayName !== displayName) {
          existing.email = email;
          existing.displayName = displayName ?? existing.displayName;
          existing = await manager.save(User, existing);
        }
      }

      return existing;
    });

    return this.createSessionBundle(user, randomUUID(), encryptedIdpTokens);
  }

  /**
   * Rotates a Nest refresh token and detects token reuse (revoking the entire family).
   */
  async refresh(rawRefreshToken: string): Promise<SessionBundle> {
    const hashed = this.hashToken(rawRefreshToken);
    const session = await this.sessionRepo.findOne({
      where: { hashedRefreshToken: hashed },
    });

    if (!session) {
      throw new BffException('INVALID_REFRESH_TOKEN', 'Refresh token is invalid', 401);
    }

    // Reuse detection: if an already-rotated/revoked token is replayed, nuke the entire session family
    if (session.revokedAt) {
      this.logger.warn(
        `Refresh token reuse detected for user [${session.userId}], family [${session.familyId}]! Revoking family.`,
      );
      await this.revokeSessionFamily(session.familyId);
      throw new BffException(
        'REFRESH_TOKEN_REUSE',
        'Session compromised; please sign in again',
        401,
      );
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      throw new BffException('REFRESH_TOKEN_EXPIRED', 'Refresh token expired', 401);
    }

    const user = await this.userRepo.findOne({ where: { id: session.userId } });
    if (!user || user.status === AccountStatus.SUSPENDED || user.status === AccountStatus.DELETED) {
      throw new BffException('ACCOUNT_UNAVAILABLE', 'User account is unavailable', 403);
    }

    // Mark current refresh token as rotated
    session.revokedAt = new Date();
    await this.sessionRepo.save(session);

    return this.createSessionBundle(
      user,
      session.familyId,
      session.authentikTokensEncrypted ?? null,
    );
  }

  async logout(rawRefreshToken: string): Promise<void> {
    const hashed = this.hashToken(rawRefreshToken);
    const session = await this.sessionRepo.findOne({
      where: { hashedRefreshToken: hashed },
    });

    if (session) {
      await this.revokeSessionFamily(session.familyId);
    }
  }

  async getUserProfile(userId: string): Promise<UserProfile> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new BffException('USER_NOT_FOUND', 'User profile not found', 404);
    }
    return this.toUserProfile(user);
  }

  async requestDeletion(
    userId: string,
    traceId?: string,
  ): Promise<RequestDeletionResponse> {
    const graceEndsAt = new Date(
      Date.now() + DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000,
    );

    await this.dataSource.transaction(async (manager) => {
      const user = await manager.findOne(User, { where: { id: userId } });
      if (!user) {
        throw new BffException('USER_NOT_FOUND', 'User not found', 404);
      }

      user.status = AccountStatus.DELETED_PENDING;
      user.deletedAt = new Date();
      await manager.save(User, user);

      // Revoke all active sessions immediately
      const activeSessions = await manager.find(AuthSession, {
        where: { userId, revokedAt: IsNull() },
      });
      for (const s of activeSessions) {
        s.revokedAt = new Date();
        await this.cacheManager.set(
          `revoked:sid:${s.id}`,
          true,
          ACCESS_TOKEN_TTL_SECONDS * 1000,
        );
      }
      if (activeSessions.length > 0) {
        await manager.save(AuthSession, activeSessions);
      }

      await this.eventBus.enqueue(manager, {
        type: DomainIdentityEvents.USER_DELETE_REQUESTED,
        domain: 'identity',
        aggregateId: user.id,
        actorId: user.id,
        traceId,
        payload: {
          userId: user.id,
          graceEndsAt: graceEndsAt.toISOString(),
        },
      });
    });

    return { graceEndsAt: graceEndsAt.toISOString() };
  }

  async reactivate(userId: string): Promise<SessionBundle> {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      withDeleted: true,
    });

    if (!user || user.status !== AccountStatus.DELETED_PENDING) {
      throw new BffException(
        'CANNOT_REACTIVATE',
        'Account is not in a pending deletion state',
        400,
      );
    }

    user.status = AccountStatus.ACTIVE;
    user.deletedAt = null;
    await this.userRepo.save(user);

    return this.createSessionBundle(user, randomUUID(), null);
  }

  private async createSessionBundle(
    user: User,
    familyId: string,
    authentikTokensEncrypted: string | null,
  ): Promise<SessionBundle> {
    const rawRefreshToken = randomBytes(48).toString('base64url');
    const hashedRefreshToken = this.hashToken(rawRefreshToken);

    const session = this.sessionRepo.create({
      familyId,
      userId: user.id,
      hashedRefreshToken,
      authentikTokensEncrypted,
      expiresAt: new Date(
        Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
      ),
    });
    const savedSession = await this.sessionRepo.save(session);

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        sid: savedSession.id,
        role: user.role,
        kycTier: user.kycTier,
        scopes: ['*'],
      },
      { expiresIn: ACCESS_TOKEN_TTL_SECONDS },
    );

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      profile: this.toUserProfile(user),
    };
  }

  private async revokeSessionFamily(familyId: string): Promise<void> {
    const sessions = await this.sessionRepo.find({
      where: { familyId, revokedAt: IsNull() },
    });

    for (const s of sessions) {
      s.revokedAt = new Date();
      await this.cacheManager.set(
        `revoked:sid:${s.id}`,
        true,
        ACCESS_TOKEN_TTL_SECONDS * 1000,
      );
    }

    if (sessions.length > 0) {
      await this.sessionRepo.save(sessions);
    }
  }

  private hashToken(rawToken: string): string {
    return this.encryptionService.hashIdentity(rawToken);
  }

  private toUserProfile(user: User): UserProfile {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      kycTier: user.kycTier,
      status: user.status,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
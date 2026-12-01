import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  AccountStatus,
  DownstreamService,
  EventEnvelope,
  ProvisioningStepState,
  SocialAccount,
  SocialAccountStatus,
  User,
  UserExternalAccount,
  UserProvisioning,
} from '@project/shared-types';
import { EncryptionService } from '../../core/encryption.service';
import { EventBusService } from '../../core/event-bus.service';
import { GraphService } from '../../core/graph.service';
import { GotosocialClient } from './gotosocial.client';

@Injectable()
export class SocialProvisioningService implements OnModuleInit {
  private readonly logger = new Logger(SocialProvisioningService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly eventBus: EventBusService,
    private readonly gtsClient: GotosocialClient,
    private readonly encryptionService: EncryptionService,
    private readonly graphService: GraphService,
    @InjectRepository(SocialAccount)
    private readonly socialAccountRepo: Repository<SocialAccount>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.eventBus.subscribe<{
      userId: string;
      email: string;
      displayName: string | null;
    }>({
      stream: 'IDENTITY',
      subject: 'identity.user.created',
      consumerGroup: 'cg-social-provisioner',
      handler: async (envelope) => {
        await this.provisionUserSocial(envelope);
      },
    });
  }

  async provisionUserSocial(
    envelope: EventEnvelope<{
      userId: string;
      email: string;
      displayName: string | null;
    }>,
  ): Promise<void> {
    const { userId, email, displayName } = envelope.payload;

    const existing = await this.socialAccountRepo.findOne({
      where: { userId },
    });
    if (existing) {
      return; // Idempotent guard
    }

    const handle = await this.generateUniqueHandle(email, userId);
    const resolvedDisplayName = displayName?.trim() || handle;

    const { accountId, accessToken } =
      await this.gtsClient.provisionUserAccount({
        handle,
        email,
        displayName: resolvedDisplayName,
      });

    const encryptedToken = this.encryptionService.encryptPii(accessToken);

    await this.dataSource.transaction(async (manager) => {
      const account = manager.create(SocialAccount, {
        userId,
        gotosocialAccountId: accountId,
        handle,
        accessTokenEncrypted: encryptedToken,
        status: SocialAccountStatus.ACTIVE,
      });
      await manager.save(SocialAccount, account);

      await manager
        .createQueryBuilder()
        .insert()
        .into(UserExternalAccount)
        .values({
          userId,
          service: DownstreamService.GOTOSOCIAL,
          externalId: accountId,
          status: 'active',
        })
        .orIgnore()
        .execute();

      await manager.update(
        UserProvisioning,
        { userId, service: DownstreamService.GOTOSOCIAL },
        { state: ProvisioningStepState.SUCCEEDED, lastError: null },
      );

      const steps = await manager.find(UserProvisioning, { where: { userId } });
      if (
        steps.length > 0 &&
        steps.every((s) => s.state === ProvisioningStepState.SUCCEEDED)
      ) {
        await manager.update(
          User,
          { id: userId },
          { status: AccountStatus.ACTIVE },
        );
      }
    });

    // Enrich FalkorDB User node with handle for graph discovery
    await this.graphService
      .query('MERGE (u:User {id: $userId}) SET u.handle = $handle', {
        userId,
        handle,
      })
      .catch(() => undefined);

    this.logger.log(
      `Provisioned GoToSocial account [@${handle} / ${accountId}] for user [${userId}]`,
    );
  }

  private async generateUniqueHandle(
    email: string,
    userId: string,
  ): Promise<string> {
    const localPart = email.split('@')[0] || 'user';
    const sanitized = localPart
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 20);

    const base = sanitized.length >= 3 ? sanitized : `user_${userId.slice(0, 6)}`;
    const conflict = await this.socialAccountRepo.findOne({
      where: { handle: base },
    });

    if (!conflict) {
      return base;
    }

    return `${base}_${userId.slice(0, 5)}`;
  }
}

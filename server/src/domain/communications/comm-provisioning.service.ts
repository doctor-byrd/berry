import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { randomBytes } from 'crypto';
import {
  AccountStatus,
  CommIdentity,
  DownstreamService,
  EventEnvelope,
  ProvisioningStepState,
  User,
  UserExternalAccount,
  UserProvisioning,
} from '@project/shared-types';
import { EncryptionService } from '../../core/encryption.service';
import { EventBusService } from '../../core/event-bus.service';
import { EjabberdAdminClient } from './ejabberd-admin.client';

@Injectable()
export class CommProvisioningService implements OnModuleInit {
  private readonly logger = new Logger(CommProvisioningService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly eventBus: EventBusService,
    private readonly ejabberdClient: EjabberdAdminClient,
    private readonly encryptionService: EncryptionService,
    @InjectRepository(CommIdentity)
    private readonly commIdentityRepo: Repository<CommIdentity>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.eventBus.subscribe<{ userId: string }>({
      stream: 'IDENTITY',
      subject: 'identity.user.created',
      consumerGroup: 'cg-comm-provisioner',
      handler: async (envelope) => {
        await this.provisionUserComm(envelope);
      },
    });
  }

  async provisionUserComm(
    envelope: EventEnvelope<{ userId: string }>,
  ): Promise<void> {
    const { userId } = envelope.payload;

    const existing = await this.commIdentityRepo.findOne({
      where: { userId },
    });
    if (existing) {
      return; // Idempotent guard
    }

    const xmppUsername = `u_${userId.replace(/-/g, '').slice(0, 20)}`;
    const jid = `${xmppUsername}@${this.ejabberdClient.xmppDomain}`;
    const rawPassword = randomBytes(24).toString('base64url');

    await this.ejabberdClient.registerUser(xmppUsername, rawPassword);
    const passwordEncrypted = this.encryptionService.encryptPii(rawPassword);

    await this.dataSource.transaction(async (manager) => {
      const identity = manager.create(CommIdentity, {
        userId,
        xmppUsername,
        jid,
        passwordEncrypted,
      });
      await manager.save(CommIdentity, identity);

      for (const service of [
        DownstreamService.EJABBERD,
        DownstreamService.LIVEKIT,
      ]) {
        await manager
          .createQueryBuilder()
          .insert()
          .into(UserExternalAccount)
          .values({
            userId,
            service,
            externalId: jid,
            status: 'active',
          })
          .orIgnore()
          .execute();

        await manager.update(
          UserProvisioning,
          { userId, service },
          { state: ProvisioningStepState.SUCCEEDED, lastError: null },
        );
      }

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

    this.logger.log(
      `Provisioned XMPP/LiveKit communications identity [${jid}] for user [${userId}]`,
    );
  }
}

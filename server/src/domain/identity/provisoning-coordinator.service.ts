import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { DataSource, Repository } from 'typeorm';
import { Queue } from 'bullmq';
import {
  AccountStatus,
  DownstreamService,
  EventEnvelope,
  IdentityJobActions,
  ProvisioningStepState,
  User,
  UserProvisioning,
  ProvisionServiceJobData,
  DomainIdentityEvents,
} from '@project/shared-types';
import {
  FeatureProvisionState,
  ProvisioningState,
} from '@project/domain-identity';
import { EventBusService } from '../../core/event-bus.service';
import { BffException } from '../../bff';

const CORE_PROVISIONED_SERVICES: DownstreamService[] = [
  DownstreamService.FALKORDB,
  DownstreamService.BLNK,
  DownstreamService.FIREFLY,
  DownstreamService.VENDURE,
  DownstreamService.EJABBERD,
  DownstreamService.LIVEKIT,
  DownstreamService.PLEROMA,
];

@Injectable()
export class ProvisioningCoordinatorService implements OnModuleInit {
  private readonly logger = new Logger(ProvisioningCoordinatorService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly eventBus: EventBusService,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(UserProvisioning)
    private readonly provisioningRepo: Repository<UserProvisioning>,
    @InjectQueue(IdentityJobActions.PROVISION_USER_SERVICE)
    private readonly provisionQueue: Queue<ProvisionServiceJobData>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.eventBus.subscribe<{
      userId: string;
      email: string;
      displayName: string | null;
    }>({
      stream: 'IDENTITY',
      subject: 'identity.user.created',
      consumerGroup: 'cg-identity-provisioning',
      handler: async (envelope) => {
        await this.startUserProvisioning(envelope);
      },
    });
  }

  /**
   * Initializes UserProvisioning rows and fans out parallel BullMQ jobs per service.
   */
  async startUserProvisioning(
    envelope: EventEnvelope<{
      userId: string;
      email: string;
      displayName: string | null;
    }>,
  ): Promise<void> {
    const { userId, email, displayName } = envelope.payload;
    this.logger.log(`Starting provisioning saga for user [${userId}]`);

    for (const service of CORE_PROVISIONED_SERVICES) {
      await this.provisioningRepo
        .createQueryBuilder()
        .insert()
        .into(UserProvisioning)
        .values({
          userId,
          service,
          state: ProvisioningStepState.PENDING,
          attempts: 0,
        })
        .orIgnore()
        .execute();

      await this.provisionQueue.add(
        `provision:${service}`,
        { userId, service, email, displayName },
        {
          jobId: `prov-${userId}-${service}`, // Idempotent BullMQ job ID
          attempts: 5,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: 500,
          removeOnFail: 1000,
        },
      );
    }
  }

  /**
   * Called by ProvisioningProcessor when a service step succeeds.
   * Marks the user ACTIVE once all services complete.
   */
  async markServiceSucceeded(userId: string, service: DownstreamService): Promise<void> {
    await this.provisioningRepo.update(
      { userId, service },
      { state: ProvisioningStepState.SUCCEEDED, lastError: null },
    );

    const rows = await this.provisioningRepo.find({ where: { userId } });
    const allDone =
      rows.length >= CORE_PROVISIONED_SERVICES.length &&
      rows.every((r) => r.state === ProvisioningStepState.SUCCEEDED);

    if (allDone) {
      await this.dataSource.transaction(async (manager) => {
        await manager.update(
          User,
          { id: userId },
          { status: AccountStatus.ACTIVE },
        );

        await this.eventBus.enqueue(manager, {
          type: DomainIdentityEvents.USER_PROVISIONED,
          domain: 'identity',
          aggregateId: userId,
          actorId: userId,
          payload: { userId },
        });
      });

      this.logger.log(`User [${userId}] fully provisioned across all services -> ACTIVE.`);
    }
  }

  async markServiceFailed(
    userId: string,
    service: DownstreamService,
    errorMsg: string,
    isFinalAttempt: boolean,
  ): Promise<void> {
    await this.provisioningRepo.increment({ userId, service }, 'attempts', 1);
    await this.provisioningRepo.update(
      { userId, service },
      {
        state: isFinalAttempt
          ? ProvisioningStepState.BLOCKED
          : ProvisioningStepState.FAILED,
        lastError: errorMsg,
      },
    );
  }

  async getProvisioningState(userId: string): Promise<ProvisioningState> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new BffException('USER_NOT_FOUND', 'User not found', 404);
    }

    const rows = await this.provisioningRepo.find({ where: { userId } });
    const byService = new Map(rows.map((r) => [r.service, r.state]));

    const mapFeature = (services: DownstreamService[]): FeatureProvisionState => {
      const states = services.map((s) => byService.get(s) ?? ProvisioningStepState.PENDING);
      if (states.some((s) => s === ProvisioningStepState.BLOCKED || s === ProvisioningStepState.FAILED)) {
        return 'failed';
      }
      if (states.every((s) => s === ProvisioningStepState.SUCCEEDED)) {
        return 'ready';
      }
      return 'pending';
    };

    return {
      status: user.status,
      features: {
        finance: mapFeature([DownstreamService.BLNK, DownstreamService.FIREFLY]),
        commerce: mapFeature([DownstreamService.VENDURE]),
        social: mapFeature([DownstreamService.PLEROMA, DownstreamService.FALKORDB]),
        communications: mapFeature([DownstreamService.EJABBERD, DownstreamService.LIVEKIT]),
      },
    };
  }
}
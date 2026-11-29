import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Job } from 'bullmq';
import {
  DownstreamService,
  IdentityJobActions,
  ProvisioningStepState,
  UserExternalAccount,
  UserProvisioning,
  ProvisionServiceJobData,
} from '@project/shared-types';
import { GraphService } from '../../core/graph.service';
import { ProvisioningCoordinatorService } from './provisoning-coordinator.service';


@Processor(IdentityJobActions.PROVISION_USER_SERVICE)
export class ProvisioningProcessor extends WorkerHost {
  private readonly logger = new Logger(ProvisioningProcessor.name);

  constructor(
    private readonly graphService: GraphService,
    private readonly coordinator: ProvisioningCoordinatorService,
    @InjectRepository(UserExternalAccount)
    private readonly externalAccountRepo: Repository<UserExternalAccount>,
    @InjectRepository(UserProvisioning)
    private readonly provisioningRepo: Repository<UserProvisioning>,
  ) {
    super();
  }

  async process(job: Job<ProvisionServiceJobData>): Promise<void> {
    const { userId, service, email, displayName } = job.data;

    await this.provisioningRepo.update(
      { userId, service },
      { state: ProvisioningStepState.RUNNING },
    );

    try {
      const externalId = await this.executeServiceProvisioner({
        userId,
        service,
        email,
        displayName,
      });

      await this.externalAccountRepo
        .createQueryBuilder()
        .insert()
        .into(UserExternalAccount)
        .values({
          userId,
          service,
          externalId,
          status: 'active',
        })
        .orIgnore()
        .execute();

      await this.coordinator.markServiceSucceeded(userId, service);
      this.logger.log(`Provisioned [${service}] for user [${userId}] -> externalId=${externalId}`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const maxAttempts = job.opts.attempts ?? 5;
      const isFinal = job.attemptsMade + 1 >= maxAttempts;

      await this.coordinator.markServiceFailed(userId, service, msg, isFinal);
      throw error;
    }
  }

  private async executeServiceProvisioner(
    data: ProvisionServiceJobData,
  ): Promise<string> {
    switch (data.service) {
      case DownstreamService.FALKORDB: {
        await this.graphService.query(
          'MERGE (u:User {id: $userId}) SET u.email = $email, u.displayName = $displayName',
          {
            userId: data.userId,
            email: data.email,
            displayName: data.displayName ?? '',
          },
        );
        return `user:${data.userId}`;
      }

      // Downstream adapters implemented in Phases 2–5:
      case DownstreamService.BLNK:
      case DownstreamService.FIREFLY:
      case DownstreamService.VENDURE:
      case DownstreamService.EJABBERD:
      case DownstreamService.LIVEKIT:
      case DownstreamService.GOTOSOCIAL:
        // Placeholder external ID until each domain's client adapter is wired
        return `pending:${data.service}:${data.userId}`;
    }
  }
}

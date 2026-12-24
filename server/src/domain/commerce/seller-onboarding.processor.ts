import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Job } from 'bullmq';
import {
  ApplicationDomains,
  CommerceJobActions,
  DomainCommerceEvents,
  Seller,
  SellerStatus,
  User,
  UserRoles,
} from '@project/shared-types';
import { EventBusService } from '../../core/event-bus.service';
import { VendureAdminClient } from './vendure-admin.client';

export interface ProvisionSellerChannelJobData {
  sellerId: string;
  userId: string;
  storeName: string;
  slug: string;
  traceId?: string;
}

@Processor(CommerceJobActions.PROVISION_SELLER_CHANNEL)
export class SellerOnboardingProcessor extends WorkerHost {
  private readonly logger = new Logger(SellerOnboardingProcessor.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly vendureAdmin: VendureAdminClient,
    private readonly eventBus: EventBusService,
    @InjectRepository(Seller)
    private readonly sellerRepo: Repository<Seller>,
  ) {
    super();
  }

  async process(job: Job<ProvisionSellerChannelJobData>): Promise<void> {
    const { sellerId, userId, storeName, slug, traceId } = job.data;

    const seller = await this.sellerRepo.findOne({ where: { id: sellerId } });
    if (!seller) {
      this.logger.warn(`Seller [${sellerId}] not found; skipping onboarding job.`);
      return;
    }

    if (seller.status === SellerStatus.ACTIVE && seller.channelId) {
      return; // Idempotent guard
    }

    try {
      const { channelId, channelToken, rootCollectionId } =
        await this.vendureAdmin.createSellerChannel({
          storeName,
          slug,
        });

      await this.dataSource.transaction(async (manager) => {
        seller.channelId = channelId;
        seller.channelToken = channelToken;
        seller.rootCollectionId = rootCollectionId;
        seller.status = SellerStatus.ACTIVE;
        await manager.save(Seller, seller);

        // Upgrade user role to SELLER if currently USER
        await manager.update(
          User,
          { id: userId, role: UserRoles.USER },
          { role: UserRoles.SELLER },
        );

        await this.eventBus.enqueue(manager, {
          type: DomainCommerceEvents.SELLER_PROVISIONED,
          domain: ApplicationDomains.COMMERCE,
          aggregateId: seller.id,
          actorId: userId,
          traceId,
          payload: {
            sellerId: seller.id,
            userId,
            storeName: seller.storeName,
            slug: seller.slug,
            channelId,
          },
        });
      });

      this.logger.log(
        `Seller [${sellerId}] (${slug}) provisioned on Vendure Channel [${channelId}] -> ACTIVE.`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to provision Vendure channel for seller [${sellerId}]`,
        error instanceof Error ? error.stack : error,
      );
      throw error;
    }
  }
}

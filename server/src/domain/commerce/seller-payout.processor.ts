import { Processor, WorkerHost, InjectQueue } from '@nestjs/bullmq';
import { Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, LessThanOrEqual, Repository } from 'typeorm';
import { Job, Queue } from 'bullmq';
import {
  ApplicationDomains,
  CommerceJobActions,
  CommercePayout,
  CommercePayoutStatus,
  DomainCommerceEvents,
  Seller,
} from '@project/shared-types';
import { EventBusService } from '../../core/event-bus.service';

@Processor(CommerceJobActions.RELEASE_SELLER_PAYOUT)
export class SellerPayoutProcessor
  extends WorkerHost
  implements OnModuleInit
{
  private readonly logger = new Logger(SellerPayoutProcessor.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly eventBus: EventBusService,
    @InjectRepository(CommercePayout)
    private readonly payoutRepo: Repository<CommercePayout>,
    @InjectRepository(Seller)
    private readonly sellerRepo: Repository<Seller>,
    @InjectQueue(CommerceJobActions.RELEASE_SELLER_PAYOUT)
    private readonly payoutQueue: Queue,
  ) {
    super();
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.payoutQueue.upsertJobScheduler(
        'release-due-seller-payouts',
        {
          every: 15 * 60 * 1000, // Every 15 minutes
        },
        {
          name: 'release-due-payouts',
          data: {},
          opts: {
            removeOnComplete: 100,
            removeOnFail: 200,
          },
        },
      );
      this.logger.log(
        'Verified 15-minute repeatable schedule for RELEASE_SELLER_PAYOUT.',
      );
    } catch (error) {
      this.logger.error(
        'Failed to register RELEASE_SELLER_PAYOUT job scheduler',
        error instanceof Error ? error.stack : error,
      );
    }
  }

  async process(_job: Job): Promise<void> {
    const duePayouts = await this.payoutRepo.find({
      where: {
        status: CommercePayoutStatus.SCHEDULED,
        scheduledReleaseAt: LessThanOrEqual(new Date()),
      },
      take: 200,
    });

    if (duePayouts.length === 0) return;

    for (const payout of duePayouts) {
      try {
        const seller = await this.sellerRepo.findOne({
          where: { id: payout.sellerId },
        });

        await this.dataSource.transaction(async (manager) => {
          payout.status = CommercePayoutStatus.RELEASED;
          payout.releasedAt = new Date();
          await manager.save(CommercePayout, payout);

          await this.eventBus.enqueue(manager, {
            type: DomainCommerceEvents.PAYOUT_RELEASED,
            domain: ApplicationDomains.COMMERCE,
            aggregateId: payout.id,
            actorId: seller?.userId ?? payout.sellerId,
            payload: {
              payoutId: payout.id,
              orderId: payout.orderId,
              sellerId: payout.sellerId,
              sellerUserId: seller?.userId ?? null,
              currency: payout.currency,
              netMinor: payout.netMinor,
            },
          });
        });
      } catch (err) {
        this.logger.warn(
          `Failed to release seller payout [${payout.id}]: ${
            err instanceof Error ? err.message : err
          }`,
        );
      }
    }

    this.logger.log(`Released ${duePayouts.length} scheduled seller payout(s).`);
  }
}

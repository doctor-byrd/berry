import { Processor, WorkerHost, InjectQueue } from '@nestjs/bullmq';
import { Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, Repository } from 'typeorm';
import { Job, Queue } from 'bullmq';
import {
  FinanceIntentStatus,
  FinanceJobActions,
  FinancePaymentIntent,
} from '@project/shared-types';
import { BlnkClient } from './blnk.client';


@Processor(FinanceJobActions.EXPIRE_PAYMENT_INTENT)
export class IntentExpiryProcessor
  extends WorkerHost
  implements OnModuleInit
{
  private readonly logger = new Logger(IntentExpiryProcessor.name);

  constructor(
    private readonly blnkClient: BlnkClient,
    @InjectRepository(FinancePaymentIntent)
    private readonly intentRepo: Repository<FinancePaymentIntent>,
    @InjectQueue(FinanceJobActions.EXPIRE_PAYMENT_INTENT)
    private readonly expiryQueue: Queue,
  ) {
    super();
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.expiryQueue.upsertJobScheduler(
        'sweep-expired-payment-intents',
        {
          every: 5 * 60 * 1000, // Every 5 minutes
        },
        {
          name: 'sweep-expired-intents',
          data: {},
          opts: {
            removeOnComplete: 50,
            removeOnFail: 100,
          },
        },
      );
      this.logger.log(
        'Verified 5-minute repeatable schedule for EXPIRE_PAYMENT_INTENT.',
      );
    } catch (error) {
      this.logger.error(
        'Failed to register EXPIRE_PAYMENT_INTENT job scheduler',
        error instanceof Error ? error.stack : error,
      );
    }
  }

  async process(_job: Job): Promise<void> {
    const expired = await this.intentRepo.find({
      where: {
        status: In([
          FinanceIntentStatus.PENDING,
          FinanceIntentStatus.RESERVED,
        ]),
        expiresAt: LessThan(new Date()),
      },
      take: 200,
    });

    if (expired.length === 0) return;

    for (const intent of expired) {
      try {
        if (
          intent.status === FinanceIntentStatus.RESERVED &&
          intent.blnkInflightTxnId
        ) {
          await this.blnkClient.updateInflightTransaction(
            intent.blnkInflightTxnId,
            'void',
          );
        }

        intent.status = FinanceIntentStatus.EXPIRED;
        await this.intentRepo.save(intent);
      } catch (err) {
        this.logger.warn(
          `Failed to expire intent [${intent.id}]: ${
            err instanceof Error ? err.message : err
          }`,
        );
      }
    }

    this.logger.log(`Expired ${expired.length} stale payment intent(s).`);
  }
}

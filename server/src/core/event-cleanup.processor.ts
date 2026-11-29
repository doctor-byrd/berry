import { Processor, WorkerHost, InjectQueue } from '@nestjs/bullmq';
import { Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Job, Queue } from 'bullmq';
import {
  CoreJobActions,
  EventOutbox,
  EventCleanupJobData,
  EventsProcessed,
  OutboxStatus,
} from '@project/shared-types';

@Processor(CoreJobActions.CLEANUP_EVENT_TABLES)
export class EventCleanupProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(EventCleanupProcessor.name);
  private readonly defaultOutboxRetentionDays = 14;
  private readonly defaultProcessedRetentionDays = 30;
  private readonly defaultBatchSize = 5000;

  constructor(
    private readonly dataSource: DataSource,
    @InjectQueue(CoreJobActions.CLEANUP_EVENT_TABLES)
    private readonly cleanupQueue: Queue<EventCleanupJobData>,
  ) {
    super();
  }

  /**
   * Registers an idempotent daily BullMQ job scheduler on startup.
   * Multiple pods calling upsertJobScheduler safely converge on a single schedule.
   */
  async onModuleInit(): Promise<void> {
    try {
      await this.cleanupQueue.upsertJobScheduler(
        'daily-event-tables-cleanup',
        {
          pattern: '0 3 * * *', // Daily at 03:00 UTC
        },
        {
          name: 'cleanup-event-tables',
          data: {
            outboxRetentionDays: this.defaultOutboxRetentionDays,
            processedRetentionDays: this.defaultProcessedRetentionDays,
            batchSize: this.defaultBatchSize,
          },
          opts: {
            removeOnComplete: 50,
            removeOnFail: 100,
          },
        },
      );
      this.logger.log(
        'Verified daily repeatable schedule for CLEANUP_EVENT_TABLES (03:00 UTC).',
      );
    } catch (error) {
      this.logger.error(
        'Failed to register CLEANUP_EVENT_TABLES job scheduler',
        error instanceof Error ? error.stack : error,
      );
    }
  }

  async process(job: Job<EventCleanupJobData>): Promise<void> {
    const outboxDays =
      job.data?.outboxRetentionDays ?? this.defaultOutboxRetentionDays;
    const processedDays =
      job.data?.processedRetentionDays ?? this.defaultProcessedRetentionDays;
    const batchSize = job.data?.batchSize ?? this.defaultBatchSize;

    const outboxCutoff = new Date(Date.now() - outboxDays * 24 * 60 * 60 * 1000);
    const processedCutoff = new Date(
      Date.now() - processedDays * 24 * 60 * 60 * 1000,
    );

    this.logger.log(
      `Starting event tables cleanup (outbox < ${outboxCutoff.toISOString()}, processed < ${processedCutoff.toISOString()})`,
    );

    const outboxDeleted = await this.deleteOutboxInBatches(
      outboxCutoff,
      batchSize,
    );
    const processedDeleted = await this.deleteProcessedInBatches(
      processedCutoff,
      batchSize,
    );

    this.logger.log(
      `Event tables cleanup finished: purged ${outboxDeleted} published outbox rows and ${processedDeleted} processed event rows.`,
    );
  }

  private async deleteOutboxInBatches(
    cutoff: Date,
    batchSize: number,
  ): Promise<number> {
    let totalDeleted = 0;

    while (true) {
      const result = await this.dataSource
        .createQueryBuilder()
        .delete()
        .from(EventOutbox)
        .where(
          `id IN (
            SELECT id FROM event_outbox
            WHERE status = :status AND published_at < :cutoff
            LIMIT :limit
          )`,
          {
            status: OutboxStatus.PUBLISHED,
            cutoff,
            limit: batchSize,
          },
        )
        .execute();

      const affected = result.affected ?? 0;
      totalDeleted += affected;

      if (affected < batchSize) break;
      await new Promise((resolve) => setTimeout(resolve, 50)); // Yield DB IOPS between chunks
    }

    return totalDeleted;
  }

  private async deleteProcessedInBatches(
    cutoff: Date,
    batchSize: number,
  ): Promise<number> {
    let totalDeleted = 0;

    while (true) {
      const result = await this.dataSource
        .createQueryBuilder()
        .delete()
        .from(EventsProcessed)
        .where(
          `id IN (
            SELECT id FROM events_processed
            WHERE processed_at < :cutoff
            LIMIT :limit
          )`,
          {
            cutoff,
            limit: batchSize,
          },
        )
        .execute();

      const affected = result.affected ?? 0;
      totalDeleted += affected;

      if (affected < batchSize) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    return totalDeleted;
  }
}

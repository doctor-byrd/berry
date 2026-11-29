import {
  Injectable,
  Logger,
  OnModuleInit,
  OnApplicationShutdown,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'crypto';
import {
  EventEnvelope,
  EventOutbox,
  OutboxStatus,
} from '@project/shared-types';
import { JetStreamService } from './jetsream.service';

@Injectable()
export class OutboxPollerService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(OutboxPollerService.name);
  private readonly podId = randomUUID();
  private readonly pollIntervalMs = 250;
  private readonly batchSize = 50;
  private readonly maxPublishAttempts = 10;

  private timer: NodeJS.Timeout | null = null;
  private isShuttingDown = false;
  private isDraining = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly jetStreamService: JetStreamService,
  ) {}

  onModuleInit() {
    this.logger.log(`Starting OutboxPollerService (podId=${this.podId})`);
    this.scheduleNextPoll(this.pollIntervalMs);
  }

  private scheduleNextPoll(delayMs: number) {
    if (this.isShuttingDown) return;
    this.timer = setTimeout(() => {
      void this.tick();
    }, delayMs);
  }

  private async tick(): Promise<void> {
    if (this.isShuttingDown || this.isDraining) return;

    this.isDraining = true;
    let drainedCount = 0;

    try {
      drainedCount = await this.drainBatch();
    } catch (err) {
      this.logger.error(
        `Outbox poll cycle error: ${err instanceof Error ? err.message : err}`,
        err instanceof Error ? err.stack : undefined,
      );
    } finally {
      this.isDraining = false;
      // If a full batch was drained, poll immediately to clear backlog; otherwise wait interval
      const nextDelay = drainedCount >= this.batchSize ? 10 : this.pollIntervalMs;
      this.scheduleNextPoll(nextDelay);
    }
  }

  /**
   * Atomically claims pending outbox rows via Postgres FOR UPDATE SKIP LOCKED,
   * publishes to NATS JetStream, and marks rows PUBLISHED.
   */
  private async drainBatch(): Promise<number> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const rows = await queryRunner.manager
        .createQueryBuilder(EventOutbox, 'outbox')
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .where('outbox.status = :status', { status: OutboxStatus.PENDING })
        .andWhere('outbox.next_attempt_at <= NOW()')
        .orderBy('outbox.created_at', 'ASC')
        .limit(this.batchSize)
        .getMany();

      if (rows.length === 0) {
        await queryRunner.commitTransaction();
        return 0;
      }

      for (const row of rows) {
        try {
          const envelope = row.envelope as unknown as EventEnvelope;
          await this.jetStreamService.publish(row.subject, envelope, {
            msgId: row.id, // NATS JetStream native deduplication key
            traceId: envelope.traceId,
          });

          row.status = OutboxStatus.PUBLISHED;
          row.publishedAt = new Date();
          row.lastError = null;
        } catch (pubErr) {
          const errorMessage =
            pubErr instanceof Error ? pubErr.message : String(pubErr);
          row.attempts += 1;
          row.lastError = errorMessage;

          if (row.attempts >= this.maxPublishAttempts) {
            row.status = OutboxStatus.FAILED;
            this.logger.error(
              `Outbox event ${row.id} (${row.subject}) permanently FAILED after ${row.attempts} attempts: ${errorMessage}`,
            );
          } else {
            const backoffMs = Math.min(1000 * Math.pow(2, row.attempts), 60_000);
            row.nextAttemptAt = new Date(Date.now() + backoffMs);
            this.logger.warn(
              `Outbox publish retry scheduled for ${row.id} (attempt ${row.attempts}): ${errorMessage}`,
            );
          }
        }
      }

      await queryRunner.manager.save(EventOutbox, rows);
      await queryRunner.commitTransaction();
      return rows.length;
    } catch (txErr) {
      await queryRunner.rollbackTransaction();
      throw txErr;
    } finally {
      await queryRunner.release();
    }
  }

  async onApplicationShutdown() {
    this.isShuttingDown = true;
    if (this.timer) {
      clearTimeout(this.timer);
    }
    while (this.isDraining) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
}

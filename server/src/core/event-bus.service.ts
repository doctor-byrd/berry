import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  AckPolicy,
  ConsumerMessages,
  DeliverPolicy,
  JsMsg,
  ReplayPolicy,
} from 'nats';
import { randomUUID } from 'crypto';
import {
  EnqueueEventOptions,
  EventEnvelope,
  EventOutbox,
  EventsProcessed,
  OutboxStatus,
} from '@project/shared-types';
import { JetStreamService } from './jetsream.service';

export interface SubscribeOptions<TPayload = Record<string, unknown>> {
  /** JetStream stream name (e.g., 'IDENTITY', 'FINANCE', 'COMMERCE') */
  stream: string;
  /** Subject filter (e.g., 'identity.user.created' or 'finance.intent.*') */
  subject: string;
  /** Durable consumer group name (e.g., 'cg-finance-provisioner') */
  consumerGroup: string;
  /** Max delivery attempts before routing to dlq.<subject> (default: 5) */
  maxDeliver?: number;
  /** Ack wait timeout in milliseconds (default: 30_000) */
  ackWaitMs?: number;
  /** Optional Zod-like schema parser for runtime payload validation */
  validate?: (raw: unknown) => TPayload;
  /** Idempotent handler executed inside a DB transaction if needed */
  handler: (envelope: EventEnvelope<TPayload>, rawMsg: JsMsg) => Promise<void>;
}

@Injectable()
export class EventBusService implements OnApplicationShutdown {
  private readonly logger = new Logger(EventBusService.name);
  private readonly decoder = new TextDecoder();
  private readonly activeIterators: ConsumerMessages[] = [];
  private isShuttingDown = false;

  constructor(
    private readonly jetStreamService: JetStreamService,
    private readonly dataSource: DataSource,
    @InjectRepository(EventOutbox)
    private readonly outboxRepo: Repository<EventOutbox>,
    @InjectRepository(EventsProcessed)
    private readonly processedRepo: Repository<EventsProcessed>,
  ) {}

  /**
   * Enqueues a domain event inside an existing TypeORM transaction.
   * MUST be passed the transactional EntityManager so the event commits
   * atomically with the domain state change.
   */
  async enqueue<TPayload extends Record<string, unknown>>(
    manager: EntityManager,
    options: EnqueueEventOptions & { payload: TPayload },
  ): Promise<EventEnvelope<TPayload>> {
    const eventId = options.eventId ?? randomUUID();

    const envelope: EventEnvelope<TPayload> = {
      id: eventId,
      type: options.type,
      domain: options.domain,
      occurredAt: new Date().toISOString(),
      aggregateId: options.aggregateId,
      actorId: options.actorId,
      traceId: options.traceId,
      version: options.version ?? 1,
      payload: options.payload,
    };

    const outboxRow = manager.create(EventOutbox, {
      id: eventId,
      subject: options.type,
      domain: options.domain,
      aggregateId: options.aggregateId,
      envelope: envelope as unknown as Record<string, unknown>,
      status: OutboxStatus.PENDING,
      attempts: 0,
      nextAttemptAt: new Date(),
    });

    await manager.save(EventOutbox, outboxRow);
    return envelope;
  }

  /**
   * Convenience wrapper when a domain operation does not already manage
   * an explicit EntityManager transaction.
   */
  async enqueueStandalone<TPayload extends Record<string, unknown>>(
    options: EnqueueEventOptions & { payload: TPayload },
  ): Promise<EventEnvelope<TPayload>> {
    return this.dataSource.transaction((manager) =>
      this.enqueue(manager, options),
    );
  }

  /**
   * Registers a durable, idempotent JetStream consumer group with automatic
   * deduplication (`events_processed`) and DLQ routing (`dlq.<subject>`).
   */
  async subscribe<TPayload = Record<string, unknown>>(
    options: SubscribeOptions<TPayload>,
  ): Promise<void> {
    const jsm = this.jetStreamService.getManager();
    const js = this.jetStreamService.getClient();

    const maxDeliver = options.maxDeliver ?? 5;
    const ackWaitNs = (options.ackWaitMs ?? 30_000) * 1_000_000;

    // 1. Assert durable pull consumer configuration
    try {
      await jsm.consumers.info(options.stream, options.consumerGroup);
    } catch (err) {
      if (err.message?.includes('consumer not found') || err.code === '404') {
        await jsm.consumers.add(options.stream, {
          durable_name: options.consumerGroup,
          filter_subject: options.subject,
          ack_policy: AckPolicy.Explicit,
          deliver_policy: DeliverPolicy.All,
          replay_policy: ReplayPolicy.Instant,
          max_deliver: maxDeliver,
          ack_wait: ackWaitNs,
        });
        this.logger.log(
          `Created durable consumer "${options.consumerGroup}" on stream "${options.stream}" (${options.subject}).`,
        );
      } else {
        throw err;
      }
    }

    // 2. Start background pull consumption loop
    const consumer = await js.consumers.get(options.stream, options.consumerGroup);
    const messages = await consumer.consume({ max_messages: 10 });
    this.activeIterators.push(messages);

    void this.consumeLoop(messages, options, maxDeliver);
  }

  private async consumeLoop<TPayload>(
    messages: ConsumerMessages,
    options: SubscribeOptions<TPayload>,
    maxDeliver: number,
  ): Promise<void> {
    try {
      for await (const msg of messages) {
        if (this.isShuttingDown) {
          msg.nak();
          break;
        }
        await this.processMessage(msg, options, maxDeliver);
      }
    } catch (err) {
      if (!this.isShuttingDown) {
        this.logger.error(
          `Consumer loop error for "${options.consumerGroup}": ${err.message}`,
          err.stack,
        );
      }
    }
  }

  private async processMessage<TPayload>(
    msg: JsMsg,
    options: SubscribeOptions<TPayload>,
    maxDeliver: number,
  ): Promise<void> {
    let envelope: EventEnvelope<TPayload>;

    try {
      const raw = JSON.parse(this.decoder.decode(msg.data));
      if (options.validate) {
        raw.payload = options.validate(raw.payload);
      }
      envelope = raw as EventEnvelope<TPayload>;
    } catch (parseErr) {
      // Malformed payload will never succeed on retry -> route immediately to DLQ and term()
      this.logger.error(
        `Malformed event on "${msg.subject}" for "${options.consumerGroup}": ${parseErr.message}`,
      );
      await this.routeToDlq(msg, options.consumerGroup, `Schema/JSON error: ${parseErr.message}`);
      msg.term();
      return;
    }

    // Idempotency check against events_processed
    const alreadyProcessed = await this.processedRepo.findOne({
      where: {
        consumerGroup: options.consumerGroup,
        eventId: envelope.id,
      },
    });

    if (alreadyProcessed) {
      msg.ack();
      return;
    }

    try {
      await options.handler(envelope, msg);

      // Record successful processing (unique constraint protects against race conditions)
      await this.processedRepo
        .createQueryBuilder()
        .insert()
        .into(EventsProcessed)
        .values({
          consumerGroup: options.consumerGroup,
          eventId: envelope.id,
          subject: envelope.type,
        })
        .orIgnore()
        .execute();

      msg.ack();
    } catch (handlerErr) {
      const deliveryCount = msg.info?.redeliveryCount ?? 0;
      this.logger.warn(
        `Handler failed for event ${envelope.id} (${envelope.type}) in "${options.consumerGroup}" ` +
          `[attempt ${deliveryCount + 1}/${maxDeliver}]: ${handlerErr.message}`,
      );

      if (deliveryCount + 1 >= maxDeliver) {
        await this.routeToDlq(msg, options.consumerGroup, handlerErr.message);
        msg.term(); // Stop NATS redelivery after DLQ capture
      } else {
        // Exponential backoff nak delay (1s, 2s, 4s, 8s...)
        const delayMs = Math.min(1000 * Math.pow(2, deliveryCount), 30_000);
        msg.nak(delayMs);
      }
    }
  }

  private async routeToDlq(
    msg: JsMsg,
    consumerGroup: string,
    reason: string,
  ): Promise<void> {
    const dlqSubject = `dlq.${msg.subject}`;
    try {
      const originalData = this.decoder.decode(msg.data);
      await this.jetStreamService.publish(dlqSubject, {
        failedAt: new Date().toISOString(),
        consumerGroup,
        originalSubject: msg.subject,
        reason,
        redeliveryCount: msg.info?.redeliveryCount ?? 0,
        rawPayload: originalData,
      });
      this.logger.error(
        `Routed exhausted message on "${msg.subject}" (${consumerGroup}) to "${dlqSubject}".`,
      );
    } catch (dlqErr) {
      this.logger.error(
        `CRITICAL: Failed to publish to DLQ "${dlqSubject}": ${dlqErr.message}`,
      );
    }
  }

  async onApplicationShutdown() {
    this.isShuttingDown = true;
    for (const iterator of this.activeIterators) {
      try {
        iterator.close();
      } catch {
        // Ignore close errors during shutdown
      }
    }
  }
}

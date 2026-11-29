import { Injectable, OnModuleInit, OnApplicationShutdown, Logger } from '@nestjs/common';
import {
  connect,
  NatsConnection,
  JetStreamClient,
  JetStreamManager,
  PubAck,
  headers,
} from 'nats';
import { environment } from '../common/environment';
import { DomainStreamConfigs } from '../common/general';

const ALLOWED_SUBJECT_PREFIXES = [
  'app.',
  'identity.',
  'provisioning.',
  'finance.',
  'commerce.',
  'communications.',
  'social.',
  'miniapp.',
  'dlq.',
];

@Injectable()
export class JetStreamService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(JetStreamService.name);
  private natsConnection: NatsConnection;
  private jsClient: JetStreamClient;
  private jsManager: JetStreamManager;
  private readonly encoder = new TextEncoder();

  async onModuleInit() {
    try {
      this.natsConnection = await connect({
        servers: [environment.NATS_URL],
        name: 'superapp-bff',
        maxReconnectAttempts: -1,
        reconnectTimeWait: 2000,
      });

      this.jsClient = this.natsConnection.jetstream();
      this.jsManager = await this.natsConnection.jetstreamManager();

      this.logger.log('Successfully connected to NATS JetStream.');
      await this.assertDomainStreams();
    } catch (error) {
      this.logger.error('Failed to initialize NATS JetStream connection', error.stack);
      throw error;
    }
  }

  /**
   * Idempotently asserts all platform and domain streams on startup.
   */
  private async assertDomainStreams() {
    for (const cfg of DomainStreamConfigs) {
      try {
        await this.jsManager.streams.info(cfg.name);
        await this.jsManager.streams.update(cfg.name, cfg);
        this.logger.log(`Stream "${cfg.name}" verified/updated.`);
      } catch (err) {
        if (err.message?.includes('stream not found') || err.code === '404') {
          await this.jsManager.streams.add(cfg);
          this.logger.log(`Stream "${cfg.name}" created.`);
        } else {
          this.logger.error(`Failed to assert stream "${cfg.name}": ${err.message}`);
        }
      }
    }
  }

  getClient(): JetStreamClient {
    if (!this.jsClient) throw new Error('JetStream client not initialized.');
    return this.jsClient;
  }

  getManager(): JetStreamManager {
    if (!this.jsManager) throw new Error('JetStream manager not initialized.');
    return this.jsManager;
  }

  /**
   * Publishes a payload to NATS JetStream with optional Nats-Msg-Id deduplication
   * and trace correlation headers.
   */
  async publish(
    subject: string,
    data: unknown,
    opts?: { msgId?: string; traceId?: string },
  ): Promise<PubAck> {
    const isAllowed = ALLOWED_SUBJECT_PREFIXES.some((prefix) =>
      subject.startsWith(prefix),
    );
    if (!isAllowed) {
      throw new Error(
        `Subject "${subject}" does not match any configured JetStream stream prefix.`,
      );
    }

    const client = this.getClient();
    const payload = this.encoder.encode(JSON.stringify(data));

    const hdrs = headers();
    if (opts?.traceId) {
      hdrs.set('x-request-id', opts.traceId);
    }

    return client.publish(subject, payload, {
      msgID: opts?.msgId,
      headers: opts?.traceId ? hdrs : undefined,
    });
  }

  async onApplicationShutdown() {
    if (this.natsConnection) {
      this.logger.log('Draining and closing NATS JetStream connection...');
      await this.natsConnection.drain();
    }
  }
}

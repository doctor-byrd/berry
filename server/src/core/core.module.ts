import { Module } from '@nestjs/common';
import {
  User,
  SystemConfig,
  CoreJobActions,
  EventOutbox,
  EventsProcessed,
} from '@project/shared-types';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SystemConfigService } from './system.config.service';
import { ConfigurationProcessor } from './configuration.processor';
import { NotificationGateway } from './notification.gateway';
import { NotificationProcessor } from './notification.processor';
import { EncryptionService } from './encryption.service';
import { BullModule } from '@nestjs/bullmq';
import { JetStreamService } from './jetsream.service';
import { GraphService } from './graph.service';
import { EventBusService } from './event-bus.service';
import { OutboxPollerService } from './outbox-poller.service';
import { EventCleanupProcessor } from './event-cleanup.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      SystemConfig,
      EventOutbox,
      EventsProcessed,
    ]),
    BullModule.registerQueue(
      { name: CoreJobActions.SEND_EMAIL},
      { name: CoreJobActions.SET_CONFIGURATION },
      { name: CoreJobActions.SEND_NOTIFICATION },
      { name: CoreJobActions.CLEANUP_EVENT_TABLES },
    ),
  ],
  providers: [
    EncryptionService,
    NotificationGateway,
    JetStreamService,
    GraphService,
    SystemConfigService,
    EventBusService,
    OutboxPollerService,
    ConfigurationProcessor,
    NotificationProcessor,
    EventCleanupProcessor,
  ],
  exports: [
    EncryptionService,
    SystemConfigService,
    JetStreamService,
    GraphService,
    EventBusService,
    BullModule,
    NotificationGateway,
  ],
})
export class CoreModule {}

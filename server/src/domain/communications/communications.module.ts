import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CommCallSession,
  CommerceDispute,
  CommerceOrder,
  CommIdentity,
  CommRoom,
  CommRoomMember,
  Seller,
  User,
  UserExternalAccount,
  UserProvisioning,
} from '@project/shared-types';
import { CoreModule } from '../../core/core.module';
import { CommunicationsController } from './communications.controller';
import { DomainIdentityModule } from '../identity/identity.module';
import { EjabberdAdminClient } from './ejabberd-admin.client';
import { LivekitTokenService } from './livekit-token.service';
import { CommProvisioningService } from './comm-provisioning.service';
import { CommunicationsService } from './communication.service';
import { CommReceiptProjectorService } from './comm-receipt-projector.service';

@Module({
  imports: [
    CoreModule,
    DomainIdentityModule,
    TypeOrmModule.forFeature([
      CommIdentity,
      CommRoom,
      CommRoomMember,
      CommCallSession,
      CommerceOrder,
      CommerceDispute,
      Seller,
      User,
      UserExternalAccount,
      UserProvisioning,
    ]),
  ],
  controllers: [CommunicationsController],
  providers: [
    EjabberdAdminClient,
    LivekitTokenService,
    CommProvisioningService,
    CommunicationsService,
    CommReceiptProjectorService,
  ],
  exports: [CommunicationsService],
})
export class DomainCommunicationsModule {}

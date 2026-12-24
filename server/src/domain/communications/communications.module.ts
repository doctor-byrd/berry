import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CommCallSession,
  CommerceDispute,
  CommerceOrder,
  CommIdentity,
  CommRoom,
  CommRoomMember,
  CommStickerPack,
  CommSticker,
  CommUserStickerPack,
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
import { StorageModule } from '../../storage/storage.module';
import { DomainMiniappsModule } from '../miniapps/miniapps.module';

@Module({
  imports: [
    CoreModule,
    forwardRef(() => DomainMiniappsModule),
    forwardRef(() => DomainIdentityModule),
    StorageModule,
    TypeOrmModule.forFeature([
      CommIdentity,
      CommRoom,
      CommRoomMember,
      CommCallSession,
      CommerceOrder,
      CommerceDispute,
      CommStickerPack,
      CommSticker,
      CommUserStickerPack,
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
  exports: [CommunicationsService, LivekitTokenService],
})
export class DomainCommunicationsModule {}

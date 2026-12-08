import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AssetMetadata,
  Seller,
  SocialAccount,
  SocialPostMeta,
  User,
  UserExternalAccount,
  UserProvisioning,
} from '@project/shared-types';
import { CoreModule } from '../../core/core.module';
import { StorageModule } from '../../storage/storage.module';
import { SocialController } from './social.controller';
import { DomainIdentityModule } from '../identity/identity.module';
import { DomainCommerceModule } from '../commerce/commerce.module';
import { GotosocialClient } from './gotosocial.client';
import { SocialProvisioningService } from './social-provisioning.service';
import { SocialGraphService } from './social-graph.service';
import { SocialService } from './social.service';
import { DomainMiniappsModule } from '../miniapps/miniapps.module';

@Module({
  imports: [
    CoreModule,
    StorageModule,
    DomainIdentityModule,
    DomainCommerceModule,
    DomainMiniappsModule,
    TypeOrmModule.forFeature([
      SocialAccount,
      SocialPostMeta,
      Seller,
      AssetMetadata,
      User,
      UserExternalAccount,
      UserProvisioning,
    ]),
  ],
  controllers: [SocialController],
  providers: [
    GotosocialClient,
    SocialProvisioningService,
    SocialGraphService,
    SocialService,
  ],
  exports: [SocialService, SocialGraphService],
})
export class DomainSocialModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import {
  CommerceDispute,
  CommerceIdentity,
  CommerceJobActions,
  CommerceOrder,
  CommercePayout,
  Seller,
  User,
} from '@project/shared-types';
import { CoreModule } from '../../core/core.module';
import { CommerceController } from './commerce.controller';
import { DomainIdentityModule } from '../identity/identity.module';
import { DomainFinanceModule } from '../finance/finance.module';
import { VendureAdminClient } from './vendure-admin.client';
import { VendureShopClient } from './vendure-shop.client';
import { CommerceCartService } from './commerce-cart.service';
import { CommerceService } from './commerce.service';
import { SellerOnboardingProcessor } from './seller-onboarding.processor';
import { SellerPayoutProcessor } from './seller-payout.processor';
import { DomainMiniappsModule } from '../miniapps/miniapps.module';

@Module({
  imports: [
    CoreModule,
    DomainIdentityModule,
    DomainFinanceModule,
    DomainMiniappsModule,
    TypeOrmModule.forFeature([
      Seller,
      CommerceIdentity,
      CommerceOrder,
      CommercePayout,
      CommerceDispute,
      User,
    ]),
    BullModule.registerQueue(
      { name: CommerceJobActions.PROVISION_SELLER_CHANNEL },
      { name: CommerceJobActions.RELEASE_SELLER_PAYOUT },
      { name: CommerceJobActions.PURGE_DELETED_SELLER },
    ),
  ],
  controllers: [CommerceController],
  providers: [
    VendureAdminClient,
    VendureShopClient,
    CommerceCartService,
    CommerceService,
    SellerOnboardingProcessor,
    SellerPayoutProcessor,
  ],
  exports: [CommerceService, CommerceCartService],
})
export class DomainCommerceModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import {
  FinanceChainAccount,
  FinanceDeposit,
  FinanceJobActions,
  FinanceLedgerRef,
  FinancePaymentIntent,
  FinanceReconciliationRun,
  FinanceTransfer,
  FinanceWallet,
  FinanceWithdrawal,
  User,
  UserExternalAccount,
  UserProvisioning,
} from '@project/shared-types';
import { CoreModule } from '../../core/core.module';
import { FinanceController } from './finance.controller';
import { DomainIdentityModule } from '../identity/identity.module';
import { BlnkClient } from './blnk.client';
import { FireflyClient } from './firefly.client';
import { FinanceProvisioningService } from './finance-provisioning.service';
import { FinanceService } from './finance.service';

@Module({
  imports: [
    CoreModule,
    DomainIdentityModule,
    TypeOrmModule.forFeature([
      FinanceWallet,
      FinanceLedgerRef,
      FinancePaymentIntent,
      FinanceTransfer,
      FinanceChainAccount,
      FinanceDeposit,
      FinanceWithdrawal,
      FinanceReconciliationRun,
      User,
      UserExternalAccount,
      UserProvisioning,
    ]),
    BullModule.registerQueue(
      { name: FinanceJobActions.EXPIRE_PAYMENT_INTENT },
      { name: FinanceJobActions.SWEEP_STALE_RESERVATIONS },
      { name: FinanceJobActions.RECONCILE_LEDGER },
      { name: FinanceJobActions.EXECUTE_WITHDRAWAL },
    ),
  ],
  controllers: [FinanceController],
  providers: [
    BlnkClient,
    FireflyClient,
    FinanceProvisioningService,
    FinanceService,
  ],
  exports: [FinanceService, BlnkClient, FireflyClient],
})
export class DomainFinanceModule {}

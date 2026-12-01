import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  AccountStatus,
  DownstreamService,
  EventEnvelope,
  FinanceChainAccount,
  FinanceChainAccountRole,
  FinanceWallet,
  FinanceWalletStatus,
  ProvisioningStepState,
  User,
  UserExternalAccount,
  UserProvisioning,
  WalletOwnerType,
} from '@project/shared-types';
import { EventBusService } from '../../core/event-bus.service';
import { BlnkClient } from './blnk.client';
import { FireflyClient } from './firefly.client';
import { SystemConfigService } from '../../core/system.config.service';
import { DefaultLedgerOptions } from '../../common/general';

@Injectable()
export class FinanceProvisioningService implements OnModuleInit {
  private readonly logger = new Logger(FinanceProvisioningService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly eventBus: EventBusService,
    private readonly blnkClient: BlnkClient,
    private readonly fireflyClient: FireflyClient,
    private readonly systemConfig: SystemConfigService,
    @InjectRepository(FinanceWallet)
    private readonly walletRepo: Repository<FinanceWallet>,
    @InjectRepository(FinanceChainAccount)
    private readonly chainAccountRepo: Repository<FinanceChainAccount>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.eventBus.subscribe<{ userId: string }>({
      stream: 'IDENTITY',
      subject: 'identity.user.created',
      consumerGroup: 'cg-finance-provisioner',
      handler: async (envelope) => {
        await this.provisionUserFinance(envelope);
      },
    });
  }

  async provisionUserFinance(
    envelope: EventEnvelope<{ userId: string }>,
  ): Promise<void> {
    const { userId } = envelope.payload;
    const currency = DefaultLedgerOptions.DEFAULT_CURRENCY;
    const chain = await this.systemConfig.getTextValue('PRIMARY_CHAIN');

    // 1. Idempotently provision Blnk balance account + FinanceWallet
    let wallet = await this.walletRepo.findOne({
      where: { ownerId: userId, currency },
    });

    if (!wallet) {
      const blnkAccountId = await this.blnkClient.createWalletBalance({
        ownerId: userId,
        ownerType: WalletOwnerType.USER,
        currency,
      });

      wallet = this.walletRepo.create({
        ownerId: userId,
        ownerType: WalletOwnerType.USER,
        blnkAccountId,
        currency,
        decimals: 6,
        status: FinanceWalletStatus.ACTIVE,
      });
      wallet = await this.walletRepo.save(wallet);

      await this.recordStepSuccess(
        userId,
        DownstreamService.BLNK,
        blnkAccountId,
      );
      this.logger.log(
        `Provisioned Blnk wallet [${blnkAccountId}] for user [${userId}]`,
      );
    }

    // 2. Idempotently provision FireFly EVM deposit address + FinanceChainAccount
    let chainAccount = await this.chainAccountRepo.findOne({
      where: { ownerId: userId, chain },
    });

    if (!chainAccount) {
      const { address, fireflyIdentity } =
        await this.fireflyClient.provisionUserDepositAddress(userId);

      chainAccount = this.chainAccountRepo.create({
        ownerId: userId,
        chain,
        address,
        fireflyIdentity,
        role: FinanceChainAccountRole.USER_DEPOSIT,
      });
      chainAccount = await this.chainAccountRepo.save(chainAccount);

      await this.recordStepSuccess(
        userId,
        DownstreamService.FIREFLY,
        address,
      );
      this.logger.log(
        `Provisioned FireFly deposit address [${address}] for user [${userId}]`,
      );
    }
  }

  private async recordStepSuccess(
    userId: string,
    service: DownstreamService,
    externalId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager
        .createQueryBuilder()
        .insert()
        .into(UserExternalAccount)
        .values({
          userId,
          service,
          externalId,
          status: 'active',
        })
        .orIgnore()
        .execute();

      await manager.update(
        UserProvisioning,
        { userId, service },
        { state: ProvisioningStepState.SUCCEEDED, lastError: null },
      );

      // Check if all provisioning steps for this user are now SUCCEEDED
      const steps = await manager.find(UserProvisioning, { where: { userId } });
      if (
        steps.length > 0 &&
        steps.every((s) => s.state === ProvisioningStepState.SUCCEEDED)
      ) {
        await manager.update(
          User,
          { id: userId },
          { status: AccountStatus.ACTIVE },
        );
      }
    });
  }
}

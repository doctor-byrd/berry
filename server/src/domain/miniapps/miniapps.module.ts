import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { JwtModule } from '@nestjs/jwt';
import {
  AssetMetadata,
  MiniApp,
  MiniAppGrant,
  MiniAppJobActions,
  MiniAppVersion,
} from '@project/shared-types';
import { CoreModule } from '../../core/core.module';
import { StorageModule } from '../../storage/storage.module';
import { MiniappsController } from './miniapps.controller';
import { DomainIdentityModule } from '../identity/identity.module';
import { DomainCommunicationsModule } from '../communications/communications.module';
import { MiniappSignerService } from './miniapp-signer.service';
import { MiniappsService } from './miniapps.service';
import { MiniappScopesGuard } from './miniapp-scopes.guard';
import { BundleValidatorProcessor } from './bundle-validator.processor';
import { WasmHookRunnerService } from './wasm-hook-runner.service';

@Module({
  imports: [
    CoreModule,
    StorageModule,
    forwardRef(() => DomainIdentityModule),
    forwardRef(() => DomainCommunicationsModule),
    JwtModule.register({}),
    TypeOrmModule.forFeature([
      MiniApp,
      MiniAppVersion,
      MiniAppGrant,
      AssetMetadata,
    ]),
    BullModule.registerQueue({
      name: MiniAppJobActions.VALIDATE_BUNDLE,
    }),
  ],
  controllers: [MiniappsController],
  providers: [
    MiniappSignerService,
    MiniappsService,
    WasmHookRunnerService,
    MiniappScopesGuard,
    BundleValidatorProcessor,
  ],
  exports: [MiniappsService, MiniappSignerService, MiniappScopesGuard],
})
export class DomainMiniappsModule {}

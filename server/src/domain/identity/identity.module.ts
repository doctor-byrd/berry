import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PassportModule } from '@nestjs/passport';
import { BullModule } from '@nestjs/bullmq';
import {
  AuthSession,
  IdentityJobActions,
  User,
  UserExternalAccount,
  UserProvisioning,
  WebhookInbox,
} from '@project/shared-types';
import { CoreModule } from '../../core/core.module';
import { IdentityController } from './identity.controller';
import { JwtStrategy } from './jwt.strategy';
import { JwtAuthGuard } from './jwt-auth.guard';
import { OidcService } from './oidc.service';
import { IdentityAuthService } from './identity-auth.service';
import { ProvisioningCoordinatorService } from './provisoning-coordinator.service';
import { ProvisioningProcessor } from './provisioning.processor';
import { WebhooksController } from './webhooks.controller';
import { IdentityBootstrapService } from './identity-bootstrap.service';
import { DomainMiniappsModule } from '../miniapps/miniapps.module';

@Module({
  imports: [
    CoreModule,
    forwardRef(() => DomainMiniappsModule),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    TypeOrmModule.forFeature([
      User,
      UserExternalAccount,
      UserProvisioning,
      AuthSession,
      WebhookInbox,
    ]),
    BullModule.registerQueue({
      name: IdentityJobActions.PROVISION_USER_SERVICE,
    }),
  ],
  controllers: [IdentityController, WebhooksController],
  providers: [
    JwtStrategy,
    JwtAuthGuard,
    OidcService,
    IdentityAuthService,
    ProvisioningCoordinatorService,
    ProvisioningProcessor,
    IdentityBootstrapService,
  ],
  exports: [JwtAuthGuard, IdentityAuthService, ProvisioningCoordinatorService],
})
export class DomainIdentityModule {}

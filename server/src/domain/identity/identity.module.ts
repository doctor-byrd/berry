import { Module } from '@nestjs/common';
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

@Module({
  imports: [
    CoreModule,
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
  controllers: [IdentityController],
  providers: [
    JwtStrategy,
    JwtAuthGuard,
    OidcService,
    IdentityAuthService,
    ProvisioningCoordinatorService,
    ProvisioningProcessor,
  ],
  exports: [JwtAuthGuard, IdentityAuthService, ProvisioningCoordinatorService],
})
export class DomainIdentityModule {}

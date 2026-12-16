import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AuthorizeUrlResponse,
  IdentityContract,
  ProvisioningState,
  RequestDeletionResponse,
  SessionBundle,
  SessionSummary,
  AuthorizeUrlQueryDto,
  ExchangeCodeRequestDto,
  RefreshTokenRequestDto,
} from '@project/domain-identity';
import { MiniAppScopeSchema } from '@project/miniapp-sdk';
import { AuthenticatedUser } from '@project/shared-types';
import { RequestWithId } from '../../bff';
import { CurrentUser } from '../../bff/current-user.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { MiniappScopesGuard, RequireScopes } from '../miniapps/miniapp-scopes.guard';
import { OidcService } from './oidc.service';
import { IdentityAuthService } from './identity-auth.service';
import { ProvisioningCoordinatorService } from './provisoning-coordinator.service';

@Controller('v1/identity')
export class IdentityController implements IdentityContract {
  constructor(
    private readonly oidcService: OidcService,
    private readonly authService: IdentityAuthService,
    private readonly coordinator: ProvisioningCoordinatorService,
  ) {}

  @Get('auth/url')
  getAuthorizeUrl(
    @Query() query: AuthorizeUrlQueryDto,
  ): Promise<AuthorizeUrlResponse> {
    return this.oidcService.buildAuthorizationUrl({
      redirectUri: query.redirectUri,
      codeChallenge: query.codeChallenge,
      prompt: query.prompt,
      screenHint: query.screenHint,
    });
  }

  @Post('auth/token')
  @HttpCode(HttpStatus.OK)
  exchangeCode(
    @Body() body: ExchangeCodeRequestDto,
    @Req() req?: RequestWithId,
  ): Promise<SessionBundle> {
    return this.authService.exchangeCode(body, req?.requestId);
  }

  @Post('auth/refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() body: RefreshTokenRequestDto | string): Promise<SessionBundle> {
    const token = typeof body === 'string' ? body : body.refreshToken;
    return this.authService.refresh(token);
  }

  @Post('auth/logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Body() body: RefreshTokenRequestDto | string): Promise<void> {
    const token = typeof body === 'string' ? body : body.refreshToken;
    await this.authService.logout(token);
  }

  @Get('me')
  @UseGuards(MiniappScopesGuard)
  @RequireScopes(MiniAppScopeSchema.enum['profile:read'])
  async session(
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<SessionSummary> {
    const profile = await this.authService.getUserProfile(user!.userId);
    return {
      sessionId: user!.sessionId,
      scopes: user!.scopes,
      profile,
    };
  }

  @Get('me/provisioning')
  @UseGuards(JwtAuthGuard)
  provisioningStatus(
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<ProvisioningState> {
    return this.coordinator.getProvisioningState(user!.userId);
  }

  @Delete('me')
  @UseGuards(JwtAuthGuard)
  requestDeletion(
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<RequestDeletionResponse> {
    return this.authService.requestDeletion(user!.userId, req?.requestId);
  }

  @Post('me/reactivate')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  reactivate(@CurrentUser() user?: AuthenticatedUser): Promise<SessionBundle> {
    return this.authService.reactivate(user!.userId);
  }
}

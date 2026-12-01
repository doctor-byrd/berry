import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  GrantConsentInput,
  MiniAppGrant,
  MiniAppLaunchBundle,
  MiniAppQuery,
  MiniAppsContract,
  MiniAppSummary,
  MiniAppVersionDto,
  RegisterMiniAppInput,
  SubmitMiniAppVersionInput,
} from '@project/miniapp-sdk';
import { Paged } from '@project/sdk-core';
import { AuthenticatedUser } from '@project/shared-types';
import { CurrentUser, RequestWithId } from '../../bff';
import { JwtAuthGuard } from '../identity/jwt-auth.guard';
import { MiniappsService } from './miniapps.service';

@Controller('v1/miniapps')
@UseGuards(JwtAuthGuard)
export class MiniappsController implements MiniAppsContract {
  constructor(private readonly miniappsService: MiniappsService) {}

  @Get()
  listMiniApps(@Query() q?: MiniAppQuery): Promise<Paged<MiniAppSummary>> {
    return this.miniappsService.listMiniApps(q);
  }

  @Get('developer/apps')
  listMyDeveloperApps(
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<MiniAppSummary[]> {
    return this.miniappsService.listMyDeveloperApps(user!.userId);
  }

  @Post('developer/apps')
  registerMiniApp(
    @Body() input: RegisterMiniAppInput,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<MiniAppSummary> {
    return this.miniappsService.registerMiniApp(user!.userId, input);
  }

  @Post('developer/apps/:appId/versions')
  submitVersion(
    @Param('appId') appId: string,
    @Body() input: SubmitMiniAppVersionInput,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<MiniAppVersionDto> {
    return this.miniappsService.submitVersion(
      user!.userId,
      appId,
      input,
      req?.requestId,
    );
  }

  @Get('developer/apps/:appId/versions')
  listAppVersions(
    @Param('appId') appId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<MiniAppVersionDto[]> {
    return this.miniappsService.listAppVersions(user!.userId, appId);
  }

  @Get(':appIdOrSlug')
  getMiniApp(
    @Param('appIdOrSlug') appIdOrSlug: string,
  ): Promise<MiniAppSummary> {
    return this.miniappsService.getMiniApp(appIdOrSlug);
  }

  @Get(':appId/grant')
  getUserGrant(
    @Param('appId') appId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<MiniAppGrant | null> {
    return this.miniappsService.getUserGrant(user!.userId, appId);
  }

  @Post(':appId/grant')
  @HttpCode(HttpStatus.OK)
  grantConsent(
    @Param('appId') appId: string,
    @Body() input: GrantConsentInput,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<MiniAppGrant> {
    return this.miniappsService.grantConsent(user!.userId, appId, input);
  }

  @Delete(':appId/grant')
  @HttpCode(HttpStatus.NO_CONTENT)
  revokeConsent(
    @Param('appId') appId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<void> {
    return this.miniappsService.revokeConsent(user!.userId, appId);
  }

  @Post(':appId/launch')
  @HttpCode(HttpStatus.OK)
  launchMiniApp(
    @Param('appId') appId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<MiniAppLaunchBundle> {
    return this.miniappsService.launchMiniApp(user!.userId, appId);
  }
}
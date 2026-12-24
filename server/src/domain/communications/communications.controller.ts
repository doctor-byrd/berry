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
  AddRoomMembersInput,
  CallSession,
  CallTokenResponse,
  CommCredentials,
  CommunicationsContract,
  CreateDmInput,
  CreateGroupRoomInput,
  Room,
  StartCallInput,
  StickerItem,
  StickerPackSummary,
  ReorderStickerPacksInput,
  CreateStickerPackInput,
  CreateStickerUploadInput,
  StickerUploadResponse,
  DataRoomSession,
  CreateDataRoomInput,
  DataRoomQuery,
} from '@project/domain-communications';
import { MiniAppScopeSchema } from '@project/miniapp-sdk';
import { Paged, PageOpts } from '@project/sdk-core';
import { AuthenticatedUser } from '@project/shared-types';
import { CurrentUser, RequestWithId } from '../../bff';
import { CommunicationsService } from './communication.service';
import { MiniappScopesGuard, RequireScopes } from '../miniapps/miniapp-scopes.guard';

@Controller('v1/comm')
@UseGuards(MiniappScopesGuard)
export class CommunicationsController implements CommunicationsContract {
  constructor(private readonly commService: CommunicationsService) {}

  @Get('credentials')
  getCredentials(
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<CommCredentials> {
    return this.commService.getCredentials(user!.userId);
  }

  @Get('rooms')
  listRooms(
    @Query() q?: PageOpts,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<Room>> {
    return this.commService.listRooms(user!.userId, q);
  }

  @Get('rooms/:roomId')
  getRoom(
    @Param('roomId') roomId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Room> {
    return this.commService.getRoom(user!.userId, roomId);
  }

  @Post('rooms/dm')
  @RequireScopes(MiniAppScopeSchema.enum['comm:notify'])
  @HttpCode(HttpStatus.OK)
  createOrGetDm(
    @Body() input: CreateDmInput,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<Room> {
    return this.commService.createOrGetDm(user!.userId, input, req?.requestId);
  }

  @Post('rooms/group')
  createGroupRoom(
    @Body() input: CreateGroupRoomInput,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<Room> {
    return this.commService.createGroupRoom(
      user!.userId,
      input,
      req?.requestId,
    );
  }

  @Post('rooms/:roomId/members')
  @HttpCode(HttpStatus.OK)
  addRoomMembers(
    @Param('roomId') roomId: string,
    @Body() input: AddRoomMembersInput,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Room> {
    return this.commService.addRoomMembers(user!.userId, roomId, input);
  }

  @Delete('rooms/:roomId/members/me')
  @HttpCode(HttpStatus.NO_CONTENT)
  leaveRoom(
    @Param('roomId') roomId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<void> {
    return this.commService.leaveRoom(user!.userId, roomId);
  }

  @Post('calls')
  startCall(
    @Body() input: StartCallInput,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<CallTokenResponse> {
    return this.commService.startCall(user!.userId, input, req?.requestId);
  }

  @Post('calls/:callId/join')
  @HttpCode(HttpStatus.OK)
  joinCall(
    @Param('callId') callId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<CallTokenResponse> {
    return this.commService.joinCall(user!.userId, callId);
  }

  @Post('calls/:callId/end')
  @HttpCode(HttpStatus.OK)
  endCall(
    @Param('callId') callId: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<CallSession> {
    return this.commService.endCall(user!.userId, callId, req?.requestId);
  }

  @Get('stickers/catalog')
  listStickerCatalog(): Promise<StickerPackSummary[]> {
    return this.commService.listStickerCatalog();
  }

  @Get('stickers/me')
  getMyStickerTray(
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<StickerPackSummary[]> {
    return this.commService.getUserStickerTray(user!.userId);
  }

  @Post('stickers/me/packs/:packId')
  @HttpCode(HttpStatus.OK)
  claimStickerPack(
    @Param('packId') packId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<void> {
    return this.commService.claimStickerPack(user!.userId, packId);
  }

  @Post('stickers/me/reorder')
  @HttpCode(HttpStatus.NO_CONTENT)
  reorderMyStickerPacks(
    @Body() input: ReorderStickerPacksInput,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<void> {
    return this.commService.reorderUserStickerPacks(
      user!.userId,
      input.orderedPackIds,
    );
  }

  @Get('stickers/suggest')
  suggestStickers(
    @Query('emoji') emoji: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<StickerItem[]> {
    if (!emoji) return Promise.resolve([]);
    return this.commService.suggestStickersByEmoji(user!.userId, emoji);
  }

  @Post('stickers/packs')
  createStickerPack(
    @Body() input: CreateStickerPackInput,
  ): Promise<StickerPackSummary> {
    return this.commService.createStickerPack(input);
  }

  @Post('stickers/upload-url')
  createStickerUploadUrl(
    @Body() input: CreateStickerUploadInput,
  ): Promise<StickerUploadResponse> {
    return this.commService.createStickerWithUpload(input);
  }

  @Post('data-rooms')
  @RequireScopes(MiniAppScopeSchema.enum['comm:realtime'])
  createDataRoom(
    @Body() input: CreateDataRoomInput,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId & { miniappClaims?: { appId?: string } },
  ): Promise<DataRoomSession> {
    const resolvedInput: CreateDataRoomInput = {
      ...input,
      ownerAppId: req?.miniappClaims?.appId ?? input.ownerAppId,
    };
    return this.commService.createDataRoom(
      user!.userId,
      resolvedInput,
      req?.requestId,
    );
  }

  @Get('data-rooms')
  @RequireScopes(MiniAppScopeSchema.enum['comm:realtime'])
  listDataRooms(
    @Query() q?: DataRoomQuery,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId & { miniappClaims?: { appId?: string } },
  ): Promise<Paged<Room>> {
    const resolvedQuery: DataRoomQuery = {
      ...q,
      ownerAppId: req?.miniappClaims?.appId ?? q?.ownerAppId,
    };
    return this.commService.listDataRooms(user!.userId, resolvedQuery);
  }

  @Post('data-rooms/:roomId/join')
  @RequireScopes(MiniAppScopeSchema.enum['comm:realtime'])
  @HttpCode(HttpStatus.OK)
  joinDataRoom(
    @Param('roomId') roomId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<DataRoomSession> {
    return this.commService.joinDataRoom(user!.userId, roomId);
  }

  @Delete('data-rooms/:roomId')
  @RequireScopes(MiniAppScopeSchema.enum['comm:realtime'])
  @HttpCode(HttpStatus.NO_CONTENT)
  closeDataRoom(
    @Param('roomId') roomId: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<void> {
    return this.commService.closeDataRoom(
      user!.userId,
      roomId,
      req?.requestId,
    );
  }
}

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
} from '@project/domain-communications';
import { Paged, PageOpts } from '@project/sdk-core';
import { AuthenticatedUser } from '@project/shared-types';
import { CurrentUser, RequestWithId } from '../../bff';
import { JwtAuthGuard } from '../identity/jwt-auth.guard';
import { CommunicationsService } from './communication.service';

@Controller('v1/comm')
@UseGuards(JwtAuthGuard)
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
}

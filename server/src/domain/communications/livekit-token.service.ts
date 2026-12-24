import { Injectable } from '@nestjs/common';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { environment } from '../../common/environment';

@Injectable()
export class LivekitTokenService {
  private readonly roomService: RoomServiceClient;

  constructor() {
    const httpUrl =
      environment.ENVIRONMENT === 'development'
        ? environment.LIVEKIT_URL.replace(/^ws(s?):\/\//, 'http://')
        : environment.LIVEKIT_URL.replace(/^ws(s?):\/\//, 'http$1://');

    this.roomService = new RoomServiceClient(
      httpUrl,
      environment.LIVEKIT_API_KEY,
      environment.LIVEKIT_API_SECRET,
    );
  }

  get serverUrl(): string {
    return environment.LIVEKIT_URL;
  }

  async mintParticipantToken(params: {
    roomName: string;
    participantIdentity: string;
    participantName: string;
    canPublishVideo: boolean;
  }): Promise<string> {
    const at = new AccessToken(
      environment.LIVEKIT_API_KEY,
      environment.LIVEKIT_API_SECRET,
      {
        identity: params.participantIdentity,
        name: params.participantName,
        ttl: '2h',
      },
    );

    at.addGrant({
      roomJoin: true,
      room: params.roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    return at.toJwt();
  }

  async createDataRoomOnSfu(params: {
    roomName: string;
    maxParticipants: number;
    emptyTimeoutSeconds?: number;
  }): Promise<void> {
    await this.roomService.createRoom({
      name: params.roomName,
      maxParticipants: params.maxParticipants,
      emptyTimeout: params.emptyTimeoutSeconds ?? 300,
    });
  }

  async deleteRoomOnSfu(roomName: string): Promise<void> {
    await this.roomService.deleteRoom(roomName).catch(() => undefined);
  }

  async mintDataRoomToken(params: {
    roomName: string;
    participantIdentity: string;
    participantName: string;
    canPublishData: boolean;
  }): Promise<string> {
    const at = new AccessToken(
      environment.LIVEKIT_API_KEY,
      environment.LIVEKIT_API_SECRET,
      {
        identity: params.participantIdentity,
        name: params.participantName,
        ttl: '2h',
      },
    );

    at.addGrant({
      roomJoin: true,
      room: params.roomName,
      canPublish: false,
      canSubscribe: true,
      canPublishData: params.canPublishData,
    });

    return at.toJwt();
  }
}


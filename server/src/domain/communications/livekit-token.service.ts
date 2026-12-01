import { Injectable } from '@nestjs/common';
import { AccessToken } from 'livekit-server-sdk';
import { environment } from '../../common/environment';

@Injectable()
export class LivekitTokenService {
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
}

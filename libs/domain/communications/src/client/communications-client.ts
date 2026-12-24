import { HttpClient, Paged, PageOpts } from '@project/sdk-core';
import { CommunicationsContract } from '../contracts/communications.contract';
import {
  AddRoomMembersInput,
  CallSession,
  CallSessionSchema,
  CallTokenResponse,
  CallTokenResponseSchema,
  CommCredentials,
  CommCredentialsSchema,
  CreateDataRoomInput,
  CreateDmInput,
  CreateGroupRoomInput,
  DataRoomQuery,
  DataRoomSession,
  DataRoomSessionSchema,
  PagedRoomsSchema,
  Room,
  RoomSchema,
  StartCallInput,
} from '../types/communications.dto';

export class CommunicationsClient implements CommunicationsContract {
  constructor(private readonly http: HttpClient) {}

  getCredentials(): Promise<CommCredentials> {
    return this.http.get('/v1/comm/credentials', {
      schema: CommCredentialsSchema,
    });
  }

  listRooms(q?: PageOpts): Promise<Paged<Room>> {
    return this.http.get('/v1/comm/rooms', {
      query: { cursor: q?.cursor, limit: q?.limit },
      schema: PagedRoomsSchema,
    });
  }

  getRoom(roomId: string): Promise<Room> {
    return this.http.get(`/v1/comm/rooms/${encodeURIComponent(roomId)}`, {
      schema: RoomSchema,
    });
  }

  createOrGetDm(input: CreateDmInput): Promise<Room> {
    return this.http.post('/v1/comm/rooms/dm', input, {
      schema: RoomSchema,
    });
  }

  createGroupRoom(input: CreateGroupRoomInput): Promise<Room> {
    return this.http.post('/v1/comm/rooms/group', input, {
      schema: RoomSchema,
    });
  }

  addRoomMembers(roomId: string, input: AddRoomMembersInput): Promise<Room> {
    return this.http.post(
      `/v1/comm/rooms/${encodeURIComponent(roomId)}/members`,
      input,
      { schema: RoomSchema },
    );
  }

  async leaveRoom(roomId: string): Promise<void> {
    await this.http.delete(
      `/v1/comm/rooms/${encodeURIComponent(roomId)}/members/me`,
    );
  }

  startCall(input: StartCallInput): Promise<CallTokenResponse> {
    return this.http.post('/v1/comm/calls', input, {
      schema: CallTokenResponseSchema,
    });
  }

  joinCall(callId: string): Promise<CallTokenResponse> {
    return this.http.post(
      `/v1/comm/calls/${encodeURIComponent(callId)}/join`,
      {},
      { schema: CallTokenResponseSchema },
    );
  }

  endCall(callId: string): Promise<CallSession> {
    return this.http.post(
      `/v1/comm/calls/${encodeURIComponent(callId)}/end`,
      {},
      { schema: CallSessionSchema },
    );
  }

  createDataRoom(input: CreateDataRoomInput): Promise<DataRoomSession> {
    return this.http.post('/v1/comm/data-rooms', input, {
      schema: DataRoomSessionSchema,
    });
  }

  listDataRooms(q?: DataRoomQuery): Promise<Paged<Room>> {
    return this.http.get('/v1/comm/data-rooms', {
      query: {
        cursor: q?.cursor,
        limit: q?.limit,
        ownerAppId: q?.ownerAppId,
        mode: q?.mode,
      },
      schema: PagedRoomsSchema,
    });
  }

  joinDataRoom(roomId: string): Promise<DataRoomSession> {
    return this.http.post(
      `/v1/comm/data-rooms/${encodeURIComponent(roomId)}/join`,
      {},
      { schema: DataRoomSessionSchema },
    );
  }

  async closeDataRoom(roomId: string): Promise<void> {
    await this.http.delete(
      `/v1/comm/data-rooms/${encodeURIComponent(roomId)}`,
    );
  }
}

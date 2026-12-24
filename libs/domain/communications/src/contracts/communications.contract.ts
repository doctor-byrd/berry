import { Paged, PageOpts } from '@project/sdk-core';
import {
  AddRoomMembersInput,
  CallSession,
  CallTokenResponse,
  CommCredentials,
  CreateDmInput,
  CreateGroupRoomInput,
  Room,
  StartCallInput,
  CreateDataRoomInput,
  DataRoomSession,
  DataRoomQuery,
} from '../types/communications.dto';

export interface CommunicationsContract {
  // XMPP Session & Rooms
  getCredentials(): Promise<CommCredentials>;
  listRooms(q?: PageOpts): Promise<Paged<Room>>;
  getRoom(roomId: string): Promise<Room>;
  createOrGetDm(input: CreateDmInput): Promise<Room>;
  createGroupRoom(input: CreateGroupRoomInput): Promise<Room>;
  addRoomMembers(roomId: string, input: AddRoomMembersInput): Promise<Room>;
  leaveRoom(roomId: string): Promise<void>;

  // LiveKit Calls
  startCall(input: StartCallInput): Promise<CallTokenResponse>;
  joinCall(callId: string): Promise<CallTokenResponse>;
  endCall(callId: string): Promise<CallSession>;

  // LiveKit Data Rooms (Binary Protobuf Channels)
  createDataRoom(input: CreateDataRoomInput): Promise<DataRoomSession>;
  listDataRooms(q?: DataRoomQuery): Promise<Paged<Room>>;
  joinDataRoom(roomId: string): Promise<DataRoomSession>;
  closeDataRoom(roomId: string): Promise<void>;
}

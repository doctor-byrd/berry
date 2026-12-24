import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Room as LivekitRoom, RoomEvent } from 'livekit-client';
import {
  MiniAppLaunchBundle,
  SendDataBridgePayload,
} from '@project/miniapp-sdk';
import {
  CreateDataRoomInput,
  DataRoomQuery,
  DataRoomSession,
  Room,
} from '@project/domain-communications';
import { Paged } from '@project/sdk-core';
import {
  decodeDataPacket,
  encodeDataPacket,
} from '@project/shared-types';
import { MiniAppHostCallbacks } from './bridge-handler';
import { serializeBridgeEventScript } from './bridge-script';
import { API_BASE_URL } from './api';

function base64ToUint8Array(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function callScopedCommBff<T>(
  method: 'GET' | 'POST',
  path: string,
  scopedToken: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${scopedToken}`,
  };
  if (body) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const envelope = (await res.json()) as {
    ok?: boolean;
    data?: T;
    error?: { code?: string; message?: string };
  };

  if (!res.ok || !envelope.ok || !envelope.data) {
    const err = new Error(
      envelope.error?.message ?? `Mini App Data Room API failed (${res.status})`,
    ) as Error & { code?: string };
    err.code = envelope.error?.code ?? 'MINIAPP_DATAROOM_ERROR';
    throw err;
  }

  return envelope.data;
}

interface ActiveRoomEntry {
  lkRoom: LivekitRoom;
  participantIdentity: string;
  sequence: bigint;
}

export function useMiniAppDataRooms(params: {
  launch: MiniAppLaunchBundle;
  baseCallbacks: MiniAppHostCallbacks;
  injectScript: (js: string) => void;
}): MiniAppHostCallbacks {
  const { launch, baseCallbacks, injectScript } = params;
  const activeRoomsRef = useRef<Map<string, ActiveRoomEntry>>(new Map());
  const connectToLivekitDataRoom = useCallback(
    async (session: DataRoomSession) => {
      const existing = activeRoomsRef.current.get(session.room.id);
      if (existing) {
        await existing.lkRoom.disconnect();
        activeRoomsRef.current.delete(session.room.id);
      }

      const lkRoom = new LivekitRoom();

      lkRoom.on(RoomEvent.DataReceived, (payloadBytes, participant) => {
        try {
          const decoded = decodeDataPacket(payloadBytes);
          const isFromServer =
            participant?.identity?.startsWith('system:') ?? false;

          injectScript(
            serializeBridgeEventScript({
              event: 'comm:dataReceived',
              data: {
                roomId: session.room.id,
                topic: decoded.topic,
                schemaId: decoded.schemaId || undefined,
                senderId: participant?.identity || decoded.senderId,
                isAuthoritative: isFromServer ? decoded.isAuthoritative : false,
                sequence: decoded.sequence.toString(),
                payloadBase64: uint8ArrayToBase64(decoded.payload),
              },
            }),
          );
        } catch (err) {
          console.warn('[MiniAppDataRoom] Failed to decode DataPacket:', err);
        }
      });

      lkRoom.on(RoomEvent.Disconnected, () => {
        activeRoomsRef.current.delete(session.room.id);
        injectScript(
          serializeBridgeEventScript({
            event: 'comm:dataRoomClosed',
            data: { roomId: session.room.id },
          }),
        );
      });

      await lkRoom.connect(session.serverUrl, session.token);

      activeRoomsRef.current.set(session.room.id, {
        lkRoom,
        participantIdentity: session.participantIdentity,
        sequence: BigInt(0),
      });
    },
    [injectScript],
  );

  useEffect(() => {
    const rooms = activeRoomsRef.current;
    return () => {
      rooms.forEach((entry) => {
        void entry.lkRoom.disconnect();
      });
      rooms.clear();
    };
  }, []);

  return useMemo<MiniAppHostCallbacks>(
    () => ({
      ...baseCallbacks,

      createDataRoom: async ({ input }: { input: CreateDataRoomInput }) => {
        const session = await callScopedCommBff<DataRoomSession>(
          'POST',
          '/v1/comm/data-rooms',
          launch.scopedAccessToken,
          input as unknown as Record<string, unknown>,
        );
        await connectToLivekitDataRoom(session);
        const { token: _omitToken, serverUrl: _omitUrl, ...safeSession } = session;
        return safeSession;
      },

      joinDataRoom: async ({ roomId }: { roomId: string }) => {
        const session = await callScopedCommBff<DataRoomSession>(
          'POST',
          `/v1/comm/data-rooms/${encodeURIComponent(roomId)}/join`,
          launch.scopedAccessToken,
          {},
        );
        await connectToLivekitDataRoom(session);
        const { token: _omitToken, serverUrl: _omitUrl, ...safeSession } = session;
        return safeSession;
      },

      listDataRooms: async ({ query }: { query?: DataRoomQuery }) => {
        const searchParams = new URLSearchParams();
        if (query?.cursor) searchParams.set('cursor', query.cursor);
        if (query?.limit) searchParams.set('limit', String(query.limit));
        if (query?.ownerAppId) searchParams.set('ownerAppId', query.ownerAppId);
        if (query?.mode) searchParams.set('mode', query.mode);
        const qs = searchParams.toString();

        return callScopedCommBff<Paged<Room>>(
          'GET',
          `/v1/comm/data-rooms${qs ? `?${qs}` : ''}`,
          launch.scopedAccessToken,
        );
      },

      sendData: async ({ request }: { request: SendDataBridgePayload }) => {
        const entry = activeRoomsRef.current.get(request.roomId);
        if (!entry) {
          throw Object.assign(new Error('Not connected to target Data Room'), {
            code: 'DATA_ROOM_NOT_CONNECTED',
          });
        }

        entry.sequence += BigInt(1);
        const packetBytes = encodeDataPacket({
          topic: request.topic,
          schemaId: request.schemaId ?? '',
          senderId: entry.participantIdentity,
          isAuthoritative: false,
          sequence: entry.sequence,
          payload: base64ToUint8Array(request.payloadBase64),
        });

        await entry.lkRoom.localParticipant.publishData(
          new Uint8Array(packetBytes),
          {
            reliable: request.reliable ?? true,
            destinationIdentities: request.targetUserIds,
            topic: request.topic,
          },
        );

        return { sent: true };
      },

      leaveDataRoom: async ({ roomId }: { roomId: string }) => {
        const entry = activeRoomsRef.current.get(roomId);
        if (entry) {
          await entry.lkRoom.disconnect();
          activeRoomsRef.current.delete(roomId);
        }
        return { left: true };
      },
    }),
    [baseCallbacks, connectToLivekitDataRoom, launch.scopedAccessToken],
  );
}

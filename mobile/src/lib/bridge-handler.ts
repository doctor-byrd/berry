import { z } from 'zod';
import {
  BridgeRequestMessage,
  BridgeResponseMessage,
  BridgeTopic,
  BridgeTopicSchema,
  GetWalletResponse,
  MiniAppLaunchBundle,
  MiniAppScope,
  RequestPaymentPayload,
  RequestPaymentPayloadSchema,
  SendDataBridgePayload,
  SendDataBridgePayloadSchema,
} from '@project/miniapp-sdk';
import {
  CreateDataRoomInputSchema,
  DataRoomQuerySchema,
  type CreateDataRoomInput,
  type DataRoomQuery,
  type DataRoomSession,
  type Room,
} from '@project/domain-communications';
import { type Paged } from '@project/sdk-core';

export { RequestPaymentPayload, RequestPaymentPayloadSchema };

const RawBridgeRequestSchema = z.object({
  requestId: z.string().min(1),
  topic: BridgeTopicSchema,
  payload: z.unknown().optional(),
});

export const ShareToFeedPayloadSchema = z.object({
  text: z.string().min(1).max(500),
  deepLinkPath: z.string().max(200).optional(),
  imageUrl: z.string().url().optional(),
});
export type ShareToFeedPayload = z.infer<typeof ShareToFeedPayloadSchema>;

const RoomIdPayloadSchema = z.object({
  roomId: z.string().uuid(),
});

/** Required Mini App scope per bridge topic (null = no extra scope required) */
const TOPIC_REQUIRED_SCOPE: Record<BridgeTopic, MiniAppScope | null> = {
  'superapp:getContext': null,
  'superapp:getWallet': 'wallet:read',
  'superapp:requestPayment': 'finance:pay',
  'superapp:shareToFeed': 'social:share',
  'superapp:createDataRoom': 'comm:realtime',
  'superapp:joinDataRoom': 'comm:realtime',
  'superapp:listDataRooms': 'comm:realtime',
  'superapp:sendData': 'comm:realtime',
  'superapp:leaveDataRoom': 'comm:realtime',
  'superapp:close': null,
};

export interface MiniAppHostCallbacks {
  getUserProfile?: () => Promise<{
    userId: string;
    displayName: string | null;
    avatarUrl?: string | null;
  }>;
  getWallet?: () => Promise<GetWalletResponse>;
  requestPayment: (params: {
    launch: MiniAppLaunchBundle;
    request: RequestPaymentPayload;
  }) => Promise<{
    transferId: string;
    reference: string;
    amount: string;
    currency: string;
    status: string;
  }>;
  shareToFeed: (params: {
    launch: MiniAppLaunchBundle;
    request: ShareToFeedPayload;
  }) => Promise<{ postId: string }>;

  // LiveKit Data Room native host handlers (never expose raw LiveKit JWT to WebView)
  createDataRoom?: (params: {
    launch: MiniAppLaunchBundle;
    input: CreateDataRoomInput;
  }) => Promise<Omit<DataRoomSession, 'token' | 'serverUrl'>>;
  joinDataRoom?: (params: {
    launch: MiniAppLaunchBundle;
    roomId: string;
  }) => Promise<Omit<DataRoomSession, 'token' | 'serverUrl'>>;
  listDataRooms?: (params: {
    launch: MiniAppLaunchBundle;
    query?: DataRoomQuery;
  }) => Promise<Paged<Room>>;
  sendData?: (params: {
    launch: MiniAppLaunchBundle;
    request: SendDataBridgePayload;
  }) => Promise<{ sent: true }>;
  leaveDataRoom?: (params: {
    launch: MiniAppLaunchBundle;
    roomId: string;
  }) => Promise<{ left: true }>;

  closeMiniApp: () => void;
}

function normalizeBridgeError(err: unknown): { code: string; message: string } {
  if (err && typeof err === 'object') {
    const record = err as { code?: unknown; message?: unknown };
    return {
      code: typeof record.code === 'string' ? record.code : 'BRIDGE_CALL_FAILED',
      message:
        typeof record.message === 'string'
          ? record.message
          : 'Mini App bridge operation failed',
    };
  }
  return {
    code: 'BRIDGE_CALL_FAILED',
    message: String(err),
  };
}
export async function handleMiniAppBridgeMessage(
  rawData: string,
  launch: MiniAppLaunchBundle,
  callbacks: MiniAppHostCallbacks,
): Promise<BridgeResponseMessage | null> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawData);
  } catch {
    return null;
  }

  const parsedReq = RawBridgeRequestSchema.safeParse(parsedJson);
  if (!parsedReq.success) {
    const fallbackId =
      parsedJson &&
      typeof parsedJson === 'object' &&
      typeof (parsedJson as { requestId?: unknown }).requestId === 'string'
        ? (parsedJson as { requestId: string }).requestId
        : null;

    if (!fallbackId) return null;

    return {
      requestId: fallbackId,
      ok: false,
      error: {
        code: 'INVALID_BRIDGE_REQUEST',
        message: parsedReq.error.issues.map((i) => i.message).join('; '),
      },
    };
  }

  const req: BridgeRequestMessage = parsedReq.data;
  const grantedSet = new Set<MiniAppScope>(launch.grantedScopes);

  const requiredScope = TOPIC_REQUIRED_SCOPE[req.topic];
  if (requiredScope && !grantedSet.has(requiredScope)) {
    return {
      requestId: req.requestId,
      ok: false,
      error: {
        code: 'INSUFFICIENT_SCOPE',
        message: `Mini App lacks required scope "${requiredScope}" for "${req.topic}"`,
      },
    };
  }

  try {
    switch (req.topic) {
      case 'superapp:getContext': {
        const profile =
          grantedSet.has('profile:read') && callbacks.getUserProfile
            ? await callbacks.getUserProfile()
            : null;

        return {
          requestId: req.requestId,
          ok: true,
          data: {
            appId: launch.app.id,
            slug: launch.app.slug,
            version: launch.version,
            grantedScopes: launch.grantedScopes,
            profile,
          },
        };
      }

      case 'superapp:getWallet': {
        if (!callbacks.getWallet) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'WALLET_HANDLER_UNAVAILABLE',
              message: 'Wallet bridge handler is not configured on host',
            },
          };
        }

        const wallet = await callbacks.getWallet();
        return {
          requestId: req.requestId,
          ok: true,
          data: wallet,
        };
      }

      case 'superapp:requestPayment': {
        const paymentInput = RequestPaymentPayloadSchema.safeParse(req.payload);
        if (!paymentInput.success) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'INVALID_PAYMENT_PAYLOAD',
              message: paymentInput.error.issues.map((i) => i.message).join('; '),
            },
          };
        }

        if (paymentInput.data.payeeUserId && !launch.app.isOfficial) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'UNAUTHORIZED_PAYEE_OVERRIDE',
              message: 'Third-party Mini Apps cannot override payeeUserId',
            },
          };
        }

        const result = await callbacks.requestPayment({
          launch,
          request: paymentInput.data,
        });

        return {
          requestId: req.requestId,
          ok: true,
          data: result,
        };
      }

      case 'superapp:shareToFeed': {
        const shareInput = ShareToFeedPayloadSchema.safeParse(req.payload);
        if (!shareInput.success) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'INVALID_SHARE_PAYLOAD',
              message: shareInput.error.issues.map((i) => i.message).join('; '),
            },
          };
        }

        const result = await callbacks.shareToFeed({
          launch,
          request: shareInput.data,
        });

        return {
          requestId: req.requestId,
          ok: true,
          data: result,
        };
      }

      case 'superapp:createDataRoom': {
        if (!callbacks.createDataRoom) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'DATAROOM_UNAVAILABLE',
              message: 'Data Room host handler is not configured',
            },
          };
        }

        const parsed = CreateDataRoomInputSchema.safeParse(req.payload ?? {});
        if (!parsed.success) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'INVALID_DATAROOM_PAYLOAD',
              message: parsed.error.issues.map((i) => i.message).join('; '),
            },
          };
        }

        const session = await callbacks.createDataRoom({
          launch,
          input: { ...parsed.data, ownerAppId: launch.app.id },
        });
        return { requestId: req.requestId, ok: true, data: session };
      }

      case 'superapp:joinDataRoom': {
        if (!callbacks.joinDataRoom) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'DATAROOM_UNAVAILABLE',
              message: 'Data Room host handler is not configured',
            },
          };
        }

        const parsed = RoomIdPayloadSchema.safeParse(req.payload);
        if (!parsed.success) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'INVALID_DATAROOM_PAYLOAD',
              message: parsed.error.issues.map((i) => i.message).join('; '),
            },
          };
        }

        const session = await callbacks.joinDataRoom({
          launch,
          roomId: parsed.data.roomId,
        });
        return { requestId: req.requestId, ok: true, data: session };
      }

      case 'superapp:listDataRooms': {
        if (!callbacks.listDataRooms) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'DATAROOM_UNAVAILABLE',
              message: 'Data Room host handler is not configured',
            },
          };
        }

        const parsed = DataRoomQuerySchema.safeParse(req.payload ?? {});
        if (!parsed.success) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'INVALID_DATAROOM_PAYLOAD',
              message: parsed.error.issues.map((i) => i.message).join('; '),
            },
          };
        }

        const page = await callbacks.listDataRooms({
          launch,
          query: { ...parsed.data, ownerAppId: launch.app.id },
        });
        return { requestId: req.requestId, ok: true, data: page };
      }

      case 'superapp:sendData': {
        if (!callbacks.sendData) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'DATAROOM_UNAVAILABLE',
              message: 'Data Room host handler is not configured',
            },
          };
        }

        const parsed = SendDataBridgePayloadSchema.safeParse(req.payload);
        if (!parsed.success) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'INVALID_SEND_DATA_PAYLOAD',
              message: parsed.error.issues.map((i) => i.message).join('; '),
            },
          };
        }

        const res = await callbacks.sendData({
          launch,
          request: parsed.data,
        });
        return { requestId: req.requestId, ok: true, data: res };
      }

      case 'superapp:leaveDataRoom': {
        if (!callbacks.leaveDataRoom) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'DATAROOM_UNAVAILABLE',
              message: 'Data Room host handler is not configured',
            },
          };
        }

        const parsed = RoomIdPayloadSchema.safeParse(req.payload);
        if (!parsed.success) {
          return {
            requestId: req.requestId,
            ok: false,
            error: {
              code: 'INVALID_DATAROOM_PAYLOAD',
              message: parsed.error.issues.map((i) => i.message).join('; '),
            },
          };
        }

        const res = await callbacks.leaveDataRoom({
          launch,
          roomId: parsed.data.roomId,
        });
        return { requestId: req.requestId, ok: true, data: res };
      }

      case 'superapp:close': {
        callbacks.closeMiniApp();
        return {
          requestId: req.requestId,
          ok: true,
          data: { closed: true },
        };
      }
    }
  } catch (error) {
    return {
      requestId: req.requestId,
      ok: false,
      error: normalizeBridgeError(error),
    };
  }
}
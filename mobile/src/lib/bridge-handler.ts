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
} from '@project/miniapp-sdk';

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

/** Required Mini App scope per bridge topic (null = no extra scope required) */
const TOPIC_REQUIRED_SCOPE: Record<BridgeTopic, MiniAppScope | null> = {
  'superapp:getContext': null,
  'superapp:getWallet': 'wallet:read',
  'superapp:requestPayment': 'finance:pay',
  'superapp:shareToFeed': 'social:share',
  'superapp:close': null,
};

export interface MiniAppHostCallbacks {
  /** Returns optional user profile fields when `profile:read` is granted */
  getUserProfile?: () => Promise<{
    userId: string;
    displayName: string | null;
    avatarUrl?: string | null;
  }>;
  /** Returns primary wallet summary when `wallet:read` is granted */
  getWallet?: () => Promise<GetWalletResponse>;
  /**
   * Opens native payment + biometric/PIN sheet and executes the BFF payment
   * using `launchBundle.scopedAccessToken` (held only in native memory).
   */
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
  /**
   * Shares a post/card to the user's social feed via BFF using `scopedAccessToken`.
   */
  shareToFeed: (params: {
    launch: MiniAppLaunchBundle;
    request: ShareToFeedPayload;
  }) => Promise<{ postId: string }>;
  /** Unmounts/closes the Mini App host screen */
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

/**
 * Parses an incoming `WebView.onMessage` JSON string, verifies granted scopes
 * against `launchBundle`, executes the requested native/BFF handler, and
 * produces a `BridgeResponseMessage` to inject back into the guest WebView.
 */
export async function handleMiniAppBridgeMessage(
  rawData: string,
  launch: MiniAppLaunchBundle,
  callbacks: MiniAppHostCallbacks,
): Promise<BridgeResponseMessage | null> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawData);
  } catch {
    return null; // Ignore non-JSON messages from third-party scripts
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

  // Enforce scope permission before dispatching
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

        // Only official first-party Mini Apps may override payeeUserId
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
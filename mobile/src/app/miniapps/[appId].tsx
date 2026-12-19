import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Icon } from '@ant-design/react-native';
import {
  MiniAppLaunchBundle,
  MiniAppScope,
  MiniAppSummary,
} from '@project/miniapp-sdk';
import { SdkError } from '@project/platform-sdk';
import { DefaultSettlementAsset } from '@project/domain-finance';
import { MiniAppConsentSheet } from '../../components/miniapps/MiniAppConsentSheet';
import { MiniAppPaymentSheet } from '../../components/miniapps/MiniAppPaymentSheet';
import { MiniAppWebViewHost } from '../../components/miniapps/MiniAppWebViewHost';
import { useAuth } from '../../components/auth/AuthContext';
import {
  MiniAppHostCallbacks,
  RequestPaymentPayload,
} from '../../lib/bridge-handler';
import {
  prepareMiniAppBundle,
  PreparedMiniAppBundle,
} from '../../lib/bundle-manager';
import { API_BASE_URL, platform } from '../../lib/api';
import { colors } from '../../lib/design';

type PaymentTransferResult = Awaited<
  ReturnType<MiniAppHostCallbacks['requestPayment']>
>;

interface PendingPaymentPrompt {
  request: RequestPaymentPayload;
  resolve: (result: PaymentTransferResult) => void;
  reject: (err: Error) => void;
}

/**
 * Calls a BFF endpoint using the Mini App's scoped JWT (`aud: 'miniapp'`)
 * held exclusively in native host memory—never exposed to WebView JS.
 */
async function callScopedBff<T>(
  path: string,
  scopedToken: string,
  body: Record<string, unknown>,
  idempotencyKey?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${scopedToken}`,
  };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const envelope = (await res.json()) as {
    ok?: boolean;
    data?: T;
    error?: { code?: string; message?: string };
  };

  if (!res.ok || !envelope.ok || !envelope.data) {
    const err = new Error(
      envelope.error?.message ?? `Mini App API call failed (${res.status})`,
    ) as Error & { code?: string };
    err.code = envelope.error?.code ?? 'MINIAPP_API_ERROR';
    throw err;
  }

  return envelope.data;
}
export default function MiniAppRuntimeScreen() {
  const { appId } = useLocalSearchParams<{ appId: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [statusLabel, setStatusLabel] = useState('Loading Mini App...');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [appSummary, setAppSummary] = useState<MiniAppSummary | null>(null);
  const [showConsent, setShowConsent] = useState(false);
  const [isSavingConsent, setIsSavingConsent] = useState(false);

  const [launchBundle, setLaunchBundle] = useState<MiniAppLaunchBundle | null>(
    null,
  );
  const [preparedBundle, setPreparedBundle] =
    useState<PreparedMiniAppBundle | null>(null);

  const [pendingPayment, setPendingPayment] =
    useState<PendingPaymentPrompt | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const pendingPaymentRef = useRef<PendingPaymentPrompt | null>(null);
  pendingPaymentRef.current = pendingPayment;

  const handleClose = useCallback(() => {
    if (pendingPaymentRef.current) {
      pendingPaymentRef.current.reject(new Error('Mini App closed'));
      setPendingPayment(null);
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/services');
    }
  }, [router]);

  const executeLaunchAndVerify = useCallback(async (targetAppId: string) => {
    setErrorMessage(null);
    setStatusLabel('Preparing secure sandbox...');
    const launch = await platform.miniapps.launchMiniApp(targetAppId);

    setStatusLabel('Verifying bundle signature...');
    const prepared = await prepareMiniAppBundle(launch);

    setLaunchBundle(launch);
    setPreparedBundle(prepared);
  }, []);

  const bootstrapMiniApp = useCallback(async () => {
    if (!appId) {
      setErrorMessage('Missing Mini App identifier.');
      return;
    }

    setErrorMessage(null);
    setLaunchBundle(null);
    setPreparedBundle(null);
    setStatusLabel('Checking permissions...');

    try {
      const summary = await platform.miniapps.getMiniApp(appId);
      setAppSummary(summary);

      const existingGrant = await platform.miniapps.getUserGrant(summary.id);
      const needsConsent =
        !summary.isOfficial &&
        summary.requestedScopes.length > 0 &&
        existingGrant === null;

      if (needsConsent) {
        setShowConsent(true);
        return;
      }

      await executeLaunchAndVerify(summary.id);
    } catch (err) {
      setErrorMessage(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Failed to launch Mini App.',
      );
    }
  }, [appId, executeLaunchAndVerify]);

  useEffect(() => {
    void bootstrapMiniApp();
  }, [bootstrapMiniApp]);

  const handleConfirmConsent = async (approvedScopes: MiniAppScope[]) => {
    if (!appSummary || isSavingConsent) return;
    setIsSavingConsent(true);
    try {
      await platform.miniapps.grantConsent(appSummary.id, {
        scopes: approvedScopes,
      });
      setShowConsent(false);
      await executeLaunchAndVerify(appSummary.id);
    } catch (err) {
      setShowConsent(false);
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save permissions.',
      );
    } finally {
      setIsSavingConsent(false);
    }
  };
  const handleApprovePayment = async () => {
    const current = pendingPaymentRef.current;
    if (!current || !launchBundle || isProcessingPayment) return;

    setIsProcessingPayment(true);
    try {
      const idempotencyKey = `miniapp-${launchBundle.app.id}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;

      const recipient =
        current.request.payeeUserId ?? launchBundle.app.developerUserId;

      const transfer = await callScopedBff<{
        id: string;
        reference: string;
        amount: string;
        currency: string;
        status: string;
      }>(
        '/v1/finance/transfers',
        launchBundle.scopedAccessToken,
        {
          recipient,
          currency: current.request.currency ?? DefaultSettlementAsset.currency,
          amount: current.request.amountMinor,
          memo:
            current.request.memo ??
            `${launchBundle.app.name} Mini App payment`,
          referenceId: current.request.referenceId,
        },
        idempotencyKey,
      );

      setPendingPayment(null);
      current.resolve({
        transferId: transfer.id,
        reference: transfer.reference,
        amount: transfer.amount,
        currency: transfer.currency,
        status: transfer.status,
      });
    } catch (err) {
      setPendingPayment(null);
      current.reject(
        err instanceof Error ? err : new Error('Payment failed'),
      );
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleDeclinePayment = () => {
    const current = pendingPaymentRef.current;
    setPendingPayment(null);
    if (current) {
      const err = new Error('User declined payment') as Error & {
        code?: string;
      };
      err.code = 'PAYMENT_CANCELLED';
      current.reject(err);
    }
  };

  const hostCallbacks = useMemo<MiniAppHostCallbacks>(
    () => ({
      getUserProfile: async () => ({
        userId: user?.id ?? '',
        displayName: user?.displayName ?? null,
        avatarUrl: null,
      }),
      getWallet: async () => {
        const wallet = await platform.finance.getWallet();
        const primary = wallet.balances[0];
        return {
          ownerId: wallet.ownerId,
          availableMinor: primary?.available ?? '0',
          reservedMinor: primary?.reserved ?? '0',
          currency: primary?.currency ?? DefaultSettlementAsset.currency,
          decimals: primary?.decimals ?? DefaultSettlementAsset.decimals,
          status: wallet.status === 'closed' ? 'frozen' : wallet.status,
        };
      },
      requestPayment: ({ request }) =>
        new Promise<PaymentTransferResult>((resolve, reject) => {
          setPendingPayment({ request, resolve, reject });
        }),
      shareToFeed: async ({ launch, request }) => {
        const content = request.deepLinkPath
          ? `${request.text}\nberry://miniapps/${launch.app.slug}${request.deepLinkPath}`
          : request.text;

        const post = await callScopedBff<{ id: string }>(
          '/v1/social/posts',
          launch.scopedAccessToken,
          { content, visibility: 'public' },
        );
        return { postId: post.id };
      },
      closeMiniApp: handleClose,
    }),
    [user?.id, user?.displayName, handleClose],
  );

  if (launchBundle && preparedBundle) {
    return (
      <>
        <MiniAppWebViewHost
          launch={launchBundle}
          bundle={preparedBundle}
          callbacks={hostCallbacks}
          onClose={handleClose}
        />

        <MiniAppPaymentSheet
          isOpen={pendingPayment !== null}
          app={launchBundle.app}
          request={pendingPayment?.request ?? null}
          isProcessing={isProcessingPayment}
          onApprove={handleApprovePayment}
          onCancel={handleDeclinePayment}
        />
      </>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#FFFFFF]">
      <View className="flex-1 w-full max-w-[440px] self-center items-center justify-center px-6 gap-3">
        {errorMessage ? (
          <>
            <View className="w-14 h-14 rounded-2xl bg-[#FEF2F2] items-center justify-center">
              <Icon
                name="safety-certificate"
                size={28}
                color={colors.status.danger}
              />
            </View>
            <Text className="text-[18px] font-bold text-[#111827] text-center">
              Unable to Open Mini App
            </Text>
            <Text className="text-[13px] text-[#6B7280] text-center">
              {errorMessage}
            </Text>
            <View className="w-full mt-2 gap-2">
              <Button
                type="primary"
                onPress={() => void bootstrapMiniApp()}
                style={{
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: colors.brand[700],
                  borderColor: colors.brand[700],
                }}
              >
                <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                  Try Again
                </Text>
              </Button>

              <Button
                onPress={handleClose}
                style={{
                  height: 44,
                  borderRadius: 12,
                  backgroundColor: colors.surface.primary,
                  borderColor: colors.border.hairline,
                }}
              >
                <Text className="text-[14px] font-medium text-[#111827]">
                  Go Back
                </Text>
              </Button>
            </View>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.brand[700]} />
            <Text className="text-[15px] font-semibold text-[#111827]">
              {appSummary?.name ?? 'Berry Mini App'}
            </Text>
            <Text className="text-[13px] text-[#6B7280]">{statusLabel}</Text>
          </>
        )}
      </View>

      <MiniAppConsentSheet
        isOpen={showConsent}
        app={appSummary}
        isSubmitting={isSavingConsent}
        onConfirm={(scopes) => void handleConfirmConsent(scopes)}
        onCancel={handleClose}
      />
    </SafeAreaView>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import GorhomBottomSheet from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { MiniAppSummary } from '@project/miniapp-sdk';
import { DefaultSettlementAsset } from '@project/domain-finance';
import { BottomSheet, BoxButton, Card } from '../ui';
import { RequestPaymentPayload } from '../../lib/bridge-handler';
import { colors } from '../../lib/design';

export interface MiniAppPaymentSheetProps {
  isOpen: boolean;
  app: MiniAppSummary | null;
  request: RequestPaymentPayload | null;
  isProcessing?: boolean;
  onApprove: () => Promise<void> | void;
  onCancel: () => void;
}

function formatMinorAmount(
  amountMinor: string,
  decimals = DefaultSettlementAsset.decimals,
): string {
  const value = BigInt(amountMinor);
  const divisor = BigInt('1' + '0'.repeat(decimals));
  const whole = value / divisor;
  const fraction = (value % divisor).toString().padStart(decimals, '0');
  const trimmedFraction = fraction.replace(/0+$/, '').padEnd(2, '0');
  return `${whole.toLocaleString()}.${trimmedFraction}`;
}

export function MiniAppPaymentSheet({
  isOpen,
  app,
  request,
  isProcessing = false,
  onApprove,
  onCancel,
}: MiniAppPaymentSheetProps) {
  const sheetRef = useRef<GorhomBottomSheet>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  useEffect(() => {
    if (isOpen && app && request) {
      setAuthError(null);
      sheetRef.current?.snapToIndex(0);
    } else {
      sheetRef.current?.close();
    }
  }, [isOpen, app, request]);

  if (!app || !request) return null;

  const currency = request.currency || DefaultSettlementAsset.currency;
  const formattedAmount = formatMinorAmount(request.amountMinor);
  const busy = isAuthenticating || isProcessing;
  const confirmLabel = isProcessing
    ? 'Processing Payment...'
    : isAuthenticating
      ? 'Verifying Identity...'
      : `Confirm & Pay ${formattedAmount} ${currency}`;
  const shieldIcon = !busy ? (
    <Ionicons
      name="shield-checkmark-outline"
      size={18}
      color={colors.text.inverse}
    />
  ) : undefined;

  const handleConfirmWithBiometrics = async () => {
    setAuthError(null);
    setIsAuthenticating(true);

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (hasHardware && isEnrolled) {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: `Approve ${formattedAmount} ${currency} payment to ${app.name}`,
          fallbackLabel: 'Use Device Passcode',
          cancelLabel: 'Cancel',
          disableDeviceFallback: false,
        });

        if (!result.success) {
          setAuthError('Authentication cancelled or failed. Payment not sent.');
          return;
        }
      }

      await onApprove();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to complete payment',
      );
    } finally {
      setIsAuthenticating(false);
    }
  };

  return (
    <BottomSheet
      ref={sheetRef}
      mode="modal"
      snapPoints={['62%']}
      initialIndex={isOpen ? 0 : -1}
      enableDynamicSizing
      onClose={busy ? undefined : onCancel}
      onChange={(idx) => {
        if (idx === -1 && isOpen && !busy) {
          onCancel();
        }
      }}
      footerButton={
        <View className="gap-2">
          <BoxButton
            label={confirmLabel}
            variant="primary"
            size="lg"
            fullWidth
            loading={busy}
            disabled={busy}
            leftIcon={shieldIcon}
            onPress={() => void handleConfirmWithBiometrics()}
          />

          <BoxButton
            label="Decline"
            variant="outline"
            size="md"
            fullWidth
            disabled={busy}
            onPress={onCancel}
          />
        </View>
      }
    >
      <View className="pb-2">
        {/* Merchant / Mini App Header */}
        <View className="mb-4 mt-1 w-full items-center gap-1">
          <View className="mb-1 h-14 w-14 items-center justify-center overflow-hidden rounded-squircle border border-border-hairline bg-brand-50">
            {app.iconUrl ? (
              <Image
                source={{ uri: app.iconUrl }}
                accessibilityLabel={app.name}
                className="h-14 w-14"
                resizeMode="cover"
              />
            ) : (
              <Ionicons
                name="card-outline"
                size={28}
                color={colors.brand[700]}
              />
            )}
          </View>

          <Text className="text-[13px] leading-[18px] font-medium text-text-secondary">
            Payment Request from {app.name}
          </Text>

          <Text className="mt-1 text-[28px] leading-[34px] font-bold text-text-primary">
            {formattedAmount}{' '}
            <Text className="text-[16px] leading-[22px] font-semibold text-text-secondary">
              {currency}
            </Text>
          </Text>
        </View>

        {/* Payment Details Card */}
        <Card
          elevated={false}
          className="mb-4 bg-surface-secondary"
          bodyClassName="p-0"
        >
          <View className="flex-row items-center justify-between px-4 py-3">
            <Text className="text-[13px] leading-[18px] text-text-secondary">
              Payee
            </Text>
            <Text className="text-[14px] leading-[19px] font-semibold text-text-primary">
              {app.name}
            </Text>
          </View>

          {request.memo ? (
            <View className="flex-row items-center justify-between gap-3 border-t border-border-hairline px-4 py-3">
              <Text className="text-[13px] leading-[18px] text-text-secondary">
                Memo
              </Text>
              <Text
                numberOfLines={2}
                className="flex-1 text-right text-[14px] leading-[19px] text-text-primary"
              >
                {request.memo}
              </Text>
            </View>
          ) : null}

          {request.orderId ? (
            <View className="flex-row items-center justify-between border-t border-border-hairline px-4 py-3">
              <Text className="text-[13px] leading-[18px] text-text-secondary">
                Order Ref
              </Text>
              <Text className="text-[12px] leading-[16px] font-medium text-text-secondary">
                {request.orderId.slice(0, 8)}…
              </Text>
            </View>
          ) : null}
        </Card>

        {authError ? (
          <View className="mb-2 flex-row items-center gap-2 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3.5 py-2.5">
            <Ionicons
              name="alert-circle"
              size={18}
              color={colors.status.danger}
            />
            <Text className="flex-1 text-[12px] leading-[16px] font-medium text-status-danger">
              {authError}
            </Text>
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}

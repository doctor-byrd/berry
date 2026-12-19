import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Button, Flex, Icon, Modal } from '@ant-design/react-native';
import { MiniAppSummary } from '@project/miniapp-sdk';
import { DefaultSettlementAsset } from '@project/domain-finance';
import { RequestPaymentPayload } from '../../lib/bridge-handler';
import { colors, tw } from '../../lib/design';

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
  // Trim trailing zeros beyond 2 decimal places for clean display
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
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  if (!app || !request) return null;

  const currency = request.currency || DefaultSettlementAsset.currency;
  const formattedAmount = formatMinorAmount(request.amountMinor);
  const busy = isAuthenticating || isProcessing;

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
    <Modal
      popup
      visible={isOpen}
      animationType="slide-up"
      maskClosable={!busy}
      onClose={busy ? () => {} : onCancel}
      styles={{
        popupSlideUp: {
          backgroundColor: colors.surface.primary,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        },
      }}
    >
      <View className="bg-white px-4 pb-6 pt-3 rounded-t-3xl">
        {/* Drag Indicator */}
        <View className="items-center mb-1">
          <View className="w-10 h-1 rounded-full bg-[#E5E7EB]" />
        </View>

        {/* Merchant / Mini App Header */}
        <View className="w-full items-center mt-3 mb-4 gap-1">
          <View className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center overflow-hidden mb-1">
            {app.iconUrl ? (
              <Image
                source={{ uri: app.iconUrl }}
                accessibilityLabel={app.name}
                className="w-14 h-14"
              />
            ) : (
              <Icon name="credit-card" size={28} color={colors.brand[700]} />
            )}
          </View>
          <Text className="text-[13px] font-medium text-[#6B7280]">
            Payment Request from {app.name}
          </Text>
          <Text className="text-[28px] font-bold text-[#111827] mt-1">
            {formattedAmount}{' '}
            <Text className="text-[16px] font-semibold text-[#6B7280]">
              {currency}
            </Text>
          </Text>
        </View>

        {/* Payment Details Card */}
        <View
          className={`w-full rounded-2xl ${tw.surface.secondary} ${tw.border.hairline} divide-y divide-[#E5E7EB] mb-4`}
        >
          <Flex justify="between" align="center" className="px-4 py-3">
            <Text className="text-[13px] text-[#6B7280]">Payee</Text>
            <Text className="text-[14px] font-semibold text-[#111827]">
              {app.name}
            </Text>
          </Flex>

          {request.memo ? (
            <Flex
              justify="between"
              align="center"
              className="px-4 py-3 gap-3"
            >
              <Text className="text-[13px] text-[#6B7280]">Memo</Text>
              <Text
                className="text-[14px] text-[#111827] flex-1 text-right"
                numberOfLines={2}
              >
                {request.memo}
              </Text>
            </Flex>
          ) : null}

          {request.orderId ? (
            <Flex justify="between" align="center" className="px-4 py-3">
              <Text className="text-[13px] text-[#6B7280]">Order Ref</Text>
              <Text className="text-[12px] font-medium text-[#6B7280]">
                {request.orderId.slice(0, 8)}…
              </Text>
            </Flex>
          ) : null}
        </View>

        {authError ? (
          <Flex
            align="center"
            className="w-full rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 mb-4 gap-2"
          >
            <Icon
              name="exclamation-circle"
              size={18}
              color={colors.status.danger}
            />
            <Text className="text-[12px] text-[#EF4444] flex-1">
              {authError}
            </Text>
          </Flex>
        ) : null}

        {/* Actions */}
        <View className="w-full gap-2">
          <Button
            type="primary"
            disabled={busy}
            loading={busy}
            onPress={handleConfirmWithBiometrics}
            style={{
              height: 48,
              borderRadius: 12,
              backgroundColor: colors.brand[700],
              borderColor: colors.brand[700],
            }}
          >
            <Flex align="center" justify="center" className="gap-1.5">
              {!busy ? (
                <Icon
                  name="safety-certificate"
                  size={18}
                  color={colors.text.inverse}
                />
              ) : null}
              <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                {isProcessing
                  ? 'Processing Payment...'
                  : isAuthenticating
                    ? 'Verifying Identity...'
                    : `Confirm & Pay ${formattedAmount} ${currency}`}
              </Text>
            </Flex>
          </Button>

          <Button
            disabled={busy}
            onPress={onCancel}
            style={{
              height: 44,
              borderRadius: 12,
              backgroundColor: colors.surface.primary,
              borderColor: colors.border.hairline,
            }}
          >
            Decline
          </Button>
        </View>
      </View>
    </Modal>
  );
}

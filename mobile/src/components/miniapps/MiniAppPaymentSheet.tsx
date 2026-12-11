import React, { useState } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { MiniAppSummary } from '@project/miniapp-sdk';
import { DefaultSettlementAsset } from '@project/domain-finance';

import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
} from '../ui/actionsheet';
import { Box } from '../ui/box';
import { VStack } from '../ui/vstack';
import { HStack } from '../ui/hstack';
import { Heading } from '../ui/heading';
import { Text } from '../ui/text';
import { Button, ButtonText } from '../ui/button';
import { Image } from '../ui/image';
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
    <Actionsheet isOpen={isOpen} onClose={busy ? () => {} : onCancel}>
      <ActionsheetBackdrop />
      <ActionsheetContent className="bg-white px-4 pb-6 pt-2 rounded-t-3xl">
        <ActionsheetDragIndicatorWrapper>
          <ActionsheetDragIndicator className="bg-[#E5E7EB]" />
        </ActionsheetDragIndicatorWrapper>

        {/* Merchant / Mini App Header */}
        <VStack className="w-full items-center mt-3 mb-4" space="xs">
          <Box className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center overflow-hidden mb-1">
            {app.iconUrl ? (
              <Image
                source={{ uri: app.iconUrl }}
                alt={app.name}
                className="w-14 h-14"
              />
            ) : (
              <Ionicons name="card" size={28} color={colors.brand[700]} />
            )}
          </Box>
          <Text className="text-[13px] font-medium text-[#6B7280]">
            Payment Request from {app.name}
          </Text>
          <Heading className="text-[28px] font-bold text-[#111827] mt-1">
            {formattedAmount}{' '}
            <Text className="text-[16px] font-semibold text-[#6B7280]">
              {currency}
            </Text>
          </Heading>
        </VStack>

        {/* Payment Details Card */}
        <VStack
          className={`w-full rounded-2xl ${tw.surface.secondary} ${tw.border.hairline} divide-y divide-[#E5E7EB] mb-4`}
        >
          <HStack className="px-4 py-3 justify-between items-center">
            <Text className="text-[13px] text-[#6B7280]">Payee</Text>
            <Text className="text-[14px] font-semibold text-[#111827]">
              {app.name}
            </Text>
          </HStack>

          {request.memo ? (
            <HStack className="px-4 py-3 justify-between items-center" space="md">
              <Text className="text-[13px] text-[#6B7280]">Memo</Text>
              <Text
                className="text-[14px] text-[#111827] flex-1 text-right"
                numberOfLines={2}
              >
                {request.memo}
              </Text>
            </HStack>
          ) : null}

          {request.orderId ? (
            <HStack className="px-4 py-3 justify-between items-center">
              <Text className="text-[13px] text-[#6B7280]">Order Ref</Text>
              <Text className="text-[12px] font-medium text-[#6B7280]">
                {request.orderId.slice(0, 8)}…
              </Text>
            </HStack>
          ) : null}
        </VStack>

        {authError ? (
          <HStack
            className="w-full rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 mb-4 items-center"
            space="sm"
          >
            <Ionicons
              name="alert-circle"
              size={18}
              color={colors.status.danger}
            />
            <Text className="text-[12px] text-[#EF4444] flex-1">
              {authError}
            </Text>
          </HStack>
        ) : null}

        {/* Actions */}
        <VStack className="w-full" space="sm">
          <Button
            onPress={handleConfirmWithBiometrics}
            isDisabled={busy}
            className={tw.button.primary}
          >
            <HStack className="items-center" space="xs">
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color={colors.text.inverse}
              />
              <ButtonText className={tw.button.primaryText}>
                {isProcessing
                  ? 'Processing Payment...'
                  : isAuthenticating
                    ? 'Verifying Identity...'
                    : `Confirm & Pay ${formattedAmount} ${currency}`}
              </ButtonText>
            </HStack>
          </Button>

          <Button
            onPress={onCancel}
            isDisabled={busy}
            className={tw.button.ghost}
          >
            <ButtonText className={tw.button.ghostText}>Decline</ButtonText>
          </Button>
        </VStack>
      </ActionsheetContent>
    </Actionsheet>
  );
}

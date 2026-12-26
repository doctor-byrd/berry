import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { ResolvedIntent, SdkError, Transfer } from '@project/platform-sdk';
import {
  BoxButton,
  Card,
  Input,
  TopNavigation,
} from '../../components/ui';
import { platform, queryClient } from '../../lib/api';
import { colors } from '../../lib/design';

function parseDecimalToMinor(raw: string, decimals: number): string | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned || !/^\d+(\.\d+)?$/.test(cleaned)) return null;

  const [wholePart, fracPart = ''] = cleaned.split('.');
  if (fracPart.length > decimals) return null;

  const paddedFrac = fracPart.padEnd(decimals, '0');
  const combined = BigInt(wholePart + paddedFrac);
  if (combined <= BigInt(0)) return null;

  return combined.toString();
}

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

export default function ScanQrScreen() {
  const params = useLocalSearchParams<{ ref?: string }>();
  const router = useRouter();

  const [rawPayload, setRawPayload] = useState(params.ref ?? '');
  const [resolved, setResolved] = useState<ResolvedIntent | null>(null);
  const [openAmountInput, setOpenAmountInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Transfer | null>(null);

  const idempotencyKeyRef = useRef<string>(
    `qr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );

  const walletQuery = useQuery({
    queryKey: ['finance', 'wallet'],
    queryFn: () => platform.finance.getWallet(),
  });

  const primaryBalance = walletQuery.data?.balances[0];
  const decimals = primaryBalance?.decimals ?? 6;

  const resolveMutation = useMutation({
    mutationFn: (refValue: string) =>
      platform.finance.resolveIntent(refValue.trim()),
    onSuccess: (intentData) => {
      setErrorMsg(null);
      setResolved(intentData);
      idempotencyKeyRef.current = `qr-${intentData.id}-${Date.now()}`;
    },
    onError: (err) => {
      setResolved(null);
      setErrorMsg(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Invalid or expired payment code.',
      );
    },
  });

  // Auto-resolve if navigated via deep link with ?ref=...
  useEffect(() => {
    if (params.ref && !resolved && !resolveMutation.isPending) {
      resolveMutation.mutate(params.ref);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.ref]);

  const captureMutation = useMutation({
    mutationFn: async () => {
      if (!resolved) {
        throw new Error('No payment request loaded.');
      }
      if (resolved.status !== 'pending' && resolved.status !== 'reserved') {
        throw new Error(`This payment request is ${resolved.status}.`);
      }

      let captureMinor: string | undefined;
      if (resolved.isOpenAmount) {
        const parsed = parseDecimalToMinor(openAmountInput, decimals);
        if (!parsed) {
          throw new Error('Please enter a valid positive amount.');
        }
        captureMinor = parsed;
      }

      const displayAmount = captureMinor ?? resolved.amount ?? '0';
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (hasHardware && isEnrolled) {
        const authRes = await LocalAuthentication.authenticateAsync({
          promptMessage: `Pay ${formatMinor(displayAmount, decimals)} ${
            resolved.currency
          } to ${resolved.payeeDisplayName ?? 'Recipient'}`,
          fallbackLabel: 'Use Passcode',
          disableDeviceFallback: false,
        });
        if (!authRes.success) {
          throw new Error('Authentication cancelled.');
        }
      }

      return platform.finance.captureIntent(resolved.id, {
        idempotencyKey: idempotencyKeyRef.current,
        amount: captureMinor,
      });
    },
    onSuccess: (transfer) => {
      setErrorMsg(null);
      setReceipt(transfer);
      void queryClient.invalidateQueries({ queryKey: ['finance', 'wallet'] });
      void queryClient.invalidateQueries({
        queryKey: ['finance', 'transactions'],
      });
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to complete QR payment.',
      );
    },
  });

  const handleReset = () => {
    setRawPayload('');
    setResolved(null);
    setOpenAmountInput('');
    setReceipt(null);
    setErrorMsg(null);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-surface-secondary"
    >
      <TopNavigation
        variant="sub"
        title="Scan & Pay"
        bordered
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/wallet')
        }
        rightSlot={
          <BoxButton
            label="My QR"
            variant="tinted"
            size="xs"
            onPress={() => router.push('/wallet/receive' as never)}
            className="rounded-full px-3"
          />
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {receipt ? (
            <Card bodyClassName="p-6 items-center">
              <View className="mb-3 h-16 w-16 items-center justify-center rounded-full bg-status-success/10">
                <Ionicons
                  name="checkmark-circle"
                  size={40}
                  color={colors.status.success}
                />
              </View>

              <Text className="text-[20px] leading-[26px] font-bold text-text-primary">
                QR Payment Complete
              </Text>
              <Text className="mt-2 text-[28px] leading-[34px] font-bold text-brand-700">
                {formatMinor(receipt.amount, decimals)} {receipt.currency}
              </Text>
              <Text className="mt-1 text-[12px] leading-[16px] text-text-secondary">
                Ref: {receipt.reference}
              </Text>

              <View className="mt-6 w-full gap-2.5">
                <BoxButton
                  label="Pay Another Code"
                  variant="primary"
                  size="lg"
                  fullWidth
                  onPress={handleReset}
                />
                <BoxButton
                  label="Back to Wallet"
                  variant="outline"
                  size="md"
                  fullWidth
                  onPress={() => router.replace('/wallet' as never)}
                />
              </View>
            </Card>
          ) : resolved ? (

            /* Step 2: Confirm Resolved Payment Intent */
            <Card bodyClassName="p-5">
              <View className="mb-4 items-center">
                <View className="mb-2 h-14 w-14 items-center justify-center rounded-squircle bg-brand-50">
                  <Ionicons
                    name="qr-code-outline"
                    size={28}
                    color={colors.brand[700]}
                  />
                </View>
                <Text className="text-[12px] leading-[16px] font-medium text-text-secondary">
                  Paying
                </Text>
                <Text className="mt-0.5 text-[20px] leading-[26px] font-bold text-text-primary">
                  {resolved.payeeDisplayName ?? 'Merchant / User'}
                </Text>
              </View>

              {resolved.isOpenAmount ? (
                <View className="mb-4">
                  <Input
                    label={`Enter Amount (${resolved.currency})`}
                    value={openAmountInput}
                    onChangeText={(val) => {
                      setOpenAmountInput(val);
                      setErrorMsg(null);
                    }}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                    autoFocus
                  />
                </View>
              ) : (
                <View className="mb-4 items-center rounded-2xl bg-surface-secondary p-4">
                  <Text className="text-[12px] leading-[16px] text-text-secondary">
                    Total Due
                  </Text>
                  <Text className="mt-0.5 text-[28px] leading-[34px] font-bold text-text-primary">
                    {formatMinor(resolved.amount ?? '0', decimals)}{' '}
                    <Text className="text-[15px] leading-[20px] font-semibold text-brand-700">
                      {resolved.currency}
                    </Text>
                  </Text>
                </View>
              )}

              {resolved.memo ? (
                <View className="mb-3 flex-row items-center justify-between border-t border-border-subtle py-2.5">
                  <Text className="text-[13px] leading-[18px] text-text-secondary">
                    Memo
                  </Text>
                  <Text className="text-[13px] leading-[18px] font-medium text-text-primary">
                    {resolved.memo}
                  </Text>
                </View>
              ) : null}

              {errorMsg ? (
                <View className="mb-3 flex-row items-center gap-2 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3 py-2.5">
                  <Ionicons
                    name="alert-circle"
                    size={16}
                    color={colors.status.danger}
                  />
                  <Text className="flex-1 text-[12px] leading-[16px] font-medium text-status-danger">
                    {errorMsg}
                  </Text>
                </View>
              ) : null}

              <View className="gap-2.5">
                <BoxButton
                  label={
                    captureMutation.isPending
                      ? 'Confirming...'
                      : 'Confirm & Pay'
                  }
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={captureMutation.isPending}
                  onPress={() => captureMutation.mutate()}
                />

                <BoxButton
                  label="Scan Different Code"
                  variant="outline"
                  size="md"
                  fullWidth
                  disabled={captureMutation.isPending}
                  onPress={handleReset}
                />
              </View>
            </Card>
          ) : (
            /* Step 1: Enter / Paste QR Payload or Deep Link */
            <Card>
              <View className="mb-3 items-center py-4">
                <View className="mb-2.5 h-16 w-16 items-center justify-center rounded-squircle bg-brand-50">
                  <Ionicons
                    name="scan-outline"
                    size={32}
                    color={colors.brand[700]}
                  />
                </View>
                <Text className="text-[17px] leading-[22px] font-bold text-text-primary">
                  Enter or Paste Payment Code
                </Text>
                <Text className="mt-1 px-2 text-center text-[12px] leading-[16px] text-text-secondary">
                  Paste a scanned QR string, payment URL, or intent reference ID.
                </Text>
              </View>

              <View className="gap-3">
                <Input
                  value={rawPayload}
                  onChangeText={(val) => {
                    setRawPayload(val);
                    setErrorMsg(null);
                  }}
                  placeholder="https://.../pay/... or intent ID"
                  autoCapitalize="none"
                  autoCorrect={false}
                  error={errorMsg ?? undefined}
                />

                <BoxButton
                  label={
                    resolveMutation.isPending
                      ? 'Looking Up...'
                      : 'Look Up Payment'
                  }
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={resolveMutation.isPending}
                  disabled={!rawPayload.trim()}
                  onPress={() => resolveMutation.mutate(rawPayload)}
                />
              </View>
            </Card>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

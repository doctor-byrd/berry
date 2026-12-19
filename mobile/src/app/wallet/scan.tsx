// app/wallet/scan.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import { Button, Flex, Icon } from '@ant-design/react-native';
import { ResolvedIntent, SdkError, Transfer } from '@project/platform-sdk';
import { platform, queryClient } from '../../lib/api';
import { colors, spacing } from '../../lib/design';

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
  const insets = useSafeAreaInsets();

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
      className="flex-1 bg-[#F5F6F8]"
    >
      {/* Top 56px Header */}
      <View
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <Flex
          justify="between"
          align="center"
          style={{ height: spacing.headerHeight }}
          className="px-3 w-full max-w-[680px] self-center"
        >
          <Flex align="center" className="gap-2">
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace('/wallet')
              }
              accessibilityLabel="Back"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Icon name="left" size={20} color={colors.text.primary} />
            </Pressable>
            <Text className="text-[20px] font-bold text-[#111827]">
              Scan & Pay
            </Text>
          </Flex>

          <Pressable
            onPress={() => router.push('/wallet/receive' as never)}
            className="bg-[#F6EBFE] px-3 py-1.5 rounded-full"
          >
            <Text className="text-[12px] font-semibold text-[#560591]">
              My QR
            </Text>
          </Pressable>
        </Flex>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {receipt ? (
            <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-6 items-center">
              <View className="w-16 h-16 rounded-full bg-[#ECFDF5] items-center justify-center mb-3">
                <Icon
                  name="check-circle"
                  size={40}
                  color={colors.status.success}
                />
              </View>

              <Text className="text-[20px] font-bold text-[#111827]">
                QR Payment Complete
              </Text>
              <Text className="text-[28px] font-bold text-[#7214B8] mt-2">
                {formatMinor(receipt.amount, decimals)} {receipt.currency}
              </Text>
              <Text className="text-[12px] text-[#6B7280] mt-1">
                Ref: {receipt.reference}
              </Text>

              <View className="w-full gap-2.5 mt-6">
                <Button
                  type="primary"
                  onPress={handleReset}
                  style={{
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: colors.brand[700],
                    borderColor: colors.brand[700],
                  }}
                >
                  <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                    Pay Another Code
                  </Text>
                </Button>
                <Button
                  onPress={() => router.replace('/wallet' as never)}
                  style={{
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: colors.surface.primary,
                    borderColor: colors.border.hairline,
                  }}
                >
                  <Text className="text-[14px] font-medium text-[#111827]">
                    Back to Wallet
                  </Text>
                </Button>
              </View>
            </View>
          ) : resolved ? (
            /* Step 2: Confirm Resolved Payment Intent */
            <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-5">
              <View className="items-center mb-4">
                <View className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-2">
                  <Icon name="qrcode" size={28} color={colors.brand[700]} />
                </View>
                <Text className="text-[12px] font-medium text-[#6B7280]">
                  Paying
                </Text>
                <Text className="text-[20px] font-bold text-[#111827] mt-0.5">
                  {resolved.payeeDisplayName ?? 'Merchant / User'}
                </Text>
              </View>

              {resolved.isOpenAmount ? (
                <View className="mb-4">
                  <Text className="text-[13px] font-semibold text-[#111827] mb-1.5">
                    Enter Amount ({resolved.currency})
                  </Text>
                  <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-12 px-3 justify-center">
                    <TextInput
                      value={openAmountInput}
                      onChangeText={(val) => {
                        setOpenAmountInput(val);
                        setErrorMsg(null);
                      }}
                      placeholder="0.00"
                      placeholderTextColor={colors.text.muted}
                      keyboardType="decimal-pad"
                      autoFocus
                      className="text-[15px] text-[#111827] py-0"
                    />
                  </View>
                </View>
              ) : (
                <View className="bg-[#F5F6F8] rounded-2xl p-4 items-center mb-4">
                  <Text className="text-[12px] text-[#6B7280]">Total Due</Text>
                  <Text className="text-[28px] font-bold text-[#111827] mt-0.5">
                    {formatMinor(resolved.amount ?? '0', decimals)}{' '}
                    <Text className="text-[15px] font-semibold text-[#7214B8]">
                      {resolved.currency}
                    </Text>
                  </Text>
                </View>
              )}

              {resolved.memo ? (
                <Flex
                  justify="between"
                  align="center"
                  className="py-2.5 border-t border-[#F3F4F6] mb-3"
                >
                  <Text className="text-[13px] text-[#6B7280]">Memo</Text>
                  <Text className="text-[13px] font-medium text-[#111827]">
                    {resolved.memo}
                  </Text>
                </Flex>
              ) : null}

              {errorMsg ? (
                <Flex
                  align="center"
                  className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2.5 mb-3 gap-2"
                >
                  <Icon
                    name="exclamation-circle"
                    size={16}
                    color={colors.status.danger}
                  />
                  <Text className="text-[12px] text-[#EF4444] flex-1">
                    {errorMsg}
                  </Text>
                </Flex>
              ) : null}

              <View className="gap-2.5">
                <Button
                  type="primary"
                  disabled={captureMutation.isPending}
                  loading={captureMutation.isPending}
                  onPress={() => captureMutation.mutate()}
                  style={{
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: colors.brand[700],
                    borderColor: colors.brand[700],
                  }}
                >
                  <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                    {captureMutation.isPending
                      ? 'Confirming...'
                      : 'Confirm & Pay'}
                  </Text>
                </Button>

                <Button
                  disabled={captureMutation.isPending}
                  onPress={handleReset}
                  style={{
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: colors.surface.primary,
                    borderColor: colors.border.hairline,
                  }}
                >
                  <Text className="text-[14px] font-medium text-[#111827]">
                    Scan Different Code
                  </Text>
                </Button>
              </View>
            </View>
          ) : (
            /* Step 1: Enter / Paste QR Payload or Deep Link */
            <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
              <View className="items-center py-4 mb-3">
                <View className="w-16 h-16 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-2.5">
                  <Icon name="scan" size={32} color={colors.brand[700]} />
                </View>
                <Text className="text-[17px] font-bold text-[#111827]">
                  Enter or Paste Payment Code
                </Text>
                <Text className="text-[12px] text-[#6B7280] text-center mt-1 px-2">
                  Paste a scanned QR string, payment URL, or intent reference ID.
                </Text>
              </View>

              <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center mb-3">
                <TextInput
                  value={rawPayload}
                  onChangeText={(val) => {
                    setRawPayload(val);
                    setErrorMsg(null);
                  }}
                  placeholder="https://.../pay/... or intent ID"
                  placeholderTextColor={colors.text.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  className="text-[14px] text-[#111827] py-0"
                />
              </View>

              {errorMsg ? (
                <Text className="text-[12px] text-[#EF4444] mb-3">
                  {errorMsg}
                </Text>
              ) : null}

              <Button
                type="primary"
                disabled={resolveMutation.isPending || !rawPayload.trim()}
                loading={resolveMutation.isPending}
                onPress={() => resolveMutation.mutate(rawPayload)}
                style={{
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: colors.brand[700],
                  borderColor: colors.brand[700],
                }}
              >
                <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                  {resolveMutation.isPending
                    ? 'Looking Up...'
                    : 'Look Up Payment'}
                </Text>
              </Button>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

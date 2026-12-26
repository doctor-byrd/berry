import React, { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { SdkError, Withdrawal } from '@project/platform-sdk';
import {
  BoxButton,
  Card,
  Input,
  TopNavigation,
} from '../../components/ui';
import { platform, queryClient } from '../../lib/api';
import { colors } from '../../lib/design';

const EVM_ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;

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

export default function WithdrawScreen() {
  const router = useRouter();

  const [destinationAddress, setDestinationAddress] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedWithdrawal, setSubmittedWithdrawal] =
    useState<Withdrawal | null>(null);

  const idempotencyKeyRef = useRef<string>(
    `wd-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );

  const walletQuery = useQuery({
    queryKey: ['finance', 'wallet'],
    queryFn: () => platform.finance.getWallet(),
  });

  const primaryBalance = walletQuery.data?.balances[0];
  const currency = primaryBalance?.currency ?? 'USDC';
  const decimals = primaryBalance?.decimals ?? 6;

  const cleanAddress = destinationAddress.trim();
  const isValidAddress = EVM_ADDRESS_REGEX.test(cleanAddress);
  const minorAmount = useMemo(
    () => parseDecimalToMinor(amountInput, decimals),
    [amountInput, decimals],
  );

  const withdrawMutation = useMutation({
    mutationFn: async () => {
      if (!isValidAddress) {
        throw new Error(
          'Enter a valid 42-character EVM address starting with 0x.',
        );
      }
      if (!minorAmount) {
        throw new Error('Enter a valid positive withdrawal amount.');
      }
      if (
        primaryBalance &&
        BigInt(minorAmount) > BigInt(primaryBalance.available)
      ) {
        throw new Error('Insufficient available balance.');
      }

      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (hasHardware && isEnrolled) {
        const authRes = await LocalAuthentication.authenticateAsync({
          promptMessage: `Withdraw ${amountInput.trim()} ${currency}`,
          fallbackLabel: 'Use Passcode',
          disableDeviceFallback: false,
        });
        if (!authRes.success) {
          throw new Error('Authentication cancelled.');
        }
      }

      return platform.finance.requestWithdrawal({
        currency,
        amount: minorAmount,
        destinationAddress: cleanAddress,
        idempotencyKey: idempotencyKeyRef.current,
      });
    },
    onSuccess: (res) => {
      setFormError(null);
      setSubmittedWithdrawal(res);
      void queryClient.invalidateQueries({ queryKey: ['finance', 'wallet'] });
      void queryClient.invalidateQueries({
        queryKey: ['finance', 'transactions'],
      });
    },
    onError: (err) => {
      setFormError(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to submit withdrawal.',
      );
    },
  });

  const handleMaxPress = () => {
    if (!primaryBalance) return;
    const raw = primaryBalance.available.padStart(decimals + 1, '0');
    const whole = raw.slice(0, -decimals);
    const frac = raw.slice(-decimals).replace(/0+$/, '');
    setAmountInput(frac ? `${whole}.${frac}` : whole);
    setFormError(null);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-surface-secondary"
    >
      <TopNavigation
        variant="sub"
        title="Withdraw On-Chain"
        bordered
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/wallet')
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {submittedWithdrawal ? (
            <Card bodyClassName="p-6 items-center">
              <View className="mb-3 h-16 w-16 items-center justify-center rounded-full bg-status-success/10">
                <Ionicons
                  name="checkmark-circle"
                  size={40}
                  color={colors.status.success}
                />
              </View>

              <Text className="text-[20px] leading-[26px] font-bold text-text-primary">
                Withdrawal Submitted
              </Text>
              <Text className="mt-1.5 text-[28px] leading-[34px] font-bold text-brand-700">
                {formatMinor(submittedWithdrawal.amount, decimals)}{' '}
                {submittedWithdrawal.currency}
              </Text>

              <Card
                elevated={false}
                className="mt-4 bg-surface-secondary"
                bodyClassName="p-3.5 gap-2"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-[12px] leading-[16px] text-text-secondary">
                    Status
                  </Text>
                  <Text className="text-[12px] leading-[16px] font-bold capitalize text-text-primary">
                    {submittedWithdrawal.status}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between">
                  <Text className="text-[12px] leading-[16px] text-text-secondary">
                    Network Fee
                  </Text>
                  <Text className="text-[12px] leading-[16px] font-semibold text-text-primary">
                    {formatMinor(submittedWithdrawal.fee, decimals)}{' '}
                    {submittedWithdrawal.currency}
                  </Text>
                </View>

                <View className="border-t border-border-hairline pt-2">
                  <Text className="text-[11px] leading-[14px] text-text-secondary">
                    Destination
                  </Text>
                  <Text
                    selectable
                    numberOfLines={1}
                    className="mt-0.5 font-mono text-[12px] leading-[16px] text-text-primary"
                  >
                    {submittedWithdrawal.destinationAddress}
                  </Text>
                </View>
              </Card>

              <View className="mt-6 w-full">
                <BoxButton
                  label="Back to Wallet"
                  variant="primary"
                  size="lg"
                  fullWidth
                  onPress={() => router.replace('/wallet' as never)}
                />
              </View>
            </Card>
          ) : (
            <>
              {/* Destination Address Card */}
              <Card>
                <Input
                  label="Destination EVM Address"
                  value={destinationAddress}
                  onChangeText={(val) => {
                    setDestinationAddress(val);
                    setFormError(null);
                  }}
                  placeholder="0x..."
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={42}
                  helperText={`Ensure the receiving wallet supports ${currency} on the settlement network.`}
                  inputClassName="font-mono text-[14px]"
                />
              </Card>

              {/* Withdrawal Amount Card */}
              <Card>
                <View className="mb-2 flex-row items-center justify-between">
                  <Text className="text-[13px] leading-[18px] font-semibold text-text-primary">
                    Amount ({currency})
                  </Text>

                  <View className="flex-row items-center gap-2">
                    <Text className="text-[12px] leading-[16px] text-text-secondary">
                      Available:{' '}
                      {primaryBalance
                        ? formatMinor(primaryBalance.available, decimals)
                        : '0.00'}
                    </Text>

                    {primaryBalance && primaryBalance.available !== '0' ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Use maximum available balance"
                        onPress={handleMaxPress}
                        className="rounded-xs bg-brand-50 px-2 py-0.5 active:bg-brand-100"
                      >
                        <Text className="text-[11px] leading-[14px] font-bold text-brand-700">
                          MAX
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                <Input
                  value={amountInput}
                  onChangeText={(val) => {
                    setAmountInput(val);
                    setFormError(null);
                  }}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                />
              </Card>

              {formError ? (
                <View className="flex-row items-center gap-2 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3.5 py-3">
                  <Ionicons
                    name="alert-circle"
                    size={16}
                    color={colors.status.danger}
                  />
                  <Text className="flex-1 text-[12px] leading-[16px] font-medium text-status-danger">
                    {formError}
                  </Text>
                </View>
              ) : null}

              <BoxButton
                label={
                  withdrawMutation.isPending
                    ? 'Submitting...'
                    : 'Confirm & Withdraw'
                }
                variant="primary"
                size="lg"
                fullWidth
                loading={withdrawMutation.isPending}
                disabled={!isValidAddress || !minorAmount}
                onPress={() => withdrawMutation.mutate()}
              />
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { SdkError, Withdrawal } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Input, InputField } from '../../components/ui/input';
import { Button, ButtonText } from '../../components/ui/button';
import { platform, queryClient } from '../../lib/api';
import { colors, tw } from '../../lib/design';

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
  const insets = useSafeAreaInsets();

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
      className="flex-1 bg-[#F5F6F8]"
    >
      {/* Top 56px Header */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center gap-2">
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/wallet')
            }
            accessibilityLabel="Back"
            className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={colors.text.primary}
            />
          </Pressable>
          <Heading className="text-[20px] font-bold text-[#111827]">
            Withdraw On-Chain
          </Heading>
        </HStack>
      </Box>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        {submittedWithdrawal ? (
          <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-6 items-center">
            <Box className="w-16 h-16 rounded-full bg-[#ECFDF5] items-center justify-center mb-3">
              <Ionicons
                name="checkmark-circle"
                size={40}
                color={colors.status.success}
              />
            </Box>

            <Heading className="text-[20px] font-bold text-[#111827]">
              Withdrawal Submitted
            </Heading>
            <Text className="text-[28px] font-bold text-[#7214B8] mt-1.5">
              {formatMinor(submittedWithdrawal.amount, decimals)}{' '}
              {submittedWithdrawal.currency}
            </Text>

            <VStack className="w-full bg-[#F5F6F8] border border-[#E5E7EB] rounded-2xl p-3.5 mt-4 gap-2">
              <HStack className="justify-between">
                <Text className="text-[12px] text-[#6B7280]">Status</Text>
                <Text className="text-[12px] font-bold text-[#111827] capitalize">
                  {submittedWithdrawal.status}
                </Text>
              </HStack>

              <HStack className="justify-between">
                <Text className="text-[12px] text-[#6B7280]">Network Fee</Text>
                <Text className="text-[12px] font-semibold text-[#111827]">
                  {formatMinor(submittedWithdrawal.fee, decimals)}{' '}
                  {submittedWithdrawal.currency}
                </Text>
              </HStack>

              <VStack className="pt-1 border-t border-[#E5E7EB]">
                <Text className="text-[11px] text-[#6B7280]">Destination</Text>
                <Text
                  selectable
                  numberOfLines={1}
                  className="text-[12px] font-mono text-[#111827] mt-0.5"
                >
                  {submittedWithdrawal.destinationAddress}
                </Text>
              </VStack>
            </VStack>

            <Button
              onPress={() => router.replace('/wallet' as never)}
              className={`${tw.button.primary} w-full mt-6`}
            >
              <ButtonText className={tw.button.primaryText}>
                Back to Wallet
              </ButtonText>
            </Button>
          </Box>
        ) : (
          <>
            {/* Destination Address Card */}
            <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
              <Text className="text-[13px] font-semibold text-[#111827] mb-1.5">
                Destination EVM Address
              </Text>
              <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
                <InputField
                  value={destinationAddress}
                  onChangeText={(val) => {
                    setDestinationAddress(val);
                    setFormError(null);
                  }}
                  placeholder="0x..."
                  placeholderTextColor={colors.text.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={42}
                />
              </Input>
              <Text className="text-[11px] text-[#6B7280] mt-1.5">
                Ensure the receiving wallet supports {currency} on the
                settlement network.
              </Text>
            </Box>

            {/* Withdrawal Amount Card */}
            <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
              <HStack className="items-center justify-between mb-2">
                <Text className="text-[13px] font-semibold text-[#111827]">
                  Amount ({currency})
                </Text>

                <HStack className="items-center gap-2">
                  <Text className="text-[12px] text-[#6B7280]">
                    Available:{' '}
                    {primaryBalance
                      ? formatMinor(primaryBalance.available, decimals)
                      : '0.00'}
                  </Text>
                  {primaryBalance && primaryBalance.available !== '0' ? (
                    <Pressable
                      onPress={handleMaxPress}
                      className="bg-[#F6EBFE] px-2 py-0.5 rounded"
                    >
                      <Text className="text-[11px] font-bold text-[#7214B8]">
                        MAX
                      </Text>
                    </Pressable>
                  ) : null}
                </HStack>
              </HStack>

              <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-12 px-3">
                <InputField
                  value={amountInput}
                  onChangeText={(val) => {
                    setAmountInput(val);
                    setFormError(null);
                  }}
                  placeholder="0.00"
                  placeholderTextColor={colors.text.muted}
                  keyboardType="decimal-pad"
                />
              </Input>
            </Box>

            {formError ? (
              <Box className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3">
                <Text className="text-[12px] text-[#EF4444] font-medium">
                  {formError}
                </Text>
              </Box>
            ) : null}

            <Button
              onPress={() => withdrawMutation.mutate()}
              isDisabled={
                withdrawMutation.isPending || !isValidAddress || !minorAmount
              }
              className={tw.button.primary}
            >
              {withdrawMutation.isPending ? (
                <ActivityIndicator color={colors.text.inverse} />
              ) : (
                <ButtonText className={tw.button.primaryText}>
                  Confirm & Withdraw
                </ButtonText>
              )}
            </Button>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

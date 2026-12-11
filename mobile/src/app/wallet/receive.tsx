import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Share,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PaymentIntent, SdkError } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Input, InputField } from '../../components/ui/input';
import { Button, ButtonText } from '../../components/ui/button';
import { useAuth } from '../../components/auth/AuthContext';
import { platform } from '../../lib/api';
import { colors, tw } from '../../lib/design';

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

export default function ReceiveQrScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [amountInput, setAmountInput] = useState('');
  const [memoInput, setMemoInput] = useState('');
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const walletQuery = useQuery({
    queryKey: ['finance', 'wallet'],
    queryFn: () => platform.finance.getWallet(),
  });

  const primaryBalance = walletQuery.data?.balances[0];
  const currency = primaryBalance?.currency ?? 'USDC';
  const decimals = primaryBalance?.decimals ?? 6;

  const createIntentMutation = useMutation({
    mutationFn: (opts?: { amount?: string; memo?: string }) =>
      platform.finance.createIntent({
        kind: 'p2p',
        currency,
        amount: opts?.amount,
        memo: opts?.memo,
        expiresInSeconds: opts?.amount ? 900 : undefined,
      }),
    onSuccess: (created) => {
      setErrorMsg(null);
      setIntent(created);
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to generate payment code.',
      );
    },
  });

  const cancelIntentMutation = useMutation({
    mutationFn: (intentId: string) => platform.finance.cancelIntent(intentId),
    onSuccess: () => {
      setAmountInput('');
      setMemoInput('');
      createIntentMutation.mutate({});
    },
  });

  // Automatically generate an open-amount QR intent when screen loads
  useEffect(() => {
    if (!intent && !createIntentMutation.isPending) {
      createIntentMutation.mutate({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSetAmount = () => {
    const minor = parseDecimalToMinor(amountInput, decimals);
    if (!minor) {
      setErrorMsg('Enter a valid positive amount or leave blank for open amount.');
      return;
    }
    createIntentMutation.mutate({
      amount: minor,
      memo: memoInput.trim() || undefined,
    });
  };

  const handleSharePayload = async () => {
    if (!intent) return;
    await Share.share({
      message: intent.qrPayload,
      title: 'Payment Request',
    });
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
        <HStack className="h-14 px-3 items-center justify-between">
          <HStack className="items-center gap-2">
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
              Receive Payment
            </Heading>
          </HStack>

          <Pressable
            onPress={() => router.push('/wallet/scan' as never)}
            className="bg-[#F6EBFE] px-3 py-1.5 rounded-full"
          >
            <Text className="text-[12px] font-semibold text-[#560591]">
              Scan QR
            </Text>
          </Pressable>
        </HStack>
      </Box>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* QR Display Card */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-5 items-center">
          <Text className="text-[15px] font-bold text-[#111827]">
            {user?.displayName ?? user?.email ?? 'My Wallet'}
          </Text>
          <Text className="text-[12px] text-[#6B7280] mt-0.5">
            {intent?.amount
              ? `Requesting ${formatMinor(intent.amount, decimals)} ${
                  intent.currency
                }`
              : `Open Amount • ${currency}`}
          </Text>

          <Box className="my-5 w-52 h-52 rounded-2xl bg-[#F6EBFE] border-2 border-[#D49EFC] items-center justify-center p-4">
            {createIntentMutation.isPending ? (
              <ActivityIndicator size="large" color={colors.brand[700]} />
            ) : intent ? (
              <VStack className="items-center" space="xs">
                <Ionicons
                  name="qr-code"
                  size={104}
                  color={colors.brand[900]}
                />
                <Text
                  numberOfLines={1}
                  className="text-[10px] font-mono text-[#560591] px-2"
                >
                  {intent.id.slice(0, 18)}…
                </Text>
              </VStack>
            ) : (
              <Text className="text-[12px] text-[#6B7280] text-center">
                Generating QR...
              </Text>
            )}
          </Box>

          {intent?.qrPayload ? (
            <Box className="w-full bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl p-3 mb-4">
              <Text className="text-[10px] font-semibold text-[#6B7280] uppercase mb-1">
                Payment Link / Payload
              </Text>
              <Text
                selectable
                numberOfLines={2}
                className="text-[12px] font-mono text-[#111827]"
              >
                {intent.qrPayload}
              </Text>
            </Box>
          ) : null}

          <HStack className="w-full gap-2.5">
            <Button
              onPress={() => void handleSharePayload()}
              isDisabled={!intent}
              className={`${tw.button.primary} flex-1`}
            >
              <HStack className="items-center gap-1.5">
                <Ionicons
                  name="share-outline"
                  size={18}
                  color={colors.text.inverse}
                />
                <ButtonText className={tw.button.primaryText}>
                  Share Link
                </ButtonText>
              </HStack>
            </Button>

            {intent?.amount ? (
              <Button
                onPress={() => cancelIntentMutation.mutate(intent.id)}
                isDisabled={cancelIntentMutation.isPending}
                className={tw.button.ghost}
              >
                <ButtonText className={tw.button.ghostText}>Reset</ButtonText>
              </Button>
            ) : null}
          </HStack>
        </Box>

        {/* Optional Fixed Amount Request Card */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
          <Heading className="text-[15px] font-bold text-[#111827] mb-1">
            Set Specific Amount (Optional)
          </Heading>
          <Text className="text-[12px] text-[#6B7280] mb-3">
            Create a fixed-amount request link that expires in 15 minutes.
          </Text>

          <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 mb-3">
            <InputField
              value={amountInput}
              onChangeText={(val) => {
                setAmountInput(val);
                setErrorMsg(null);
              }}
              placeholder={`Amount in ${currency} (e.g. 15.00)`}
              placeholderTextColor={colors.text.muted}
              keyboardType="decimal-pad"
            />
          </Input>

          <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 mb-3">
            <InputField
              value={memoInput}
              onChangeText={setMemoInput}
              placeholder="Memo / description (optional)"
              placeholderTextColor={colors.text.muted}
              maxLength={240}
            />
          </Input>

          {errorMsg ? (
            <Text className="text-[12px] text-[#EF4444] mb-2.5">
              {errorMsg}
            </Text>
          ) : null}

          <Button
            onPress={handleSetAmount}
            isDisabled={createIntentMutation.isPending || !amountInput.trim()}
            className={tw.button.secondary}
          >
            <ButtonText className={tw.button.secondaryText}>
              Generate Amount QR
            </ButtonText>
          </Button>
        </Box>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

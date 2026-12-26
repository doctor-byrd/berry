import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { PaymentIntent, SdkError } from '@project/platform-sdk';
import { useAuth } from '../../components/auth/AuthContext';
import {
  BoxButton,
  Card,
  Input,
  Spinner,
  TopNavigation,
} from '../../components/ui';
import { platform } from '../../lib/api';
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

export default function ReceiveQrScreen() {
  const router = useRouter();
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
      setErrorMsg(
        'Enter a valid positive amount or leave blank for open amount.',
      );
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
      className="flex-1 bg-surface-secondary"
    >
      <TopNavigation
        variant="sub"
        title="Receive Payment"
        bordered
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/wallet')
        }
        rightSlot={
          <BoxButton
            label="Scan QR"
            variant="tinted"
            size="xs"
            onPress={() => router.push('/wallet/scan' as never)}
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
          {/* QR Display Card */}
          <Card bodyClassName="p-5 items-center">
            <Text className="text-[15px] leading-[20px] font-bold text-text-primary">
              {user?.displayName ?? user?.email ?? 'My Wallet'}
            </Text>
            <Text className="mt-0.5 text-[12px] leading-[16px] text-text-secondary">
              {intent?.amount
                ? `Requesting ${formatMinor(intent.amount, decimals)} ${
                    intent.currency
                  }`
                : `Open Amount • ${currency}`}
            </Text>

            <View className="my-5 h-52 w-52 items-center justify-center rounded-2xl border-2 border-brand-100 bg-surface-primary p-4">
              {createIntentMutation.isPending ? (
                <Spinner size="lg" tone="brand" />
              ) : intent?.qrPayload ? (
                <QRCode
                  value={intent.qrPayload}
                  size={172}
                  color={colors.text.primary}
                  backgroundColor={colors.surface.primary}
                />
              ) : (
                <Text className="text-center text-[12px] leading-[16px] text-text-secondary">
                  Generating QR...
                </Text>
              )}
            </View>

            {intent?.qrPayload ? (
              <View className="mb-4 w-full rounded-lg border border-border-hairline bg-surface-secondary p-3">
                <Text className="mb-1 text-[10px] leading-[14px] font-semibold uppercase text-text-secondary">
                  Payment Link / Payload
                </Text>
                <Text
                  selectable
                  numberOfLines={2}
                  className="font-mono text-[12px] leading-[16px] text-text-primary"
                >
                  {intent.qrPayload}
                </Text>
              </View>
            ) : null}

            <View className="w-full flex-row items-center gap-2.5">
              <BoxButton
                label="Share Link"
                variant="primary"
                size="md"
                disabled={!intent}
                leftIcon={
                  <Ionicons
                    name="share-outline"
                    size={16}
                    color={colors.text.inverse}
                  />
                }
                onPress={() => void handleSharePayload()}
                className="flex-1"
              />

              {intent?.amount ? (
                <BoxButton
                  label="Reset"
                  variant="outline"
                  size="md"
                  loading={cancelIntentMutation.isPending}
                  onPress={() => cancelIntentMutation.mutate(intent.id)}
                  className="px-4"
                />
              ) : null}
            </View>
          </Card>
          {/* Optional Fixed Amount Request Card */}
          <Card>
            <Text className="mb-1 text-[15px] leading-[20px] font-bold text-text-primary">
              Set Specific Amount (Optional)
            </Text>
            <Text className="mb-3 text-[12px] leading-[16px] text-text-secondary">
              Create a fixed-amount request link that expires in 15 minutes.
            </Text>

            <View className="gap-3">
              <Input
                value={amountInput}
                onChangeText={(val) => {
                  setAmountInput(val);
                  setErrorMsg(null);
                }}
                placeholder={`Amount in ${currency} (e.g. 15.00)`}
                keyboardType="decimal-pad"
              />

              <Input
                value={memoInput}
                onChangeText={setMemoInput}
                placeholder="Memo / description (optional)"
                maxLength={240}
                error={errorMsg ?? undefined}
              />

              <BoxButton
                label="Generate Amount QR"
                variant="tinted"
                size="md"
                fullWidth
                loading={createIntentMutation.isPending}
                disabled={!amountInput.trim()}
                onPress={handleSetAmount}
              />
            </View>
          </Card>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

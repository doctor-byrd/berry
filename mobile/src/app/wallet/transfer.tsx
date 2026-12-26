import React, { useMemo, useRef, useState } from 'react';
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
import { SdkError, SocialProfile, Transfer } from '@project/platform-sdk';
import {
  BoxButton,
  Card,
  Chip,
  Input,
  ListRow,
  Profile,
  TopNavigation,
} from '../../components/ui';
import { platform, queryClient } from '../../lib/api';
import { colors } from '../../lib/design';
import { parseDecimalToMinor } from '../../lib/utils';

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

export default function TransferScreen() {
  const params = useLocalSearchParams<{ recipient?: string }>();
  const router = useRouter();

  const [recipientInput, setRecipientInput] = useState(
    params.recipient ?? '',
  );
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [memoInput, setMemoInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [completedTransfer, setCompletedTransfer] = useState<Transfer | null>(
    null,
  );

  // Stable idempotency key per transfer attempt
  const idempotencyKeyRef = useRef<string>(
    `p2p-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );

  const walletQuery = useQuery({
    queryKey: ['finance', 'wallet'],
    queryFn: () => platform.finance.getWallet(),
  });

  const primaryBalance = walletQuery.data?.balances[0];
  const currency = primaryBalance?.currency ?? 'USDC';
  const decimals = primaryBalance?.decimals ?? 6;

  const trimmedSearch = recipientInput.trim().replace(/^@/, '');
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      trimmedSearch,
    );

  const peopleQuery = useQuery({
    queryKey: ['social', 'search', 'transfer', trimmedSearch],
    queryFn: () =>
      platform.social.searchProfiles(trimmedSearch, { limit: 6 }),
    enabled: !isUuid && !selectedLabel && trimmedSearch.length >= 2,
  });

  const minorAmount = useMemo(
    () => parseDecimalToMinor(amountInput, decimals),
    [amountInput, decimals],
  );

  const transferMutation = useMutation({
    mutationFn: async () => {
      if (!trimmedSearch) {
        throw new Error('Please enter a recipient @handle or user ID.');
      }
      if (!minorAmount) {
        throw new Error('Please enter a valid positive amount.');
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
          promptMessage: `Send ${amountInput.trim()} ${currency}`,
          fallbackLabel: 'Use Passcode',
          disableDeviceFallback: false,
        });
        if (!authRes.success) {
          throw new Error('Authentication cancelled.');
        }
      }

      return platform.finance.transferP2P({
        recipient: isUuid ? trimmedSearch : `@${trimmedSearch}`,
        currency,
        amount: minorAmount,
        memo: memoInput.trim() || undefined,
        idempotencyKey: idempotencyKeyRef.current,
      });
    },
    onSuccess: (transfer) => {
      setFormError(null);
      setCompletedTransfer(transfer);
      void queryClient.invalidateQueries({ queryKey: ['finance', 'wallet'] });
      void queryClient.invalidateQueries({
        queryKey: ['finance', 'transactions'],
      });
    },
    onError: (err) => {
      const msg =
        err instanceof SdkError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Transfer failed. Please try again.';
      setFormError(msg);
    },
  });

  const handleSelectProfile = (person: SocialProfile) => {
    setRecipientInput(person.userId);
    setSelectedLabel(`${person.displayName} (@${person.handle})`);
    setFormError(null);
  };

  const handleResetForAnother = () => {
    idempotencyKeyRef.current = `p2p-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    setCompletedTransfer(null);
    setAmountInput('');
    setMemoInput('');
    setFormError(null);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-surface-secondary"
    >
      <TopNavigation
        variant="sub"
        title="Send Payment"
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
          {completedTransfer ? (
            <Card bodyClassName="p-6 items-center">
              <View className="mb-3 h-16 w-16 items-center justify-center rounded-full bg-status-success/10">
                <Ionicons
                  name="checkmark-circle"
                  size={40}
                  color={colors.status.success}
                />
              </View>

              <Text className="text-[20px] leading-[26px] font-bold text-text-primary">
                Payment Sent
              </Text>
              <Text className="mt-2 text-[28px] leading-[34px] font-bold text-brand-700">
                {formatMinor(completedTransfer.amount, decimals)}{' '}
                {completedTransfer.currency}
              </Text>
              <Text className="mt-1 text-[12px] leading-[16px] text-text-secondary">
                Ref: {completedTransfer.reference}
              </Text>

              <View className="mt-6 w-full gap-2.5">
                <BoxButton
                  label="Send Another"
                  variant="primary"
                  size="lg"
                  fullWidth
                  onPress={handleResetForAnother}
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
          ) : (
            <>
              {/* Recipient Card */}
              <Card>
                <Text className="mb-2 text-[13px] leading-[18px] font-semibold text-text-primary">
                  Recipient
                </Text>

                {selectedLabel ? (
                  <View className="items-start">
                    <Chip
                      label={selectedLabel}
                      selected
                      onRemove={() => {
                        setSelectedLabel(null);
                        setRecipientInput('');
                      }}
                    />
                  </View>
                ) : (
                  <>
                    <Input
                      value={recipientInput}
                      onChangeText={(val) => {
                        setRecipientInput(val);
                        setFormError(null);
                      }}
                      placeholder="Enter @handle or user ID"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />

                    {(peopleQuery.data?.items.length ?? 0) > 0 ? (
                      <View className="mt-2 overflow-hidden rounded-lg border border-border-hairline">
                        {peopleQuery.data!.items.map((person, idx) => (
                          <ListRow
                            key={person.userId}
                            variant="compact"
                            title={person.displayName}
                            subtitle={`@${person.handle}`}
                            showDivider={
                              idx < peopleQuery.data!.items.length - 1
                            }
                            onPress={() => handleSelectProfile(person)}
                            leading={
                              <Profile
                                name={person.displayName}
                                uri={person.avatarUrl}
                                size="sm"
                              />
                            }
                          />
                        ))}
                      </View>
                    ) : null}
                  </>
                )}
              </Card>

              {/* Amount & Memo Card */}
              <Card>
                <View className="mb-2 flex-row items-center justify-between">
                  <Text className="text-[13px] leading-[18px] font-semibold text-text-primary">
                    Amount ({currency})
                  </Text>
                  <Text className="text-[12px] leading-[16px] text-text-secondary">
                    Available:{' '}
                    {primaryBalance
                      ? formatMinor(primaryBalance.available, decimals)
                      : '0.00'}
                  </Text>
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

                <View className="mt-4">
                  <Input
                    label="Note (Optional)"
                    value={memoInput}
                    onChangeText={setMemoInput}
                    placeholder="What is this for?"
                    maxLength={240}
                  />
                </View>
              </Card>

              {formError ? (
                <View className="flex-row items-center gap-2 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3.5 py-3">
                  <Ionicons
                    name="alert-circle"
                    size={16}
                    color={colors.status.danger}
                  />
                  <Text className="flex-1 text-[13px] leading-[18px] font-medium text-status-danger">
                    {formError}
                  </Text>
                </View>
              ) : null}

              <BoxButton
                label={
                  transferMutation.isPending ? 'Sending...' : 'Confirm & Send'
                }
                variant="primary"
                size="lg"
                fullWidth
                loading={transferMutation.isPending}
                disabled={!minorAmount}
                onPress={() => transferMutation.mutate()}
              />
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

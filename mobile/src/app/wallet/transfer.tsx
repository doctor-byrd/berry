import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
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
import { SdkError, SocialProfile, Transfer } from '@project/platform-sdk';
import { platform, queryClient } from '../../lib/api';
import { colors, spacing } from '../../lib/design';
import { parseDecimalToMinor } from '../../lib/utils';

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function TransferScreen() {
  const params = useLocalSearchParams<{ recipient?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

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
      className="flex-1 bg-[#F5F6F8]"
    >
      {/* Top 56px Header */}
      <View
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <Flex
          align="center"
          style={{ height: spacing.headerHeight }}
          className="px-3 gap-2 w-full max-w-[680px] self-center"
        >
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
            Send Payment
          </Text>
        </Flex>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {completedTransfer ? (
            <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-6 items-center">
              <View className="w-16 h-16 rounded-full bg-[#ECFDF5] items-center justify-center mb-3">
                <Icon
                  name="check-circle"
                  size={40}
                  color={colors.status.success}
                />
              </View>

              <Text className="text-[20px] font-bold text-[#111827]">
                Payment Sent
              </Text>
              <Text className="text-[28px] font-bold text-[#7214B8] mt-2">
                {formatMinor(completedTransfer.amount, decimals)}{' '}
                {completedTransfer.currency}
              </Text>
              <Text className="text-[12px] text-[#6B7280] mt-1">
                Ref: {completedTransfer.reference}
              </Text>

              <View className="w-full gap-2.5 mt-6">
                <Button
                  type="primary"
                  onPress={handleResetForAnother}
                  style={{
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: colors.brand[700],
                    borderColor: colors.brand[700],
                  }}
                >
                  <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                    Send Another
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
          ) : (
            <>
              {/* Recipient Card */}
              <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
                <Text className="text-[13px] font-semibold text-[#111827] mb-2">
                  Recipient
                </Text>

                {selectedLabel ? (
                  <Flex
                    justify="between"
                    align="center"
                    className="bg-[#F6EBFE] rounded-xl px-3.5 py-2.5"
                  >
                    <Text className="text-[14px] font-semibold text-[#560591] flex-1 mr-2">
                      {selectedLabel}
                    </Text>
                    <Pressable
                      onPress={() => {
                        setSelectedLabel(null);
                        setRecipientInput('');
                      }}
                    >
                      <Icon
                        name="close-circle"
                        size={20}
                        color={colors.brand[700]}
                      />
                    </Pressable>
                  </Flex>
                ) : (
                  <>
                    <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
                      <TextInput
                        value={recipientInput}
                        onChangeText={(val) => {
                          setRecipientInput(val);
                          setFormError(null);
                        }}
                        placeholder="Enter @handle or user ID"
                        placeholderTextColor={colors.text.muted}
                        autoCapitalize="none"
                        autoCorrect={false}
                        className="text-[14px] text-[#111827] py-0"
                      />
                    </View>

                    {(peopleQuery.data?.items.length ?? 0) > 0 ? (
                      <View className="mt-2 border border-[#E5E7EB] rounded-xl overflow-hidden">
                        {peopleQuery.data!.items.map((person, idx) => (
                          <Pressable
                            key={person.userId}
                            onPress={() => handleSelectProfile(person)}
                            className={`px-3 py-2.5 flex-row items-center gap-2.5 bg-[#FFFFFF] active:bg-[#F5F6F8] ${
                              idx === peopleQuery.data!.items.length - 1
                                ? ''
                                : 'border-b border-[#F3F4F6]'
                            }`}
                          >
                            <View className="w-8 h-8 rounded-full bg-[#F6EBFE] items-center justify-center overflow-hidden">
                              {person.avatarUrl ? (
                                <Image
                                  source={{ uri: person.avatarUrl }}
                                  accessibilityLabel={person.displayName}
                                  className="w-full h-full"
                                  resizeMode="cover"
                                />
                              ) : (
                                <Text className="text-[12px] font-bold text-[#7214B8]">
                                  {getInitials(person.displayName)}
                                </Text>
                              )}
                            </View>
                            <View className="flex-1">
                              <Text className="text-[14px] font-semibold text-[#111827]">
                                {person.displayName}
                              </Text>
                              <Text className="text-[12px] text-[#6B7280]">
                                @{person.handle}
                              </Text>
                            </View>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </>
                )}
              </View>

              {/* Amount & Memo Card */}
              <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
                <Flex justify="between" align="center" className="mb-2">
                  <Text className="text-[13px] font-semibold text-[#111827]">
                    Amount ({currency})
                  </Text>
                  <Text className="text-[12px] text-[#6B7280]">
                    Available:{' '}
                    {primaryBalance
                      ? formatMinor(primaryBalance.available, decimals)
                      : '0.00'}
                  </Text>
                </Flex>

                <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-12 px-3 justify-center">
                  <TextInput
                    value={amountInput}
                    onChangeText={(val) => {
                      setAmountInput(val);
                      setFormError(null);
                    }}
                    placeholder="0.00"
                    placeholderTextColor={colors.text.muted}
                    keyboardType="decimal-pad"
                    className="text-[15px] text-[#111827] py-0"
                  />
                </View>

                <Text className="text-[13px] font-semibold text-[#111827] mt-4 mb-2">
                  Note (Optional)
                </Text>
                <View className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3 justify-center">
                  <TextInput
                    value={memoInput}
                    onChangeText={setMemoInput}
                    placeholder="What is this for?"
                    placeholderTextColor={colors.text.muted}
                    maxLength={240}
                    className="text-[14px] text-[#111827] py-0"
                  />
                </View>
              </View>

              {formError ? (
                <Flex
                  align="center"
                  className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-3 gap-2"
                >
                  <Icon
                    name="exclamation-circle"
                    size={16}
                    color={colors.status.danger}
                  />
                  <Text className="text-[13px] text-[#EF4444] font-medium flex-1">
                    {formError}
                  </Text>
                </Flex>
              ) : null}

              <Button
                type="primary"
                disabled={transferMutation.isPending || !minorAmount}
                loading={transferMutation.isPending}
                onPress={() => transferMutation.mutate()}
                style={{
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: colors.brand[700],
                  borderColor: colors.brand[700],
                }}
              >
                <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                  {transferMutation.isPending
                    ? 'Sending...'
                    : 'Confirm & Send'}
                </Text>
              </Button>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

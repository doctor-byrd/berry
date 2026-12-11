import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { SdkError, SocialProfile, Transfer } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Input, InputField } from '../../components/ui/input';
import { Button, ButtonText } from '../../components/ui/button';
import {
  Avatar,
  AvatarFallbackText,
  AvatarImage,
} from '../../components/ui/avatar';
import { platform, queryClient } from '../../lib/api';
import { colors, tw } from '../../lib/design';

/**
 * Converts a human decimal string (e.g. "12.50") to integer minor units
 * using BigInt arithmetic so floating-point precision loss never occurs.
 */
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
            Send Payment
          </Heading>
        </HStack>
      </Box>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
      >
        {completedTransfer ? (
          <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-6 items-center">
            <Box className="w-16 h-16 rounded-full bg-[#ECFDF5] items-center justify-center mb-3">
              <Ionicons
                name="checkmark-circle"
                size={40}
                color={colors.status.success}
              />
            </Box>

            <Heading className="text-[20px] font-bold text-[#111827]">
              Payment Sent
            </Heading>
            <Text className="text-[28px] font-bold text-[#7214B8] mt-2">
              {formatMinor(completedTransfer.amount, decimals)}{' '}
              {completedTransfer.currency}
            </Text>
            <Text className="text-[12px] text-[#6B7280] mt-1">
              Ref: {completedTransfer.reference}
            </Text>

            <VStack className="w-full gap-2.5 mt-6">
              <Button
                onPress={handleResetForAnother}
                className={tw.button.primary}
              >
                <ButtonText className={tw.button.primaryText}>
                  Send Another
                </ButtonText>
              </Button>
              <Button
                onPress={() => router.replace('/wallet' as never)}
                className={tw.button.ghost}
              >
                <ButtonText className={tw.button.ghostText}>
                  Back to Wallet
                </ButtonText>
              </Button>
            </VStack>
          </Box>
        ) : (
          <>
            {/* Recipient Card */}
            <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
              <Text className="text-[13px] font-semibold text-[#111827] mb-2">
                Recipient
              </Text>

              {selectedLabel ? (
                <HStack className="bg-[#F6EBFE] rounded-xl px-3.5 py-2.5 items-center justify-between">
                  <Text className="text-[14px] font-semibold text-[#560591] flex-1 mr-2">
                    {selectedLabel}
                  </Text>
                  <Pressable
                    onPress={() => {
                      setSelectedLabel(null);
                      setRecipientInput('');
                    }}
                  >
                    <Ionicons
                      name="close-circle"
                      size={20}
                      color={colors.brand[700]}
                    />
                  </Pressable>
                </HStack>
              ) : (
                <>
                  <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
                    <InputField
                      value={recipientInput}
                      onChangeText={(val) => {
                        setRecipientInput(val);
                        setFormError(null);
                      }}
                      placeholder="Enter @handle or user ID"
                      placeholderTextColor={colors.text.muted}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </Input>

                  {(peopleQuery.data?.items.length ?? 0) > 0 ? (
                    <VStack className="mt-2 border border-[#E5E7EB] rounded-xl overflow-hidden">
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
                          <Avatar size="sm">
                            {person.avatarUrl ? (
                              <AvatarImage
                                source={{ uri: person.avatarUrl }}
                              />
                            ) : null}
                            <AvatarFallbackText>
                              {person.displayName}
                            </AvatarFallbackText>
                          </Avatar>
                          <VStack className="flex-1">
                            <Text className="text-[14px] font-semibold text-[#111827]">
                              {person.displayName}
                            </Text>
                            <Text className="text-[12px] text-[#6B7280]">
                              @{person.handle}
                            </Text>
                          </VStack>
                        </Pressable>
                      ))}
                    </VStack>
                  ) : null}
                </>
              )}
            </Box>

            {/* Amount & Memo Card */}
            <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
              <HStack className="items-center justify-between mb-2">
                <Text className="text-[13px] font-semibold text-[#111827]">
                  Amount ({currency})
                </Text>
                <Text className="text-[12px] text-[#6B7280]">
                  Available:{' '}
                  {primaryBalance
                    ? formatMinor(primaryBalance.available, decimals)
                    : '0.00'}
                </Text>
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

              <Text className="text-[13px] font-semibold text-[#111827] mt-4 mb-2">
                Note (Optional)
              </Text>
              <Input className="bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl h-11 px-3">
                <InputField
                  value={memoInput}
                  onChangeText={setMemoInput}
                  placeholder="What is this for?"
                  placeholderTextColor={colors.text.muted}
                  maxLength={240}
                />
              </Input>
            </Box>

            {formError ? (
              <Box className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3.5">
                <Text className="text-[13px] text-[#EF4444] font-medium">
                  {formError}
                </Text>
              </Box>
            ) : null}

            <Button
              onPress={() => transferMutation.mutate()}
              isDisabled={transferMutation.isPending || !minorAmount}
              className={tw.button.primary}
            >
              {transferMutation.isPending ? (
                <ActivityIndicator color={colors.text.inverse} />
              ) : (
                <ButtonText className={tw.button.primaryText}>
                  Confirm & Send
                </ButtonText>
              )}
            </Button>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

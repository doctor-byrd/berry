import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CurrencyBalance, Transaction } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { platform } from '../../lib/api';
import { colors } from '../../lib/design';

function formatMinor(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  if (decimals <= 0) return clean;
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

const TX_KIND_LABELS: Record<Transaction['kind'], string> = {
  p2p_transfer: 'Transfer',
  qr_payment: 'QR Payment',
  commerce_checkout: 'Marketplace Purchase',
  commerce_payout: 'Seller Payout',
  deposit: 'On-Chain Deposit',
  withdrawal: 'Withdrawal',
  refund: 'Refund',
  fee: 'Network Fee',
};

export default function WalletScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [directionFilter, setDirectionFilter] = useState<
    'all' | 'credit' | 'debit'
  >('all');

  const walletQuery = useQuery({
    queryKey: ['finance', 'wallet'],
    queryFn: () => platform.finance.getWallet(),
  });

  const txQuery = useQuery({
    queryKey: ['finance', 'transactions', directionFilter],
    queryFn: () =>
      platform.finance.listTransactions({
        direction: directionFilter === 'all' ? undefined : directionFilter,
        limit: 40,
      }),
  });

  const handleRefresh = useCallback(() => {
    void Promise.all([walletQuery.refetch(), txQuery.refetch()]);
  }, [walletQuery, txQuery]);

  const primaryBalance: CurrencyBalance | undefined =
    walletQuery.data?.balances[0];
  const decimals = primaryBalance?.decimals ?? 6;
  const transactions: Transaction[] = txQuery.data?.items ?? [];

  return (
    <Box className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Navigation Bar */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center justify-between">
          <HStack className="items-center gap-2">
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace('/')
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
              Wallet
            </Heading>
          </HStack>

          <Pressable
            onPress={() => router.push('/wallet/scan' as never)}
            accessibilityLabel="Scan QR"
            className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
          >
            <Ionicons
              name="qr-code-outline"
              size={22}
              color={colors.text.primary}
            />
          </Pressable>
        </HStack>
      </Box>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={walletQuery.isRefetching || txQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        {/* Balance & Escrow Breakdown Card */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
          <Text className="text-[12px] font-medium text-[#6B7280]">
            Available Balance
          </Text>

          {walletQuery.isLoading ? (
            <ActivityIndicator
              size="small"
              color={colors.brand[700]}
              style={{ marginVertical: 12, alignSelf: 'flex-start' }}
            />
          ) : (
            <HStack className="items-baseline gap-1.5 mt-1">
              <Heading className="text-[30px] font-bold text-[#111827]">
                {primaryBalance
                  ? formatMinor(primaryBalance.available, decimals)
                  : '0.00'}
              </Heading>
              <Text className="text-[14px] font-bold text-[#7214B8]">
                {primaryBalance?.currency ?? 'USDC'}
              </Text>
            </HStack>
          )}

          {primaryBalance && primaryBalance.reserved !== '0' ? (
            <HStack className="mt-2 bg-[#F6EBFE] px-3 py-1.5 rounded-xl items-center justify-between">
              <Text className="text-[12px] font-medium text-[#560591]">
                Reserved in Escrow
              </Text>
              <Text className="text-[12px] font-bold text-[#7214B8]">
                {formatMinor(primaryBalance.reserved, decimals)}{' '}
                {primaryBalance.currency}
              </Text>
            </HStack>
          ) : null}

          {/* Quick Actions */}
          <HStack className="border-t border-[#F3F4F6] mt-4 pt-3.5 gap-1.5">
            {[
              {
                id: 'send',
                label: 'Send',
                icon: 'arrow-up-outline' as const,
                route: '/wallet/transfer',
              },
              {
                id: 'receive',
                label: 'Receive',
                icon: 'qr-code-outline' as const,
                route: '/wallet/receive',
              },
              {
                id: 'scan',
                label: 'Scan',
                icon: 'scan-outline' as const,
                route: '/wallet/scan',
              },
              {
                id: 'deposit',
                label: 'Deposit',
                icon: 'arrow-down-circle-outline' as const,
                route: '/wallet/deposit',
              },
              {
                id: 'withdraw',
                label: 'Withdraw',
                icon: 'arrow-up-circle-outline' as const,
                route: '/wallet/withdraw',
              },
            ].map((action) => (
              <Pressable
                key={action.id}
                onPress={() => router.push(action.route as never)}
                className="flex-1 items-center py-2.5 rounded-xl bg-[#F5F6F8] active:bg-[#F6EBFE]"
              >
                <Ionicons name={action.icon} size={20} color={colors.brand[700]} />
                <Text className="text-[11px] font-semibold text-[#111827] mt-1">
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </HStack>
        </Box>

        {/* Deposit Address Banner */}
        {primaryBalance?.depositAddress ? (
          <Pressable
            onPress={() => router.push('/wallet/deposit' as never)}
            className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-3.5 active:bg-[#F5F6F8]"
          >
            <HStack className="items-center justify-between">
              <Text className="text-[11px] font-semibold text-[#6B7280] uppercase">
                On-Chain Deposit Address ({primaryBalance.currency})
              </Text>
              <Ionicons
                name="chevron-forward"
                size={15}
                color={colors.text.muted}
              />
            </HStack>
            <Text
              selectable
              numberOfLines={1}
              className="text-[12px] font-mono text-[#111827] mt-1"
            >
              {primaryBalance.depositAddress}
            </Text>
          </Pressable>
        ) : null}

        {/* Transaction Activity Card */}
        <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden">
          <VStack className="px-4 pt-4 pb-3 border-b border-[#E5E7EB]">
            <Heading className="text-[16px] font-bold text-[#111827] mb-3">
              Recent Activity
            </Heading>

            <HStack className="gap-2">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'credit', label: 'Received' },
                  { id: 'debit', label: 'Sent' },
                ] as const
              ).map((tab) => {
                const active = directionFilter === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setDirectionFilter(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 ${
                      active ? 'bg-[#7214B8]' : 'bg-[#F5F6F8]'
                    }`}
                  >
                    <Text
                      className={`text-[12px] ${
                        active
                          ? 'text-[#FFFFFF] font-semibold'
                          : 'text-[#6B7280] font-medium'
                      }`}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </HStack>
          </VStack>

          {txQuery.isLoading ? (
            <Box className="py-10 items-center">
              <ActivityIndicator color={colors.brand[700]} />
            </Box>
          ) : transactions.length === 0 ? (
            <Box className="py-10 px-4 items-center">
              <Text className="text-[13px] text-[#6B7280] text-center">
                No transactions yet. Send a payment or share your receive QR to
                get started.
              </Text>
            </Box>
          ) : (
            transactions.map((tx, idx) => {
              const isCredit = tx.direction === 'credit';
              const isLast = idx === transactions.length - 1;
              return (
                <HStack
                  key={tx.id}
                  className={`px-4 py-3.5 items-center justify-between ${
                    isLast ? '' : 'border-b border-[#E5E7EB]'
                  }`}
                >
                  <HStack className="items-center gap-3 flex-1 mr-2">
                    <Box
                      className={`w-10 h-10 rounded-full items-center justify-center ${
                        isCredit ? 'bg-[#ECFDF5]' : 'bg-[#F5F6F8]'
                      }`}
                    >
                      <Ionicons
                        name={isCredit ? 'arrow-down' : 'arrow-up'}
                        size={18}
                        color={
                          isCredit
                            ? colors.status.success
                            : colors.text.primary
                        }
                      />
                    </Box>

                    <VStack className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-[14px] font-semibold text-[#111827]"
                      >
                        {tx.counterpartyLabel ?? TX_KIND_LABELS[tx.kind]}
                      </Text>
                      <Text
                        numberOfLines={1}
                        className="text-[12px] text-[#6B7280]"
                      >
                        {tx.memo ??
                          new Date(tx.createdAt).toLocaleDateString()}
                      </Text>
                    </VStack>
                  </HStack>

                  <VStack className="items-end">
                    <Text
                      className={`text-[14px] font-bold ${
                        isCredit ? 'text-[#10B981]' : 'text-[#111827]'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatMinor(tx.amount, decimals)} {tx.currency}
                    </Text>
                    <Text className="text-[11px] text-[#9CA3AF] capitalize">
                      {tx.status}
                    </Text>
                  </VStack>
                </HStack>
              );
            })
          )}
        </Box>
      </ScrollView>
    </Box>
  );
}

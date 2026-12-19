// app/wallet/index.tsx
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Flex, Icon } from '@ant-design/react-native';
import type { IconNames } from '@ant-design/react-native/lib/icon';
import { CurrencyBalance, Transaction } from '@project/platform-sdk';
import { platform } from '../../lib/api';
import { colors, spacing } from '../../lib/design';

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

const QUICK_ACTIONS: Array<{
  id: string;
  label: string;
  icon: IconNames;
  route: string;
}> = [
  { id: 'send', label: 'Send', icon: 'arrow-up', route: '/wallet/transfer' },
  { id: 'receive', label: 'Receive', icon: 'qrcode', route: '/wallet/receive' },
  { id: 'scan', label: 'Scan', icon: 'scan', route: '/wallet/scan' },
  {
    id: 'deposit',
    label: 'Deposit',
    icon: 'arrow-down',
    route: '/wallet/deposit',
  },
  {
    id: 'withdraw',
    label: 'Withdraw',
    icon: 'export',
    route: '/wallet/withdraw',
  },
];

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
    <View className="flex-1 bg-[#F5F6F8]">
      {/* Top 56px Navigation Bar */}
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
                router.canGoBack() ? router.back() : router.replace('/')
              }
              accessibilityLabel="Back"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Icon name="left" size={20} color={colors.text.primary} />
            </Pressable>
            <Text className="text-[20px] font-bold text-[#111827]">
              Wallet
            </Text>
          </Flex>

          <Pressable
            onPress={() => router.push('/wallet/scan' as never)}
            accessibilityLabel="Scan QR"
            className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
          >
            <Icon name="qrcode" size={22} color={colors.text.primary} />
          </Pressable>
        </Flex>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={walletQuery.isRefetching || txQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {/* Balance & Escrow Breakdown Card */}
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-4">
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
              <Flex align="baseline" className="gap-1.5 mt-1">
                <Text className="text-[30px] font-bold text-[#111827] tracking-[-0.5px]">
                  {primaryBalance
                    ? formatMinor(primaryBalance.available, decimals)
                    : '0.00'}
                </Text>
                <Text className="text-[14px] font-bold text-[#7214B8]">
                  {primaryBalance?.currency ?? 'USDC'}
                </Text>
              </Flex>
            )}

            {primaryBalance && primaryBalance.reserved !== '0' ? (
              <Flex
                justify="between"
                align="center"
                className="mt-2 bg-[#F6EBFE] px-3 py-1.5 rounded-xl"
              >
                <Text className="text-[12px] font-medium text-[#560591]">
                  Reserved in Escrow
                </Text>
                <Text className="text-[12px] font-bold text-[#7214B8]">
                  {formatMinor(primaryBalance.reserved, decimals)}{' '}
                  {primaryBalance.currency}
                </Text>
              </Flex>
            ) : null}

            {/* Quick Actions */}
            <Flex
              align="center"
              className="border-t border-[#F3F4F6] mt-4 pt-3.5 gap-1.5"
            >
              {QUICK_ACTIONS.map((action) => (
                <Pressable
                  key={action.id}
                  onPress={() => router.push(action.route as never)}
                  className="flex-1 items-center py-2.5 rounded-xl bg-[#F5F6F8] active:bg-[#F6EBFE]"
                >
                  <Icon
                    name={action.icon}
                    size={20}
                    color={colors.brand[700]}
                  />
                  <Text className="text-[11px] font-semibold text-[#111827] mt-1">
                    {action.label}
                  </Text>
                </Pressable>
              ))}
            </Flex>
          </View>

          {/* Deposit Address Banner */}
          {primaryBalance?.depositAddress ? (
            <Pressable
              onPress={() => router.push('/wallet/deposit' as never)}
              className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-3.5 active:bg-[#F5F6F8]"
            >
              <Flex justify="between" align="center">
                <Text className="text-[11px] font-semibold text-[#6B7280] uppercase">
                  On-Chain Deposit Address ({primaryBalance.currency})
                </Text>
                <Icon name="right" size={14} color={colors.text.muted} />
              </Flex>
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
          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden">
            <View className="px-4 pt-4 pb-3 border-b border-[#E5E7EB]">
              <Text className="text-[16px] font-bold text-[#111827] mb-3">
                Recent Activity
              </Text>

              <Flex align="center" className="gap-2">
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
              </Flex>
            </View>

            {txQuery.isLoading ? (
              <View className="py-10 items-center">
                <ActivityIndicator color={colors.brand[700]} />
              </View>
            ) : transactions.length === 0 ? (
              <View className="py-10 px-4 items-center">
                <Text className="text-[13px] text-[#6B7280] text-center">
                  No transactions yet. Send a payment or share your receive QR to
                  get started.
                </Text>
              </View>
            ) : (
              transactions.map((tx, idx) => {
                const isCredit = tx.direction === 'credit';
                const isLast = idx === transactions.length - 1;
                return (
                  <Flex
                    key={tx.id}
                    justify="between"
                    align="center"
                    className={`px-4 py-3.5 ${
                      isLast ? '' : 'border-b border-[#E5E7EB]'
                    }`}
                  >
                    <Flex align="center" className="gap-3 flex-1 mr-2">
                      <View
                        className={`w-10 h-10 rounded-full items-center justify-center ${
                          isCredit ? 'bg-[#ECFDF5]' : 'bg-[#F5F6F8]'
                        }`}
                      >
                        <Icon
                          name={isCredit ? 'arrow-down' : 'arrow-up'}
                          size={18}
                          color={
                            isCredit
                              ? colors.status.success
                              : colors.text.primary
                          }
                        />
                      </View>

                      <View className="flex-1">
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
                      </View>
                    </Flex>

                    <View className="items-end">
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
                    </View>
                  </Flex>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

import React, { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { CurrencyBalance, Transaction } from '@project/platform-sdk';
import {
  Card,
  Chip,
  ChipGroup,
  Empty,
  IconButton,
  ListRow,
  Spinner,
  TopNavigation,
} from '../../components/ui';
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

const QUICK_ACTIONS: Array<{
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
}> = [
  { id: 'send', label: 'Send', icon: 'arrow-up', route: '/wallet/transfer' },
  { id: 'receive', label: 'Receive', icon: 'qr-code-outline', route: '/wallet/receive' },
  { id: 'scan', label: 'Scan', icon: 'scan-outline', route: '/wallet/scan' },
  {
    id: 'deposit',
    label: 'Deposit',
    icon: 'arrow-down',
    route: '/wallet/deposit',
  },
  {
    id: 'withdraw',
    label: 'Withdraw',
    icon: 'open-outline',
    route: '/wallet/withdraw',
  },
];

export default function WalletScreen() {
  const router = useRouter();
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
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title="Wallet"
        bordered
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/')
        }
        rightSlot={
          <IconButton
            accessibilityLabel="Scan QR"
            onPress={() => router.push('/wallet/scan' as never)}
            icon={
              <Ionicons
                name="scan-outline"
                size={22}
                color={colors.text.primary}
              />
            }
          />
        }
      />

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
          <Card>
            <Text className="text-[12px] leading-[16px] font-medium text-text-secondary">
              Available Balance
            </Text>

            {walletQuery.isLoading ? (
              <View className="my-3 items-start">
                <Spinner size="sm" tone="brand" />
              </View>
            ) : (
              <View className="mt-1 flex-row items-baseline gap-1.5">
                <Text className="text-[30px] leading-[36px] font-bold tracking-[-0.5px] text-text-primary">
                  {primaryBalance
                    ? formatMinor(primaryBalance.available, decimals)
                    : '0.00'}
                </Text>
                <Text className="text-[14px] leading-[18px] font-bold text-brand-700">
                  {primaryBalance?.currency ?? 'USDC'}
                </Text>
              </View>
            )}

            {primaryBalance && primaryBalance.reserved !== '0' ? (
              <View className="mt-2.5 flex-row items-center justify-between rounded-lg bg-brand-50 px-3 py-2">
                <Text className="text-[12px] leading-[16px] font-medium text-brand-900">
                  Reserved in Escrow
                </Text>
                <Text className="text-[12px] leading-[16px] font-bold text-brand-700">
                  {formatMinor(primaryBalance.reserved, decimals)}{' '}
                  {primaryBalance.currency}
                </Text>
              </View>
            ) : null}

            {/* Pay-style 5-Column Quick Actions */}
            <View className="mt-4 flex-row items-center gap-1.5 border-t border-border-subtle pt-3.5">
              {QUICK_ACTIONS.map((action) => (
                <Pressable
                  key={action.id}
                  onPress={() => router.push(action.route as never)}
                  className="flex-1 items-center rounded-lg bg-surface-secondary py-2.5 active:bg-brand-50"
                >
                  <Ionicons
                    name={action.icon}
                    size={20}
                    color={colors.brand[700]}
                  />
                  <Text className="mt-1 text-[11px] leading-[14px] font-semibold text-text-primary">
                    {action.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Card>

          {/* Deposit Address Card */}
          {primaryBalance?.depositAddress ? (
            <Card
              onPress={() => router.push('/wallet/deposit' as never)}
              bodyClassName="p-3.5"
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-[11px] leading-[14px] font-semibold uppercase text-text-secondary">
                  On-Chain Deposit Address ({primaryBalance.currency})
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={15}
                  color={colors.text.muted}
                />
              </View>
              <Text
                selectable
                numberOfLines={1}
                className="mt-1 font-mono text-[12px] leading-[16px] text-text-primary"
              >
                {primaryBalance.depositAddress}
              </Text>
            </Card>
          ) : null}
          {/* Transaction Activity Card */}
          <Card bodyClassName="p-0">
            <View className="border-b border-border-hairline pt-4 pb-3">
              <Text className="mb-3 px-4 text-[16px] leading-[22px] font-bold text-text-primary">
                Recent Activity
              </Text>

              <ChipGroup layout="scroll">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'credit', label: 'Received' },
                    { id: 'debit', label: 'Sent' },
                  ] as const
                ).map((tab) => (
                  <Chip
                    key={tab.id}
                    label={tab.label}
                    selected={directionFilter === tab.id}
                    onPress={() => setDirectionFilter(tab.id)}
                  />
                ))}
              </ChipGroup>
            </View>

            {txQuery.isLoading ? (
              <View className="py-10 items-center">
                <Spinner size="md" tone="brand" />
              </View>
            ) : transactions.length === 0 ? (
              <Empty
                icon={
                  <Ionicons
                    name="wallet-outline"
                    size={26}
                    color={colors.brand[700]}
                  />
                }
                title="No transactions yet"
                description="Send a payment or share your receive QR to get started."
                className="py-8"
              />
            ) : (
              transactions.map((tx, idx) => {
                const isCredit = tx.direction === 'credit';
                return (
                  <ListRow
                    key={tx.id}
                    variant="compact"
                    title={tx.counterpartyLabel ?? TX_KIND_LABELS[tx.kind]}
                    subtitle={
                      tx.memo ?? new Date(tx.createdAt).toLocaleDateString()
                    }
                    showDivider={idx < transactions.length - 1}
                    leading={
                      <View
                        className={`h-10 w-10 items-center justify-center rounded-full ${
                          isCredit
                            ? 'bg-status-success/10'
                            : 'bg-surface-secondary'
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
                      </View>
                    }
                    trailing={
                      <View className="items-end">
                        <Text
                          className={`text-[14px] leading-[19px] font-bold ${
                            isCredit
                              ? 'text-status-success'
                              : 'text-text-primary'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {formatMinor(tx.amount, decimals)} {tx.currency}
                        </Text>
                        <Text className="text-[11px] leading-[14px] capitalize text-text-muted">
                          {tx.status}
                        </Text>
                      </View>
                    }
                  />
                );
              })
            )}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}

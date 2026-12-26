import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Share, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { DefaultSettlementAsset } from '@project/platform-sdk';
import {
  BoxButton,
  Card,
  Empty,
  ListRow,
  Spinner,
  ToastOverlay,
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

export default function DepositScreen() {
  const router = useRouter();
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const walletQuery = useQuery({
    queryKey: ['finance', 'wallet'],
    queryFn: () => platform.finance.getWallet(),
  });

  const primaryBalance = walletQuery.data?.balances[0];
  const depositAddress = primaryBalance?.depositAddress ?? null;
  const currency = primaryBalance?.currency ?? DefaultSettlementAsset.currency;
  const decimals = primaryBalance?.decimals ?? DefaultSettlementAsset.decimals;

  const depositStatusQuery = useQuery({
    queryKey: ['finance', 'depositStatus', depositAddress],
    queryFn: () => platform.finance.depositStatus(depositAddress!),
    enabled: Boolean(depositAddress),
    refetchInterval: 10_000,
  });

  const handleCopyAddress = async () => {
    if (!depositAddress) return;
    await Clipboard.setStringAsync(depositAddress);
    setToastMessage('Deposit address copied');
  };

  const handleShareAddress = async () => {
    if (!depositAddress) return;
    await Share.share({
      message: `${currency} Deposit Address: ${depositAddress}`,
    });
  };

  const handleRefresh = useCallback(() => {
    void walletQuery.refetch();
    if (depositAddress) {
      void depositStatusQuery.refetch();
    }
  }, [walletQuery, depositStatusQuery, depositAddress]);

  const pendingDeposits = depositStatusQuery.data?.pendingDeposits ?? [];

  return (
    <View className="flex-1 bg-surface-secondary">
      <TopNavigation
        variant="sub"
        title={`Deposit ${currency}`}
        bordered
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/wallet')
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 36 }}
        refreshControl={
          <RefreshControl
            refreshing={
              walletQuery.isRefetching || depositStatusQuery.isRefetching
            }
            onRefresh={handleRefresh}
            tintColor={colors.brand[700]}
          />
        }
      >
        <View className="w-full max-w-[680px] self-center p-4 gap-3">
          {walletQuery.isLoading ? (
            <View className="py-16 items-center">
              <Spinner size="lg" tone="brand" />
            </View>
          ) : !depositAddress ? (
            <Card>
              <Empty
                icon={
                  <Ionicons
                    name="time-outline"
                    size={28}
                    color={colors.brand[700]}
                  />
                }
                title="Provisioning Deposit Address"
                description={`Your on-chain ${currency} deposit address is still being assigned. Pull down to refresh in a few seconds.`}
                className="py-6"
              />
            </Card>
          ) : (
            <>
              {/* QR & Address Card */}
              <Card bodyClassName="p-5 items-center">
                <View className="mb-4 rounded-2xl border border-border-hairline bg-surface-primary p-4">
                  <QRCode
                    value={depositAddress}
                    size={190}
                    color={colors.text.primary}
                    backgroundColor={colors.surface.primary}
                  />
                </View>

                <Text className="text-[12px] leading-[16px] font-semibold uppercase tracking-wider text-text-secondary">
                  Your {currency} Deposit Address
                </Text>

                <View className="mt-2 w-full rounded-lg border border-border-hairline bg-surface-secondary px-3.5 py-2.5">
                  <Text
                    selectable
                    className="text-center font-mono text-[12px] leading-[16px] text-text-primary"
                  >
                    {depositAddress}
                  </Text>
                </View>

                <View className="mt-4 w-full flex-row items-center gap-2.5">
                  <BoxButton
                    label="Copy Address"
                    variant="primary"
                    size="md"
                    leftIcon={
                      <Ionicons
                        name="copy-outline"
                        size={16}
                        color={colors.text.inverse}
                      />
                    }
                    onPress={() => void handleCopyAddress()}
                    className="flex-1"
                  />

                  <BoxButton
                    label="Share"
                    variant="tinted"
                    size="md"
                    leftIcon={
                      <Ionicons
                        name="share-outline"
                        size={16}
                        color={colors.brand[700]}
                      />
                    }
                    onPress={() => void handleShareAddress()}
                    className="flex-1"
                  />
                </View>

                <Text className="mt-3 text-center text-[11px] leading-[16px] text-text-secondary">
                  Send only {currency} on the supported settlement network to
                  this address. Funds credit automatically after block
                  confirmation.
                </Text>
              </Card>
              {/* Inbound / Pending Deposits Card */}
              <Card bodyClassName="p-0">
                <View className="flex-row items-center justify-between border-b border-border-hairline px-4 py-3.5">
                  <Text className="text-[15px] leading-[20px] font-bold text-text-primary">
                    Inbound Deposits
                  </Text>
                  <Text className="text-[11px] leading-[14px] text-text-secondary">
                    Auto-refreshing
                  </Text>
                </View>

                {pendingDeposits.length === 0 ? (
                  <View className="py-8 px-4 items-center">
                    <Text className="text-[13px] leading-[18px] font-medium text-text-secondary">
                      No pending on-chain deposits detected
                    </Text>
                  </View>
                ) : (
                  pendingDeposits.map((dep, idx) => {
                    const isCredited = dep.status === 'credited';
                    return (
                      <ListRow
                        key={dep.id}
                        variant="compact"
                        title={`+${formatMinor(dep.amount, decimals)} ${currency}`}
                        subtitle={`Tx: ${dep.txHash} • Confirmations: ${dep.confirmations}/${dep.requiredConfirmations}`}
                        showDivider={idx < pendingDeposits.length - 1}
                        trailing={
                          <View
                            className={`rounded-full px-2.5 py-1 ${
                              isCredited
                                ? 'bg-status-success/10'
                                : 'bg-status-warning/10'
                            }`}
                          >
                            <Text
                              className={`text-[11px] leading-[14px] font-semibold capitalize ${
                                isCredited
                                  ? 'text-status-success'
                                  : 'text-status-warning'
                              }`}
                            >
                              {dep.status}
                            </Text>
                          </View>
                        }
                      />
                    );
                  })
                )}
              </Card>
            </>
          )}
        </View>
      </ScrollView>

      <ToastOverlay
        visible={Boolean(toastMessage)}
        message={toastMessage ?? ''}
        icon="success"
        onDismiss={() => setToastMessage(null)}
      />
    </View>
  );
}

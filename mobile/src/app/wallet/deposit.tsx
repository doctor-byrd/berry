import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { Button, Flex, Icon } from '@ant-design/react-native';
import { DefaultSettlementAsset } from '@project/platform-sdk';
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

export default function DepositScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState(false);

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
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
    <View className="flex-1 bg-[#F5F6F8]">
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
            Deposit {currency}
          </Text>
        </Flex>
      </View>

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
              <ActivityIndicator size="large" color={colors.brand[700]} />
            </View>
          ) : !depositAddress ? (
            <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-6 items-center">
              <Icon
                name="clock-circle"
                size={34}
                color={colors.brand[700]}
              />
              <Text className="text-[16px] font-bold text-[#111827] mt-2">
                Provisioning Deposit Address
              </Text>
              <Text className="text-[12px] text-[#6B7280] text-center mt-1">
                Your on-chain {currency} deposit address is still being
                assigned. Pull down to refresh in a few seconds.
              </Text>
            </View>
          ) : (
            <>
              {/* QR & Address Card */}
              <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] p-5 items-center">
                <View className="p-4 bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] mb-4">
                  <QRCode
                    value={depositAddress}
                    size={190}
                    color={colors.text.primary}
                    backgroundColor="#FFFFFF"
                  />
                </View>

                <Text className="text-[12px] font-semibold text-[#6B7280] uppercase tracking-wider">
                  Your {currency} Deposit Address
                </Text>

                <View className="w-full bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl px-3.5 py-2.5 mt-2">
                  <Text
                    selectable
                    className="text-[12px] font-mono text-[#111827] text-center"
                  >
                    {depositAddress}
                  </Text>
                </View>

                <Flex align="center" className="w-full gap-2.5 mt-4">
                  <View className="flex-1">
                    <Button
                      type="primary"
                      onPress={() => void handleCopyAddress()}
                      style={{
                        height: 46,
                        borderRadius: 12,
                        backgroundColor: colors.brand[700],
                        borderColor: colors.brand[700],
                      }}
                    >
                      <Text className="text-[14px] font-semibold text-[#FFFFFF]">
                        {copied ? 'Copied!' : 'Copy Address'}
                      </Text>
                    </Button>
                  </View>

                  <View className="flex-1">
                    <Button
                      onPress={() => void handleShareAddress()}
                      style={{
                        height: 46,
                        borderRadius: 12,
                        backgroundColor: colors.brand[50],
                        borderColor: colors.brand[50],
                      }}
                    >
                      <Text className="text-[14px] font-semibold text-[#560591]">
                        Share
                      </Text>
                    </Button>
                  </View>
                </Flex>

                <Text className="text-[11px] text-[#6B7280] text-center mt-3 leading-[16px]">
                  Send only {currency} on the supported settlement network to
                  this address. Funds credit automatically after block
                  confirmation.
                </Text>
              </View>

              {/* Inbound / Pending Deposits Card */}
              <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden">
                <Flex
                  justify="between"
                  align="center"
                  className="px-4 py-3.5 border-b border-[#E5E7EB]"
                >
                  <Text className="text-[15px] font-bold text-[#111827]">
                    Inbound Deposits
                  </Text>
                  <Text className="text-[11px] text-[#6B7280]">
                    Auto-refreshing
                  </Text>
                </Flex>

                {pendingDeposits.length === 0 ? (
                  <View className="py-8 px-4 items-center">
                    <Text className="text-[13px] font-medium text-[#6B7280]">
                      No pending on-chain deposits detected
                    </Text>
                  </View>
                ) : (
                  pendingDeposits.map((dep, idx) => {
                    const isLast = idx === pendingDeposits.length - 1;
                    const isCredited = dep.status === 'credited';
                    return (
                      <Flex
                        key={dep.id}
                        justify="between"
                        align="center"
                        className={`px-4 py-3.5 ${
                          isLast ? '' : 'border-b border-[#E5E7EB]'
                        }`}
                      >
                        <View className="flex-1 mr-3">
                          <Text className="text-[14px] font-bold text-[#111827]">
                            +{formatMinor(dep.amount, decimals)} {currency}
                          </Text>
                          <Text
                            numberOfLines={1}
                            className="text-[11px] font-mono text-[#6B7280] mt-0.5"
                          >
                            Tx: {dep.txHash}
                          </Text>
                          <Text className="text-[11px] text-[#6B7280] mt-0.5">
                            Confirmations: {dep.confirmations}/
                            {dep.requiredConfirmations}
                          </Text>
                        </View>

                        <View
                          className={`px-2.5 py-1 rounded-full ${
                            isCredited ? 'bg-[#ECFDF5]' : 'bg-[#FFFBEB]'
                          }`}
                        >
                          <Text
                            className={`text-[11px] font-semibold capitalize ${
                              isCredited ? 'text-[#10B981]' : 'text-[#F59E0B]'
                            }`}
                          >
                            {dep.status}
                          </Text>
                        </View>
                      </Flex>
                    );
                  })
                )}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

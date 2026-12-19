import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Flex, Icon } from '@ant-design/react-native';
import { FeatureProvisionState } from '@project/platform-sdk';
import { useAuth } from '../components/auth/AuthContext';
import { colors, platform_name } from '../lib/design';

const FEATURE_LABELS: Array<{
  key: 'finance' | 'commerce' | 'social' | 'communications';
  label: string;
}> = [
  { key: 'communications', label: 'Messaging & Calls' },
  { key: 'finance', label: 'Digital Wallet' },
  { key: 'commerce', label: 'Marketplace' },
  { key: 'social', label: 'Social Feed' },
];

function StatusPill({ state }: { state: FeatureProvisionState }) {
  if (state === 'ready') {
    return (
      <Flex
        align="center"
        className="gap-1 bg-[#ECFDF5] px-2.5 py-1 rounded-full"
      >
        <Icon name="check-circle" size={13} color={colors.status.success} />
        <Text className="text-[11px] font-bold text-[#10B981]">Ready</Text>
      </Flex>
    );
  }
  if (state === 'failed') {
    return (
      <Flex
        align="center"
        className="gap-1 bg-[#FEF2F2] px-2.5 py-1 rounded-full"
      >
        <Icon name="reload" size={13} color={colors.status.danger} />
        <Text className="text-[11px] font-bold text-[#EF4444]">Retrying</Text>
      </Flex>
    );
  }
  return (
    <Flex
      align="center"
      className="gap-1.5 bg-[#F6EBFE] px-2.5 py-1 rounded-full"
    >
      <ActivityIndicator size="small" color={colors.brand[700]} />
      <Text className="text-[11px] font-semibold text-[#7214B8]">
        Setting up
      </Text>
    </Flex>
  );
}

export default function ProvisioningScreen() {
  const { user, provisioning, refreshProvisioning, signOut } = useAuth();

  return (
    <SafeAreaView className="flex-1 bg-[#F5F6F8]">
      <View className="flex-1 w-full max-w-[480px] self-center justify-between px-4 py-8">
        <View className="mt-4">
          <Text className="text-[22px] font-bold text-[#111827] tracking-[-0.4px]">
            Setting up your {platform_name}
          </Text>
          <Text className="text-[14px] text-[#6B7280] mt-1.5 leading-[20px]">
            {user?.email
              ? `Preparing services for ${user.email}. This usually takes a few seconds.`
              : 'Preparing your account across all platform services.'}
          </Text>

          <View className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] mt-6 overflow-hidden">
            {FEATURE_LABELS.map((item, idx) => {
              const state: FeatureProvisionState =
                provisioning?.features[item.key] ?? 'pending';
              const isLast = idx === FEATURE_LABELS.length - 1;
              return (
                <Flex
                  key={item.key}
                  justify="between"
                  align="center"
                  className={`px-4 py-3.5 ${
                    isLast ? '' : 'border-b border-[#E5E7EB]'
                  }`}
                >
                  <Text className="text-[15px] font-semibold text-[#111827]">
                    {item.label}
                  </Text>
                  <StatusPill state={state} />
                </Flex>
              );
            })}
          </View>
        </View>

        <View className="gap-3">
          <Button
            onPress={() => void refreshProvisioning()}
            style={{
              height: 48,
              borderRadius: 12,
              backgroundColor: colors.brand[50],
              borderColor: colors.brand[50],
            }}
          >
            <Text className="text-[15px] font-semibold text-[#560591]">
              Check Status Now
            </Text>
          </Button>

          <Button
            onPress={() => void signOut()}
            style={{
              height: 44,
              borderRadius: 12,
              backgroundColor: colors.surface.primary,
              borderColor: colors.border.hairline,
            }}
          >
            <Text className="text-[14px] font-medium text-[#111827]">
              Sign Out
            </Text>
          </Button>
        </View>
      </View>
    </SafeAreaView>
  );
}

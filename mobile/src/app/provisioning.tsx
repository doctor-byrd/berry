import React from 'react';
import { ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FeatureProvisionState } from '@project/platform-sdk';
import { Box } from '../components/ui/box';
import { VStack } from '../components/ui/vstack';
import { HStack } from '../components/ui/hstack';
import { Heading } from '../components/ui/heading';
import { Text } from '../components/ui/text';
import { Button, ButtonText } from '../components/ui/button';
import { useAuth } from '../components/auth/AuthContext';
import { colors, platform_name, tw } from '../lib/design';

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
      <Box className="bg-[#ECFDF5] px-2.5 py-1 rounded-full">
        <Text className="text-[11px] font-bold text-[#10B981]">Ready</Text>
      </Box>
    );
  }
  if (state === 'failed') {
    return (
      <Box className="bg-[#FEF2F2] px-2.5 py-1 rounded-full">
        <Text className="text-[11px] font-bold text-[#EF4444]">Retrying</Text>
      </Box>
    );
  }
  return (
    <HStack className="items-center gap-1.5 bg-[#F6EBFE] px-2.5 py-1 rounded-full">
      <ActivityIndicator size="small" color={colors.brand[700]} />
      <Text className="text-[11px] font-semibold text-[#7214B8]">Setting up</Text>
    </HStack>
  );
}

export default function ProvisioningScreen() {
  const { user, provisioning, refreshProvisioning, signOut } = useAuth();

  return (
    <SafeAreaView className="flex-1 bg-[#F5F6F8]">
      <VStack className="flex-1 justify-between px-4 py-8">
        <VStack className="mt-4">
          <Heading className="text-[22px] font-bold text-[#111827]">
            Setting up your {platform_name}
          </Heading>
          <Text className="text-[14px] text-[#6B7280] mt-1.5">
            {user?.email
              ? `Preparing services for ${user.email}. This usually takes a few seconds.`
              : 'Preparing your account across all platform services.'}
          </Text>

          <Box className="bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] mt-6 overflow-hidden">
            {FEATURE_LABELS.map((item, idx) => {
              const state: FeatureProvisionState =
                provisioning?.features[item.key] ?? 'pending';
              const isLast = idx === FEATURE_LABELS.length - 1;
              return (
                <HStack
                  key={item.key}
                  className={`px-4 py-3.5 items-center justify-between ${
                    isLast ? '' : 'border-b border-[#E5E7EB]'
                  }`}
                >
                  <Text className="text-[15px] font-semibold text-[#111827]">
                    {item.label}
                  </Text>
                  <StatusPill state={state} />
                </HStack>
              );
            })}
          </Box>
        </VStack>

        <VStack className="gap-3">
          <Button
            onPress={() => void refreshProvisioning()}
            className={tw.button.secondary}
          >
            <ButtonText className={tw.button.secondaryText}>
              Check Status Now
            </ButtonText>
          </Button>

          <Button onPress={() => void signOut()} className={tw.button.ghost}>
            <ButtonText className={tw.button.ghostText}>Sign Out</ButtonText>
          </Button>
        </VStack>
      </VStack>
    </SafeAreaView>
  );
}

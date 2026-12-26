import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FeatureProvisionState } from '@project/platform-sdk';
import { useAuth } from '../components/auth/AuthContext';
import {
  BoxButton,
  Card,
  ListRow,
  ProgressIndicator,
  Spinner,
  TextButton,
} from '../components/ui';
import { colors, platform_name } from '../lib/design';

const FEATURE_LABELS: Array<{
  key: 'finance' | 'commerce' | 'social' | 'communications';
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  {
    key: 'communications',
    label: 'Messaging & Calls',
    icon: 'chatbubbles-outline',
  },
  { key: 'finance', label: 'Digital Wallet', icon: 'wallet-outline' },
  { key: 'commerce', label: 'Marketplace', icon: 'bag-handle-outline' },
  { key: 'social', label: 'Social Feed', icon: 'compass-outline' },
];

function StatusPill({ state }: { state: FeatureProvisionState }) {
  if (state === 'ready') {
    return (
      <View className="flex-row items-center gap-1 rounded-full bg-status-success/10 px-2.5 py-1">
        <Ionicons
          name="checkmark-circle"
          size={14}
          color={colors.status.success}
        />
        <Text className="text-[11px] leading-[14px] font-bold text-status-success">
          Ready
        </Text>
      </View>
    );
  }

  if (state === 'failed') {
    return (
      <View className="flex-row items-center gap-1 rounded-full bg-status-danger/10 px-2.5 py-1">
        <Ionicons
          name="refresh-circle"
          size={14}
          color={colors.status.danger}
        />
        <Text className="text-[11px] leading-[14px] font-bold text-status-danger">
          Retrying
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-row items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1">
      <Spinner size="sm" tone="brand" />
      <Text className="text-[11px] leading-[14px] font-semibold text-brand-700">
        Setting up
      </Text>
    </View>
  );
}

export default function ProvisioningScreen() {
  const { user, provisioning, refreshProvisioning, signOut } = useAuth();

  const readyCount = useMemo(
    () =>
      FEATURE_LABELS.filter(
        (item) => provisioning?.features[item.key] === 'ready',
      ).length,
    [provisioning],
  );

  const progressPct = Math.round((readyCount / FEATURE_LABELS.length) * 100);

  return (
    <SafeAreaView className="flex-1 bg-surface-secondary">
      <View className="flex-1 w-full max-w-[480px] self-center justify-between px-4 py-8">
        <View className="mt-4">
          <Text className="text-[22px] leading-[28px] font-bold tracking-[-0.4px] text-text-primary">
            Setting up your {platform_name}
          </Text>
          <Text className="mt-1.5 text-[14px] leading-[20px] text-text-secondary">
            {user?.email
              ? `Preparing services for ${user.email}. This usually takes a few seconds.`
              : 'Preparing your account across all platform services.'}
          </Text>

          {/* Determinate Overall Progress Bar */}
          <View className="mt-5 gap-1.5">
            <View className="flex-row items-center justify-between">
              <Text className="text-[12px] leading-[16px] font-semibold text-text-secondary">
                Account Setup Progress
              </Text>
              <Text className="text-[12px] leading-[16px] font-bold text-brand-700">
                {readyCount} of {FEATURE_LABELS.length} ready
              </Text>
            </View>
            <ProgressIndicator
              variant="linear"
              progress={progressPct}
            />
          </View>

          <Card className="mt-5" bodyClassName="p-0">
            {FEATURE_LABELS.map((item, idx) => {
              const state: FeatureProvisionState =
                provisioning?.features[item.key] ?? 'pending';
              const isLast = idx === FEATURE_LABELS.length - 1;

              return (
                <ListRow
                  key={item.key}
                  variant="compact"
                  title={item.label}
                  leading={
                    <View className="h-9 w-9 items-center justify-center rounded-squircle bg-brand-50">
                      <Ionicons
                        name={item.icon}
                        size={18}
                        color={colors.brand[700]}
                      />
                    </View>
                  }
                  trailing={<StatusPill state={state} />}
                  showDivider={!isLast}
                />
              );
            })}
          </Card>
        </View>

        <View className="gap-2.5">
          <BoxButton
            label="Check Status Now"
            variant="tinted"
            size="lg"
            fullWidth
            onPress={() => void refreshProvisioning()}
          />

          <TextButton
            label="Sign Out"
            variant="neutral"
            onPress={() => void signOut()}
            className="self-center"
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

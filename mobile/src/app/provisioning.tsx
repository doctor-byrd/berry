import React from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FeatureProvisionState } from '@project/platform-sdk';
import { useAuth } from '../components/auth/AuthContext';
import { BoxButton, Card, ListRow, Spinner } from '../components/ui';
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

          <Card className="mt-6" bodyClassName="p-0">
            {FEATURE_LABELS.map((item, idx) => {
              const state: FeatureProvisionState =
                provisioning?.features[item.key] ?? 'pending';
              const isLast = idx === FEATURE_LABELS.length - 1;

              return (
                <ListRow
                  key={item.key}
                  variant="compact"
                  title={item.label}
                  trailing={<StatusPill state={state} />}
                  showDivider={!isLast}
                />
              );
            })}
          </Card>
        </View>

        <View className="gap-3">
          <BoxButton
            label="Check Status Now"
            variant="tinted"
            size="lg"
            fullWidth
            onPress={() => void refreshProvisioning()}
          />

          <BoxButton
            label="Sign Out"
            variant="outline"
            size="md"
            fullWidth
            onPress={() => void signOut()}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

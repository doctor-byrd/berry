import React from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../components/auth/AuthContext';
import { BoxButton } from '../components/ui';
import { colors, platform_name } from '../lib/design';

export default function LoginScreen() {
  const { signIn, isSigningIn, authError } = useAuth();

  return (
    <SafeAreaView className="flex-1 bg-surface-primary">
      <View className="flex-1 w-full max-w-[440px] self-center justify-between px-4 py-8">
        <View />

        <View className="items-center">
          <View className="mb-5 h-20 w-20 items-center justify-center rounded-2xl border border-brand-100 bg-brand-50">
            <Text className="text-[32px] font-bold text-brand-700">
              {platform_name.charAt(0)}
            </Text>
          </View>

          <Text className="text-center text-[22px] leading-[28px] font-bold tracking-[-0.4px] text-text-primary">
            Welcome to {platform_name}
          </Text>
          <Text className="mt-2 px-4 text-center text-[15px] leading-[21px] text-text-secondary">
            Messages, instant wallet payments, marketplace shopping, and Mini
            Apps in one place.
          </Text>
        </View>

        <View className="gap-3">
          {authError ? (
            <View className="flex-row items-center justify-center gap-2 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3.5 py-3">
              <Ionicons
                name="alert-circle"
                size={18}
                color={colors.status.danger}
              />
              <Text className="flex-1 text-center text-[13px] leading-[18px] font-medium text-status-danger">
                {authError}
              </Text>
            </View>
          ) : null}

          <BoxButton
            label={
              isSigningIn
                ? 'Connecting...'
                : `Continue with ${platform_name} ID`
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={isSigningIn}
            disabled={isSigningIn}
            onPress={() => void signIn()}
          />

          <BoxButton
            label="Create an Account"
            variant="tinted"
            size="lg"
            fullWidth
            disabled={isSigningIn}
            onPress={() => void signIn({ screenHint: 'signup' })}
          />

          <View className="mt-2 flex-row items-center justify-center gap-1.5">
            <Ionicons
              name="lock-closed-outline"
              size={13}
              color={colors.text.muted}
            />
            <Text className="text-center text-[11px] leading-[14px] font-medium text-text-muted">
              Secured with OIDC PKCE & encrypted device storage
            </Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

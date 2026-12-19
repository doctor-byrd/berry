import React from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Flex, Icon } from '@ant-design/react-native';
import { useAuth } from '../components/auth/AuthContext';
import { colors, platform_name } from '../lib/design';

export default function LoginScreen() {
  const { signIn, isSigningIn, authError } = useAuth();

  return (
    <SafeAreaView className="flex-1 bg-[#FFFFFF]">
      <View className="flex-1 w-full max-w-[440px] self-center justify-between px-4 py-8">
        <View />

        <View className="items-center">
          <View className="w-20 h-20 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-5 border border-[#D49EFC]">
            <Text className="text-[32px] font-bold text-[#7214B8]">
              {platform_name.charAt(0)}
            </Text>
          </View>

          <Text className="text-[24px] font-bold text-[#111827] text-center tracking-[-0.4px]">
            Welcome to {platform_name}
          </Text>
          <Text className="text-[15px] text-[#6B7280] text-center mt-2 px-4 leading-[21px]">
            Messages, instant wallet payments, marketplace shopping, and Mini
            Apps in one place.
          </Text>
        </View>

        <View className="gap-3">
          {authError ? (
            <Flex
              align="center"
              justify="center"
              className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-3 gap-2"
            >
              <Icon
                name="exclamation-circle"
                size={16}
                color={colors.status.danger}
              />
              <Text className="text-[13px] text-[#EF4444] font-medium flex-1 text-center">
                {authError}
              </Text>
            </Flex>
          ) : null}

          <Button
            type="primary"
            disabled={isSigningIn}
            loading={isSigningIn}
            onPress={() => void signIn()}
            style={{
              height: 48,
              borderRadius: 12,
              backgroundColor: colors.brand[700],
              borderColor: colors.brand[700],
            }}
          >
            <Text className="text-[15px] font-semibold text-[#FFFFFF]">
              {isSigningIn
                ? 'Connecting...'
                : `Continue with ${platform_name} ID`}
            </Text>
          </Button>

          <Button
            disabled={isSigningIn}
            onPress={() => void signIn({ screenHint: 'signup' })}
            style={{
              height: 48,
              borderRadius: 12,
              backgroundColor: colors.brand[50],
              borderColor: colors.brand[50],
            }}
          >
            <Text className="text-[15px] font-semibold text-[#560591]">
              Create an Account
            </Text>
          </Button>

          <Flex align="center" justify="center" className="gap-1 mt-2">
            <Icon name="lock" size={12} color={colors.text.muted} />
            <Text className="text-[11px] text-[#9CA3AF] text-center">
              Secured with OIDC PKCE & encrypted device storage
            </Text>
          </Flex>
        </View>
      </View>
    </SafeAreaView>
  );
}

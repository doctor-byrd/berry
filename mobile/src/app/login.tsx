import React from 'react';
import { ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Box } from '../components/ui/box';
import { VStack } from '../components/ui/vstack';
import { Heading } from '../components/ui/heading';
import { Text } from '../components/ui/text';
import { Button, ButtonText } from '../components/ui/button';
import { useAuth } from '../components/auth/AuthContext';
import { colors, platform_name, tw } from '../lib/design';

export default function LoginScreen() {
  const { signIn, isSigningIn, authError } = useAuth();

  return (
    <SafeAreaView className="flex-1 bg-[#FFFFFF]">
      <VStack className="flex-1 justify-between px-4 py-8">
        <Box />

        <VStack className="items-center">
          <Box className="w-20 h-20 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-5 border border-[#D49EFC]">
            <Text className="text-[32px] font-bold text-[#7214B8]">
              {platform_name.charAt(0)}
            </Text>
          </Box>

          <Heading className="text-[24px] font-bold text-[#111827] text-center">
            Welcome to {platform_name}
          </Heading>
          <Text className="text-[15px] text-[#6B7280] text-center mt-2 px-4 leading-[21px]">
            Messages, instant wallet payments, marketplace shopping, and Mini
            Apps in one place.
          </Text>
        </VStack>

        <VStack className="gap-3">
          {authError ? (
            <Box className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3.5">
              <Text className="text-[13px] text-[#EF4444] font-medium text-center">
                {authError}
              </Text>
            </Box>
          ) : null}

          <Button
            onPress={() => void signIn()}
            isDisabled={isSigningIn}
            className={tw.button.primary}
          >
            {isSigningIn ? (
              <ActivityIndicator color={colors.text.inverse} />
            ) : (
              <ButtonText className={tw.button.primaryText}>
                Continue with {platform_name} ID
              </ButtonText>
            )}
          </Button>

          <Button
            onPress={() => void signIn({ screenHint: 'signup' })}
            isDisabled={isSigningIn}
            className={tw.button.secondary}
          >
            <ButtonText className={tw.button.secondaryText}>
              Create an Account
            </ButtonText>
          </Button>

          <Text className="text-[11px] text-[#9CA3AF] text-center mt-2">
            Secured with OIDC PKCE & encrypted device storage
          </Text>
        </VStack>
      </VStack>
    </SafeAreaView>
  );
}

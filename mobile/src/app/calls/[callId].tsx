import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Button, ButtonText } from '../../components/ui/button';
import { platform } from '../../lib/api';
import { colors, tw } from '../../lib/design';

export default function WebCallFallbackScreen() {
  const { callId } = useLocalSearchParams<{ callId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleLeave = async () => {
    if (callId) {
      try {
        await platform.comm.endCall(callId);
      } catch {
        // Best-effort cleanup
      }
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/chats');
    }
  };

  return (
    <Box
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      className="flex-1 bg-[#111827] items-center justify-center px-6"
    >
      <VStack className="w-full max-w-sm items-center" space="md">
        <Box className="w-16 h-16 rounded-full bg-[#7214B8]/20 items-center justify-center">
          <Ionicons name="videocam-outline" size={30} color="#D49EFC" />
        </Box>
        <Heading className="text-[20px] font-bold text-[#FFFFFF] text-center">
          Mobile Device Required
        </Heading>
        <Text className="text-[13px] text-[#9CA3AF] text-center leading-[19px]">
          Encrypted WebRTC voice and video calls run natively on iOS and
          Android devices.
        </Text>
        <Button
          onPress={() => void handleLeave()}
          className={`${tw.button.primary} w-full mt-2`}
        >
          <ButtonText className={tw.button.primaryText}>Return to Chat</ButtonText>
        </Button>
      </VStack>
    </Box>
  );
}

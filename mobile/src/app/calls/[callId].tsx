import React from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BoxButton } from '../../components/ui';
import { platform } from '../../lib/api';
import { colors } from '../../lib/design';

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
    <View
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      className="flex-1 items-center justify-center bg-text-primary px-6"
    >
      <View className="w-full max-w-[384px] items-center gap-3">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-brand-700/20">
          <Ionicons
            name="videocam-outline"
            size={30}
            color={colors.brand[100]}
          />
        </View>

        <Text className="text-center text-[20px] leading-[26px] font-bold text-text-inverse">
          Mobile Device Required
        </Text>

        <Text className="text-center text-[13px] leading-[19px] text-text-muted">
          Encrypted WebRTC voice and video calls run natively on iOS and
          Android devices.
        </Text>

        <View className="mt-2 w-full">
          <BoxButton
            label="Return to Chat"
            variant="primary"
            size="lg"
            fullWidth
            onPress={() => void handleLeave()}
          />
        </View>
      </View>
    </View>
  );
}

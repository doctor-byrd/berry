import React from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon } from '@ant-design/react-native';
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
      className="flex-1 bg-[#111827] items-center justify-center px-6"
    >
      <View className="w-full max-w-[384px] items-center gap-3">
        <View className="w-16 h-16 rounded-full bg-[#7214B8]/20 items-center justify-center">
          <Icon name="video-camera" size={30} color={colors.brand[100]} />
        </View>
        <Text className="text-[20px] font-bold text-[#FFFFFF] text-center">
          Mobile Device Required
        </Text>
        <Text className="text-[13px] text-[#9CA3AF] text-center leading-[19px]">
          Encrypted WebRTC voice and video calls run natively on iOS and
          Android devices.
        </Text>
        <View className="w-full mt-2">
          <Button
            type="primary"
            onPress={() => void handleLeave()}
            style={{
              height: 48,
              borderRadius: 12,
              backgroundColor: colors.brand[700],
              borderColor: colors.brand[700],
            }}
          >
            <Text className="text-[15px] font-semibold text-[#FFFFFF]">
              Return to Chat
            </Text>
          </Button>
        </View>
      </View>
    </View>
  );
}

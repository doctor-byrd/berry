// app/calls/[callId].native.tsx
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Flex, Icon } from '@ant-design/react-native';
import {
  LiveKitRoom,
  registerGlobals,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useTracks,
  VideoTrack,
} from '@livekit/react-native';
import { Track } from 'livekit-client';
import { CallKind } from '@project/platform-sdk';
import { platform } from '../../lib/api';
import { colors } from '../../lib/design';

// Required once by @livekit/react-native to polyfill WebRTC globals
registerGlobals();

function formatCallDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

interface ActiveCallStageProps {
  callId: string;
  initialKind: CallKind;
  onLeave: () => void;
}

function ActiveCallStage({
  callId,
  initialKind,
  onLeave,
}: ActiveCallStageProps) {
  const room = useRoomContext();
  const participants = useParticipants();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } =
    useLocalParticipant();

  const videoTracks = useTracks([Track.Source.Camera]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isEnding, setIsEnding] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleMic = useCallback(async () => {
    await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
  }, [localParticipant, isMicrophoneEnabled]);

  const toggleCamera = useCallback(async () => {
    await localParticipant.setCameraEnabled(!isCameraEnabled);
  }, [localParticipant, isCameraEnabled]);

  const handleEndCall = useCallback(async () => {
    if (isEnding) return;
    setIsEnding(true);
    try {
      await room.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    try {
      await platform.comm.endCall(callId);
    } catch {
      // Call may already be ended by peer
    }
    onLeave();
  }, [isEnding, room, callId, onLeave]);

  const remoteParticipants = participants.filter(
    (p) => p.identity !== localParticipant.identity,
  );
  const primaryRemote = remoteParticipants[0];
  const remoteVideoTrack = videoTracks.find(
    (t) => t.participant.identity !== localParticipant.identity,
  );
  const localVideoTrack = videoTracks.find(
    (t) => t.participant.identity === localParticipant.identity,
  );

  return (
    <SafeAreaView className="flex-1 bg-[#111827]">
      {/* Top Status Bar */}
      <Flex justify="between" align="center" className="px-4 py-3">
        <View>
          <Text className="text-[18px] font-bold text-[#FFFFFF]">
            {primaryRemote?.name ||
              primaryRemote?.identity ||
              (initialKind === 'video' ? 'Video Call' : 'Voice Call')}
          </Text>
          <Text className="text-[12px] text-[#9CA3AF] mt-0.5">
            {remoteParticipants.length > 0
              ? `Connected • ${formatCallDuration(elapsedSeconds)}`
              : 'Waiting for participant to join...'}
          </Text>
        </View>

        <View className="bg-[#FFFFFF]/10 px-3 py-1 rounded-full">
          <Text className="text-[11px] font-semibold text-[#FFFFFF]">
            {participants.length} in call
          </Text>
        </View>
      </Flex>

      {/* Main Media Stage */}
      <View className="flex-1 mx-4 my-2 rounded-3xl bg-[#1F2937] overflow-hidden items-center justify-center relative">
        {remoteVideoTrack ? (
          <VideoTrack
            trackRef={remoteVideoTrack}
            style={{ width: '100%', height: '100%' }}
          />
        ) : (
          <View className="items-center px-6 gap-3">
            <View className="w-24 h-24 rounded-full bg-[#7214B8] items-center justify-center">
              <Icon
                name={initialKind === 'video' ? 'video-camera' : 'user'}
                size={42}
                color={colors.text.inverse}
              />
            </View>
            <Text className="text-[16px] font-semibold text-[#FFFFFF] text-center">
              {primaryRemote?.name || 'Ringing...'}
            </Text>
            <Text className="text-[13px] text-[#9CA3AF] text-center">
              {remoteParticipants.length > 0
                ? 'Audio connected'
                : 'Encrypted real-time call'}
            </Text>
          </View>
        )}

        {/* Picture-in-Picture Local Camera Preview */}
        {localVideoTrack && isCameraEnabled ? (
          <View className="absolute top-4 right-4 w-28 h-40 rounded-2xl overflow-hidden border-2 border-[#FFFFFF]/30 bg-[#111827]">
            <VideoTrack
              trackRef={localVideoTrack}
              style={{ width: '100%', height: '100%' }}
              mirror={true}
            />
          </View>
        ) : null}
      </View>

      {/* Bottom Call Controls */}
      <Flex justify="around" align="center" className="px-6 py-6">
        <Pressable
          onPress={() => void toggleMic()}
          accessibilityLabel={
            isMicrophoneEnabled ? 'Mute microphone' : 'Unmute microphone'
          }
          className={`w-14 h-14 rounded-full items-center justify-center ${
            isMicrophoneEnabled ? 'bg-[#FFFFFF]/15' : 'bg-[#FFFFFF]'
          }`}
        >
          <Icon
            name={isMicrophoneEnabled ? 'audio' : 'audio-muted'}
            size={24}
            color={
              isMicrophoneEnabled ? colors.text.inverse : colors.text.primary
            }
          />
        </Pressable>

        <Pressable
          onPress={() => void toggleCamera()}
          accessibilityLabel={
            isCameraEnabled ? 'Turn camera off' : 'Turn camera on'
          }
          className={`w-14 h-14 rounded-full items-center justify-center ${
            isCameraEnabled ? 'bg-[#FFFFFF]/15' : 'bg-[#FFFFFF]'
          }`}
        >
          <Icon
            name="video-camera"
            size={24}
            color={isCameraEnabled ? colors.text.inverse : colors.text.muted}
          />
        </Pressable>

        <Pressable
          onPress={() => void handleEndCall()}
          disabled={isEnding}
          accessibilityLabel="End call"
          className="w-16 h-16 rounded-full bg-[#EF4444] items-center justify-center active:opacity-80"
        >
          <Icon name="phone" size={28} color={colors.text.inverse} />
        </Pressable>
      </Flex>
    </SafeAreaView>
  );
}

export default function CallScreen() {
  const params = useLocalSearchParams<{
    callId: string;
    serverUrl?: string;
    token?: string;
    kind?: CallKind;
  }>();
  const router = useRouter();

  const [serverUrl, setServerUrl] = useState<string | null>(
    params.serverUrl ?? null,
  );
  const [token, setToken] = useState<string | null>(params.token ?? null);
  const [kind, setKind] = useState<CallKind>(params.kind ?? 'audio');
  const [error, setError] = useState<string | null>(null);

  const handleExit = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/chats');
    }
  }, [router]);

  // If navigated via notification/deep-link without token params, join via BFF
  useEffect(() => {
    if (serverUrl && token) return;
    if (!params.callId) {
      setError('Missing call identifier.');
      return;
    }

    let active = true;
    async function joinExistingCall() {
      try {
        const res = await platform.comm.joinCall(params.callId);
        if (!active) return;
        setServerUrl(res.serverUrl);
        setToken(res.token);
        setKind(res.session.kind);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Unable to join call.',
        );
      }
    }

    void joinExistingCall();
    return () => {
      active = false;
    };
  }, [params.callId, serverUrl, token]);

  if (error) {
    return (
      <SafeAreaView className="flex-1 bg-[#111827] items-center justify-center px-6">
        <View className="items-center w-full max-w-[384px] gap-3">
          <Icon
            name="exclamation-circle"
            size={42}
            color={colors.status.danger}
          />
          <Text className="text-[18px] font-bold text-[#FFFFFF] text-center">
            Call Unavailable
          </Text>
          <Text className="text-[13px] text-[#9CA3AF] text-center">
            {error}
          </Text>
          <View className="w-full mt-1">
            <Button
              type="primary"
              onPress={handleExit}
              style={{
                height: 48,
                borderRadius: 12,
                backgroundColor: colors.brand[700],
                borderColor: colors.brand[700],
              }}
            >
              <Text className="text-[15px] font-semibold text-[#FFFFFF]">
                Back to Chats
              </Text>
            </Button>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!serverUrl || !token || !params.callId) {
    return (
      <SafeAreaView className="flex-1 bg-[#111827] items-center justify-center">
        <ActivityIndicator size="large" color={colors.brand[300]} />
        <Text className="text-[14px] text-[#9CA3AF] mt-3">
          Connecting call...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      connect={true}
      audio={true}
      video={kind === 'video'}
      onDisconnected={handleExit}
    >
      <ActiveCallStage
        callId={params.callId}
        initialKind={kind}
        onLeave={handleExit}
      />
    </LiveKitRoom>
  );
}


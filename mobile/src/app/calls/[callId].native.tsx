import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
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
import { BoxButton, Profile, Spinner } from '../../components/ui';
import { platform } from '../../lib/api';
import { colors, elevation } from '../../lib/design';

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
  const remoteDisplayName =
    primaryRemote?.name ||
    primaryRemote?.identity ||
    (initialKind === 'video' ? 'Video Call' : 'Voice Call');

  const remoteVideoTrack = videoTracks.find(
    (t) => t.participant.identity !== localParticipant.identity,
  );
  const localVideoTrack = videoTracks.find(
    (t) => t.participant.identity === localParticipant.identity,
  );

  return (
    <SafeAreaView className="flex-1 bg-text-primary">
      {/* Top Status Bar */}
      <View className="flex-row items-center justify-between px-4 py-3">
        <View className="flex-1 mr-3">
          <Text
            numberOfLines={1}
            className="text-[18px] leading-[24px] font-bold text-text-inverse"
          >
            {remoteDisplayName}
          </Text>
          <View className="mt-0.5 flex-row items-center gap-1.5">
            <View
              className={`h-2 w-2 rounded-full ${
                remoteParticipants.length > 0
                  ? 'bg-status-success'
                  : 'bg-status-warning'
              }`}
            />
            <Text className="text-[12px] leading-[16px] text-text-muted">
              {remoteParticipants.length > 0
                ? `Connected • ${formatCallDuration(elapsedSeconds)}`
                : 'Waiting for participant to join...'}
            </Text>
          </View>
        </View>

        <View className="rounded-full bg-white/10 px-3 py-1">
          <Text className="text-[11px] leading-[14px] font-semibold text-text-inverse">
            {participants.length} in call
          </Text>
        </View>
      </View>

      {/* Main Media Stage */}
      <View className="relative mx-4 my-2 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#1F2937]">
        {remoteVideoTrack ? (
          <VideoTrack
            trackRef={remoteVideoTrack}
            style={{ width: '100%', height: '100%' }}
          />
        ) : (
          <View className="items-center gap-3 px-6">
            <Profile
              name={primaryRemote?.name || remoteDisplayName}
              size="lg"
              online={remoteParticipants.length > 0}
            />
            <Text className="text-center text-[17px] leading-[22px] font-semibold text-text-inverse">
              {primaryRemote?.name || 'Ringing...'}
            </Text>
            <Text className="text-center text-[13px] leading-[18px] text-text-muted">
              {remoteParticipants.length > 0
                ? 'Audio connected'
                : 'Encrypted real-time call'}
            </Text>
          </View>
        )}

        {/* Picture-in-Picture Local Camera Preview */}
        {localVideoTrack && isCameraEnabled ? (
          <View
            style={elevation.floating}
            className="absolute top-4 right-4 h-40 w-28 overflow-hidden rounded-lg border-2 border-white/30 bg-text-primary"
          >
            <VideoTrack
              trackRef={localVideoTrack}
              style={{ width: '100%', height: '100%' }}
              mirror={true}
            />
          </View>
        ) : null}
      </View>

      {/* Bottom Call Controls with Captions */}
      <View className="flex-row items-center justify-around px-6 py-6">
        <View className="items-center gap-1.5">
          <Pressable
            onPress={() => void toggleMic()}
            accessibilityRole="button"
            accessibilityLabel={
              isMicrophoneEnabled ? 'Mute microphone' : 'Unmute microphone'
            }
            className={`h-14 w-14 items-center justify-center rounded-full ${
              isMicrophoneEnabled ? 'bg-white/15' : 'bg-surface-primary'
            }`}
          >
            <Ionicons
              name={isMicrophoneEnabled ? 'mic' : 'mic-off'}
              size={24}
              color={
                isMicrophoneEnabled
                  ? colors.text.inverse
                  : colors.text.primary
              }
            />
          </Pressable>
          <Text className="text-[11px] leading-[14px] font-medium text-text-muted">
            {isMicrophoneEnabled ? 'Mute' : 'Unmuted'}
          </Text>
        </View>

        <View className="items-center gap-1.5">
          <Pressable
            onPress={() => void toggleCamera()}
            accessibilityRole="button"
            accessibilityLabel={
              isCameraEnabled ? 'Turn camera off' : 'Turn camera on'
            }
            className={`h-14 w-14 items-center justify-center rounded-full ${
              isCameraEnabled ? 'bg-white/15' : 'bg-surface-primary'
            }`}
          >
            <Ionicons
              name={isCameraEnabled ? 'videocam' : 'videocam-off'}
              size={24}
              color={
                isCameraEnabled ? colors.text.inverse : colors.text.primary
              }
            />
          </Pressable>
          <Text className="text-[11px] leading-[14px] font-medium text-text-muted">
            Camera
          </Text>
        </View>

        <View className="items-center gap-1.5">
          <Pressable
            onPress={() => void handleEndCall()}
            disabled={isEnding}
            accessibilityRole="button"
            accessibilityLabel="End call"
            className="h-14 w-14 items-center justify-center rounded-full bg-status-danger active:opacity-80"
          >
            <Ionicons
              name="call"
              size={26}
              color={colors.text.inverse}
              style={{ transform: [{ rotate: '135deg' }] }}
            />
          </Pressable>
          <Text className="text-[11px] leading-[14px] font-medium text-text-muted">
            End
          </Text>
        </View>
      </View>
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
      <SafeAreaView className="flex-1 items-center justify-center bg-text-primary px-6">
        <View className="w-full max-w-[384px] items-center gap-3">
          <Ionicons
            name="alert-circle"
            size={44}
            color={colors.status.danger}
          />
          <Text className="text-center text-[18px] leading-[24px] font-bold text-text-inverse">
            Call Unavailable
          </Text>
          <Text className="text-center text-[13px] leading-[18px] text-text-muted">
            {error}
          </Text>
          <View className="mt-2 w-full">
            <BoxButton
              label="Back to Chats"
              variant="primary"
              size="lg"
              fullWidth
              onPress={handleExit}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!serverUrl || !token || !params.callId) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-text-primary">
        <Spinner size="lg" tone="inverse" />
        <Text className="mt-3 text-[14px] leading-[20px] text-text-muted">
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

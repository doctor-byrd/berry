import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../lib/design';
import { cn } from './cn';
import { IconButton } from './IconButton';
import { ProgressIndicator } from './ProgressIndicator';
import { Spinner } from './Spinner';

export type VideoPlayerVariant = 'chat-thumbnail' | 'inline-feed' | 'fullscreen';
export type VideoPlayerStatus = 'idle' | 'buffering' | 'playing' | 'paused' | 'error';

export interface VideoPlayerProps {
  variant?: VideoPlayerVariant;
  status?: VideoPlayerStatus;
  posterUri?: string;
  /** Formatted duration string (e.g., "0:42") */
  durationLabel?: string;
  /** Elapsed time string for expanded/fullscreen scrubber (e.g., "0:14") */
  elapsedLabel?: string;
  /** Playback completion percentage (0–100) */
  progress?: number;
  /** Defaults to true per spec: inline auto-play must start muted */
  muted?: boolean;
  onTogglePlay?: () => void;
  onToggleMute?: () => void;
  onRetry?: () => void;
  onCloseFullscreen?: () => void;
  /** Optional rendered video surface (e.g., expo-video VideoView) */
  videoElement?: React.ReactNode;
  className?: string;
}

export function VideoPlayer({
  variant = 'chat-thumbnail',
  status = 'idle',
  posterUri,
  durationLabel,
  elapsedLabel = '0:00',
  progress = 0,
  muted = true,
  onTogglePlay,
  onToggleMute,
  onRetry,
  onCloseFullscreen,
  videoElement,
  className,
}: VideoPlayerProps) {
  const insets = useSafeAreaInsets();
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isPlaying = status === 'playing';
  const isBuffering = status === 'buffering';
  const isError = status === 'error';

  const resetAutoHide = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (isPlaying) {
      hideTimerRef.current = setTimeout(() => {
        setControlsVisible(false);
      }, 3000); // Spec: Auto-hide fullscreen playback controls after 3s of inactivity
    }
  }, [isPlaying]);

  useEffect(() => {
    if (variant === 'fullscreen' || fullscreenOpen) {
      resetAutoHide();
    }
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [variant, fullscreenOpen, isPlaying, resetAutoHide]);

  const handleViewportPress = () => {
    if (variant === 'chat-thumbnail') {
      setFullscreenOpen(true);
      onTogglePlay?.();
      return;
    }
    if (variant === 'fullscreen' || fullscreenOpen) {
      if (!controlsVisible) {
        resetAutoHide();
      } else {
        setControlsVisible(false);
      }
      return;
    }
    onTogglePlay?.();
  };

  const renderViewport = (isFull: boolean) => (
    <Pressable
      onPress={handleViewportPress}
      accessibilityRole="button"
      accessibilityLabel={isPlaying ? 'Pause video' : 'Play video'}
      className={cn(
        'relative overflow-hidden bg-[#000000] items-center justify-center',
        isFull ? 'flex-1 w-full h-full' : 'w-full aspect-video rounded-lg',
        !isFull ? className : ''
      )}
    >
      {videoElement ? (
        <View className="absolute inset-0">{videoElement}</View>
      ) : posterUri ? (
        <Image
          source={{ uri: posterUri }}
          className="absolute inset-0 h-full w-full"
          resizeMode="cover"
        />
      ) : null}

      {/* Top-left Close (X) button in Fullscreen Mode */}
      {isFull && controlsVisible ? (
        <View
          style={{ top: Math.max(insets.top, 12), left: 12 }}
          className="absolute z-20"
        >
          <IconButton
            accessibilityLabel="Close fullscreen video"
            onPress={() => {
              setFullscreenOpen(false);
              onCloseFullscreen?.();
            }}
            icon={<Ionicons name="close" size={24} color={colors.text.inverse} />}
            className="bg-[#111827]/65"
          />
        </View>
      ) : null}

      {/* Center State Overlay: Buffering, Error Retry, or Play/Pause */}
      {isBuffering ? (
        <View className="h-12 w-12 items-center justify-center rounded-full bg-[#111827]/65">
          <Spinner size="md" tone="inverse" />
        </View>
      ) : isError ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Retry loading video"
          className="items-center justify-center rounded-lg bg-[#111827]/80 px-4 py-2.5 gap-1"
        >
          <Ionicons name="refresh" size={20} color={colors.text.inverse} />
          <Text className="text-[12px] font-semibold text-text-inverse">
            Tap to retry
          </Text>
        </Pressable>
      ) : !isPlaying || (isFull && controlsVisible) ? (
        <Pressable
          onPress={() => {
            if (variant === 'chat-thumbnail' && !isFull) {
              setFullscreenOpen(true);
            }
            onTogglePlay?.();
            resetAutoHide();
          }}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          className="h-12 w-12 items-center justify-center rounded-full bg-[#111827]/65 active:bg-[#111827]/85"
        >
          <Ionicons
            name={isPlaying ? 'pause' : 'play'}
            size={22}
            color={colors.text.inverse}
            style={!isPlaying ? { marginLeft: 2 } : undefined}
          />
        </Pressable>
      ) : null}

      {/* Inline Corner Badges: Duration Pill (chat-thumbnail) or Mute Toggle (inline-feed) */}
      {!isFull && variant === 'chat-thumbnail' && durationLabel ? (
        <View className="absolute bottom-2 left-2 rounded-full bg-[#111827]/[0.72] px-2 py-0.5">
          <Text className="text-[11px] leading-[14px] font-semibold text-text-inverse">
            {durationLabel}
          </Text>
        </View>
      ) : null}

      {!isFull && variant === 'inline-feed' ? (
        <Pressable
          onPress={onToggleMute}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={muted ? 'Unmute video' : 'Mute video'}
          className="absolute bottom-2 right-2 h-7 w-7 items-center justify-center rounded-full bg-[#111827]/[0.72]"
        >
          <Ionicons
            name={muted ? 'volume-mute' : 'volume-high'}
            size={15}
            color={colors.text.inverse}
          />
        </Pressable>
      ) : null}

      {/* Fullscreen Bottom Control Bar */}
      {isFull && controlsVisible ? (
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          className="absolute bottom-0 left-0 right-0 bg-[#111827]/75 px-4 pt-3 gap-2"
        >
          <ProgressIndicator progress={progress} variant="linear" />

          <View className="flex-row items-center justify-between">
            <Text className="text-[11px] font-medium text-text-inverse">
              {elapsedLabel} / {durationLabel ?? '0:00'}
            </Text>

            <View className="flex-row items-center gap-1">
              {onToggleMute ? (
                <IconButton
                  accessibilityLabel={muted ? 'Unmute' : 'Mute'}
                  onPress={() => {
                    onToggleMute();
                    resetAutoHide();
                  }}
                  icon={
                    <Ionicons
                      name={muted ? 'volume-mute' : 'volume-high'}
                      size={20}
                      color={colors.text.inverse}
                    />
                  }
                  className="min-h-[36px] min-w-[36px]"
                />
              ) : null}
              <IconButton
                accessibilityLabel="Exit fullscreen"
                onPress={() => {
                  setFullscreenOpen(false);
                  onCloseFullscreen?.();
                }}
                icon={
                  <Ionicons
                    name="contract"
                    size={20}
                    color={colors.text.inverse}
                  />
                }
                className="min-h-[36px] min-w-[36px]"
              />
            </View>
          </View>
        </View>
      ) : null}
    </Pressable>
  );

  if (variant === 'fullscreen') {
    return renderViewport(true);
  }

  return (
    <>
      {renderViewport(false)}

      <Modal
        visible={fullscreenOpen}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setFullscreenOpen(false)}
      >
        <View className="flex-1 bg-[#000000]">{renderViewport(true)}</View>
      </Modal>
    </>
  );
}

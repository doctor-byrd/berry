import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, elevation } from '../../lib/design';
import { cn } from './cn';

export type SnackbarVariant = 'default' | 'success' | 'error' | 'warning';

export interface SnackbarProps {
  visible: boolean;
  message: string;
  variant?: SnackbarVariant;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  duration?: number;
  position?: 'bottom' | 'top';
  /** Extra offset (e.g., BottomNavigation height + 16px, or TopNavigation height + 8px) */
  offset?: number;
}

const ICON_MAP: Record<
  Exclude<SnackbarVariant, 'default'>,
  { name: keyof typeof Ionicons.glyphMap; color: string }
> = {
  success: { name: 'checkmark-circle', color: colors.status.success },
  error: { name: 'alert-circle', color: colors.status.danger },
  warning: { name: 'warning', color: colors.status.warning },
};

export function Snackbar({
  visible,
  message,
  variant = 'default',
  actionLabel,
  onAction,
  onDismiss,
  duration = 4000,
  position = 'bottom',
  offset,
}: SnackbarProps) {
  const insets = useSafeAreaInsets();
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible || paused || duration <= 0) {
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }

    timerRef.current = setTimeout(() => {
      onDismiss();
    }, duration);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [visible, paused, duration, onDismiss]);

  if (!visible) return null;

  const iconConfig = variant !== 'default' ? ICON_MAP[variant] : null;
  const resolvedOffset =
    offset ??
    (position === 'bottom'
      ? Math.max(insets.bottom, 16) + 16
      : insets.top + 64);

  return (
    <View
      pointerEvents="box-none"
      style={
        position === 'bottom'
          ? { bottom: resolvedOffset }
          : { top: resolvedOffset }
      }
      className="absolute left-4 right-4 z-50"
    >
      <Pressable
        onPressIn={() => setPaused(true)}
        onPressOut={() => setPaused(false)}
        style={elevation.floating}
        className="min-h-[48px] flex-row items-center justify-between rounded-md bg-text-primary px-4 py-3 gap-3"
      >
        <View className="flex-1 flex-row items-center gap-2.5">
          {iconConfig ? (
            <Ionicons
              name={iconConfig.name}
              size={20}
              color={iconConfig.color}
            />
          ) : null}
          <Text
            numberOfLines={2}
            className="flex-1 text-[14px] leading-[19px] font-medium text-text-inverse"
          >
            {message}
          </Text>
        </View>

        {actionLabel && onAction ? (
          <Pressable
            onPress={() => {
              onAction();
              onDismiss();
            }}
            hitSlop={8}
            accessibilityRole="button"
            className="px-1.5 py-1 rounded active:bg-white/10"
          >
            <Text className="text-[14px] leading-[18px] font-bold text-brand-300">
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </Pressable>
    </View>
  );
}

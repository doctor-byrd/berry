import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, elevation } from '../../lib/design';
import { cn } from './cn';

export interface TooltipProps {
  visible: boolean;
  message: string;
  variant?: 'informational' | 'discovery';
  placement?: 'top' | 'bottom';
  beakAlign?: 'left' | 'center' | 'right';
  dismissible?: boolean;
  /** Auto-dismiss duration in ms (set 0 to disable) */
  duration?: number;
  onDismiss: () => void;
  className?: string;
}

export function Tooltip({
  visible,
  message,
  variant = 'informational',
  placement = 'bottom',
  beakAlign = 'center',
  dismissible = false,
  duration = 4000,
  onDismiss,
  className,
}: TooltipProps) {
  useEffect(() => {
    if (!visible || duration <= 0) return;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [visible, duration, onDismiss]);

  if (!visible) return null;

  const isDiscovery = variant === 'discovery';
  const bgColor = isDiscovery ? colors.brand[700] : colors.text.primary;

  const beakAlignmentClass =
    beakAlign === 'left'
      ? 'self-start ml-3'
      : beakAlign === 'right'
        ? 'self-end mr-3'
        : 'self-center';

  const beak = (
    <View
      style={
        placement === 'bottom'
          ? {
              borderBottomWidth: 6,
              borderBottomColor: bgColor,
              borderLeftWidth: 6,
              borderLeftColor: 'transparent',
              borderRightWidth: 6,
              borderRightColor: 'transparent',
            }
          : {
              borderTopWidth: 6,
              borderTopColor: bgColor,
              borderLeftWidth: 6,
              borderLeftColor: 'transparent',
              borderRightWidth: 6,
              borderRightColor: 'transparent',
            }
      }
      className={cn('h-0 w-0', beakAlignmentClass)}
    />
  );

  return (
    <View className={cn('max-w-[260px] z-40', className)}>
      {placement === 'bottom' ? beak : null}

      <View
        style={elevation.floating}
        className={cn(
          'flex-row items-center rounded-sm px-3 py-2 gap-2',
          isDiscovery ? 'bg-brand-700' : 'bg-text-primary'
        )}
      >
        <Text className="flex-1 text-[12px] leading-[16px] font-medium text-text-inverse">
          {message}
        </Text>

        {dismissible ? (
          <Pressable
            onPress={onDismiss}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Dismiss tooltip"
          >
            <Ionicons name="close" size={14} color={colors.text.inverse} />
          </Pressable>
        ) : null}
      </View>

      {placement === 'top' ? beak : null}
    </View>
  );
}

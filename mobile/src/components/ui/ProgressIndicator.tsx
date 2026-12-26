import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../lib/design';
import { cn } from './cn';

export type ProgressStatus = 'active' | 'paused' | 'completed' | 'failed';

export interface ProgressIndicatorProps {
  /** Determinate completion value between 0 and 100 */
  progress: number;
  variant?: 'linear' | 'circular';
  status?: ProgressStatus;
  /** Diameter in px when variant="circular" (default 40) */
  size?: number;
  showLabel?: boolean;
  onCancel?: () => void;
  className?: string;
}

export function ProgressIndicator({
  progress,
  variant = 'linear',
  status = 'active',
  size = 40,
  showLabel = false,
  onCancel,
  className,
}: ProgressIndicatorProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const resolvedStatus: ProgressStatus =
    clamped >= 100 && status === 'active' ? 'completed' : status;

  const activeColor =
    resolvedStatus === 'completed'
      ? colors.status.success
      : resolvedStatus === 'failed'
        ? colors.status.danger
        : resolvedStatus === 'paused'
          ? colors.text.muted
          : colors.brand[700];

  if (variant === 'circular') {
    const strokeWidth = 3;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (clamped / 100) * circumference;

    return (
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: clamped }}
        style={{ width: size, height: size }}
        className={cn(
          'items-center justify-center rounded-full bg-[#111827]/60',
          className
        )}
      >
        <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="rgba(255, 255, 255, 0.28)"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={
              resolvedStatus === 'active' ? colors.text.inverse : activeColor
            }
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
          />
        </Svg>

        {onCancel ? (
          <Pressable
            onPress={onCancel}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Cancel transfer"
            className="absolute inset-0 items-center justify-center"
          >
            <Ionicons name="close" size={16} color={colors.text.inverse} />
          </Pressable>
        ) : showLabel ? (
          <Text className="absolute text-[10px] font-bold text-text-inverse">
            {clamped}%
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      className={cn('w-full flex-row items-center gap-2.5', className)}
    >
      <View className="flex-1 h-1 overflow-hidden rounded-full bg-surface-tertiary">
        <View
          style={{ width: `${clamped}%`, backgroundColor: activeColor }}
          className="h-full rounded-full"
        />
      </View>

      {showLabel ? (
        <Text className="w-9 text-right text-[11px] leading-[14px] font-medium text-text-secondary">
          {clamped}%
        </Text>
      ) : null}

      {onCancel ? (
        <Pressable
          onPress={onCancel}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Cancel progress"
        >
          <Ionicons name="close-circle" size={16} color={colors.text.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

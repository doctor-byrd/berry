import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { colors } from '../../lib/design';
import { cn } from './cn';

export type SpinnerSize = 'sm' | 'md' | 'lg';
export type SpinnerTone = 'brand' | 'inverse' | 'muted';

export interface SpinnerProps {
  size?: SpinnerSize;
  tone?: SpinnerTone;
  label?: string;
  className?: string;
}

const SIZE_MAP: Record<SpinnerSize, number | 'small' | 'large'> = {
  sm: 16,
  md: 24,
  lg: 36,
};

const COLOR_MAP: Record<SpinnerTone, string> = {
  brand: colors.brand[700],
  inverse: colors.text.inverse,
  muted: colors.text.muted,
};

export function Spinner({
  size = 'md',
  tone = 'brand',
  label,
  className,
}: SpinnerProps) {
  return (
    <View className={cn('items-center justify-center', className)}>
      <ActivityIndicator
        size={SIZE_MAP[size]}
        color={COLOR_MAP[tone]}
        accessibilityRole="progressbar"
      />
      {label ? (
        <Text className="mt-2 text-[13px] font-normal text-text-secondary">
          {label}
        </Text>
      ) : null}
    </View>
  );
}

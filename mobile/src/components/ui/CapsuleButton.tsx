import React from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, elevation } from '../../lib/design';
import { cn } from './cn';

export interface CapsuleButtonProps extends Omit<PressableProps, 'children'> {
  visible: boolean;
  label: string;
  variant?: 'base' | 'mono';
  direction?: 'up' | 'down' | 'none';
  media?: React.ReactNode;
  className?: string;
}

export function CapsuleButton({
  visible,
  label,
  variant = 'base',
  direction = 'down',
  media,
  className,
  ...pressableProps
}: CapsuleButtonProps) {
  if (!visible) return null;

  const isBase = variant === 'base';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={elevation.floating}
      className={cn(
        'h-9 flex-row items-center self-center rounded-full px-3.5 gap-1.5 z-30',
        isBase
          ? 'bg-brand-700 active:bg-brand-900'
          : 'bg-surface-primary border border-border-hairline active:bg-surface-tertiary',
        className
      )}
      {...pressableProps}
    >
      {media ? <View className="shrink-0">{media}</View> : null}

      <Text
        numberOfLines={1}
        className={cn(
          'text-[13px] leading-[18px] font-semibold',
          isBase ? 'text-text-inverse' : 'text-text-primary'
        )}
      >
        {label}
      </Text>

      {direction !== 'none' ? (
        <Ionicons
          name={direction === 'up' ? 'arrow-up' : 'arrow-down'}
          size={14}
          color={isBase ? colors.text.inverse : colors.brand[700]}
        />
      ) : null}
    </Pressable>
  );
}

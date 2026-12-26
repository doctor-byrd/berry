import React from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../lib/design';
import { cn } from './cn';

export interface CheckboxProps extends Omit<PressableProps, 'children'> {
  checked: boolean;
  indeterminate?: boolean;
  onChange?: (nextChecked: boolean) => void;
  label?: string;
  description?: string;
  controlPosition?: 'left' | 'right';
  disabled?: boolean;
  className?: string;
}

export function Checkbox({
  checked,
  indeterminate = false,
  onChange,
  label,
  description,
  controlPosition = 'left',
  disabled = false,
  onPress,
  className,
  ...pressableProps
}: CheckboxProps) {
  const isSelected = checked || indeterminate;

  const handlePress = (e: Parameters<NonNullable<PressableProps['onPress']>>[0]) => {
    if (disabled) return;
    onChange?.(!checked);
    onPress?.(e);
  };

  const indicator = (
    <View
      className={cn(
        'h-5 w-5 items-center justify-center rounded-xs',
        disabled
          ? 'bg-surface-tertiary border border-border-hairline'
          : isSelected
            ? 'bg-brand-700'
            : 'bg-surface-primary border-[1.5px] border-border-hairline'
      )}
    >
      {indeterminate ? (
        <Ionicons
          name="remove"
          size={14}
          color={disabled ? colors.text.muted : colors.text.inverse}
        />
      ) : checked ? (
        <Ionicons
          name="checkmark"
          size={14}
          color={disabled ? colors.text.muted : colors.text.inverse}
        />
      ) : null}
    </View>
  );

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{
        checked: indeterminate ? 'mixed' : checked,
        disabled,
      }}
      disabled={disabled}
      onPress={handlePress}
      className={cn(
        'min-h-[36px] flex-row items-start gap-3',
        controlPosition === 'right' ? 'justify-between' : '',
        className
      )}
      {...pressableProps}
    >
      {controlPosition === 'left' ? (
        <View className="mt-0.5">{indicator}</View>
      ) : null}

      {label || description ? (
        <View className="flex-1">
          {label ? (
            <Text
              className={cn(
                'text-[15px] leading-[20px] font-medium',
                disabled ? 'text-text-muted' : 'text-text-primary'
              )}
            >
              {label}
            </Text>
          ) : null}
          {description ? (
            <Text
              className={cn(
                'mt-0.5 text-[13px] leading-[18px]',
                disabled ? 'text-text-muted' : 'text-text-secondary'
              )}
            >
              {description}
            </Text>
          ) : null}
        </View>
      ) : null}

      {controlPosition === 'right' ? (
        <View className="mt-0.5">{indicator}</View>
      ) : null}
    </Pressable>
  );
}


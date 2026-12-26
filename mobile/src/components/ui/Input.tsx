import React, { useState } from 'react';
import {
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../lib/design';
import { cn } from './cn';

export interface InputProps extends Omit<TextInputProps, 'editable'> {
  label?: string;
  helperText?: string;
  error?: string;
  disabled?: boolean;
  multiline?: boolean;
  /** Shows a clear (X) button while focused and non-empty on single-line inputs */
  clearable?: boolean;
  onClear?: () => void;
  leftAddon?: React.ReactNode;
  rightAddon?: React.ReactNode;
  containerClassName?: string;
  inputClassName?: string;
}

export function Input({
  label,
  helperText,
  error,
  disabled = false,
  multiline = false,
  clearable = true,
  onClear,
  leftAddon,
  rightAddon,
  value,
  onChangeText,
  onFocus,
  onBlur,
  containerClassName,
  inputClassName,
  ...textInputProps
}: InputProps) {
  const [focused, setFocused] = useState(false);

  const hasError = Boolean(error);
  const hasValue = typeof value === 'string' && value.length > 0;
  const showClear = clearable && !multiline && !disabled && focused && hasValue;

  const handleClear = () => {
    onChangeText?.('');
    onClear?.();
  };

  return (
    <View className={cn('w-full', containerClassName)}>
      {label ? (
        <Text
          className={cn(
            'mb-1.5 text-[13px] leading-[18px] font-semibold',
            disabled ? 'text-text-muted' : 'text-text-primary'
          )}
        >
          {label}
        </Text>
      ) : null}

      <View
        className={cn(
          'flex-row rounded-md px-3',
          multiline ? 'min-h-[96px] items-start py-2.5' : 'h-11 items-center',
          disabled
            ? 'bg-surface-tertiary border border-transparent'
            : hasError
              ? 'bg-surface-primary border-[1.5px] border-status-danger'
              : focused
                ? 'bg-surface-primary border-[1.5px] border-brand-500'
                : 'bg-surface-secondary border border-transparent'
        )}
      >
        {leftAddon ? <View className="mr-2">{leftAddon}</View> : null}

        <TextInput
          value={value}
          onChangeText={onChangeText}
          editable={!disabled}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          placeholderTextColor={colors.text.muted}
          accessibilityState={{ disabled }}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={cn(
            'flex-1 text-[15px] leading-[21px] p-0',
            disabled ? 'text-text-muted' : 'text-text-primary',
            multiline ? 'min-h-[76px]' : '',
            inputClassName
          )}
          {...textInputProps}
        />

        {showClear ? (
          <Pressable
            onPress={handleClear}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear input"
            className="ml-2 h-5 w-5 items-center justify-center rounded-full bg-text-muted/25 active:bg-text-muted/40"
          >
            <Ionicons name="close" size={13} color={colors.text.secondary} />
          </Pressable>
        ) : null}

        {rightAddon ? <View className="ml-2">{rightAddon}</View> : null}
      </View>

      {hasError ? (
        <Text className="mt-1.5 text-[12px] leading-[16px] font-medium text-status-danger">
          {error}
        </Text>
      ) : helperText ? (
        <Text className="mt-1.5 text-[12px] leading-[16px] font-normal text-text-secondary">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

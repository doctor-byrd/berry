import React, { useRef, useState } from 'react';
import {
  Pressable,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../lib/design';
import { cn } from './cn';
import { TextButton } from './TextButton';

export interface SearchBarProps
  extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  value: string;
  onChangeText: (text: string) => void;
  /** Shows trailing "Cancel" TextButton while focused or active */
  showCancelOnFocus?: boolean;
  cancelLabel?: string;
  onCancel?: () => void;
  shape?: 'pill' | 'rounded';
  className?: string;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search chats and people',
  showCancelOnFocus = true,
  cancelLabel = 'Cancel',
  onCancel,
  shape = 'pill',
  onFocus,
  onBlur,
  className,
  ...textInputProps
}: SearchBarProps) {
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);

  const hasText = value.length > 0;
  const showCancel = showCancelOnFocus && (focused || hasText);

  const handleClear = () => {
    onChangeText('');
    inputRef.current?.focus();
  };

  const handleCancel = () => {
    onChangeText('');
    inputRef.current?.blur();
    setFocused(false);
    onCancel?.();
  };

  return (
    <View className={cn('w-full flex-row items-center gap-2', className)}>
      <View
        className={cn(
          'flex-1 h-9 flex-row items-center bg-surface-secondary px-3',
          shape === 'pill' ? 'rounded-full' : 'rounded-md'
        )}
      >
        <Ionicons
          name="search"
          size={17}
          color={colors.text.secondary}
          style={{ marginRight: 8 }}
        />

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.text.muted}
          returnKeyType="search"
          autoCorrect={false}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className="flex-1 text-[14px] leading-[18px] text-text-primary p-0"
          {...textInputProps}
        />

        {hasText ? (
          <Pressable
            onPress={handleClear}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear search query"
            className="ml-1.5 h-[18px] w-[18px] items-center justify-center rounded-full bg-text-muted/30 active:bg-text-muted/50"
          >
            <Ionicons name="close" size={12} color={colors.surface.primary} />
          </Pressable>
        ) : null}
      </View>

      {showCancel ? (
        <TextButton
          label={cancelLabel}
          variant="brand"
          onPress={handleCancel}
          className="min-h-[36px] px-1"
        />
      ) : null}
    </View>
  );
}

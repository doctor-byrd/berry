import React from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
  type PressableProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../lib/design';
import { cn } from './cn';

export interface ChipProps extends Omit<PressableProps, 'children'> {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  leadingMedia?: React.ReactNode;
  /** Adds a trailing dismiss (X) button for removable input chips */
  onRemove?: () => void;
  /** Adds a trailing dropdown chevron for filter menu chips */
  hasDropdown?: boolean;
  className?: string;
}

export function Chip({
  label,
  selected = false,
  disabled = false,
  leadingMedia,
  onRemove,
  hasDropdown = false,
  className,
  ...pressableProps
}: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      className={cn(
        'h-8 flex-row items-center rounded-full border px-3 gap-1.5',
        disabled
          ? 'bg-surface-secondary border-border-hairline'
          : selected
            ? 'bg-brand-50 border-brand-100 active:bg-brand-100'
            : 'bg-surface-primary border-border-hairline active:bg-surface-tertiary',
        className
      )}
      {...pressableProps}
    >
      {leadingMedia}

      <Text
        numberOfLines={1}
        className={cn(
          'text-[13px] leading-[18px]',
          disabled
            ? 'text-text-muted font-normal'
            : selected
              ? 'text-brand-700 font-semibold'
              : 'text-text-primary font-normal'
        )}
      >
        {label}
      </Text>

      {hasDropdown ? (
        <Ionicons
          name="chevron-down"
          size={14}
          color={
            disabled
              ? colors.text.muted
              : selected
                ? colors.brand[700]
                : colors.text.secondary
          }
        />
      ) : null}

      {onRemove && !disabled ? (
        <Pressable
          onPress={onRemove}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label}`}
          className="ml-0.5 h-4 w-4 items-center justify-center rounded-full bg-brand-700/15 active:bg-brand-700/25"
        >
          <Ionicons name="close" size={11} color={colors.brand[700]} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

export interface ChipGroupProps {
  children: React.ReactNode;
  layout?: 'scroll' | 'wrap';
  className?: string;
}

export function ChipGroup({
  children,
  layout = 'scroll',
  className,
}: ChipGroupProps) {
  if (layout === 'wrap') {
    return (
      <View className={cn('flex-row flex-wrap gap-2', className)}>
        {children}
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName={cn('flex-row items-center gap-2 px-4', className)}
    >
      {children}
    </ScrollView>
  );
}

import React from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';
import { tv } from 'tailwind-variants';
import { cn } from './cn';

const iconButtonVariants = tv({
  base: 'min-h-touch min-w-touch items-center justify-center rounded-full px-1.5',
  variants: {
    selected: {
      true: 'bg-brand-50 active:bg-brand-100',
      false: 'active:bg-surface-tertiary',
    },
    disabled: {
      true: 'bg-transparent active:bg-transparent opacity-50',
    },
  },
  defaultVariants: {
    selected: false,
    disabled: false,
  },
});

export interface IconButtonProps extends Omit<PressableProps, 'children'> {
  /** Icon node or render function receiving resolved state so solid/stroke glyphs can swap cleanly */
  icon: React.ReactNode | ((state: { selected: boolean; disabled: boolean }) => React.ReactNode);
  /** Required for screen readers, especially when label is omitted */
  accessibilityLabel: string;
  /** Optional short caption displayed below the icon */
  label?: string;
  /** Enables Toggle mode when provided */
  selected?: boolean;
  className?: string;
  labelClassName?: string;
}

export function IconButton({
  icon,
  accessibilityLabel,
  label,
  selected = false,
  disabled = false,
  className,
  labelClassName,
  ...pressableProps
}: IconButtonProps) {
  const isDisabled = Boolean(disabled);
  const resolvedIcon =
    typeof icon === 'function' ? icon({ selected, disabled: isDisabled }) : icon;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{
        disabled: isDisabled,
        selected: selected || undefined,
      }}
      disabled={isDisabled}
      className={cn(
        iconButtonVariants({
          selected: !isDisabled && selected,
          disabled: isDisabled,
        }),
        label ? 'py-1' : '',
        className
      )}
      {...pressableProps}
    >
      <View className="items-center justify-center">{resolvedIcon}</View>
      {label ? (
        <Text
          numberOfLines={1}
          className={cn(
            'mt-0.5 text-[11px] leading-[14px] font-medium',
            isDisabled
              ? 'text-text-muted'
              : selected
                ? 'text-brand-700 font-semibold'
                : 'text-text-secondary',
            labelClassName
          )}
        >
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

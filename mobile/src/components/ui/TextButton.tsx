import React from 'react';
import { Pressable, Text, type PressableProps } from 'react-native';
import { tv, type VariantProps } from 'tailwind-variants';
import { cn } from './cn';

const textButtonVariants = tv({
  base: 'min-h-touch min-w-touch flex-row items-center justify-center rounded-md px-2 gap-1',
  variants: {
    variant: {
      brand: 'active:bg-brand-50',
      neutral: 'active:bg-surface-tertiary',
      destructive: 'active:bg-status-danger/10',
    },
    disabled: {
      true: 'active:bg-transparent',
    },
  },
  defaultVariants: {
    variant: 'brand',
    disabled: false,
  },
});

const textButtonLabelVariants = tv({
  base: 'text-[14px] font-semibold',
  variants: {
    variant: {
      brand: 'text-brand-700 active:text-brand-900',
      neutral: 'text-text-secondary',
      destructive: 'text-status-danger',
    },
    disabled: {
      true: 'text-text-muted',
    },
  },
  defaultVariants: {
    variant: 'brand',
    disabled: false,
  },
});

export type TextButtonVariant = NonNullable<VariantProps<typeof textButtonVariants>['variant']>;

export interface TextButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  variant?: TextButtonVariant;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
  labelClassName?: string;
}

export function TextButton({
  label,
  variant = 'brand',
  disabled = false,
  leftIcon,
  rightIcon,
  className,
  labelClassName,
  ...pressableProps
}: TextButtonProps) {
  const isDisabled = Boolean(disabled);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      className={cn(textButtonVariants({ variant, disabled: isDisabled }), className)}
      {...pressableProps}
    >
      {leftIcon}
      <Text
        numberOfLines={1}
        className={cn(
          textButtonLabelVariants({ variant, disabled: isDisabled }),
          labelClassName
        )}
      >
        {label}
      </Text>
      {rightIcon}
    </Pressable>
  );
}

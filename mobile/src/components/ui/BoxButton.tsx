import React from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';
import { tv, type VariantProps } from 'tailwind-variants';
import { cn } from './cn';
import { Spinner } from './Spinner';

const boxButtonVariants = tv({
  base: 'flex-row items-center justify-center rounded-lg',
  variants: {
    variant: {
      primary: 'bg-brand-700 active:bg-brand-900',
      destructive: 'bg-status-danger active:opacity-90',
      tinted: 'bg-brand-50 active:bg-brand-100',
      outline: 'bg-surface-primary border border-border-hairline active:bg-surface-tertiary',
    },
    size: {
      xs: 'h-8 px-2.5 gap-1',
      sm: 'h-9 px-3 gap-1.5',
      md: 'h-11 px-4 gap-2',
      lg: 'h-12 px-5 gap-2',
      xl: 'h-14 px-6 gap-2.5',
    },
    disabled: {
      true: 'bg-surface-tertiary border-transparent active:bg-surface-tertiary',
    },
    fullWidth: {
      true: 'w-full',
    },
  },
  defaultVariants: {
    variant: 'primary',
    size: 'lg',
    disabled: false,
    fullWidth: false,
  },
});

const boxButtonLabelVariants = tv({
  base: 'font-semibold text-center',
  variants: {
    variant: {
      primary: 'text-text-inverse',
      destructive: 'text-text-inverse',
      tinted: 'text-brand-700',
      outline: 'text-text-primary',
    },
    size: {
      xs: 'text-[12px]',
      sm: 'text-[13px]',
      md: 'text-[14px]',
      lg: 'text-[15px]',
      xl: 'text-[16px]',
    },
    disabled: {
      true: 'text-text-muted',
    },
  },
  defaultVariants: {
    variant: 'primary',
    size: 'lg',
    disabled: false,
  },
});

export type BoxButtonVariant = NonNullable<VariantProps<typeof boxButtonVariants>['variant']>;
export type BoxButtonSize = NonNullable<VariantProps<typeof boxButtonVariants>['size']>;

export interface BoxButtonProps extends Omit<PressableProps, 'children'> {
  label?: string;
  variant?: BoxButtonVariant;
  size?: BoxButtonSize;
  /** Optional On/Off toggle mode per Design System spec ('on' = Solid, 'off' = Outline) */
  toggleState?: 'on' | 'off';
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
  labelClassName?: string;
}

export function BoxButton({
  label,
  variant = 'primary',
  size = 'lg',
  toggleState,
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  className,
  labelClassName,
  ...pressableProps
}: BoxButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  // Enforce spec: On = Solid (primary or destructive), Off = Outline
  const resolvedVariant: BoxButtonVariant =
    toggleState === 'off'
      ? 'outline'
      : toggleState === 'on'
        ? variant === 'destructive'
          ? 'destructive'
          : 'primary'
        : variant;

  const spinnerTone =
    isDisabled
      ? 'muted'
      : resolvedVariant === 'primary' || resolvedVariant === 'destructive'
        ? 'inverse'
        : 'brand';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{
        disabled: isDisabled,
        busy: loading,
        selected: toggleState ? toggleState === 'on' : undefined,
      }}
      disabled={isDisabled}
      className={cn(
        boxButtonVariants({
          variant: resolvedVariant,
          size,
          disabled: Boolean(disabled),
          fullWidth,
        }),
        className
      )}
      {...pressableProps}
    >
      {loading ? (
        <View className="flex-row items-center gap-2">
          <Spinner size="sm" tone={spinnerTone} />
          {label ? (
            <Text
              numberOfLines={1}
              className={cn(
                boxButtonLabelVariants({
                  variant: resolvedVariant,
                  size,
                  disabled: Boolean(disabled),
                }),
                labelClassName
              )}
            >
              {label}
            </Text>
          ) : null}
        </View>
      ) : (
        <>
          {leftIcon}
          {label ? (
            <Text
              numberOfLines={1}
              className={cn(
                boxButtonLabelVariants({
                  variant: resolvedVariant,
                  size,
                  disabled: Boolean(disabled),
                }),
                labelClassName
              )}
            >
              {label}
            </Text>
          ) : null}
          {rightIcon}
        </>
      )}
    </Pressable>
  );
}

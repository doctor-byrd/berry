import React from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';
import { cn } from './cn';

export interface RadioButtonProps extends Omit<PressableProps, 'children'> {
  selected: boolean;
  onSelect?: () => void;
  label?: string;
  description?: string;
  controlPosition?: 'left' | 'right';
  disabled?: boolean;
  className?: string;
}

export function RadioButton({
  selected,
  onSelect,
  label,
  description,
  controlPosition = 'left',
  disabled = false,
  onPress,
  className,
  ...pressableProps
}: RadioButtonProps) {
  const handlePress = (e: Parameters<NonNullable<PressableProps['onPress']>>[0]) => {
    if (disabled) return;
    onSelect?.();
    onPress?.(e);
  };

  const indicator = (
    <View
      className={cn(
        'h-5 w-5 items-center justify-center rounded-full',
        disabled
          ? 'bg-surface-tertiary border border-border-hairline'
          : selected
            ? 'bg-surface-primary border-2 border-brand-700'
            : 'bg-surface-primary border-[1.5px] border-border-hairline'
      )}
    >
      {selected ? (
        <View
          className={cn(
            'h-2.5 w-2.5 rounded-full',
            disabled ? 'bg-text-muted' : 'bg-brand-700'
          )}
        />
      ) : null}
    </View>
  );

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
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

export interface RadioOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps<T extends string = string> {
  options: RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
  controlPosition?: 'left' | 'right';
  className?: string;
}

export function RadioGroup<T extends string = string>({
  options,
  value,
  onChange,
  controlPosition = 'left',
  className,
}: RadioGroupProps<T>) {
  return (
    <View accessibilityRole="radiogroup" className={cn('gap-3', className)}>
      {options.map((option) => (
        <RadioButton
          key={option.value}
          label={option.label}
          description={option.description}
          disabled={option.disabled}
          controlPosition={controlPosition}
          selected={value === option.value}
          onSelect={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}


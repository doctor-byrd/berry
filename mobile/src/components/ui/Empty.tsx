import React from 'react';
import { Text, View } from 'react-native';
import { BoxButton, type BoxButtonVariant } from './BoxButton';
import { cn } from './cn';

export interface EmptyProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  actionVariant?: BoxButtonVariant;
  onAction?: () => void;
  secondaryAction?: React.ReactNode;
  className?: string;
}

export function Empty({
  title,
  description,
  icon,
  actionLabel,
  actionVariant = 'primary',
  onAction,
  secondaryAction,
  className,
}: EmptyProps) {
  return (
    <View
      className={cn(
        'flex-1 items-center justify-center px-7 py-10',
        className
      )}
    >
      {icon ? (
        <View className="mb-4 h-14 w-14 items-center justify-center rounded-full bg-brand-50">
          {icon}
        </View>
      ) : null}

      <Text className="text-center text-[18px] leading-[24px] font-bold text-text-primary">
        {title}
      </Text>

      {description ? (
        <Text className="mt-1.5 max-w-[280px] text-center text-[14px] leading-[20px] text-text-secondary">
          {description}
        </Text>
      ) : null}

      {actionLabel && onAction ? (
        <View className="mt-5">
          <BoxButton
            label={actionLabel}
            variant={actionVariant}
            size="md"
            onPress={onAction}
          />
        </View>
      ) : null}

      {secondaryAction ? (
        <View className="mt-2">{secondaryAction}</View>
      ) : null}
    </View>
  );
}

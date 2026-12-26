import React from 'react';
import {
  Pressable,
  Text,
  View,
  type PressableProps,
} from 'react-native';
import { elevation } from '../../lib/design';
import { cn } from './cn';

export interface CardProps extends Omit<PressableProps, 'children'> {
  title?: string;
  subtitle?: string;
  /** Optional full-bleed top banner/thumbnail rendered flush with top card corners */
  mediaHeader?: React.ReactNode;
  /** Optional leading icon or Mini App squircle badge beside the title */
  leading?: React.ReactNode;
  /** Optional bottom action area separated by a hairline divider */
  footer?: React.ReactNode;
  selected?: boolean;
  elevated?: boolean;
  children?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function Card({
  title,
  subtitle,
  mediaHeader,
  leading,
  footer,
  selected = false,
  elevated = true,
  onPress,
  disabled = false,
  children,
  className,
  bodyClassName,
  ...pressableProps
}: CardProps) {
  const isInteractive = Boolean(onPress) && !disabled;

  const content = (
    <>
      {mediaHeader ? (
        <View className="w-full overflow-hidden">{mediaHeader}</View>
      ) : null}

      <View className={cn('p-card-p', bodyClassName)}>
        {title || subtitle || leading ? (
          <View className="flex-row items-center gap-3">
            {leading ? <View className="shrink-0">{leading}</View> : null}
            <View className="flex-1">
              {title ? (
                <Text
                  numberOfLines={2}
                  className="text-[15px] leading-[20px] font-semibold text-text-primary"
                >
                  {title}
                </Text>
              ) : null}
              {subtitle ? (
                <Text
                  numberOfLines={2}
                  className="mt-0.5 text-[13px] leading-[18px] text-text-secondary"
                >
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {children ? (
          <View className={cn(title || subtitle || leading ? 'mt-3' : '')}>
            {children}
          </View>
        ) : null}
      </View>

      {footer ? (
        <View className="border-t border-border-hairline px-card-p py-3">
          {footer}
        </View>
      ) : null}
    </>
  );

  const containerClasses = cn(
    'w-full overflow-hidden rounded-lg border',
    selected
      ? 'bg-brand-50 border-brand-100'
      : isInteractive
        ? 'bg-surface-primary border-border-hairline active:bg-surface-tertiary'
        : 'bg-surface-primary border-border-hairline',
    className
  );

  if (isInteractive) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected, disabled: Boolean(disabled) }}
        onPress={onPress}
        style={elevated ? elevation.raised : elevation.flat}
        className={containerClasses}
        {...pressableProps}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      style={elevated ? elevation.raised : elevation.flat}
      className={containerClasses}
    >
      {content}
    </View>
  );
}

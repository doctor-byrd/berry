import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../lib/design';
import { cn } from './cn';
import { IconButton } from './IconButton';

export interface BannerProps {
  title: string;
  description?: string;
  tone?: 'brand' | 'surface';
  image?: React.ReactNode;
  action?: React.ReactNode;
  onClose?: () => void;
  onMore?: () => void;
  className?: string;
}

export function Banner({
  title,
  description,
  tone = 'brand',
  image,
  action,
  onClose,
  onMore,
  className,
}: BannerProps) {
  return (
    <View
      className={cn(
        'w-full flex-row items-center gap-3 px-4 py-3',
        tone === 'brand'
          ? 'bg-brand-50 border-b border-brand-100/60'
          : 'bg-surface-primary border-b border-border-hairline',
        className
      )}
    >
      {image ? <View className="shrink-0">{image}</View> : null}

      <View className="flex-1">
        <Text
          numberOfLines={2}
          className="text-[14px] leading-[19px] font-semibold text-text-primary"
        >
          {title}
        </Text>
        {description ? (
          <Text
            numberOfLines={2}
            className="mt-0.5 text-[12px] leading-[16px] text-text-secondary"
          >
            {description}
          </Text>
        ) : null}
        {action ? <View className="mt-2 self-start">{action}</View> : null}
      </View>

      {onMore || onClose ? (
        <View className="flex-row items-center self-start -mr-2 -mt-1">
          {onMore ? (
            <IconButton
              accessibilityLabel="More options"
              onPress={onMore}
              icon={
                <Ionicons
                  name="ellipsis-horizontal"
                  size={18}
                  color={colors.text.secondary}
                />
              }
              className="min-h-[36px] min-w-[36px]"
            />
          ) : null}
          {onClose ? (
            <IconButton
              accessibilityLabel="Dismiss banner"
              onPress={onClose}
              icon={
                <Ionicons
                  name="close"
                  size={18}
                  color={colors.text.secondary}
                />
              }
              className="min-h-[36px] min-w-[36px]"
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

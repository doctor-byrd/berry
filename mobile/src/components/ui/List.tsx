import React from 'react';
import {
  Pressable,
  Text,
  View,
  type PressableProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../lib/design';
import { cn } from './cn';

export interface ListHeaderProps {
  title: string;
  count?: number;
  variant?: 'section' | 'sticky';
  rightAction?: React.ReactNode;
  className?: string;
}

export function ListHeader({
  title,
  count,
  variant = 'section',
  rightAction,
  className,
}: ListHeaderProps) {
  return (
    <View
      className={cn(
        'w-full flex-row items-center justify-between px-4',
        variant === 'sticky'
          ? 'bg-surface-secondary py-2 border-b border-border-hairline'
          : 'bg-surface-primary pt-4 pb-2',
        className
      )}
    >
      <View className="flex-row items-center gap-1.5 flex-1">
        <Text
          numberOfLines={1}
          className={cn(
            variant === 'sticky'
              ? 'text-[12px] leading-[16px] font-semibold uppercase tracking-wider text-text-secondary'
              : 'text-[13px] leading-[18px] font-semibold text-text-secondary'
          )}
        >
          {title}
        </Text>
        {typeof count === 'number' ? (
          <Text className="text-[12px] leading-[16px] font-medium text-text-muted">
            ({count})
          </Text>
        ) : null}
      </View>

      {rightAction ? <View className="ml-2">{rightAction}</View> : null}
    </View>
  );
}

export interface ListRowProps extends Omit<PressableProps, 'children'> {
  title: string;
  subtitle?: string;
  /** Number of lines for subtitle (1 for compact rows, 1–2 for chat previews) */
  subtitleLines?: 1 | 2;
  variant?: 'chat' | 'compact';
  selected?: boolean;
  /** Leading slot: Profile avatar, brand-50 icon tile, or selection control */
  leading?: React.ReactNode;
  /** Trailing slot: custom node (Switch, BoxButton, IconButton) */
  trailing?: React.ReactNode;
  /** Convenience props for chat thread rows */
  timestamp?: string;
  unreadCount?: number;
  /** Shows trailing chevron (>) for navigation rows */
  showChevron?: boolean;
  /** Renders inset 1px border-hairline aligned with the text column */
  showDivider?: boolean;
  className?: string;
}

export function ListRow({
  title,
  subtitle,
  subtitleLines,
  variant = 'compact',
  selected = false,
  leading,
  trailing,
  timestamp,
  unreadCount,
  showChevron = false,
  showDivider = true,
  disabled = false,
  onPress,
  className,
  ...pressableProps
}: ListRowProps) {
  const isChat = variant === 'chat';
  const resolvedSubtitleLines = subtitleLines ?? (isChat ? 2 : 1);
  const hasUnread = typeof unreadCount === 'number' && unreadCount > 0;
  const isInteractive = Boolean(onPress) && !disabled;

  const formatUnread = (count: number) => (count > 99 ? '99+' : String(count));

  return (
    <Pressable
      accessibilityRole={isInteractive ? 'button' : undefined}
      accessibilityState={{ selected, disabled: Boolean(disabled) }}
      disabled={!isInteractive}
      onPress={onPress}
      className={cn(
        'w-full flex-row items-center px-4',
        isChat ? 'min-h-row-chat py-2.5' : 'min-h-row-compact py-3',
        selected
          ? 'bg-brand-50'
          : isInteractive
            ? 'bg-surface-primary active:bg-surface-tertiary'
            : 'bg-surface-primary',
        className
      )}
      {...pressableProps}
    >
      {leading ? <View className="mr-3 shrink-0">{leading}</View> : null}

      <View className="flex-1 justify-center">
        <View className="flex-row items-center justify-between gap-2">
          <Text
            numberOfLines={1}
            className={cn(
              'flex-1 text-[15px] leading-[20px] font-semibold',
              disabled ? 'text-text-muted' : 'text-text-primary'
            )}
          >
            {title}
          </Text>

          {timestamp ? (
            <Text
              numberOfLines={1}
              className="text-[11px] leading-[14px] font-medium text-text-muted shrink-0"
            >
              {timestamp}
            </Text>
          ) : null}
        </View>

        {subtitle || hasUnread ? (
          <View className="mt-0.5 flex-row items-center justify-between gap-2">
            {subtitle ? (
              <Text
                numberOfLines={resolvedSubtitleLines}
                className={cn(
                  'flex-1 text-[13px] leading-[18px]',
                  disabled
                    ? 'text-text-muted'
                    : hasUnread
                      ? 'text-text-primary font-medium'
                      : 'text-text-secondary font-normal'
                )}
              >
                {subtitle}
              </Text>
            ) : (
              <View className="flex-1" />
            )}

            {hasUnread ? (
              <View className="min-w-[20px] h-5 items-center justify-center rounded-full bg-status-danger px-1.5 shrink-0">
                <Text className="text-[10px] leading-[12px] font-bold text-text-inverse">
                  {formatUnread(unreadCount)}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {showDivider ? (
          <View className="absolute -bottom-2.5 left-0 right-0 h-[1px] bg-border-hairline" />
        ) : null}
      </View>

      {trailing ? <View className="ml-3 shrink-0">{trailing}</View> : null}

      {showChevron ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors.text.muted}
          style={{ marginLeft: trailing ? 6 : 12 }}
        />
      ) : null}
    </Pressable>
  );
}

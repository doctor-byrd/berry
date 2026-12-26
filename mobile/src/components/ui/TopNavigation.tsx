import React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../lib/design';
import { cn } from './cn';
import { IconButton } from './IconButton';

export interface TopNavigationProps {
  title?: string;
  subtitle?: string;
  variant?: 'root' | 'sub';
  /** Shows leading back (<) button when variant="sub" */
  onBack?: () => void;
  /** Shows leading close (X) button instead of back (<) */
  onClose?: () => void;
  /** Optional custom left slot (e.g., Profile avatar or SearchBar) */
  leftSlot?: React.ReactNode;
  /** Up to 3 contextual IconButtons or a single TextButton */
  rightSlot?: React.ReactNode;
  /** Optional custom center content (replaces title/subtitle when passed, e.g., SearchBar) */
  centerSlot?: React.ReactNode;
  /** Reveals 1px border-hairline when content scrolls beneath the header */
  bordered?: boolean;
  /** Automatically applies top safe-area inset padding */
  includeSafeAreaTop?: boolean;
  className?: string;
}

export function TopNavigation({
  title,
  subtitle,
  variant = 'sub',
  onBack,
  onClose,
  leftSlot,
  rightSlot,
  centerSlot,
  bordered = false,
  includeSafeAreaTop = true,
  className,
}: TopNavigationProps) {
  const insets = useSafeAreaInsets();
  const isRoot = variant === 'root';

  const renderLeading = () => {
    if (leftSlot) return leftSlot;
    if (isRoot) return null;

    if (onClose) {
      return (
        <IconButton
          accessibilityLabel="Close"
          onPress={onClose}
          icon={<Ionicons name="close" size={24} color={colors.text.primary} />}
          className="-ml-2"
        />
      );
    }

    if (onBack) {
      return (
        <IconButton
          accessibilityLabel="Go back"
          onPress={onBack}
          icon={
            <Ionicons
              name="chevron-back"
              size={24}
              color={colors.text.primary}
            />
          }
          className="-ml-2"
        />
      );
    }

    return null;
  };

  const leading = renderLeading();

  return (
    <View
      style={includeSafeAreaTop ? { paddingTop: insets.top } : undefined}
      className={cn(
        'w-full bg-surface-primary',
        bordered ? 'border-b border-border-hairline' : '',
        className
      )}
    >
      <View className="h-header flex-row items-center justify-between px-4 gap-2">
        {leading ? <View className="shrink-0">{leading}</View> : null}

        {centerSlot ? (
          <View className="flex-1">{centerSlot}</View>
        ) : (
          <View className="flex-1 justify-center">
            {title ? (
              <Text
                numberOfLines={1}
                className={cn(
                  isRoot
                    ? 'text-[22px] leading-[28px] font-bold tracking-[-0.4px] text-text-primary'
                    : 'text-[17px] leading-[22px] font-semibold text-text-primary'
                )}
              >
                {title}
              </Text>
            ) : null}

            {subtitle ? (
              <Text
                numberOfLines={1}
                className="text-[12px] leading-[16px] font-medium text-text-secondary"
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        )}

        {rightSlot ? (
          <View className="flex-row items-center gap-1 shrink-0">
            {rightSlot}
          </View>
        ) : null}
      </View>
    </View>
  );
}

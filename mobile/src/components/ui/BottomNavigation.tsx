import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cn } from './cn';

export interface BottomNavItem {
  key: string;
  label?: string;
  /** Render function receiving active state so solid vs. stroke glyphs can swap cleanly */
  icon: (active: boolean) => React.ReactNode;
  /** Numeric unread count pill (status-danger) */
  badgeCount?: number;
  /** Shows a small status-danger dot when true and badgeCount is unset */
  showDot?: boolean;
  accessibilityLabel?: string;
}

export interface BottomNavigationProps {
  items: BottomNavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  includeSafeAreaBottom?: boolean;
  className?: string;
}

export function BottomNavigation({
  items,
  activeKey,
  onSelect,
  includeSafeAreaBottom = true,
  className,
}: BottomNavigationProps) {
  const insets = useSafeAreaInsets();

  if (__DEV__ && (items.length < 3 || items.length > 5)) {
    console.warn(
      `[Berry Design System] BottomNavigation expects 3 to 5 items (received ${items.length}). Use Tabs if more than 5 views are required.`
    );
  }

  const visibleItems = items.slice(0, 5);

  return (
    <View
      accessibilityRole="tablist"
      style={includeSafeAreaBottom ? { paddingBottom: insets.bottom } : undefined}
      className={cn(
        'w-full bg-surface-primary border-t border-border-hairline',
        className
      )}
    >
      <View className="h-tab-bar flex-row items-center justify-around px-1">
        {visibleItems.map((item) => {
          const isActive = item.key === activeKey;
          const hasCount =
            typeof item.badgeCount === 'number' && item.badgeCount > 0;

          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityLabel={item.accessibilityLabel ?? item.label ?? item.key}
              accessibilityState={{ selected: isActive }}
              onPress={() => onSelect(item.key)}
              className="flex-1 h-full items-center justify-center active:bg-surface-secondary/70 rounded-lg"
            >
              <View className="relative items-center justify-center">
                {item.icon(isActive)}

                {hasCount ? (
                  <View className="absolute -top-1.5 -right-3 min-w-[18px] h-[18px] items-center justify-center rounded-full bg-status-danger px-1 border border-surface-primary">
                    <Text className="text-[10px] leading-[12px] font-bold text-text-inverse">
                      {item.badgeCount! > 99 ? '99+' : item.badgeCount}
                    </Text>
                  </View>
                ) : item.showDot ? (
                  <View className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-status-danger border border-surface-primary" />
                ) : null}
              </View>

              {item.label ? (
                <Text
                  numberOfLines={1}
                  className={cn(
                    'mt-1 text-[11px] leading-[14px]',
                    isActive
                      ? 'text-brand-700 font-semibold'
                      : 'text-text-secondary font-medium'
                  )}
                >
                  {item.label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

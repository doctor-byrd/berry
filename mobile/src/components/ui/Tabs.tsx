import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { cn } from './cn';

export interface TabItem {
  key: string;
  label: string;
  badgeCount?: number;
  showDot?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  /** Defaults to scrollable when items.length > 4 */
  scrollable?: boolean;
  className?: string;
}

export function Tabs({
  items,
  activeKey,
  onChange,
  scrollable,
  className,
}: TabsProps) {
  const isScrollable = scrollable ?? items.length > 4;

  const renderTab = (item: TabItem) => {
    const isActive = item.key === activeKey;
    const hasCount =
      typeof item.badgeCount === 'number' && item.badgeCount > 0;

    return (
      <Pressable
        key={item.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        onPress={() => onChange(item.key)}
        className={cn(
          'relative h-11 flex-row items-center justify-center gap-1.5 active:bg-brand-50/60',
          isScrollable ? 'px-4' : 'flex-1 px-2'
        )}
      >
        <Text
          numberOfLines={1}
          className={cn(
            'text-[14px] leading-[20px]',
            isActive
              ? 'text-brand-700 font-semibold'
              : 'text-text-secondary font-medium'
          )}
        >
          {item.label}
        </Text>

        {hasCount ? (
          <View className="min-w-[18px] h-[18px] items-center justify-center rounded-full bg-status-danger px-1">
            <Text className="text-[10px] leading-[12px] font-bold text-text-inverse">
              {item.badgeCount! > 99 ? '99+' : item.badgeCount}
            </Text>
          </View>
        ) : item.showDot ? (
          <View className="h-2 w-2 rounded-full bg-status-danger" />
        ) : null}

        {isActive ? (
          <View className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-full bg-brand-700" />
        ) : null}
      </Pressable>
    );
  };

  if (isScrollable) {
    return (
      <View
        accessibilityRole="tablist"
        className={cn(
          'w-full bg-surface-primary border-b border-border-hairline',
          className
        )}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="flex-row items-center px-2"
        >
          {items.map(renderTab)}
        </ScrollView>
      </View>
    );
  }

  return (
    <View
      accessibilityRole="tablist"
      className={cn(
        'w-full flex-row items-center bg-surface-primary border-b border-border-hairline',
        className
      )}
    >
      {items.map(renderTab)}
    </View>
  );
}

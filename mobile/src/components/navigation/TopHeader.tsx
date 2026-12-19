import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Flex, Icon } from '@ant-design/react-native';
import type { IconNames } from '@ant-design/react-native/lib/icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, tw } from '../../lib/design';

export interface HeaderAction {
  icon: IconNames;
  accessibilityLabel: string;
  onPress: () => void;
}

export interface TopHeaderProps {
  title: string;
  actions?: HeaderAction[];
  searchValue?: string;
  searchPlaceholder?: string;
  onSearchChange?: (text: string) => void;
  onSearchPress?: () => void;
}

export function TopHeader({
  title,
  actions = [],
  searchValue,
  searchPlaceholder = 'Search...',
  onSearchChange,
  onSearchPress,
}: TopHeaderProps) {
  const insets = useSafeAreaInsets();
  const showSearch =
    onSearchChange !== undefined || onSearchPress !== undefined;

  return (
    <View
      style={{ paddingTop: insets.top }}
      className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
    >
      <Flex
        justify="between"
        align="center"
        style={{ height: spacing.headerHeight }}
        className="px-4"
      >
        <Text className="text-[22px] font-bold text-[#111827] tracking-[-0.4px]">
          {title}
        </Text>

        {actions.length > 0 ? (
          <Flex align="center" className="gap-4">
            {actions.map((action) => (
              <Pressable
                key={action.accessibilityLabel}
                accessibilityRole="button"
                accessibilityLabel={action.accessibilityLabel}
                onPress={action.onPress}
                className="p-1 active:opacity-60"
              >
                <Icon
                  name={action.icon}
                  size={22}
                  color={colors.text.primary}
                />
              </Pressable>
            ))}
          </Flex>
        ) : null}
      </Flex>

      {showSearch ? (
        <View className="px-4 pb-3">
          {onSearchPress && !onSearchChange ? (
            <Pressable
              onPress={onSearchPress}
              className={tw.input.searchPill}
            >
              <Icon
                name="search"
                size={16}
                color={colors.text.muted}
                style={{ marginRight: 8 }}
              />
              <View className="flex-1">
                <Text className="text-[14px] font-normal text-[#9CA3AF]">
                  {searchPlaceholder}
                </Text>
              </View>
            </Pressable>
          ) : (
            <Flex align="center" className={tw.input.searchPill}>
              <Icon
                name="search"
                size={16}
                color={colors.text.muted}
                style={{ marginRight: 8 }}
              />
              <TextInput
                value={searchValue}
                onChangeText={onSearchChange}
                placeholder={searchPlaceholder}
                placeholderTextColor={colors.text.muted}
                className="flex-1 text-[14px] text-[#111827] py-0"
              />
            </Flex>
          )}
        </View>
      ) : null}
    </View>
  );
}

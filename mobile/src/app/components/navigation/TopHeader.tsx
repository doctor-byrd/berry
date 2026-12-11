import React from 'react';
import { TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Box } from '../ui/box';
import { HStack } from '../ui/hstack';
import { Heading } from '../ui/heading';
import { Pressable } from '../ui/pressable';
import { colors, spacing, tw } from '../../lib/design';

export interface HeaderAction {
  icon: keyof typeof Ionicons.glyphMap;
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
    <Box
      style={{ paddingTop: insets.top }}
      className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
    >
      <HStack
        style={{ height: spacing.headerHeight }}
        className="px-4 items-center justify-between"
      >
        <Heading className="text-[22px] font-bold text-[#111827] tracking-[-0.4px]">
          {title}
        </Heading>

        {actions.length > 0 ? (
          <HStack className="items-center gap-4">
            {actions.map((action) => (
              <Pressable
                key={action.accessibilityLabel}
                accessibilityRole="button"
                accessibilityLabel={action.accessibilityLabel}
                onPress={action.onPress}
                className="p-1 active:opacity-60"
              >
                <Ionicons
                  name={action.icon}
                  size={23}
                  color={colors.text.primary}
                />
              </Pressable>
            ))}
          </HStack>
        ) : null}
      </HStack>

      {showSearch ? (
        <Box className="px-4 pb-3">
          {onSearchPress && !onSearchChange ? (
            <Pressable
              onPress={onSearchPress}
              className={tw.input.searchPill}
            >
              <Ionicons
                name="search"
                size={16}
                color={colors.text.muted}
                style={{ marginRight: 8 }}
              />
              <Box className="flex-1">
                <Heading className="text-[14px] font-normal text-[#9CA3AF]">
                  {searchPlaceholder}
                </Heading>
              </Box>
            </Pressable>
          ) : (
            <HStack className={tw.input.searchPill}>
              <Ionicons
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
            </HStack>
          )}
        </Box>
      ) : null}
    </Box>
  );
}

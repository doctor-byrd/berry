import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Box } from '../ui/box';
import { HStack } from '../ui/hstack';
import { VStack } from '../ui/vstack';
import { Pressable } from '../ui/pressable';
import { Text } from '../ui/text';
import { colors, spacing } from '../../lib/design';

type ExpoTabsTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

export type TabKey = 'index' | 'chats' | 'services' | 'profile';

interface TabMeta {
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
}

const TAB_CONFIG: Record<TabKey, TabMeta> = {
  index: {
    label: 'Home',
    activeIcon: 'home',
    inactiveIcon: 'home-outline',
  },
  chats: {
    label: 'Chats',
    activeIcon: 'chatbubbles',
    inactiveIcon: 'chatbubbles-outline',
  },
  services: {
    label: 'Services',
    activeIcon: 'grid',
    inactiveIcon: 'grid-outline',
  },
  profile: {
    label: 'Profile',
    activeIcon: 'person',
    inactiveIcon: 'person-outline',
  },
};

export interface CustomBottomTabBarProps extends ExpoTabsTabBarProps {
  unreadChatCount?: number;
}

export function BottomTabBar({
  state,
  navigation,
  unreadChatCount = 0,
}: CustomBottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <Box
      style={{
        paddingBottom: Math.max(insets.bottom, 6),
        minHeight: spacing.tabBarHeight + insets.bottom,
      }}
      className="bg-[#FFFFFF] border-t border-[#E5E7EB] pt-1.5"
    >
      <HStack className="items-center justify-around">
        {state.routes.map((route, index) => {
          const tabKey = route.name as TabKey;
          const meta = TAB_CONFIG[tabKey];
          if (!meta) return null;

          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          const showUnreadBadge = tabKey === 'chats' && unreadChatCount > 0;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={meta.label}
              onPress={onPress}
              onLongPress={onLongPress}
              className="flex-1 items-center justify-center py-1 active:opacity-75"
            >
              <VStack className="items-center justify-center relative">
                <Box className="relative items-center justify-center w-8 h-7">
                  <Ionicons
                    name={isFocused ? meta.activeIcon : meta.inactiveIcon}
                    size={23}
                    color={
                      isFocused ? colors.brand[700] : colors.text.secondary
                    }
                  />

                  {showUnreadBadge ? (
                    <Box className="absolute -top-1 -right-3 bg-[#EF4444] rounded-full min-w-[18px] h-[18px] px-1 items-center justify-center border border-[#FFFFFF]">
                      <Text className="text-[10px] font-bold text-[#FFFFFF] leading-[12px]">
                        {unreadChatCount > 99 ? '99+' : unreadChatCount}
                      </Text>
                    </Box>
                  ) : null}
                </Box>

                <Text
                  className={`text-[11px] mt-0.5 ${
                    isFocused
                      ? 'font-bold text-[#7214B8]'
                      : 'font-medium text-[#6B7280]'
                  }`}
                >
                  {meta.label}
                </Text>
              </VStack>
            </Pressable>
          );
        })}
      </HStack>
    </Box>
  );
}

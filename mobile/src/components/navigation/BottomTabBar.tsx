import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Badge, Flex, Icon } from '@ant-design/react-native';
import type { IconNames } from '@ant-design/react-native/lib/icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../../lib/design';

type ExpoTabsTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

export type TabKey = 'index' | 'chats' | 'services' | 'profile';

interface TabMeta {
  label: string;
  icon: IconNames;
}

const TAB_CONFIG: Record<TabKey, TabMeta> = {
  index: {
    label: 'Home',
    icon: 'home',
  },
  chats: {
    label: 'Chats',
    icon: 'message',
  },
  services: {
    label: 'Services',
    icon: 'appstore',
  },
  profile: {
    label: 'Profile',
    icon: 'user',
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
    <View
      style={{
        paddingBottom: Math.max(insets.bottom, 6),
        minHeight: spacing.tabBarHeight + insets.bottom,
      }}
      className="bg-[#FFFFFF] border-t border-[#E5E7EB] pt-1.5"
    >
      <Flex align="center" justify="around">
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
          const iconColor = isFocused
            ? colors.brand[700]
            : colors.text.secondary;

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
              <View className="items-center justify-center relative">
                <View className="relative items-center justify-center w-8 h-7">
                  <Icon name={meta.icon} size={22} color={iconColor} />

                  {showUnreadBadge ? (
                    <View className="absolute -top-1 -right-3.5">
                      <Badge
                        text={unreadChatCount}
                        overflowCount={99}
                        styles={{
                          textDom: {
                            backgroundColor: colors.status.danger,
                            minWidth: 18,
                            height: 18,
                            borderRadius: 9,
                            paddingHorizontal: 4,
                            borderWidth: 1,
                            borderColor: colors.surface.primary,
                          },
                          text: {
                            color: colors.text.inverse,
                            fontSize: 10,
                            fontWeight: '700',
                            lineHeight: 12,
                          },
                        }}
                      />
                    </View>
                  ) : null}
                </View>

                <Text
                  className={`text-[11px] mt-0.5 ${
                    isFocused
                      ? 'font-bold text-[#7214B8]'
                      : 'font-medium text-[#6B7280]'
                  }`}
                >
                  {meta.label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </Flex>
    </View>
  );
}

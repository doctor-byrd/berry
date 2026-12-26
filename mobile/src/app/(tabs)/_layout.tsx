import React, { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BottomNavigation, type BottomNavItem } from '../../components/ui';
import { platform } from '../../lib/api';
import { colors } from '../../lib/design';
import { useChatUnreadCounts } from '../../lib/unread-store';
import { xmppSession } from '../../lib/xmpp-client';

const TAB_CONFIG: Record<
  string,
  {
    label: string;
    activeIcon: keyof typeof Ionicons.glyphMap;
    inactiveIcon: keyof typeof Ionicons.glyphMap;
  }
> = {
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

export default function TabsLayout() {
  const { totalUnread } = useChatUnreadCounts();

  // Connect XMPP session as soon as user enters authenticated tabs so badges update on any tab
  useEffect(() => {
    let active = true;

    async function ensureXmppConnected() {
      try {
        if (xmppSession.getConnectionState() !== 'offline') return;
        const creds = await platform.comm.getCredentials();
        if (!active) return;
        await xmppSession.connect(creds);
      } catch {
        // Offline or credentials unavailable — REST queries continue working
      }
    }

    void ensureXmppConnected();
    return () => {
      active = false;
    };
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
      }}
      tabBar={({ state, navigation }) => {
        const items: BottomNavItem[] = state.routes.map((route) => {
          const config = TAB_CONFIG[route.name] ?? {
            label: route.name,
            activeIcon: 'ellipse',
            inactiveIcon: 'ellipse-outline',
          };

          return {
            key: route.name,
            label: config.label,
            badgeCount: route.name === 'chats' ? totalUnread : undefined,
            icon: (active) => (
              <Ionicons
                name={active ? config.activeIcon : config.inactiveIcon}
                size={22}
                color={active ? colors.brand[700] : colors.text.secondary}
              />
            ),
          };
        });

        const activeRoute = state.routes[state.index];

        return (
          <BottomNavigation
            items={items}
            activeKey={activeRoute?.name ?? 'index'}
            onSelect={(key) => {
              const targetRoute = state.routes.find((r) => r.name === key);
              if (!targetRoute) return;

              const event = navigation.emit({
                type: 'tabPress',
                target: targetRoute.key,
                canPreventDefault: true,
              });

              if (!event.defaultPrevented && activeRoute?.key !== key) {
                navigation.navigate(targetRoute.name);
              }
            }}
          />
        );
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="chats" options={{ title: 'Chats' }} />
      <Tabs.Screen name="services" options={{ title: 'Services' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

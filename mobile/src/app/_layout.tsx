import '../../global.css';
import React, { useEffect } from 'react';
import { ActivityIndicator } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { QueryClientProvider } from '@tanstack/react-query';
import { GluestackUIProvider } from '../components/ui/provider';
import { Box } from '../components/ui/box';
import { Text } from '../components/ui/text';
import { AuthProvider, useAuth } from '../components/auth/AuthContext';
import { queryClient } from '../lib/api';
import { colors, platform_name } from '../lib/design';

function AuthNavigationGate() {
  const { phase } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (phase === 'initializing') return;

    const currentRoot = segments[0];

    if (phase === 'unauthenticated') {
      if (currentRoot !== 'login') {
        router.replace('/login');
      }
      return;
    }

    if (phase === 'provisioning') {
      if (currentRoot !== 'provisioning') {
        router.replace('/provisioning');
      }
      return;
    }

    // phase === 'authenticated'
    if (currentRoot === 'login' || currentRoot === 'provisioning') {
      router.replace('/');
    }
  }, [phase, segments, router]);

  if (phase === 'initializing') {
    return (
      <Box className="flex-1 bg-[#FFFFFF] items-center justify-center px-4">
        <ActivityIndicator size="large" color={colors.brand[700]} />
        <Text className="text-[14px] text-[#6B7280] mt-3 font-medium">
          Loading {platform_name}...
        </Text>
      </Box>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.surface.primary },
      }}
    />
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <GluestackUIProvider mode="light">
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <StatusBar style="dark" />
              <AuthNavigationGate />
            </AuthProvider>
          </QueryClientProvider>
        </GluestackUIProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

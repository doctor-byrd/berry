import '../../global.css';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '../components/auth/AuthContext';
import { Spinner } from '../components/ui';
import { queryClient } from '../lib/api';
import { colors, platform_name } from '../lib/design';

SplashScreen.preventAutoHideAsync();

function AuthNavigationGate() {
  const { phase } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (phase === 'initializing') return;

    SplashScreen.hideAsync();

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
      <View className="flex-1 items-center justify-center bg-surface-primary px-4">
        <Spinner size="lg" tone="brand" label={`Loading ${platform_name}...`} />
      </View>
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
      <SafeAreaProvider>
        <KeyboardProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <StatusBar style="dark" />
              <AuthNavigationGate />
            </AuthProvider>
          </QueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

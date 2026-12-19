import '../../global.css';
import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { QueryClientProvider } from '@tanstack/react-query';
import { Provider as AntProvider } from '@ant-design/react-native';
import { AuthProvider, useAuth } from '../components/auth/AuthContext';
import { queryClient } from '../lib/api';
import { colors, platform_name, antTheme } from '../lib/design';

SplashScreen.preventAutoHideAsync();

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
      <View className="flex-1 bg-[#FFFFFF] items-center justify-center px-4">
        <ActivityIndicator size="large" color={colors.brand[700]} />
        <Text className="text-[14px] text-[#6B7280] mt-3 font-medium">
          Loading {platform_name}...
        </Text>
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
  const [fontsLoaded, fontError] = useFonts({
    antoutline: require('@ant-design/icons-react-native/fonts/antoutline.ttf'),
    antfill: require('@ant-design/icons-react-native/fonts/antfill.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <AntProvider theme={antTheme}>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <StatusBar style="dark" />
              <AuthNavigationGate />
            </AuthProvider>
          </QueryClientProvider>
        </AntProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
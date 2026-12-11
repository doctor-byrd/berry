import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { QueryClient } from '@tanstack/react-query';
import {
  AuthTokens,
  createPlatformClient,
  PlatformClient,
  SdkError,
  TokenStorage,
} from '@project/platform-sdk';

const TOKEN_STORAGE_KEY = 'berry.auth.tokens';

/**
 * Resolves the BFF base URL across Web, iOS Simulator, Android Emulator, and physical devices.
 */
function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  // Android emulators route host machine loopback through 10.0.2.2
  if (Platform.OS === 'android') {
    return 'http://10.0.2';
  }

  return 'http://localhost:3000/api';
}

export const API_BASE_URL = resolveApiBaseUrl();

/**
 * In-memory fallback for SSR / restricted browser contexts.
 */
const memoryStorage = new Map<string, string>();

/**
 * Cross-platform TokenStorage adapter:
 * - Native (iOS / Android): encrypted OS keychain via expo-secure-store
 * - Web: window.localStorage with safe in-memory fallback
 */
export const tokenStorage: TokenStorage = {
  async getTokens(): Promise<AuthTokens | null> {
    try {
      let raw: string | null = null;

      if (Platform.OS === 'web') {
        raw =
          typeof window !== 'undefined' && window.localStorage
            ? window.localStorage.getItem(TOKEN_STORAGE_KEY)
            : memoryStorage.get(TOKEN_STORAGE_KEY) ?? null;
      } else {
        raw = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
      }

      if (!raw) return null;
      return JSON.parse(raw) as AuthTokens;
    } catch {
      return null;
    }
  },

  async setTokens(tokens: AuthTokens): Promise<void> {
    const serialized = JSON.stringify(tokens);

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, serialized);
      } else {
        memoryStorage.set(TOKEN_STORAGE_KEY, serialized);
      }
      return;
    }

    await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, serialized);
  },

  async clearTokens(): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      } else {
        memoryStorage.delete(TOKEN_STORAGE_KEY);
      }
      return;
    }

    await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
  },
};

/**
 * Lightweight listener registry so AuthContext can react immediately
 * when single-flight 401 refresh fails inside HttpClient.
 */
type SessionExpiredListener = () => void | Promise<void>;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

export function subscribeSessionExpired(
  listener: SessionExpiredListener,
): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

/**
 * Singleton Berry Platform SDK client shared across all screens & hooks.
 */
export const platform: PlatformClient = createPlatformClient({
  baseUrl: API_BASE_URL,
  tokenStorage,
  onSessionExpired: async () => {
    await tokenStorage.clearTokens();
    for (const listener of sessionExpiredListeners) {
      await listener();
    }
  },
});

/**
 * Shared TanStack Query client with SdkError-aware retry logic.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // 30s default freshness
      gcTime: 5 * 60_000, // 5m cache retention
      retry: (failureCount, error) => {
        if (error instanceof SdkError) {
          // Never retry auth, permission, validation, or missing-resource errors
          if (
            error.status === 401 ||
            error.status === 403 ||
            error.status === 404 ||
            error.status === 422
          ) {
            return false;
          }
        }
        return failureCount < 2;
      },
      refetchOnReconnect: true,
    },
    mutations: {
      retry: false,
    },
  },
});

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import WebView, {
  WebViewMessageEvent,
  WebViewNavigation,
} from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { MiniAppLaunchBundle } from '@project/miniapp-sdk';

import { Box } from '../ui/box';
import { HStack } from '../ui/hstack';
import { VStack } from '../ui/vstack';
import { Text } from '../ui/text';
import { Pressable } from '../ui/pressable';
import { Image } from '../ui/image';
import { SafeAreaView } from '../ui/safe-area-view';

import { PreparedMiniAppBundle } from '../../lib/bundle-manager';
import {
  buildMiniAppBridgeScript,
  serializeBridgeResponseScript,
} from '../../lib/brirdge-script';
import {
  handleMiniAppBridgeMessage,
  MiniAppHostCallbacks,
} from '../../lib/bridge-handler';
import { colors, tw } from '../../lib/design';

export interface MiniAppWebViewHostProps {
  launch: MiniAppLaunchBundle;
  bundle: PreparedMiniAppBundle;
  callbacks: MiniAppHostCallbacks;
  onClose: () => void;
}

export function MiniAppWebViewHost({
  launch,
  bundle,
  callbacks,
  onClose,
}: MiniAppWebViewHostProps) {
  const webViewRef = useRef<WebView>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const injectedBridgeScript = useMemo(() => buildMiniAppBridgeScript(), []);

  const handleMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      const response = await handleMiniAppBridgeMessage(
        event.nativeEvent.data,
        launch,
        callbacks,
      );

      if (response && webViewRef.current) {
        webViewRef.current.injectJavaScript(
          serializeBridgeResponseScript(response),
        );
      }
    },
    [launch, callbacks],
  );

  const handleShouldStartLoad = useCallback(
    (request: WebViewNavigation) => {
      const { url } = request;

      // Allow initial and internal navigation strictly inside this bundle's directory
      if (url.startsWith(bundle.bundleDirUri) || url === 'about:blank') {
        return true;
      }

      // Block navigation to sibling local files outside this Mini App's folder
      if (url.startsWith('file://')) {
        return false;
      }

      // Open external http(s) links in the OS in-app browser if domain is allowlisted
      if (url.startsWith('https://') || url.startsWith('http://')) {
        try {
          const hostname = new URL(url).hostname;
          const isAllowed =
            bundle.allowedDomains.length === 0 ||
            bundle.allowedDomains.some(
              (d) => hostname === d || hostname.endsWith(`.${d}`),
            );
          if (isAllowed) {
            void WebBrowser.openBrowserAsync(url);
          }
        } catch {
          // Ignore malformed external URLs
        }
        return false;
      }

      return false;
    },
    [bundle.bundleDirUri, bundle.allowedDomains],
  );

  return (
    <SafeAreaView className={`flex-1 ${tw.surface.primary}`} edges={['top']}>
      {/* LINE-inspired 56px Top Header Bar (always native so guest cannot trap user) */}
      <HStack
        className={`h-14 px-4 ${tw.surface.primary} ${tw.border.dividerBottom} items-center justify-between`}
      >
        <HStack className="items-center flex-1 mr-3" space="sm">
          <Box className="w-9 h-9 rounded-xl bg-[#F6EBFE] items-center justify-center overflow-hidden">
            {launch.app.iconUrl ? (
              <Image
                source={{ uri: launch.app.iconUrl }}
                alt={launch.app.name}
                className="w-9 h-9"
              />
            ) : (
              <Ionicons name="apps" size={18} color={colors.brand[700]} />
            )}
          </Box>

          <VStack className="flex-1">
            <HStack className="items-center" space="xs">
              <Text
                className="text-[15px] font-semibold text-[#111827]"
                numberOfLines={1}
              >
                {launch.app.name}
              </Text>
              <Ionicons
                name="shield-checkmark"
                size={14}
                color={colors.status.success}
              />
            </HStack>
            <Text className="text-[11px] text-[#6B7280]" numberOfLines={1}>
              v{launch.version} • Verified Sandbox
            </Text>
          </VStack>
        </HStack>

        <Pressable
          onPress={onClose}
          accessibilityLabel="Close Mini App"
          className="w-9 h-9 rounded-full bg-[#F5F6F8] active:bg-[#EBEDF0] items-center justify-center"
        >
          <Ionicons name="close" size={20} color={colors.text.primary} />
        </Pressable>
      </HStack>

      {/* Hardened Local Bundle WebView */}
      <Box className="flex-1 bg-[#F5F6F8]">
        {loadError ? (
          <VStack className="flex-1 items-center justify-center px-6" space="md">
            <Ionicons
              name="alert-circle-outline"
              size={40}
              color={colors.status.danger}
            />
            <Text className="text-[15px] font-semibold text-[#111827] text-center">
              Unable to load {launch.app.name}
            </Text>
            <Text className="text-[13px] text-[#6B7280] text-center">
              {loadError}
            </Text>
            <Pressable onPress={onClose} className={tw.button.primary}>
              <Text className={tw.button.primaryText}>Close Mini App</Text>
            </Pressable>
          </VStack>
        ) : (
          <WebView
            ref={webViewRef}
            source={{ uri: bundle.entryPointUri }}
            allowingReadAccessToURL={bundle.bundleDirUri}
            originWhitelist={['file://*']}
            allowFileAccess={true}
            allowFileAccessFromFileURLs={false}
            allowUniversalAccessFromFileURLs={false}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            injectedJavaScriptBeforeContentLoaded={injectedBridgeScript}
            onMessage={handleMessage}
            onShouldStartLoadWithRequest={handleShouldStartLoad}
            onLoadStart={() => setIsLoading(true)}
            onLoadEnd={() => setIsLoading(false)}
            onError={(e) => {
              setIsLoading(false);
              setLoadError(
                e.nativeEvent.description || 'WebView rendering error',
              );
            }}
            style={{ flex: 1, backgroundColor: colors.surface.primary }}
          />
        )}

        {isLoading && !loadError && (
          <Box className="absolute inset-0 bg-white/80 items-center justify-center">
            <ActivityIndicator size="large" color={colors.brand[700]} />
          </Box>
        )}
      </Box>
    </SafeAreaView>
  );
}

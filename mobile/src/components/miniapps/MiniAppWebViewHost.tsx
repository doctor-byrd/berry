import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import WebView, {
  WebViewMessageEvent,
  WebViewNavigation,
} from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { MiniAppLaunchBundle } from '@project/miniapp-sdk';
import { Empty, IconButton, Spinner, TopNavigation } from '../ui';
import { PreparedMiniAppBundle } from '../../lib/bundle-manager';
import {
  buildMiniAppBridgeScript,
  serializeBridgeResponseScript,
} from '../../lib/bridge-script';
import {
  handleMiniAppBridgeMessage,
  MiniAppHostCallbacks,
} from '../../lib/bridge-handler';
import { useMiniAppDataRooms } from '../../lib/use-miniapp-datarooms';
import { colors } from '../../lib/design';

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

  const injectScript = useCallback((js: string) => {
    webViewRef.current?.injectJavaScript(js);
  }, []);

  const mergedCallbacks = useMiniAppDataRooms({
    launch,
    baseCallbacks: callbacks,
    injectScript,
  });

  const handleMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      const response = await handleMiniAppBridgeMessage(
        event.nativeEvent.data,
        launch,
        mergedCallbacks,
      );

      if (response && webViewRef.current) {
        webViewRef.current.injectJavaScript(
          serializeBridgeResponseScript(response),
        );
      }
    },
    [launch, mergedCallbacks],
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
    <View className="flex-1 bg-surface-primary">
      {/* Native 56px Top Header Bar (always host-controlled so guest cannot trap user) */}
      <TopNavigation
        variant="sub"
        bordered
        leftSlot={
          <View className="h-9 w-9 items-center justify-center overflow-hidden rounded-squircle border border-border-hairline bg-brand-50">
            {launch.app.iconUrl ? (
              <Image
                source={{ uri: launch.app.iconUrl }}
                accessibilityLabel={launch.app.name}
                className="h-9 w-9"
                resizeMode="cover"
              />
            ) : (
              <Ionicons
                name="apps-outline"
                size={18}
                color={colors.brand[700]}
              />
            )}
          </View>
        }
        centerSlot={
          <View className="flex-1 justify-center">
            <View className="flex-row items-center gap-1">
              <Text
                numberOfLines={1}
                className="flex-shrink text-[15px] leading-[20px] font-semibold text-text-primary"
              >
                {launch.app.name}
              </Text>
              <Ionicons
                name="shield-checkmark"
                size={14}
                color={colors.status.success}
              />
            </View>
            <Text
              numberOfLines={1}
              className="text-[11px] leading-[14px] text-text-secondary"
            >
              v{launch.version} • Verified Sandbox
            </Text>
          </View>
        }
        rightSlot={
          <IconButton
            accessibilityLabel="Close Mini App"
            onPress={onClose}
            icon={
              <Ionicons name="close" size={20} color={colors.text.primary} />
            }
            className="bg-surface-secondary"
          />
        }
      />

      {/* Hardened Local Bundle WebView */}
      <View className="relative flex-1 bg-surface-secondary">
        {loadError ? (
          <Empty
            icon={
              <Ionicons
                name="alert-circle-outline"
                size={28}
                color={colors.status.danger}
              />
            }
            title={`Unable to load ${launch.app.name}`}
            description={loadError}
            actionLabel="Close Mini App"
            onAction={onClose}
          />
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

        {isLoading && !loadError ? (
          <View className="absolute inset-0 items-center justify-center bg-surface-primary/80">
            <Spinner size="lg" tone="brand" />
          </View>
        ) : null}
      </View>
    </View>
  );
}

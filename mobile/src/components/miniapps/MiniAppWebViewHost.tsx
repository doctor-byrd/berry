import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView, {
  WebViewMessageEvent,
  WebViewNavigation,
} from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';
import { Button, Flex, Icon } from '@ant-design/react-native';
import { MiniAppLaunchBundle } from '@project/miniapp-sdk';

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
    <SafeAreaView className={`flex-1 ${tw.surface.primary}`} edges={['top']}>
      {/* 56px Top Header Bar (always native so guest cannot trap user) */}
      <Flex
        justify="between"
        align="center"
        className={`h-14 px-4 ${tw.surface.primary} ${tw.border.dividerBottom}`}
      >
        <Flex align="center" className="flex-1 mr-3 gap-2.5">
          <View className="w-9 h-9 rounded-xl bg-[#F6EBFE] items-center justify-center overflow-hidden">
            {launch.app.iconUrl ? (
              <Image
                source={{ uri: launch.app.iconUrl }}
                accessibilityLabel={launch.app.name}
                className="w-9 h-9"
              />
            ) : (
              <Icon name="appstore" size={18} color={colors.brand[700]} />
            )}
          </View>

          <View className="flex-1">
            <Flex align="center" className="gap-1">
              <Text
                className="text-[15px] font-semibold text-[#111827]"
                numberOfLines={1}
              >
                {launch.app.name}
              </Text>
              <Icon
                name="safety-certificate"
                size={14}
                color={colors.status.success}
              />
            </Flex>
            <Text className="text-[11px] text-[#6B7280]" numberOfLines={1}>
              v{launch.version} • Verified Sandbox
            </Text>
          </View>
        </Flex>

        <Pressable
          onPress={onClose}
          accessibilityLabel="Close Mini App"
          className="w-9 h-9 rounded-full bg-[#F5F6F8] active:bg-[#EBEDF0] items-center justify-center"
        >
          <Icon name="close" size={18} color={colors.text.primary} />
        </Pressable>
      </Flex>

      {/* Hardened Local Bundle WebView */}
      <View className="flex-1 bg-[#F5F6F8]">
        {loadError ? (
          <View className="flex-1 items-center justify-center px-6 gap-3">
            <Icon
              name="exclamation-circle"
              size={40}
              color={colors.status.danger}
            />
            <Text className="text-[15px] font-semibold text-[#111827] text-center">
              Unable to load {launch.app.name}
            </Text>
            <Text className="text-[13px] text-[#6B7280] text-center">
              {loadError}
            </Text>
            <Button
              type="primary"
              onPress={onClose}
              style={{
                height: 44,
                borderRadius: 12,
                paddingHorizontal: 24,
                backgroundColor: colors.brand[700],
                borderColor: colors.brand[700],
              }}
            >
              Close Mini App
            </Button>
          </View>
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
          <View className="absolute inset-0 bg-white/80 items-center justify-center">
            <ActivityIndicator size="large" color={colors.brand[700]} />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

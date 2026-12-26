import React from 'react';
import { Image, Text, View } from 'react-native';
import { StickerStanzaPayload } from '@project/platform-sdk';

export interface StickerBubbleProps {
  sticker: StickerStanzaPayload;
}

export function StickerBubble({ sticker }: StickerBubbleProps) {
  return (
    <View className="h-[132px] w-[132px] items-center justify-center p-1">
      {sticker.assetUrl ? (
        <Image
          source={{ uri: sticker.assetUrl }}
          accessibilityLabel={sticker.altText || 'Sticker'}
          className="h-[124px] w-[124px]"
          resizeMode="contain"
        />
      ) : (
        <View className="rounded-lg bg-brand-50 px-3 py-2">
          <Text className="text-[13px] leading-[18px] font-medium text-brand-700">
            {sticker.altText || 'Sticker'}
          </Text>
        </View>
      )}
    </View>
  );
}

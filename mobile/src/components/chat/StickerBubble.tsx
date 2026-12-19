import React from 'react';
import { Image, Text, View } from 'react-native';
import { StickerStanzaPayload } from '@project/platform-sdk';

export interface StickerBubbleProps {
  sticker: StickerStanzaPayload;
}

export function StickerBubble({ sticker }: StickerBubbleProps) {
  return (
    <View className="w-[132px] h-[132px] items-center justify-center p-1">
      {sticker.assetUrl ? (
        <Image
          source={{ uri: sticker.assetUrl }}
          accessibilityLabel={sticker.altText || 'Sticker'}
          className="w-[124px] h-[124px]"
          resizeMode="contain"
        />
      ) : (
        <View className="bg-[#F6EBFE] rounded-2xl px-3 py-2">
          <Text className="text-[13px] font-medium text-[#7214B8]">
            {sticker.altText || 'Sticker'}
          </Text>
        </View>
      )}
    </View>
  );
}

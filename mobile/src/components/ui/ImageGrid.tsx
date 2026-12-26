import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { cn } from './cn';

export interface ImageGridItem {
  id: string;
  uri: string;
  aspectRatio?: number;
}

export interface ImageGridProps {
  images: ImageGridItem[];
  /** Maximum tiles rendered before showing '+N' scrim (default 4 for chat bubbles, 9 for feeds) */
  maxVisible?: number;
  onPressImage?: (index: number, item: ImageGridItem) => void;
  className?: string;
}

export function ImageGrid({
  images,
  maxVisible = 4,
  onPressImage,
  className,
}: ImageGridProps) {
  if (images.length === 0) return null;

  const visible = images.slice(0, maxVisible);
  const overflowCount = Math.max(0, images.length - maxVisible);

  const renderTile = (
    item: ImageGridItem,
    index: number,
    tileClassName: string
  ) => {
    const isLastWithOverflow =
      index === visible.length - 1 && overflowCount > 0;

    return (
      <Pressable
        key={item.id}
        accessibilityRole="button"
        accessibilityLabel={`Image ${index + 1} of ${images.length}`}
        onPress={() => onPressImage?.(index, item)}
        className={cn('relative overflow-hidden bg-surface-tertiary', tileClassName)}
      >
        <Image
          source={{ uri: item.uri }}
          className="h-full w-full"
          resizeMode="cover"
        />
        {isLastWithOverflow ? (
          <View className="absolute inset-0 items-center justify-center bg-[#111827]/60">
            <Text className="text-[18px] font-bold text-text-inverse">
              +{overflowCount}
            </Text>
          </View>
        ) : null}
      </Pressable>
    );
  };

  // 1 Image: Aspect-preserved single card clamped to min/max height bounds
  if (visible.length === 1) {
    const single = visible[0];
    const ratio = single.aspectRatio ?? 4 / 3;
    return (
      <View
        className={cn(
          'w-full overflow-hidden rounded-lg bg-surface-tertiary',
          className
        )}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Image 1 of 1"
          onPress={() => onPressImage?.(0, single)}
        >
          <Image
            source={{ uri: single.uri }}
            style={{ aspectRatio: ratio }}
            className="w-full min-h-[140px] max-h-[280px]"
            resizeMode="cover"
          />
        </Pressable>
      </View>
    );
  }

  // 2 Images: Equal side-by-side columns with 2px inner gutter
  if (visible.length === 2) {
    return (
      <View
        className={cn(
          'h-[180px] w-full flex-row overflow-hidden rounded-lg gap-0.5',
          className
        )}
      >
        {visible.map((img, idx) => renderTile(img, idx, 'flex-1 h-full'))}
      </View>
    );
  }

  // 3 Images: 1 large leading tile + 2 stacked trailing tiles
  if (visible.length === 3) {
    return (
      <View
        className={cn(
          'h-[200px] w-full flex-row overflow-hidden rounded-lg gap-0.5',
          className
        )}
      >
        {renderTile(visible[0], 0, 'flex-[1.35] h-full')}
        <View className="flex-1 h-full gap-0.5">
          {renderTile(visible[1], 1, 'flex-1 w-full')}
          {renderTile(visible[2], 2, 'flex-1 w-full')}
        </View>
      </View>
    );
  }

  // 4+ Images: 2x2 grid (or 3-column grid when maxVisible > 4)
  const isThreeCol = visible.length > 4;

  return (
    <View
      className={cn(
        'w-full flex-row flex-wrap overflow-hidden rounded-lg gap-0.5',
        className
      )}
    >
      {visible.map((img, idx) =>
        renderTile(
          img,
          idx,
          isThreeCol ? 'w-[32.8%] aspect-square' : 'w-[49.5%] aspect-square'
        )
      )}
    </View>
  );
}

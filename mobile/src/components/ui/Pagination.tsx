import React from 'react';
import { Text, View } from 'react-native';
import { cn } from './cn';

export interface PaginationProps {
  /** 0-based active page index */
  currentIndex: number;
  total: number;
  /** Force 'dots' or 'counter'; defaults to 'dots' for <= 6 pages and 'counter' for > 6 */
  variant?: 'dots' | 'counter';
  /** High-contrast styling when overlaid on dark photos or banners */
  overMedia?: boolean;
  className?: string;
}

export function Pagination({
  currentIndex,
  total,
  variant,
  overMedia = false,
  className,
}: PaginationProps) {
  if (total <= 1) return null;

  const safeIndex = Math.max(0, Math.min(total - 1, currentIndex));
  const resolvedVariant = variant ?? (total > 6 ? 'counter' : 'dots');

  if (resolvedVariant === 'counter') {
    return (
      <View
        accessibilityLabel={`Page ${safeIndex + 1} of ${total}`}
        className={cn(
          'self-center rounded-full bg-[#111827]/[0.72] px-2.5 py-1',
          className
        )}
      >
        <Text className="text-[11px] leading-[14px] font-bold text-text-inverse">
          {safeIndex + 1} / {total}
        </Text>
      </View>
    );
  }

  return (
    <View
      accessibilityLabel={`Page ${safeIndex + 1} of ${total}`}
      className={cn('flex-row items-center justify-center gap-1.5', className)}
    >
      {Array.from({ length: total }).map((_, idx) => {
        const isActive = idx === safeIndex;
        return (
          <View
            key={idx}
            className={cn(
              'h-1.5 rounded-full',
              isActive
                ? overMedia
                  ? 'w-4 bg-surface-primary'
                  : 'w-4 bg-brand-700'
                : overMedia
                  ? 'w-1.5 bg-white/50'
                  : 'w-1.5 bg-surface-tertiary'
            )}
          />
        );
      })}
    </View>
  );
}

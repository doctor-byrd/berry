import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { colors, elevation, motion } from '../../lib/design';
import { cn } from './cn';

export interface SwitchProps {
  value: boolean;
  onValueChange: (nextValue: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
  className?: string;
}

export function Switch({
  value,
  onValueChange,
  label,
  description,
  disabled = false,
  accessibilityLabel,
  className,
}: SwitchProps) {
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, {
      duration: motion.duration.fast,
    });
  }, [value, progress]);

  const inputRange = Array.of(0, 1);

  const trackAnimatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      inputRange,
      [colors.surface.tertiary, colors.brand['700']]
    ),
  }));

  const thumbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * 20 }],
  }));

  const handleToggle = () => {
    if (disabled) return;
    onValueChange(!value);
  };

  const control = (
    <Animated.View
      style={trackAnimatedStyle}
      className={cn(
        'h-6 w-11 justify-center rounded-full p-0.5',
        disabled && 'opacity-50'
      )}
    >
      <Animated.View
        style={[elevation.raised, thumbAnimatedStyle]}
        className="h-5 w-5 rounded-full bg-surface-primary"
      />
    </Animated.View>
  );

  if (!label && !description) {
    return (
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ checked: value, disabled }}
        disabled={disabled}
        onPress={handleToggle}
        hitSlop={8}
        className={className}
      >
        {control}
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={handleToggle}
      className={cn(
        'min-h-[44px] flex-row items-center justify-between gap-3',
        className
      )}
    >
      <View className="flex-1">
        {label ? (
          <Text
            className={cn(
              'text-[15px] leading-[20px] font-medium',
              disabled ? 'text-text-muted' : 'text-text-primary'
            )}
          >
            {label}
          </Text>
        ) : null}
        {description ? (
          <Text
            className={cn(
              'mt-0.5 text-[13px] leading-[18px]',
              disabled ? 'text-text-muted' : 'text-text-secondary'
            )}
          >
            {description}
          </Text>
        ) : null}
      </View>

      {control}
    </Pressable>
  );
}

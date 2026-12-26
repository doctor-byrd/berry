import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, elevation } from '../../lib/design';
import { cn } from './cn';

export interface FabSubAction {
  key: string;
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
}

export interface FloatingActionButtonProps {
  /** Single-action icon for 1-Depth FAB (ignored when subActions are provided, which enforces '+' icon) */
  icon?: React.ReactNode;
  accessibilityLabel: string;
  onPress?: () => void;
  /** Pass 3–6 sub-actions to enable 2-Depth Expandable FAB mode */
  subActions?: FabSubAction[];
  /** Set true when BottomNavigation is visible on the screen so FAB sits 16px above it */
  hasBottomNav?: boolean;
  className?: string;
}

export function FloatingActionButton({
  icon,
  accessibilityLabel,
  onPress,
  subActions,
  hasBottomNav = false,
  className,
}: FloatingActionButtonProps) {
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);

  const isExpandable = Array.isArray(subActions) && subActions.length > 0;

  if (__DEV__ && isExpandable && (subActions.length < 3 || subActions.length > 6)) {
    console.warn(
      `[Berry Design System] 2-Depth FAB expects 3 to 6 sub-actions (received ${subActions.length}).`
    );
  }

  const visibleSubActions = isExpandable ? subActions.slice(0, 6) : [];
  const bottomPosition =
    (hasBottomNav ? 60 : 0) + Math.max(insets.bottom, 0) + 16;

  const handleMainPress = () => {
    if (isExpandable) {
      setExpanded((prev) => !prev);
    } else {
      onPress?.();
    }
  };

  return (
    <>
      {expanded ? (
        <Pressable
          accessibilityLabel="Close action menu"
          onPress={() => setExpanded(false)}
          className="absolute inset-0 z-30 bg-[#111827]/25"
        />
      ) : null}

      <View
        pointerEvents="box-none"
        style={{ bottom: bottomPosition, right: 16 }}
        className={cn('absolute z-40 items-end gap-3', className)}
      >
        {expanded
          ? visibleSubActions.map((action) => (
              <Pressable
                key={action.key}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                onPress={() => {
                  setExpanded(false);
                  action.onPress();
                }}
                className="flex-row items-center gap-3"
              >
                <View
                  style={elevation.floating}
                  className="rounded-lg bg-surface-primary border border-border-hairline px-3 py-1.5"
                >
                  <Text className="text-[13px] leading-[18px] font-semibold text-text-primary">
                    {action.label}
                  </Text>
                </View>

                <View
                  style={elevation.floating}
                  className="h-11 w-11 items-center justify-center rounded-full bg-surface-primary border border-border-hairline"
                >
                  {action.icon}
                </View>
              </Pressable>
            ))
          : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ expanded: isExpandable ? expanded : undefined }}
          onPress={handleMainPress}
          style={elevation.floating}
          className="h-14 w-14 items-center justify-center rounded-full bg-brand-700 active:bg-brand-900"
        >
          {isExpandable ? (
            <View style={{ transform: [{ rotate: expanded ? '45deg' : '0deg' }] }}>
              <Ionicons name="add" size={28} color={colors.text.inverse} />
            </View>
          ) : (
            icon ?? (
              <Ionicons name="add" size={28} color={colors.text.inverse} />
            )
          )}
        </Pressable>
      </View>
    </>
  );
}

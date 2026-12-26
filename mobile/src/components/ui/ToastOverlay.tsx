import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, elevation } from '../../lib/design';
import { cn } from './cn';

export interface ToastOverlayProps {
  visible: boolean;
  message: string;
  icon?: 'success' | 'warning' | 'none' | React.ReactNode;
  position?: 'bottom' | 'center';
  duration?: number;
  onDismiss: () => void;
}

export function ToastOverlay({
  visible,
  message,
  icon = 'none',
  position = 'bottom',
  duration = 2000,
  onDismiss,
}: ToastOverlayProps) {
  useEffect(() => {
    if (!visible || duration <= 0) return;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [visible, duration, onDismiss]);

  if (!visible) return null;

  const renderIcon = () => {
    if (icon === 'none' || !icon) return null;
    if (icon === 'success') {
      return (
        <Ionicons
          name="checkmark-circle"
          size={18}
          color={colors.status.success}
        />
      );
    }
    if (icon === 'warning') {
      return (
        <Ionicons
          name="alert-circle"
          size={18}
          color={colors.status.warning}
        />
      );
    }
    return icon;
  };

  return (
    <View
      pointerEvents="none"
      className={cn(
        'absolute left-6 right-6 z-50 items-center',
        position === 'center' ? 'top-1/2 -mt-5' : 'bottom-28'
      )}
    >
      <View
        style={elevation.floating}
        className="flex-row items-center rounded-full bg-[#111827]/[0.88] px-4 py-2.5 gap-2"
      >
        {renderIcon()}
        <Text
          numberOfLines={1}
          className="text-[13px] leading-[18px] font-medium text-text-inverse"
        >
          {message}
        </Text>
      </View>
    </View>
  );
}

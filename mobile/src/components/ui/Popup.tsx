import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { elevation } from '../../lib/design';
import { BoxButton, type BoxButtonVariant } from './BoxButton';
import { cn } from './cn';

export interface PopupAction {
  label: string;
  onPress: () => void;
  variant?: BoxButtonVariant;
  loading?: boolean;
}

export interface PopupProps {
  visible: boolean;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  primaryAction: PopupAction;
  secondaryAction?: PopupAction;
  /** 'horizontal' places secondary left / primary right; 'vertical' stacks primary on top */
  actionLayout?: 'horizontal' | 'vertical';
  dismissOnBackdropPress?: boolean;
  onDismiss?: () => void;
}

export function Popup({
  visible,
  title,
  description,
  icon,
  primaryAction,
  secondaryAction,
  actionLayout = 'horizontal',
  dismissOnBackdropPress = true,
  onDismiss,
}: PopupProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View className="flex-1 items-center justify-center bg-[#111827]/50 px-7">
        {dismissOnBackdropPress && onDismiss ? (
          <Pressable
            accessibilityLabel="Dismiss dialog"
            onPress={onDismiss}
            className="absolute inset-0"
          />
        ) : null}

        <View
          accessibilityViewIsModal
          style={elevation.modal}
          className="w-full max-w-[320px] rounded-2xl bg-surface-primary p-6"
        >
          {icon ? (
            <View className="mb-3 items-center justify-center">{icon}</View>
          ) : null}

          <Text className="text-center text-[17px] leading-[22px] font-semibold text-text-primary">
            {title}
          </Text>

          {description ? (
            <Text className="mt-2 text-center text-[14px] leading-[20px] text-text-secondary">
              {description}
            </Text>
          ) : null}

          <View
            className={cn(
              'mt-5',
              actionLayout === 'vertical' || !secondaryAction
                ? 'flex-col gap-2.5'
                : 'flex-row items-center gap-2.5'
            )}
          >
            {actionLayout === 'vertical' ? (
              <>
                <BoxButton
                  label={primaryAction.label}
                  variant={primaryAction.variant ?? 'primary'}
                  size="md"
                  fullWidth
                  loading={primaryAction.loading}
                  onPress={primaryAction.onPress}
                />
                {secondaryAction ? (
                  <BoxButton
                    label={secondaryAction.label}
                    variant={secondaryAction.variant ?? 'outline'}
                    size="md"
                    fullWidth
                    loading={secondaryAction.loading}
                    onPress={secondaryAction.onPress}
                  />
                ) : null}
              </>
            ) : (
              <>
                {secondaryAction ? (
                  <BoxButton
                    label={secondaryAction.label}
                    variant={secondaryAction.variant ?? 'outline'}
                    size="md"
                    loading={secondaryAction.loading}
                    onPress={secondaryAction.onPress}
                    className="flex-1"
                  />
                ) : null}
                <BoxButton
                  label={primaryAction.label}
                  variant={primaryAction.variant ?? 'primary'}
                  size="md"
                  loading={primaryAction.loading}
                  onPress={primaryAction.onPress}
                  className={secondaryAction ? 'flex-1' : 'w-full'}
                />
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

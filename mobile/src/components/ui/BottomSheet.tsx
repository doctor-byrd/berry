import React, { forwardRef, useCallback, useMemo } from 'react';
import { Text, View } from 'react-native';
import GorhomBottomSheet, {
  BottomSheetBackdrop,
  BottomSheetFooter,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
  type BottomSheetFooterProps,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, elevation, radius } from '../../lib/design';
import { cn } from './cn';
import { IconButton } from './IconButton';

export interface BottomSheetProps {
  /** 'modal' renders a blocking scrim; 'interactive' omits scrim so underlying screen remains interactive */
  mode?: 'modal' | 'interactive';
  snapPoints?: (string | number)[];
  initialIndex?: number;
  enableDynamicSizing?: boolean;
  /** Shows top drag handlebar (surface-tertiary) for expandable sheets */
  showHandlebar?: boolean;
  title?: string;
  /** Optional custom header (e.g., SearchBar or Tabs) replacing standard nav bar */
  customHeader?: React.ReactNode;
  onBack?: () => void;
  onClose?: () => void;
  /** Task-progression action on right; when present, Close (X) automatically moves to the far left per spec */
  headerRightAction?: React.ReactNode;
  /** Up to 3 confirmation checkboxes rendered above footerButton */
  footerCheckboxes?: React.ReactNode[];
  footerButton?: React.ReactNode;
  onChange?: (index: number) => void;
  children: React.ReactNode;
}

export const BottomSheet = forwardRef<GorhomBottomSheet, BottomSheetProps>(
  function BottomSheet(
    {
      mode = 'modal',
      snapPoints,
      initialIndex = -1,
      enableDynamicSizing = true,
      showHandlebar = true,
      title,
      customHeader,
      onBack,
      onClose,
      headerRightAction,
      footerCheckboxes,
      footerButton,
      onChange,
      children,
    },
    ref
  ) {
    const insets = useSafeAreaInsets();
    const isModal = mode === 'modal';

    const resolvedSnapPoints = useMemo(
      () => snapPoints ?? ['50%', '100%'],
      [snapPoints]
    );

    const renderBackdrop = useCallback(
      (props: BottomSheetBackdropProps) => {
        if (!isModal) return null;
        return (
          <BottomSheetBackdrop
            {...props}
            disappearsOnIndex={-1}
            appearsOnIndex={0}
            pressBehavior="close"
            opacity={0.5}
          />
        );
      },
      [isModal]
    );

    // Spec: Cap footer checkboxes at 3
    const validCheckboxes = useMemo(() => {
      if (!footerCheckboxes || footerCheckboxes.length === 0) return [];
      if (__DEV__ && footerCheckboxes.length > 3) {
        console.warn(
          `[Berry Design System] BottomSheet Button Area supports a maximum of 3 Checkboxes (received ${footerCheckboxes.length}).`
        );
      }
      return footerCheckboxes.slice(0, 3);
    }, [footerCheckboxes]);

    const hasFooter = validCheckboxes.length > 0 || Boolean(footerButton);

    const renderFooter = useCallback(
      (props: BottomSheetFooterProps) => {
        if (!hasFooter) return null;
        return (
          <BottomSheetFooter {...props} bottomInset={0}>
            <View
              style={{ paddingBottom: Math.max(insets.bottom, 16) }}
              className="w-full bg-surface-primary border-t border-border-hairline px-4 pt-3 gap-3"
            >
              {validCheckboxes.length > 0 ? (
                <View className="gap-2">{validCheckboxes}</View>
              ) : null}
              {footerButton}
            </View>
          </BottomSheetFooter>
        );
      },
      [hasFooter, insets.bottom, validCheckboxes, footerButton]
    );

    // Spec: Place Close (X) on the right by default; move to outermost left if a progression button is on the right
    const moveCloseToLeft = Boolean(headerRightAction);
    const hasStandardHeader = Boolean(title || onBack || onClose || headerRightAction);

    return (
      <GorhomBottomSheet
        ref={ref}
        index={initialIndex}
        snapPoints={resolvedSnapPoints}
        enableDynamicSizing={enableDynamicSizing}
        topInset={insets.top}
        enablePanDownToClose={isModal}
        backdropComponent={renderBackdrop}
        footerComponent={hasFooter ? renderFooter : undefined}
        onChange={onChange}
        backgroundStyle={[
          elevation.modal,
          {
            backgroundColor: colors.surface.primary,
            borderTopLeftRadius: radius.sheet, // Strict, non-modifiable 14px radius
            borderTopRightRadius: radius.sheet,
          },
        ]}
        handleIndicatorStyle={
          showHandlebar
            ? {
                backgroundColor: colors.surface.tertiary,
                width: 36,
                height: 4,
              }
            : { opacity: 0, height: 0 }
        }
      >
        {customHeader ? (
          <View className="w-full border-b border-border-hairline px-4 pb-3">
            {customHeader}
          </View>
        ) : hasStandardHeader ? (
          <View className="min-h-[48px] flex-row items-center justify-between border-b border-border-hairline px-4 pb-2 gap-2">
            <View className="flex-row items-center gap-1 min-w-[44px]">
              {moveCloseToLeft && onClose ? (
                <IconButton
                  accessibilityLabel="Close sheet"
                  onPress={onClose}
                  icon={
                    <Ionicons
                      name="close"
                      size={22}
                      color={colors.text.primary}
                    />
                  }
                  className="-ml-2"
                />
              ) : null}
              {onBack ? (
                <IconButton
                  accessibilityLabel="Go back"
                  onPress={onBack}
                  icon={
                    <Ionicons
                      name="chevron-back"
                      size={22}
                      color={colors.text.primary}
                    />
                  }
                  className={cn(!moveCloseToLeft ? '-ml-2' : '')}
                />
              ) : null}
            </View>

            {title ? (
              <Text
                numberOfLines={1}
                className="flex-1 text-center text-[17px] leading-[22px] font-semibold text-text-primary"
              >
                {title}
              </Text>
            ) : (
              <View className="flex-1" />
            )}

            <View className="flex-row items-center justify-end gap-1 min-w-[44px]">
              {headerRightAction}
              {!moveCloseToLeft && onClose ? (
                <IconButton
                  accessibilityLabel="Close sheet"
                  onPress={onClose}
                  icon={
                    <Ionicons
                      name="close"
                      size={22}
                      color={colors.text.primary}
                    />
                  }
                  className="-mr-2"
                />
              ) : null}
            </View>
          </View>
        ) : null}

        <BottomSheetScrollView
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: hasFooter ? 96 : Math.max(insets.bottom, 20),
          }}
        >
          {children}
        </BottomSheetScrollView>
      </GorhomBottomSheet>
    );
  }
);

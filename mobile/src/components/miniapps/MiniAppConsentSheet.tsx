import React, { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Button, Flex, Icon, Modal, Switch } from '@ant-design/react-native';
import type { IconNames } from '@ant-design/react-native/lib/icon';
import { MiniAppScope, MiniAppSummary } from '@project/miniapp-sdk';
import { colors, tw } from '../../lib/design';

const SCOPE_META: Record<
  MiniAppScope,
  { label: string; description: string; icon: IconNames }
> = {
  'profile:read': {
    label: 'Basic Profile',
    description: 'View your display name, user ID, and avatar',
    icon: 'user',
  },
  'wallet:read': {
    label: 'Wallet Balances',
    description: 'View your available balances and recent activity',
    icon: 'wallet',
  },
  'finance:pay': {
    label: 'Payment Requests',
    description: 'Prompt you to confirm payments with biometrics or PIN',
    icon: 'credit-card',
  },
  'commerce:read': {
    label: 'Store & Orders',
    description: 'View marketplace items and your order summaries',
    icon: 'shopping',
  },
  'social:share': {
    label: 'Share to Feed',
    description: 'Post cards and links to your social feed when you tap share',
    icon: 'share-alt',
  },
  'comm:notify': {
    label: 'Notifications',
    description: 'Send service updates and receipt cards to your inbox',
    icon: 'bell',
  },
};

export interface MiniAppConsentSheetProps {
  isOpen: boolean;
  app: MiniAppSummary | null;
  initialGrantedScopes?: MiniAppScope[];
  isSubmitting?: boolean;
  onConfirm: (approvedScopes: MiniAppScope[]) => void;
  onCancel: () => void;
}

export function MiniAppConsentSheet({
  isOpen,
  app,
  initialGrantedScopes,
  isSubmitting = false,
  onConfirm,
  onCancel,
}: MiniAppConsentSheetProps) {
  const [selected, setSelected] = useState<Set<MiniAppScope>>(new Set());

  useEffect(() => {
    if (!app) return;
    if (initialGrantedScopes && initialGrantedScopes.length > 0) {
      setSelected(new Set(initialGrantedScopes));
    } else {
      setSelected(new Set(app.requestedScopes));
    }
  }, [app, initialGrantedScopes]);

  if (!app) return null;

  const toggleScope = (scope: MiniAppScope, enabled: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (enabled) {
        next.add(scope);
      } else {
        next.delete(scope);
      }
      return next;
    });
  };

  return (
    <Modal
      popup
      visible={isOpen}
      animationType="slide-up"
      maskClosable={!isSubmitting}
      onClose={onCancel}
      styles={{
        popupSlideUp: {
          backgroundColor: colors.surface.primary,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        },
      }}
    >
      <View className="bg-white px-4 pb-6 pt-3 rounded-t-3xl">
        {/* Drag Indicator */}
        <View className="items-center mb-1">
          <View className="w-10 h-1 rounded-full bg-[#E5E7EB]" />
        </View>

        {/* Mini App Header */}
        <View className="w-full items-center mt-3 mb-4 gap-1">
          <View className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center overflow-hidden mb-1">
            {app.iconUrl ? (
              <Image
                source={{ uri: app.iconUrl }}
                accessibilityLabel={app.name}
                className="w-14 h-14"
              />
            ) : (
              <Icon name="appstore" size={28} color={colors.brand[700]} />
            )}
          </View>
          <Text className="text-[18px] font-bold text-[#111827] text-center">
            Allow {app.name} access?
          </Text>
          <Text className="text-[13px] text-[#6B7280] text-center px-4">
            Choose which platform permissions this Mini App can use. You can
            revoke access anytime.
          </Text>
        </View>

        {/* Requested Scopes List */}
        <View
          className={`w-full rounded-2xl ${tw.surface.secondary} ${tw.border.hairline} divide-y divide-[#E5E7EB] mb-5`}
        >
          {app.requestedScopes.map((scope) => {
            const meta = SCOPE_META[scope];
            const isChecked = selected.has(scope);

            return (
              <Flex
                key={scope}
                justify="between"
                align="center"
                className="px-3.5 py-3 gap-3"
              >
                <Flex align="center" className="flex-1 gap-2.5">
                  <View className="w-9 h-9 rounded-xl bg-[#F6EBFE] items-center justify-center">
                    <Icon
                      name={meta.icon}
                      size={18}
                      color={colors.brand[700]}
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[14px] font-semibold text-[#111827]">
                      {meta.label}
                    </Text>
                    <Text className="text-[12px] text-[#6B7280]">
                      {meta.description}
                    </Text>
                  </View>
                </Flex>

                <Switch
                  checked={isChecked}
                  color={colors.brand[700]}
                  onChange={(val: boolean) => toggleScope(scope, val)}
                />
              </Flex>
            );
          })}
        </View>

        {/* Actions */}
        <View className="w-full gap-2">
          <Button
            type="primary"
            disabled={isSubmitting}
            loading={isSubmitting}
            onPress={() => onConfirm(Array.from(selected))}
            style={{
              height: 48,
              borderRadius: 12,
              backgroundColor: colors.brand[700],
              borderColor: colors.brand[700],
            }}
          >
            {isSubmitting ? 'Saving Permissions...' : 'Continue to Mini App'}
          </Button>

          <Button
            disabled={isSubmitting}
            onPress={onCancel}
            style={{
              height: 44,
              borderRadius: 12,
              backgroundColor: colors.surface.primary,
              borderColor: colors.border.hairline,
            }}
          >
            Cancel
          </Button>
        </View>
      </View>
    </Modal>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import GorhomBottomSheet from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { MiniAppScope, MiniAppSummary } from '@project/miniapp-sdk';
import { BottomSheet, BoxButton, Card, Switch } from '../ui';
import { colors } from '../../lib/design';

const SCOPE_META: Record<
  MiniAppScope,
  {
    label: string;
    description: string;
    icon: keyof typeof Ionicons.glyphMap;
  }
> = {
  'profile:read': {
    label: 'Basic Profile',
    description: 'View your display name, user ID, and avatar',
    icon: 'person-outline',
  },
  'wallet:read': {
    label: 'Wallet Balances',
    description: 'View your available balances and recent activity',
    icon: 'wallet-outline',
  },
  'finance:pay': {
    label: 'Payment Requests',
    description: 'Prompt you to confirm payments with biometrics or PIN',
    icon: 'card-outline',
  },
  'commerce:read': {
    label: 'Store & Orders',
    description: 'View marketplace items and your order summaries',
    icon: 'bag-handle-outline',
  },
  'social:share': {
    label: 'Share to Feed',
    description: 'Post cards and links to your social feed when you tap share',
    icon: 'share-social-outline',
  },
  'comm:notify': {
    label: 'Notifications',
    description: 'Send service updates and receipt cards to your inbox',
    icon: 'notifications-outline',
  },
  'comm:realtime': {
    label: 'Live Messaging',
    description: 'Send and receive real-time updates while the miniapp is open',
    icon: 'chatbubble-ellipses-outline',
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
  const sheetRef = useRef<GorhomBottomSheet>(null);
  const [selected, setSelected] = useState<Set<MiniAppScope>>(new Set());

  useEffect(() => {
    if (!app) return;
    if (initialGrantedScopes && initialGrantedScopes.length > 0) {
      setSelected(new Set(initialGrantedScopes));
    } else {
      setSelected(new Set(app.requestedScopes));
    }
  }, [app, initialGrantedScopes]);

  useEffect(() => {
    if (isOpen && app) {
      sheetRef.current?.snapToIndex(0);
    } else {
      sheetRef.current?.close();
    }
  }, [isOpen, app]);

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
    <BottomSheet
      ref={sheetRef}
      mode="modal"
      snapPoints={['72%', '90%']}
      initialIndex={isOpen ? 0 : -1}
      enableDynamicSizing
      onClose={isSubmitting ? undefined : onCancel}
      onChange={(idx) => {
        if (idx === -1 && isOpen && !isSubmitting) {
          onCancel();
        }
      }}
      footerButton={
        <View className="gap-2">
          <BoxButton
            label={
              isSubmitting ? 'Saving Permissions...' : 'Continue to Mini App'
            }
            variant="primary"
            size="lg"
            fullWidth
            loading={isSubmitting}
            onPress={() => onConfirm(Array.from(selected))}
          />

          <BoxButton
            label="Cancel"
            variant="outline"
            size="md"
            fullWidth
            disabled={isSubmitting}
            onPress={onCancel}
          />
        </View>
      }
    >
      <View className="pb-2">
        {/* Mini App Header */}
        <View className="mb-4 mt-1 w-full items-center gap-1">
          <View className="mb-1 h-14 w-14 items-center justify-center overflow-hidden rounded-squircle border border-border-hairline bg-brand-50">
            {app.iconUrl ? (
              <Image
                source={{ uri: app.iconUrl }}
                accessibilityLabel={app.name}
                className="h-14 w-14"
                resizeMode="cover"
              />
            ) : (
              <Ionicons
                name="apps-outline"
                size={28}
                color={colors.brand[700]}
              />
            )}
          </View>

          <Text className="text-center text-[18px] leading-[24px] font-bold text-text-primary">
            Allow {app.name} access?
          </Text>

          <Text className="px-4 text-center text-[13px] leading-[18px] text-text-secondary">
            Choose which platform permissions this Mini App can use. You can
            revoke access anytime.
          </Text>
        </View>

        {/* Requested Scopes List */}
        <Card
          elevated={false}
          className="mb-2 bg-surface-secondary"
          bodyClassName="p-0"
        >
          {app.requestedScopes.map((scope, idx) => {
            const meta = SCOPE_META[scope];
            const isChecked = selected.has(scope);
            const isLast = idx === app.requestedScopes.length - 1;

            return (
              <View
                key={scope}
                className={`flex-row items-center justify-between gap-3 px-3.5 py-3 ${
                  isLast ? '' : 'border-b border-border-hairline'
                }`}
              >
                <View className="flex-1 flex-row items-center gap-2.5">
                  <View className="h-9 w-9 items-center justify-center rounded-lg bg-brand-50">
                    <Ionicons
                      name={meta.icon}
                      size={18}
                      color={colors.brand[700]}
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[14px] leading-[19px] font-semibold text-text-primary">
                      {meta.label}
                    </Text>
                    <Text className="text-[12px] leading-[16px] text-text-secondary">
                      {meta.description}
                    </Text>
                  </View>
                </View>

                <Switch
                  value={isChecked}
                  accessibilityLabel={`Toggle ${meta.label}`}
                  onValueChange={(val: boolean) => toggleScope(scope, val)}
                />
              </View>
            );
          })}
        </Card>
      </View>
    </BottomSheet>
  );
}

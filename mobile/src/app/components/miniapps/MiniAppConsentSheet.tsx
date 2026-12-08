import React, { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { MiniAppScope, MiniAppSummary } from '@project/miniapp-sdk';

import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
} from '../ui/actionsheet';
import { Box } from '../ui/box';
import { VStack } from '../ui/vstack';
import { HStack } from '../ui/hstack';
import { Heading } from '../ui/heading';
import { Text } from '../ui/text';
import { Button, ButtonText } from '../ui/button';
import { Switch } from '../ui/switch';
import { Image } from '../ui/image';
import { colors, tw } from '../../lib/design';

const SCOPE_META: Record<
  MiniAppScope,
  { label: string; description: string; icon: keyof typeof Ionicons.glyphMap }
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
    <Actionsheet isOpen={isOpen} onClose={onCancel}>
      <ActionsheetBackdrop />
      <ActionsheetContent className="bg-white px-4 pb-6 pt-2 rounded-t-3xl">
        <ActionsheetDragIndicatorWrapper>
          <ActionsheetDragIndicator className="bg-[#E5E7EB]" />
        </ActionsheetDragIndicatorWrapper>

        {/* Mini App Header */}
        <VStack className="w-full items-center mt-3 mb-4" space="xs">
          <Box className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center overflow-hidden mb-1">
            {app.iconUrl ? (
              <Image
                source={{ uri: app.iconUrl }}
                alt={app.name}
                className="w-14 h-14"
              />
            ) : (
              <Ionicons name="apps" size={28} color={colors.brand[700]} />
            )}
          </Box>
          <Heading className="text-[18px] font-bold text-[#111827] text-center">
            Allow {app.name} access?
          </Heading>
          <Text className="text-[13px] text-[#6B7280] text-center px-4">
            Choose which platform permissions this Mini App can use. You can
            revoke access anytime.
          </Text>
        </VStack>

        {/* Requested Scopes List */}
        <VStack
          className={`w-full rounded-2xl ${tw.surface.secondary} ${tw.border.hairline} divide-y divide-[#E5E7EB] mb-5`}
        >
          {app.requestedScopes.map((scope) => {
            const meta = SCOPE_META[scope];
            const isChecked = selected.has(scope);

            return (
              <HStack
                key={scope}
                className="px-3.5 py-3 items-center justify-between"
                space="md"
              >
                <HStack className="items-center flex-1" space="sm">
                  <Box className="w-9 h-9 rounded-xl bg-[#F6EBFE] items-center justify-center">
                    <Ionicons
                      name={meta.icon}
                      size={18}
                      color={colors.brand[700]}
                    />
                  </Box>
                  <VStack className="flex-1">
                    <Text className="text-[14px] font-semibold text-[#111827]">
                      {meta.label}
                    </Text>
                    <Text className="text-[12px] text-[#6B7280]">
                      {meta.description}
                    </Text>
                  </VStack>
                </HStack>

                <Switch
                  value={isChecked}
                  onValueChange={(val: boolean) => toggleScope(scope, val)}
                  trackColor={{
                    false: colors.surface.tertiary,
                    true: colors.brand[700],
                  }}
                />
              </HStack>
            );
          })}
        </VStack>

        {/* Actions */}
        <VStack className="w-full" space="sm">
          <Button
            onPress={() => onConfirm(Array.from(selected))}
            isDisabled={isSubmitting}
            className={tw.button.primary}
          >
            <ButtonText className={tw.button.primaryText}>
              {isSubmitting ? 'Saving Permissions...' : 'Continue to Mini App'}
            </ButtonText>
          </Button>

          <Button
            onPress={onCancel}
            isDisabled={isSubmitting}
            className={tw.button.ghost}
          >
            <ButtonText className={tw.button.ghostText}>Cancel</ButtonText>
          </Button>
        </VStack>
      </ActionsheetContent>
    </Actionsheet>
  );
}

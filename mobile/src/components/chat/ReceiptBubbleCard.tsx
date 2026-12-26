import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ReceiptCardPayload } from '@project/platform-sdk';
import { colors, elevation } from '../../lib/design';

const CARD_META: Record<
  ReceiptCardPayload['cardType'],
  {
    badge: string;
    icon: keyof typeof Ionicons.glyphMap;
    accentColor: string;
    headerBgClass: string;
  }
> = {
  payment_receipt: {
    badge: 'Payment Receipt',
    icon: 'checkmark-circle',
    accentColor: colors.status.success,
    headerBgClass: 'bg-status-success/10',
  },
  order_placed: {
    badge: 'Order Placed',
    icon: 'bag-handle',
    accentColor: colors.brand[700],
    headerBgClass: 'bg-brand-50',
  },
  order_shipped: {
    badge: 'Order Shipped',
    icon: 'cube',
    accentColor: colors.brand[700],
    headerBgClass: 'bg-brand-50',
  },
  dispute_opened: {
    badge: 'Return / Dispute',
    icon: 'alert-circle',
    accentColor: colors.status.warning,
    headerBgClass: 'bg-status-warning/10',
  },
  miniapp_card: {
    badge: 'App Update',
    icon: 'apps',
    accentColor: colors.brand[700],
    headerBgClass: 'bg-brand-50',
  },
};

function formatMinorAmount(minorStr: string, decimals = 6): string {
  const clean = minorStr.replace(/[^\d]/g, '') || '0';
  const padded = clean.padStart(decimals + 1, '0');
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).slice(0, 2).padEnd(2, '0');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

export interface ReceiptBubbleCardProps {
  card: ReceiptCardPayload;
  onPressDeepLink: (deepLink: string) => void;
}

export function ReceiptBubbleCard({
  card,
  onPressDeepLink,
}: ReceiptBubbleCardProps) {
  const meta = CARD_META[card.cardType];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${meta.badge}: ${card.title}`}
      onPress={() => onPressDeepLink(card.deepLink)}
      style={elevation.raised}
      className="w-[248px] overflow-hidden rounded-lg border border-border-hairline bg-surface-primary active:bg-surface-secondary"
    >
      {/* Top Status Header */}
      <View
        className={`flex-row items-center justify-between px-3.5 py-2 ${meta.headerBgClass}`}
      >
        <View className="flex-row items-center gap-1.5">
          <Ionicons name={meta.icon} size={15} color={meta.accentColor} />
          <Text
            style={{ color: meta.accentColor }}
            className="text-[11px] leading-[14px] font-bold"
          >
            {meta.badge}
          </Text>
        </View>
        <Text className="text-[10px] leading-[14px] font-medium text-text-secondary">
          #{card.referenceId.slice(0, 8)}
        </Text>
      </View>

      {/* Body */}
      <View className="p-3.5">
        <Text className="text-[14px] leading-[19px] font-semibold text-text-primary">
          {card.title}
        </Text>

        {card.subtitle ? (
          <Text
            numberOfLines={2}
            className="mt-0.5 text-[12px] leading-[16px] text-text-secondary"
          >
            {card.subtitle}
          </Text>
        ) : null}

        {card.amountMinor ? (
          <View className="mt-2 flex-row items-baseline gap-1">
            <Text className="text-[18px] leading-[24px] font-bold text-text-primary">
              {formatMinorAmount(card.amountMinor)}
            </Text>
            {card.currency ? (
              <Text className="text-[12px] leading-[16px] font-semibold text-brand-700">
                {card.currency}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View className="mt-2.5 flex-row items-center justify-between border-t border-border-subtle pt-2">
          <Text className="text-[12px] leading-[16px] font-semibold text-brand-700">
            View Details
          </Text>
          <Ionicons
            name="chevron-forward"
            size={14}
            color={colors.brand[700]}
          />
        </View>
      </View>
    </Pressable>
  );
}

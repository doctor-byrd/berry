import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { ReceiptCardPayload } from '@project/platform-sdk';
import { HStack } from '../ui/hstack';
import { VStack } from '../ui/vstack';
import { Text } from '../ui/text';
import { Pressable } from '../ui/pressable';
import { colors } from '../../lib/design';

const CARD_META: Record<
  ReceiptCardPayload['cardType'],
  {
    badge: string;
    icon: keyof typeof Ionicons.glyphMap;
    accentColor: string;
    badgeBg: string;
  }
> = {
  payment_receipt: {
    badge: 'Payment Receipt',
    icon: 'checkmark-circle',
    accentColor: colors.status.success,
    badgeBg: '#ECFDF5',
  },
  order_placed: {
    badge: 'Order Placed',
    icon: 'bag-check',
    accentColor: colors.brand[700],
    badgeBg: '#F6EBFE',
  },
  order_shipped: {
    badge: 'Order Shipped',
    icon: 'cube',
    accentColor: colors.brand[700],
    badgeBg: '#F6EBFE',
  },
  dispute_opened: {
    badge: 'Return / Dispute',
    icon: 'alert-circle',
    accentColor: colors.status.warning,
    badgeBg: '#FFFBEB',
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
      onPress={() => onPressDeepLink(card.deepLink)}
      className="w-[248px] bg-[#FFFFFF] rounded-2xl border border-[#E5E7EB] overflow-hidden active:opacity-85"
    >
      {/* Top Status Header */}
      <HStack
        style={{ backgroundColor: meta.badgeBg }}
        className="px-3.5 py-2 items-center justify-between"
      >
        <HStack className="items-center gap-1.5">
          <Ionicons name={meta.icon} size={15} color={meta.accentColor} />
          <Text
            style={{ color: meta.accentColor }}
            className="text-[11px] font-bold"
          >
            {meta.badge}
          </Text>
        </HStack>
        <Text className="text-[10px] font-medium text-[#6B7280]">
          #{card.referenceId.slice(0, 8)}
        </Text>
      </HStack>

      {/* Body */}
      <VStack className="p-3.5">
        <Text className="text-[14px] font-semibold text-[#111827]">
          {card.title}
        </Text>

        {card.subtitle ? (
          <Text
            numberOfLines={2}
            className="text-[12px] text-[#6B7280] mt-0.5"
          >
            {card.subtitle}
          </Text>
        ) : null}

        {card.amountMinor ? (
          <HStack className="items-baseline gap-1 mt-2">
            <Text className="text-[18px] font-bold text-[#111827]">
              {formatMinorAmount(card.amountMinor)}
            </Text>
            {card.currency ? (
              <Text className="text-[12px] font-semibold text-[#7214B8]">
                {card.currency}
              </Text>
            ) : null}
          </HStack>
        ) : null}

        <HStack className="border-t border-[#F3F4F6] mt-2.5 pt-2 items-center justify-between">
          <Text className="text-[12px] font-semibold text-[#7214B8]">
            View Details
          </Text>
          <Ionicons
            name="chevron-forward"
            size={14}
            color={colors.brand[700]}
          />
        </HStack>
      </VStack>
    </Pressable>
  );
}


import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Flex, Icon } from '@ant-design/react-native';
import type { IconNames } from '@ant-design/react-native/lib/icon';
import { ReceiptCardPayload } from '@project/platform-sdk';
import { colors } from '../../lib/design';

const CARD_META: Record<
  ReceiptCardPayload['cardType'],
  {
    badge: string;
    icon: IconNames;
    accentColor: string;
    badgeBg: string;
  }
> = {
  payment_receipt: {
    badge: 'Payment Receipt',
    icon: 'check-circle',
    accentColor: colors.status.success,
    badgeBg: '#ECFDF5',
  },
  order_placed: {
    badge: 'Order Placed',
    icon: 'shopping',
    accentColor: colors.brand[700],
    badgeBg: '#F6EBFE',
  },
  order_shipped: {
    badge: 'Order Shipped',
    icon: 'inbox',
    accentColor: colors.brand[700],
    badgeBg: '#F6EBFE',
  },
  dispute_opened: {
    badge: 'Return / Dispute',
    icon: 'exclamation-circle',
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
      <Flex
        justify="between"
        align="center"
        style={{ backgroundColor: meta.badgeBg }}
        className="px-3.5 py-2"
      >
        <Flex align="center" className="gap-1.5">
          <Icon name={meta.icon} size={15} color={meta.accentColor} />
          <Text
            style={{ color: meta.accentColor }}
            className="text-[11px] font-bold"
          >
            {meta.badge}
          </Text>
        </Flex>
        <Text className="text-[10px] font-medium text-[#6B7280]">
          #{card.referenceId.slice(0, 8)}
        </Text>
      </Flex>

      {/* Body */}
      <View className="p-3.5">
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
          <Flex align="baseline" className="gap-1 mt-2">
            <Text className="text-[18px] font-bold text-[#111827]">
              {formatMinorAmount(card.amountMinor)}
            </Text>
            {card.currency ? (
              <Text className="text-[12px] font-semibold text-[#7214B8]">
                {card.currency}
              </Text>
            ) : null}
          </Flex>
        ) : null}

        <Flex
          justify="between"
          align="center"
          className="border-t border-[#F3F4F6] mt-2.5 pt-2"
        >
          <Text className="text-[12px] font-semibold text-[#7214B8]">
            View Details
          </Text>
          <Icon name="right" size={14} color={colors.brand[700]} />
        </Flex>
      </View>
    </Pressable>
  );
}

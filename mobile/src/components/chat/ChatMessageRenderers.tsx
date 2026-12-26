import React from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  BubbleProps,
  IMessage,
  InputToolbar,
  InputToolbarProps,
  Send,
  SendProps,
} from 'react-native-gifted-chat';
import { Ionicons } from '@expo/vector-icons';
import {
  ReceiptCardPayload,
  StickerStanzaPayload,
} from '@project/platform-sdk';
import { ReceiptBubbleCard } from './ReceiptBubbleCard';
import { StickerBubble } from './StickerBubble';
import { colors, elevation } from '../../lib/design';

export interface AppGiftedMessage extends IMessage {
  receiptCard?: ReceiptCardPayload;
  sticker?: StickerStanzaPayload;
  isRead?: boolean;
}

function formatMessageTime(createdAt: Date | number): string {
  const date = createdAt instanceof Date ? createdAt : new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Custom bubble renderer with outside timestamp & "Read" indicator.
 */
export function renderAppBubble(
  props: BubbleProps<AppGiftedMessage>,
  onPressDeepLink: (deepLink: string) => void,
) {
  const { currentMessage, position } = props;
  if (!currentMessage) return null;

  const isOutgoing = position === 'right';
  const timeLabel = formatMessageTime(currentMessage.createdAt);

  const renderContent = () => {
    if (currentMessage.receiptCard) {
      return (
        <ReceiptBubbleCard
          card={currentMessage.receiptCard}
          onPressDeepLink={onPressDeepLink}
        />
      );
    }

    if (currentMessage.sticker) {
      return <StickerBubble sticker={currentMessage.sticker} />;
    }

    return (
      <View
        style={!isOutgoing ? elevation.raised : undefined}
        className={`max-w-[260px] rounded-bubble px-3.5 py-2.5 ${
          isOutgoing
            ? 'bg-brand-700 rounded-tr-bubble-tail'
            : 'bg-surface-primary border border-border-hairline rounded-tl-bubble-tail'
        }`}
      >
        <Text
          className={`text-[15px] leading-[21px] ${
            isOutgoing ? 'text-text-inverse' : 'text-text-primary'
          }`}
        >
          {currentMessage.text}
        </Text>
      </View>
    );
  };

  return (
    <View
      className={`mb-1.5 ${isOutgoing ? 'items-end mr-2' : 'items-start ml-1'}`}
    >
      {!isOutgoing && currentMessage.user?.name ? (
        <Text className="mb-1 ml-1 text-[11px] leading-[14px] font-medium text-text-secondary">
          {currentMessage.user.name}
        </Text>
      ) : null}

      <View
        className={`items-end gap-1.5 ${
          isOutgoing ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {renderContent()}

        {/* Signature LINE outside-bubble metadata */}
        <View className={isOutgoing ? 'items-end' : 'items-start'}>
          {isOutgoing && currentMessage.isRead ? (
            <Text className="text-[10px] leading-[12px] font-medium text-text-secondary">
              Read
            </Text>
          ) : null}
          <Text className="text-[10px] leading-[12px] text-text-secondary">
            {timeLabel}
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Custom white bottom input toolbar with left "+" attachment trigger.
 */
export function renderAppInputToolbar(
  props: InputToolbarProps<AppGiftedMessage>,
  onOpenAttachments: () => void,
) {
  return (
    <InputToolbar
      {...props}
      containerStyle={{
        backgroundColor: colors.surface.primary,
        borderTopWidth: 1,
        borderTopColor: colors.border.hairline,
        paddingHorizontal: 8,
        paddingVertical: 6,
      }}
      primaryStyle={{ alignItems: 'center' }}
      renderActions={() => (
        <Pressable
          onPress={onOpenAttachments}
          accessibilityRole="button"
          accessibilityLabel="Open attachments"
          className="mr-1.5 h-9 w-9 self-center items-center justify-center rounded-full bg-surface-secondary active:bg-surface-tertiary"
        >
          <Ionicons name="add" size={22} color={colors.text.primary} />
        </Pressable>
      )}
    />
  );
}

/**
 * Custom brand-700 circular send button (muted surface-tertiary when empty).
 */
export function renderAppSend(props: SendProps<AppGiftedMessage>) {
  const hasText = Boolean(props.text && props.text.trim().length > 0);

  if (!hasText) {
    return (
      <View className="ml-1.5 items-center justify-center">
        <View className="h-9 w-9 items-center justify-center rounded-full bg-surface-tertiary">
          <Ionicons name="arrow-up" size={18} color={colors.text.muted} />
        </View>
      </View>
    );
  }

  return (
    <Send
      {...props}
      containerStyle={{
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 6,
      }}
    >
      <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-700 active:bg-brand-900">
        <Ionicons name="arrow-up" size={18} color={colors.text.inverse} />
      </View>
    </Send>
  );
}

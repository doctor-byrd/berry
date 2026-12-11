import React from 'react';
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
import { Box } from '../ui/box';
import { HStack } from '../ui/hstack';
import { VStack } from '../ui/vstack';
import { Text } from '../ui/text';
import { Pressable } from '../ui/pressable';
import { ReceiptBubbleCard } from './ReceiptBubbleCard';
import { StickerBubble } from './StickerBubble';
import { colors } from '../../lib/design';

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
 * Custom LINE-style bubble renderer with outside timestamp & "Read" indicator.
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
      <Box
        className={`max-w-[260px] px-3.5 py-2.5 rounded-2xl ${
          isOutgoing
            ? 'bg-[#7214B8] rounded-tr-sm'
            : 'bg-[#FFFFFF] border border-[#E5E7EB] rounded-tl-sm'
        }`}
      >
        <Text
          className={`text-[15px] leading-[21px] ${
            isOutgoing ? 'text-[#FFFFFF]' : 'text-[#111827]'
          }`}
        >
          {currentMessage.text}
        </Text>
      </Box>
    );
  };

  return (
    <VStack
      className={`mb-1.5 ${isOutgoing ? 'items-end mr-2' : 'items-start ml-1'}`}
    >
      {!isOutgoing && currentMessage.user?.name ? (
        <Text className="text-[11px] font-medium text-[#6B7280] mb-1 ml-1">
          {currentMessage.user.name}
        </Text>
      ) : null}

      <HStack
        className={`items-end gap-1.5 ${
          isOutgoing ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {renderContent()}

        {/* Signature LINE outside-bubble metadata */}
        <VStack className={isOutgoing ? 'items-end' : 'items-start'}>
          {isOutgoing && currentMessage.isRead ? (
            <Text className="text-[10px] font-medium text-[#6B7280] leading-[12px]">
              Read
            </Text>
          ) : null}
          <Text className="text-[10px] text-[#6B7280] leading-[12px]">
            {timeLabel}
          </Text>
        </VStack>
      </HStack>
    </VStack>
  );
}

/**
 * Custom white bottom input toolbar with left "+" attachment trigger (Design.md §5C).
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
          accessibilityLabel="Open attachments"
          className="w-9 h-9 rounded-full bg-[#F5F6F8] items-center justify-center mr-1.5 self-center active:bg-[#EBEDF0]"
        >
          <Ionicons name="add" size={22} color={colors.text.primary} />
        </Pressable>
      )}
    />
  );
}

/**
 * Custom brand-700 circular send button.
 */
export function renderAppSend(props: SendProps<AppGiftedMessage>) {
  const hasText = Boolean(props.text && props.text.trim().length > 0);

  if (!hasText) {
    return (
      <Box className="justify-center items-center ml-1.5">
        <Box className="w-9 h-9 rounded-full items-center justify-center bg-[#EBEDF0]">
          <Ionicons name="arrow-up" size={18} color={colors.text.muted} />
        </Box>
      </Box>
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
      <Box className="w-9 h-9 rounded-full items-center justify-center bg-[#7214B8]">
        <Ionicons name="arrow-up" size={18} color={colors.text.inverse} />
      </Box>
    </Send>
  );
}

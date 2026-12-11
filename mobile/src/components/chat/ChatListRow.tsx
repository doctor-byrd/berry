import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Room } from '@project/platform-sdk';
import { Box } from '../ui/box';
import { HStack } from '../ui/hstack';
import { VStack } from '../ui/vstack';
import { Text } from '../ui/text';
import { Pressable } from '../ui/pressable';
import {
  Avatar,
  AvatarBadge,
  AvatarFallbackText,
  AvatarImage,
} from '../ui/avatar';
import { resolveRoomDisplay } from '../../lib/xmpp-client';
import { colors, spacing } from '../../lib/design';

export interface ChatListRowProps {
  room: Room;
  currentUserId: string;
  lastMessagePreview?: string;
  unreadCount?: number;
  isOnline?: boolean;
  onPress: (room: Room) => void;
}

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function ChatListRow({
  room,
  currentUserId,
  lastMessagePreview,
  unreadCount = 0,
  isOnline = false,
  onPress,
}: ChatListRowProps) {
  const display = resolveRoomDisplay(room, currentUserId);
  const preview =
    lastMessagePreview ??
    (room.kind === 'order'
      ? 'Order updates & buyer-seller chat'
      : room.kind === 'group'
        ? `${room.members.length} members`
        : 'Tap to start chatting');

  return (
    <Pressable
      onPress={() => onPress(room)}
      style={{ minHeight: spacing.rowHeight.chat }}
      className="px-4 py-3 bg-[#FFFFFF] active:bg-[#F5F6F8] border-b border-[#E5E7EB]"
    >
      <HStack className="items-center">
        {/* Left Avatar (50px circular for users, squircle for order/support rooms) */}
        {room.kind === 'order' || room.kind === 'support' ? (
          <Box className="w-[50px] h-[50px] rounded-xl bg-[#F6EBFE] items-center justify-center">
            <Ionicons
              name={
                room.kind === 'order'
                  ? 'bag-handle-outline'
                  : 'headset-outline'
              }
              size={24}
              color={colors.brand[700]}
            />
          </Box>
        ) : (
          <Avatar size="md">
            {display.avatarUrl ? (
              <AvatarImage source={{ uri: display.avatarUrl }} />
            ) : null}
            <AvatarFallbackText>{display.title}</AvatarFallbackText>
            {display.isDirect && isOnline ? (
              <AvatarBadge className="bg-[#10B981] w-3 h-3" />
            ) : null}
          </Avatar>
        )}

        {/* Center Title & Message Preview */}
        <VStack className="flex-1 mx-3">
          <HStack className="items-center gap-1.5">
            <Text
              numberOfLines={1}
              className="text-[15px] font-semibold text-[#111827] flex-shrink"
            >
              {display.title}
            </Text>
            {room.kind === 'order' ? (
              <Box className="bg-[#F6EBFE] px-1.5 py-0.5 rounded">
                <Text className="text-[10px] font-bold text-[#7214B8]">
                  Order
                </Text>
              </Box>
            ) : null}
          </HStack>

          <Text
            numberOfLines={1}
            className="text-[13px] text-[#6B7280] mt-0.5"
          >
            {preview}
          </Text>
        </VStack>

        {/* Right Timestamp & Unread Badge */}
        <VStack className="items-end justify-between h-[42px]">
          <Text className="text-[11px] text-[#9CA3AF]">
            {formatShortTime(room.lastActivityAt)}
          </Text>

          {unreadCount > 0 ? (
            <Box className="bg-[#EF4444] rounded-full min-w-[20px] h-5 px-1.5 items-center justify-center">
              <Text className="text-[11px] font-bold text-[#FFFFFF]">
                {unreadCount > 99 ? '99+' : unreadCount}
              </Text>
            </Box>
          ) : (
            <Box className="h-5" />
          )}
        </VStack>
      </HStack>
    </Pressable>
  );
}

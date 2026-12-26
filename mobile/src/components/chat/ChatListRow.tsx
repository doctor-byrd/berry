import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Room } from '@project/platform-sdk';
import { ListRow, Profile } from '../ui';
import { resolveRoomDisplay } from '../../lib/xmpp-client';
import { colors } from '../../lib/design';

export interface ChatListRowProps {
  room: Room;
  currentUserId: string;
  lastMessagePreview?: string;
  unreadCount?: number;
  isOnline?: boolean;
  showDivider?: boolean;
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
  showDivider = true,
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

  const isServiceRoom = room.kind === 'order' || room.kind === 'support';

  const leadingAvatar = isServiceRoom ? (
    <View className="h-12 w-12 items-center justify-center rounded-squircle bg-brand-50 border border-brand-100/60">
      <Ionicons
        name={room.kind === 'order' ? 'bag-handle-outline' : 'headset-outline'}
        size={22}
        color={colors.brand[700]}
      />
    </View>
  ) : (
    <Profile
      name={display.title}
      uri={display.avatarUrl}
      size="md"
      online={display.isDirect && isOnline}
    />
  );

  return (
    <ListRow
      variant="chat"
      title={display.title}
      subtitle={preview}
      subtitleLines={1}
      timestamp={formatShortTime(room.lastActivityAt)}
      unreadCount={unreadCount}
      showDivider={showDivider}
      onPress={() => onPress(room)}
      leading={leadingAvatar}
      trailing={
        room.kind === 'order' ? (
          <View className="rounded-xs bg-brand-50 px-1.5 py-0.5">
            <Text className="text-[10px] leading-[12px] font-bold text-brand-700">
              Order
            </Text>
          </View>
        ) : undefined
      }
    />
  );
}

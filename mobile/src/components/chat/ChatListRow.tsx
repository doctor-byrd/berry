import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Badge, Flex, Icon } from '@ant-design/react-native';
import { Room } from '@project/platform-sdk';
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

function getInitials(title: string): string {
  const parts = title.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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
      <Flex align="center">
        {/* Left Avatar (50px circular for users, squircle for order/support rooms) */}
        {room.kind === 'order' || room.kind === 'support' ? (
          <View className="w-[50px] h-[50px] rounded-xl bg-[#F6EBFE] items-center justify-center">
            <Icon
              name={room.kind === 'order' ? 'shopping' : 'customer-service'}
              size={24}
              color={colors.brand[700]}
            />
          </View>
        ) : (
          <View className="relative w-[50px] h-[50px]">
            <View className="w-[50px] h-[50px] rounded-full bg-[#F6EBFE] items-center justify-center overflow-hidden">
              {display.avatarUrl ? (
                <Image
                  source={{ uri: display.avatarUrl }}
                  className="w-full h-full"
                  resizeMode="cover"
                />
              ) : (
                <Text className="text-[16px] font-bold text-[#7214B8]">
                  {getInitials(display.title)}
                </Text>
              )}
            </View>
            {display.isDirect && isOnline ? (
              <View className="absolute bottom-0 right-0">
                <Badge
                  dot
                  styles={{
                    dot: {
                      backgroundColor: colors.status.success,
                      width: 12,
                      height: 12,
                      borderRadius: 6,
                      borderWidth: 2,
                      borderColor: colors.surface.primary,
                    },
                  }}
                />
              </View>
            ) : null}
          </View>
        )}

        {/* Center Title & Message Preview */}
        <View className="flex-1 mx-3">
          <Flex align="center">
            <Text
              numberOfLines={1}
              className="text-[15px] font-semibold text-[#111827] flex-shrink"
            >
              {display.title}
            </Text>
            {room.kind === 'order' ? (
              <View className="bg-[#F6EBFE] px-1.5 py-0.5 rounded ml-1.5">
                <Text className="text-[10px] font-bold text-[#7214B8]">
                  Order
                </Text>
              </View>
            ) : null}
          </Flex>

          <Text
            numberOfLines={1}
            className="text-[13px] text-[#6B7280] mt-0.5"
          >
            {preview}
          </Text>
        </View>

        {/* Right Timestamp & Unread Badge */}
        <View className="items-end justify-between h-[42px]">
          <Text className="text-[11px] text-[#9CA3AF]">
            {formatShortTime(room.lastActivityAt)}
          </Text>

          {unreadCount > 0 ? (
            <Badge
              text={unreadCount}
              overflowCount={99}
              styles={{
                textDom: {
                  backgroundColor: colors.status.danger,
                  minWidth: 20,
                  height: 20,
                  borderRadius: 10,
                  paddingHorizontal: 6,
                },
                text: {
                  color: colors.text.inverse,
                  fontSize: 11,
                  fontWeight: '700',
                },
              }}
            />
          ) : (
            <View className="h-5" />
          )}
        </View>
      </Flex>
    </Pressable>
  );
}

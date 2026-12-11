import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { GiftedChat, IMessage } from 'react-native-gifted-chat';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CallKind, StickerStanzaPayload } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { HStack } from '../../components/ui/hstack';
import { VStack } from '../../components/ui/vstack';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
} from '../../components/ui/actionsheet';
import {
  AppGiftedMessage,
  renderAppBubble,
  renderAppInputToolbar,
  renderAppSend,
} from '../../components/chat/ChatMessageRenderers';
import { useAuth } from '../../components/auth/AuthContext';
import {
  NormalizedChatMessage,
  resolveRoomDisplay,
  xmppSession,
} from '../../lib/xmpp-client';
import { platform } from '../../lib/api';
import { colors } from '../../lib/design';

const QUICK_STICKERS: StickerStanzaPayload[] = [
  {
    packId: '00000000-0000-0000-0000-000000000001',
    stickerId: '00000000-0000-0000-0000-000000000101',
    assetUrl: '',
    isAnimated: false,
    altText: 'Thumbs Up!',
  },
  {
    packId: '00000000-0000-0000-0000-000000000001',
    stickerId: '00000000-0000-0000-0000-000000000102',
    assetUrl: '',
    isAnimated: false,
    altText: 'Thank You!',
  },
  {
    packId: '00000000-0000-0000-0000-000000000001',
    stickerId: '00000000-0000-0000-0000-000000000103',
    assetUrl: '',
    isAnimated: false,
    altText: 'On My Way!',
  },
];

export default function ChatThreadScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const currentUserId = user?.id ?? '';

  const [messages, setMessages] = useState<AppGiftedMessage[]>([]);
  const [connState, setConnState] = useState<'connecting' | 'online' | 'offline'>(
    () => xmppSession.getConnectionState(),
  );
  const [isAttachOpen, setIsAttachOpen] = useState(false);

  const roomQuery = useQuery({
    queryKey: ['comm', 'room', roomId],
    queryFn: () => platform.comm.getRoom(roomId!),
    enabled: Boolean(roomId),
  });

  const startCallMutation = useMutation({
    mutationFn: (kind: CallKind) =>
      platform.comm.startCall({ roomId: roomId!, kind }),
    onSuccess: (callRes) => {
      router.push({
        pathname: '/calls/[callId]',
        params: {
          callId: callRes.session.id,
          serverUrl: callRes.serverUrl,
          token: callRes.token,
          kind: callRes.session.kind,
        },
      } as never);
    },
  });

  const room = roomQuery.data;

  // Subscribe to XMPP connection state + incoming stanzas for this room
  useEffect(() => {
    const unsubState = xmppSession.subscribeState(setConnState);

    const unsubMessages = xmppSession.subscribeMessages(
      (incoming: NormalizedChatMessage) => {
        if (!room) return;

        const matchesRoom =
          incoming.roomJid === room.roomJid ||
          room.members.some((m) => m.jid === incoming.roomJid);
        if (!matchesRoom) return;

        const myJid = xmppSession.getCredentials()?.jid;
        // Skip echo of our own optimistic message
        if (myJid && incoming.senderJid === myJid) return;

        const memberMatch = room.members.find(
          (m) => m.jid === incoming.senderJid,
        );

        const giftedMsg: AppGiftedMessage = {
          _id: incoming.id,
          text: incoming.text,
          createdAt: incoming.createdAt,
          user: {
            _id: memberMatch?.userId ?? incoming.senderJid,
            name: memberMatch?.displayName ?? incoming.senderName,
            avatar: memberMatch?.avatarUrl ?? undefined,
          },
          receiptCard: incoming.receiptCard,
          sticker: incoming.sticker,
        };

        setMessages((prev) => {
          if (prev.some((m) => m._id === giftedMsg._id)) return prev;
          return GiftedChat.append(prev, [giftedMsg]);
        });
      },
    );

    return () => {
      unsubState();
      unsubMessages();
    };
  }, [room]);

  // Ensure XMPP is connected & join MUC room when room metadata arrives
  useEffect(() => {
    if (!room) return;
    let active = true;

    async function ensureJoined() {
      try {
        let creds = xmppSession.getCredentials();
        if (!creds || xmppSession.getConnectionState() === 'offline') {
          creds = await platform.comm.getCredentials();
          if (!active) return;
          await xmppSession.connect(creds);
        }
        if (room?.roomJid.includes('@conference.')) {
          const nick = creds.jid.split('@')[0] ?? currentUserId;
          await xmppSession.joinMucRoom(room.roomJid, nick);
        }
      } catch {
        // Handled by connection state badge
      }
    }

    void ensureJoined();
    return () => {
      active = false;
    };
  }, [room, currentUserId]);

  const display = useMemo(() => {
    if (!room) return { title: 'Chat', avatarUrl: null, isDirect: true };
    return resolveRoomDisplay(room, currentUserId);
  }, [room, currentUserId]);

  const peerMember = useMemo(() => {
    if (!room || room.kind !== 'dm') return null;
    return (
      room.members.find((m) => m.userId !== currentUserId) ??
      room.members[0] ??
      null
    );
  }, [room, currentUserId]);

  const targetJid = useMemo(() => {
    if (!room) return '';
    if (room.kind === 'dm' && peerMember?.jid) {
      return peerMember.jid;
    }
    return room.roomJid;
  }, [room, peerMember]);

  const stanzaType: 'chat' | 'groupchat' =
    room?.kind === 'dm' && !targetJid.includes('@conference.')
      ? 'chat'
      : 'groupchat';

  const handleSend = useCallback(
    (outgoing: IMessage[] = []) => {
      if (!targetJid || outgoing.length === 0) return;

      const enriched: AppGiftedMessage[] = outgoing.map((m) => ({
        ...m,
        isRead: connState === 'online',
      }));

      setMessages((prev) => GiftedChat.append(prev, enriched));

      for (const item of outgoing) {
        if (item.text?.trim()) {
          void xmppSession.sendTextMessage(
            targetJid,
            item.text.trim(),
            stanzaType,
          );
        }
      }
    },
    [targetJid, stanzaType, connState],
  );

  const handleSendSticker = useCallback(
    (sticker: StickerStanzaPayload) => {
      setIsAttachOpen(false);
      if (!targetJid) return;

      const optimistic: AppGiftedMessage = {
        _id: `stk-local-${Date.now()}`,
        text: sticker.altText,
        createdAt: new Date(),
        user: {
          _id: currentUserId,
          name: user?.displayName ?? 'Me',
        },
        sticker,
        isRead: connState === 'online',
      };

      setMessages((prev) => GiftedChat.append(prev, [optimistic]));
      void xmppSession.sendStickerMessage(targetJid, sticker, stanzaType);
    },
    [targetJid, stanzaType, currentUserId, user?.displayName, connState],
  );

  const handleDeepLink = useCallback(
    (deepLink: string) => {
      const normalized = deepLink.replace(/^[a-z]+:\/\//i, '/');
      router.push(normalized as never);
    },
    [router],
  );

  return (
    <Box className="flex-1 bg-[#F5F6F8]">
      {/* Custom LINE-Style 56px Chat Header */}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-[#FFFFFF] border-b border-[#E5E7EB]"
      >
        <HStack className="h-14 px-3 items-center justify-between">
          <HStack className="items-center flex-1 mr-2" space="sm">
            <Pressable
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.replace('/(tabs)/chats')
              }
              accessibilityLabel="Back to chats"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Ionicons
                name="chevron-back"
                size={24}
                color={colors.text.primary}
              />
            </Pressable>

            <VStack className="flex-1">
              <Text
                numberOfLines={1}
                className="text-[16px] font-bold text-[#111827]"
              >
                {display.title}
              </Text>
              <HStack className="items-center gap-1">
                <Box
                  className={`w-1.5 h-1.5 rounded-full ${
                    connState === 'online'
                      ? 'bg-[#10B981]'
                      : connState === 'connecting'
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#9CA3AF]'
                  }`}
                />
                <Text className="text-[11px] text-[#6B7280]">
                  {connState === 'online'
                    ? 'Connected'
                    : connState === 'connecting'
                      ? 'Connecting...'
                      : 'Offline'}
                </Text>
              </HStack>
            </VStack>
          </HStack>

          {/* Audio & Video Call Triggers */}
          <HStack className="items-center gap-1">
            <Pressable
              onPress={() => startCallMutation.mutate('audio')}
              disabled={startCallMutation.isPending || !room}
              accessibilityLabel="Start audio call"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Ionicons
                name="call-outline"
                size={21}
                color={colors.text.primary}
              />
            </Pressable>

            <Pressable
              onPress={() => startCallMutation.mutate('video')}
              disabled={startCallMutation.isPending || !room}
              accessibilityLabel="Start video call"
              className="w-9 h-9 rounded-full items-center justify-center active:bg-[#F5F6F8]"
            >
              <Ionicons
                name="videocam-outline"
                size={22}
                color={colors.text.primary}
              />
            </Pressable>
          </HStack>
        </HStack>
      </Box>

      {/* Chat Thread Body */}
      {roomQuery.isLoading ? (
        <Box className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
        </Box>
      ) : (
        <GiftedChat
          messages={messages}
          onSend={handleSend}
          user={{
            _id: currentUserId,
            name: user?.displayName ?? 'Me',
          }}
          messagesContainerStyle={{ backgroundColor: colors.surface.secondary }}
          textInputProps={{
            placeholder: 'Message...',
            placeholderTextColor: colors.text.muted,
            style: {
              backgroundColor: colors.surface.secondary,
              borderRadius: 9999,
              paddingHorizontal: 14,
              paddingVertical: 8,
              fontSize: 15,
              color: colors.text.primary,
            },
          }}
          renderBubble={(props) => renderAppBubble(props, handleDeepLink)}
          renderInputToolbar={(props) =>
            renderAppInputToolbar(props, () => setIsAttachOpen(true))
          }
          renderSend={renderAppSend}
        />
      )}

      {/* "+" Attachment & Super-App Actions Sheet */}
      <Actionsheet
        isOpen={isAttachOpen}
        onClose={() => setIsAttachOpen(false)}
      >
        <ActionsheetBackdrop />
        <ActionsheetContent className="bg-[#FFFFFF] px-4 pb-6 pt-2 rounded-t-3xl">
          <ActionsheetDragIndicatorWrapper>
            <ActionsheetDragIndicator className="bg-[#E5E7EB]" />
          </ActionsheetDragIndicatorWrapper>

          <VStack className="w-full mt-2 mb-4" space="md">
            <Text className="text-[16px] font-bold text-[#111827]">
              Chat Actions & Stickers
            </Text>

            <HStack className="gap-3">
              {peerMember ? (
                <Pressable
                  onPress={() => {
                    setIsAttachOpen(false);
                    router.push({
                      pathname: '/wallet/transfer',
                      params: { recipient: peerMember.userId },
                    } as never);
                  }}
                  className="flex-1 bg-[#F6EBFE] rounded-2xl p-3.5 items-center active:opacity-80"
                >
                  <Ionicons
                    name="paper-plane"
                    size={22}
                    color={colors.brand[700]}
                  />
                  <Text className="text-[12px] font-semibold text-[#560591] mt-1.5">
                    Send Money
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => {
                  setIsAttachOpen(false);
                  router.push('/commerce' as never);
                }}
                className="flex-1 bg-[#F5F6F8] rounded-2xl p-3.5 items-center active:opacity-80"
              >
                <Ionicons
                  name="bag-handle-outline"
                  size={22}
                  color={colors.text.primary}
                />
                <Text className="text-[12px] font-semibold text-[#111827] mt-1.5">
                  Browse Shop
                </Text>
              </Pressable>
            </HStack>

            <VStack space="xs">
              <Text className="text-[12px] font-semibold text-[#6B7280]">
                Quick Stickers
              </Text>
              <HStack className="gap-2">
                {QUICK_STICKERS.map((stk) => (
                  <Pressable
                    key={stk.stickerId}
                    onPress={() => handleSendSticker(stk)}
                    className="flex-1 bg-[#F5F6F8] border border-[#E5E7EB] rounded-xl py-2.5 px-2 items-center active:bg-[#F6EBFE]"
                  >
                    <Text className="text-[12px] font-semibold text-[#7214B8]">
                      {stk.altText}
                    </Text>
                  </Pressable>
                ))}
              </HStack>
            </VStack>
          </VStack>
        </ActionsheetContent>
      </Actionsheet>
    </Box>
  );
}

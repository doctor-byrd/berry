import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { GiftedChat, IMessage } from 'react-native-gifted-chat';
import GorhomBottomSheet from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { chatUnreadStore } from '../../lib/unread-store';
import { CallKind, StickerStanzaPayload } from '@project/platform-sdk';
import {
  AppGiftedMessage,
  renderAppBubble,
  renderAppInputToolbar,
  renderAppSend,
} from '../../components/chat/ChatMessageRenderers';
import { useAuth } from '../../components/auth/AuthContext';
import {
  AppChat,
  BottomSheet,
  CapsuleButton,
  IconButton,
  Spinner,
  ToastOverlay,
  TopNavigation,
} from '../../components/ui';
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
  const { user } = useAuth();
  const currentUserId = user?.id ?? '';

  const attachSheetRef = useRef<GorhomBottomSheet>(null);
  const isScrolledUpRef = useRef(false);

  const [messages, setMessages] = useState<AppGiftedMessage[]>([]);
  const [connState, setConnState] = useState<'connecting' | 'online' | 'offline'>(
    () => xmppSession.getConnectionState(),
  );
  const [hasNewUnreadWhileScrolled, setHasNewUnreadWhileScrolled] =
    useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const openAttachSheet = useCallback(() => {
    attachSheetRef.current?.snapToIndex(0);
  }, []);

  const closeAttachSheet = useCallback(() => {
    attachSheetRef.current?.close();
  }, []);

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

  // Clear unread badge as soon as the thread opens (covers deep links & push notifications)
  useEffect(() => {
    if (room?.roomJid) {
      chatUnreadStore.clearRoom(room.roomJid);
    }
  }, [room?.roomJid]);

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

        chatUnreadStore.clearRoom(room.roomJid);

        if (isScrolledUpRef.current) {
          setHasNewUnreadWhileScrolled(true);
        }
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
        // Handled by connection state indicator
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
      setHasNewUnreadWhileScrolled(false);

      if (connState === 'offline') {
        setToastMessage('Queued — will send when reconnected');
      }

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
      closeAttachSheet();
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
      setHasNewUnreadWhileScrolled(false);
      void xmppSession.sendStickerMessage(targetJid, sticker, stanzaType);
    },
    [
      closeAttachSheet,
      targetJid,
      stanzaType,
      currentUserId,
      user?.displayName,
      connState,
    ],
  );

  const handleDeepLink = useCallback(
    (deepLink: string) => {
      const normalized = deepLink.replace(/^[a-z]+:\/\//i, '/');
      router.push(normalized as never);
    },
    [router],
  );

  const statusLabel =
    connState === 'online'
      ? 'Connected'
      : connState === 'connecting'
        ? 'Connecting...'
        : 'Offline';
  return (
    <View className="flex-1 bg-surface-secondary">
      {/* LINE-Style 56px Chat Header */}
      <TopNavigation
        variant="sub"
        title={display.title}
        subtitle={statusLabel}
        bordered
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(tabs)/chats')
        }
        rightSlot={
          <>
            <IconButton
              accessibilityLabel="Start audio call"
              disabled={startCallMutation.isPending || !room}
              onPress={() => startCallMutation.mutate('audio')}
              icon={
                <Ionicons
                  name="call-outline"
                  size={21}
                  color={colors.text.primary}
                />
              }
            />
            <IconButton
              accessibilityLabel="Start video call"
              disabled={startCallMutation.isPending || !room}
              onPress={() => startCallMutation.mutate('video')}
              icon={
                <Ionicons
                  name="videocam-outline"
                  size={23}
                  color={colors.text.primary}
                />
              }
            />
          </>
        }
      />

      {/* Chat Thread Body */}
      <View className="relative flex-1 w-full max-w-[760px] self-center">
        {roomQuery.isLoading ? (
          <View className="flex-1 items-center justify-center">
            <Spinner size="lg" tone="brand" />
          </View>
        ) : (
          <AppChat<AppGiftedMessage>
            messages={messages}
            onSend={handleSend}
            user={{
              _id: currentUserId,
              name: user?.displayName ?? 'Me',
            }}
            renderBubble={(props) => renderAppBubble(props, handleDeepLink)}
            renderInputToolbar={(props) =>
              renderAppInputToolbar(props, openAttachSheet)
            }
            renderSend={renderAppSend}
            listProps={{
              onScroll: (event) => {
                const offsetY = event.contentOffset.y;
                const scrolledUp = offsetY > 140;
                isScrolledUpRef.current = scrolledUp;
                if (!scrolledUp && hasNewUnreadWhileScrolled) {
                  setHasNewUnreadWhileScrolled(false);
                }
              },
              scrollEventThrottle: 100,
            }}
          />
        )}

        {/* CapsuleButton: Jump to new messages when scrolled up */}
        <View
          pointerEvents="box-none"
          className="absolute bottom-16 left-0 right-0 items-center"
        >
          <CapsuleButton
            visible={hasNewUnreadWhileScrolled}
            label="New messages"
            variant="base"
            direction="down"
            onPress={() => setHasNewUnreadWhileScrolled(false)}
          />
        </View>
      </View>

      {/* "+" Attachment & Super-App Actions Bottom Sheet */}
      <BottomSheet
        ref={attachSheetRef}
        mode="modal"
        snapPoints={['42%']}
        initialIndex={-1}
        enableDynamicSizing
        title="Chat Actions & Stickers"
        onClose={closeAttachSheet}
      >
        <View className="gap-4 pb-2">
          <View className="flex-row gap-3">
            {peerMember ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  closeAttachSheet();
                  router.push({
                    pathname: '/wallet/transfer',
                    params: { recipient: peerMember.userId },
                  } as never);
                }}
                className="flex-1 items-center rounded-lg border border-brand-100 bg-brand-50 p-3.5 active:bg-brand-100"
              >
                <View className="h-10 w-10 items-center justify-center rounded-full bg-brand-700">
                  <Ionicons
                    name="paper-plane"
                    size={18}
                    color={colors.text.inverse}
                  />
                </View>
                <Text className="mt-2 text-[12px] leading-[16px] font-semibold text-brand-900">
                  Send Money
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                closeAttachSheet();
                router.push('/commerce' as never);
              }}
              className="flex-1 items-center rounded-lg border border-border-hairline bg-surface-secondary p-3.5 active:bg-surface-tertiary"
            >
              <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-primary border border-border-hairline">
                <Ionicons
                  name="bag-handle-outline"
                  size={20}
                  color={colors.text.primary}
                />
              </View>
              <Text className="mt-2 text-[12px] leading-[16px] font-semibold text-text-primary">
                Browse Shop
              </Text>
            </Pressable>
          </View>

          <View className="gap-2">
            <Text className="text-[12px] leading-[16px] font-semibold text-text-secondary">
              Quick Stickers
            </Text>
            <View className="flex-row gap-2">
              {QUICK_STICKERS.map((stk) => (
                <Pressable
                  key={stk.stickerId}
                  accessibilityRole="button"
                  onPress={() => handleSendSticker(stk)}
                  className="flex-1 items-center rounded-lg border border-border-hairline bg-surface-secondary py-3 px-2 active:bg-brand-50 active:border-brand-100"
                >
                  <Text
                    numberOfLines={1}
                    className="text-[12px] leading-[16px] font-semibold text-brand-700"
                  >
                    {stk.altText}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </BottomSheet>

      <ToastOverlay
        visible={Boolean(toastMessage)}
        message={toastMessage ?? ''}
        icon="warning"
        onDismiss={() => setToastMessage(null)}
      />
    </View>
  );
}

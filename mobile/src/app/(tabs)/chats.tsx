import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { FlashList } from '@shopify/flash-list';
import { Flex, Icon, Modal } from '@ant-design/react-native';
import { Room, SocialProfile } from '@project/platform-sdk';
import { TopHeader } from '../../components/navigation/TopHeader';
import { ChatListRow } from '../../components/chat/ChatListRow';
import { useAuth } from '../../components/auth/AuthContext';
import {
  NormalizedChatMessage,
  resolveRoomDisplay,
  xmppSession,
} from '../../lib/xmpp-client';
import { platform } from '../../lib/api';
import { colors } from '../../lib/design';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ChatsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const currentUserId = user?.id ?? '';

  const [searchText, setSearchText] = useState('');
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [livePreviews, setLivePreviews] = useState<Record<string, string>>({});
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});

  const roomsQuery = useQuery({
    queryKey: ['comm', 'rooms'],
    queryFn: () => platform.comm.listRooms({ limit: 50 }),
  });

  // Connect singleton XMPP WebSocket session for real-time previews & messages
  useEffect(() => {
    let isMounted = true;

    async function initXmpp() {
      try {
        const creds = await platform.comm.getCredentials();
        if (!isMounted) return;
        await xmppSession.connect(creds);
      } catch {
        // Offline or credentials unavailable — REST room list still works
      }
    }

    void initXmpp();

    const unsubscribe = xmppSession.subscribeMessages(
      (msg: NormalizedChatMessage) => {
        const previewText = msg.receiptCard
          ? `[${msg.receiptCard.title}]`
          : msg.sticker
            ? msg.sticker.altText || '[Sticker]'
            : msg.text;

        setLivePreviews((prev) => ({
          ...prev,
          [msg.roomJid]: previewText,
        }));

        const myJid = xmppSession.getCredentials()?.jid;
        if (myJid && msg.senderJid !== myJid) {
          setUnreadCounts((prev) => ({
            ...prev,
            [msg.roomJid]: (prev[msg.roomJid] ?? 0) + 1,
          }));
        }
      },
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const userSearchQueryResult = useQuery({
    queryKey: ['social', 'search', userSearchQuery.trim()],
    queryFn: () =>
      platform.social.searchProfiles(userSearchQuery.trim(), { limit: 15 }),
    enabled: isNewChatOpen && userSearchQuery.trim().length >= 2,
  });

  const createDmMutation = useMutation({
    mutationFn: (peerUserId: string) =>
      platform.comm.createOrGetDm({ peerUserId }),
    onSuccess: (room: Room) => {
      setIsNewChatOpen(false);
      setUserSearchQuery('');
      void roomsQuery.refetch();
      router.push(`/chats/${room.id}` as never);
    },
  });

  const filteredRooms = useMemo(() => {
    const items = roomsQuery.data?.items ?? [];
    const q = searchText.trim().toLowerCase();
    if (!q) return items;

    return items.filter((room) => {
      const display = resolveRoomDisplay(room, currentUserId);
      const preview = livePreviews[room.roomJid] ?? '';
      return (
        display.title.toLowerCase().includes(q) ||
        preview.toLowerCase().includes(q)
      );
    });
  }, [roomsQuery.data, searchText, currentUserId, livePreviews]);

  const handleOpenRoom = useCallback(
    (room: Room) => {
      setUnreadCounts((prev) => {
        if (!prev[room.roomJid]) return prev;
        const next = { ...prev };
        delete next[room.roomJid];
        return next;
      });
      router.push(`/chats/${room.id}` as never);
    },
    [router],
  );

  const candidateUsers: SocialProfile[] =
    userSearchQueryResult.data?.items.filter(
      (p) => p.userId !== currentUserId,
    ) ?? [];

  return (
    <View className="flex-1 bg-[#FFFFFF]">
      <TopHeader
        title="Chats"
        searchValue={searchText}
        searchPlaceholder="Search chats and messages..."
        onSearchChange={setSearchText}
        actions={[
          {
            icon: 'form',
            accessibilityLabel: 'New Chat',
            onPress: () => setIsNewChatOpen(true),
          },
        ]}
      />

      <View className="flex-1 w-full max-w-[680px] self-center">
        {roomsQuery.isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={colors.brand[700]} />
          </View>
        ) : filteredRooms.length === 0 ? (
          <View className="flex-1 items-center justify-center px-6 gap-2">
            <View className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-1">
              <Icon name="message" size={28} color={colors.brand[700]} />
            </View>
            <Text className="text-[17px] font-bold text-[#111827] text-center">
              {searchText.trim() ? 'No matching chats' : 'No conversations yet'}
            </Text>
            <Text className="text-[13px] text-[#6B7280] text-center">
              {searchText.trim()
                ? 'Try searching for a different contact or room name.'
                : 'Tap the compose icon in the top right to message a friend.'}
            </Text>
            {!searchText.trim() ? (
              <Pressable
                onPress={() => setIsNewChatOpen(true)}
                className="mt-3 bg-[#7214B8] active:bg-[#560591] px-5 py-2.5 rounded-full"
              >
                <Text className="text-[14px] font-semibold text-[#FFFFFF]">
                  Start a Chat
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <FlashList
            data={filteredRooms}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl
                refreshing={roomsQuery.isRefetching}
                onRefresh={() => void roomsQuery.refetch()}
                tintColor={colors.brand[700]}
              />
            }
            renderItem={({ item }) => (
              <ChatListRow
                room={item}
                currentUserId={currentUserId}
                lastMessagePreview={livePreviews[item.roomJid]}
                unreadCount={unreadCounts[item.roomJid] ?? 0}
                onPress={handleOpenRoom}
              />
            )}
          />
        )}
      </View>
      {/* New Chat User Search Bottom Sheet Modal */}
      <Modal
        popup
        visible={isNewChatOpen}
        animationType="slide-up"
        maskClosable
        onClose={() => {
          setIsNewChatOpen(false);
          setUserSearchQuery('');
        }}
        styles={{
          popupSlideUp: {
            backgroundColor: colors.surface.primary,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
          },
        }}
      >
        <View className="bg-[#FFFFFF] px-4 pb-6 pt-3 rounded-t-3xl max-h-[80%]">
          {/* Drag Handle */}
          <View className="items-center mb-1">
            <View className="w-10 h-1 rounded-full bg-[#E5E7EB]" />
          </View>

          <View className="w-full mt-2 mb-3 gap-2.5">
            <Flex justify="between" align="center">
              <Text className="text-[18px] font-bold text-[#111827]">
                New Message
              </Text>
              <Pressable
                onPress={() => {
                  setIsNewChatOpen(false);
                  setUserSearchQuery('');
                }}
                accessibilityLabel="Close new message sheet"
                className="w-8 h-8 rounded-full bg-[#F5F6F8] items-center justify-center"
              >
                <Icon name="close" size={16} color={colors.text.primary} />
              </Pressable>
            </Flex>

            <Flex
              align="center"
              className="bg-[#F5F6F8] rounded-full h-10 px-3.5"
            >
              <Icon
                name="search"
                size={16}
                color={colors.text.muted}
                style={{ marginRight: 8 }}
              />
              <TextInput
                value={userSearchQuery}
                onChangeText={setUserSearchQuery}
                placeholder="Search by name or @handle..."
                placeholderTextColor={colors.text.muted}
                autoFocus
                className="flex-1 text-[14px] text-[#111827] py-0"
              />
            </Flex>
          </View>

          <ScrollView className="w-full min-h-[220px] max-h-[340px]">
            {userSearchQuery.trim().length < 2 ? (
              <View className="py-10 items-center">
                <Text className="text-[13px] text-[#6B7280]">
                  Type at least 2 characters to find people
                </Text>
              </View>
            ) : userSearchQueryResult.isLoading ? (
              <View className="py-10 items-center">
                <ActivityIndicator color={colors.brand[700]} />
              </View>
            ) : candidateUsers.length === 0 ? (
              <View className="py-10 items-center">
                <Text className="text-[13px] text-[#6B7280]">
                  No users found matching "{userSearchQuery.trim()}"
                </Text>
              </View>
            ) : (
              candidateUsers.map((person) => (
                <Pressable
                  key={person.userId}
                  onPress={() => createDmMutation.mutate(person.userId)}
                  disabled={createDmMutation.isPending}
                  className="py-3 flex-row items-center justify-between border-b border-[#F3F4F6] active:bg-[#F5F6F8]"
                >
                  <Flex align="center" className="gap-3 flex-1">
                    <View className="w-11 h-11 rounded-full bg-[#F6EBFE] items-center justify-center overflow-hidden">
                      {person.avatarUrl ? (
                        <Image
                          source={{ uri: person.avatarUrl }}
                          accessibilityLabel={person.displayName}
                          className="w-full h-full"
                          resizeMode="cover"
                        />
                      ) : (
                        <Text className="text-[15px] font-bold text-[#7214B8]">
                          {getInitials(person.displayName)}
                        </Text>
                      )}
                    </View>

                    <View className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-[15px] font-semibold text-[#111827]"
                      >
                        {person.displayName}
                      </Text>
                      <Text className="text-[12px] text-[#6B7280]">
                        @{person.handle}
                      </Text>
                    </View>
                  </Flex>

                  <Icon
                    name="message"
                    size={20}
                    color={colors.brand[700]}
                  />
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

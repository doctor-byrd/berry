import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { Room, SocialProfile } from '@project/platform-sdk';
import { Box } from '../../components/ui/box';
import { VStack } from '../../components/ui/vstack';
import { HStack } from '../../components/ui/hstack';
import { Heading } from '../../components/ui/heading';
import { Text } from '../../components/ui/text';
import { Pressable } from '../../components/ui/pressable';
import { Input, InputField } from '../../components/ui/input';
import {
  Avatar,
  AvatarFallbackText,
  AvatarImage,
} from '../../components/ui/avatar';
import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
} from '../../components/ui/actionsheet';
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
    <Box className="flex-1 bg-[#FFFFFF]">
      <TopHeader
        title="Chats"
        searchValue={searchText}
        searchPlaceholder="Search chats and messages..."
        onSearchChange={setSearchText}
        actions={[
          {
            icon: 'create-outline',
            accessibilityLabel: 'New Chat',
            onPress: () => setIsNewChatOpen(true),
          },
        ]}
      />

      {roomsQuery.isLoading ? (
        <Box className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[700]} />
        </Box>
      ) : filteredRooms.length === 0 ? (
        <VStack className="flex-1 items-center justify-center px-6" space="sm">
          <Box className="w-14 h-14 rounded-2xl bg-[#F6EBFE] items-center justify-center mb-1">
            <Ionicons
              name="chatbubbles-outline"
              size={28}
              color={colors.brand[700]}
            />
          </Box>
          <Heading className="text-[17px] font-bold text-[#111827] text-center">
            {searchText.trim() ? 'No matching chats' : 'No conversations yet'}
          </Heading>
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
        </VStack>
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

      {/* New Chat User Search Actionsheet */}
      <Actionsheet
        isOpen={isNewChatOpen}
        onClose={() => {
          setIsNewChatOpen(false);
          setUserSearchQuery('');
        }}
      >
        <ActionsheetBackdrop />
        <ActionsheetContent className="bg-[#FFFFFF] px-4 pb-6 pt-2 rounded-t-3xl max-h-[80%]">
          <ActionsheetDragIndicatorWrapper>
            <ActionsheetDragIndicator className="bg-[#E5E7EB]" />
          </ActionsheetDragIndicatorWrapper>

          <VStack className="w-full mt-2 mb-3" space="sm">
            <Heading className="text-[18px] font-bold text-[#111827]">
              New Message
            </Heading>

            <Input className="bg-[#F5F6F8] border-0 rounded-full h-10 px-3.5">
              <InputField
                value={userSearchQuery}
                onChangeText={setUserSearchQuery}
                placeholder="Search by name or @handle..."
                placeholderTextColor={colors.text.muted}
                autoFocus
              />
            </Input>
          </VStack>

          <Box className="w-full min-h-[220px]">
            {userSearchQuery.trim().length < 2 ? (
              <Box className="py-10 items-center">
                <Text className="text-[13px] text-[#6B7280]">
                  Type at least 2 characters to find people
                </Text>
              </Box>
            ) : userSearchQueryResult.isLoading ? (
              <Box className="py-10 items-center">
                <ActivityIndicator color={colors.brand[700]} />
              </Box>
            ) : candidateUsers.length === 0 ? (
              <Box className="py-10 items-center">
                <Text className="text-[13px] text-[#6B7280]">
                  No users found matching "{userSearchQuery.trim()}"
                </Text>
              </Box>
            ) : (
              candidateUsers.map((person) => (
                <Pressable
                  key={person.userId}
                  onPress={() => createDmMutation.mutate(person.userId)}
                  disabled={createDmMutation.isPending}
                  className="py-3 flex-row items-center justify-between border-b border-[#F3F4F6] active:bg-[#F5F6F8]"
                >
                  <HStack className="items-center gap-3 flex-1">
                    <Avatar size="md">
                      {person.avatarUrl ? (
                        <AvatarImage source={{ uri: person.avatarUrl }} />
                      ) : null}
                      <AvatarFallbackText>
                        {person.displayName}
                      </AvatarFallbackText>
                    </Avatar>

                    <VStack className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-[15px] font-semibold text-[#111827]"
                      >
                        {person.displayName}
                      </Text>
                      <Text className="text-[12px] text-[#6B7280]">
                        @{person.handle}
                      </Text>
                    </VStack>
                  </HStack>

                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={20}
                    color={colors.brand[700]}
                  />
                </Pressable>
              ))
            )}
          </Box>
        </ActionsheetContent>
      </Actionsheet>
    </Box>
  );
}

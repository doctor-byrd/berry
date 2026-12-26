import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { FlashList } from '@shopify/flash-list';
import GorhomBottomSheet from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { Room, SocialProfile } from '@project/platform-sdk';
import { ChatListRow } from '../../components/chat/ChatListRow';
import { useAuth } from '../../components/auth/AuthContext';
import {
  BottomSheet,
  Chip,
  ChipGroup,
  Empty,
  IconButton,
  ListHeader,
  ListRow,
  Profile,
  SearchBar,
  Spinner,
  TopNavigation,
} from '../../components/ui';
import {
  NormalizedChatMessage,
  resolveRoomDisplay,
  xmppSession,
} from '../../lib/xmpp-client';
import { platform } from '../../lib/api';
import { colors } from '../../lib/design';

type ChatFolderFilter = 'all' | 'unread' | 'dm' | 'group';

const CHAT_FOLDERS: Array<{ id: ChatFolderFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'dm', label: 'Direct' },
  { id: 'group', label: 'Groups' },
];

export default function ChatsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const currentUserId = user?.id ?? '';

  const newChatSheetRef = useRef<GorhomBottomSheet>(null);
  const [searchText, setSearchText] = useState('');
  const [activeFolder, setActiveFolder] = useState<ChatFolderFilter>('all');
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [livePreviews, setLivePreviews] = useState<Record<string, string>>({});
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});

  const openNewChatSheet = useCallback(() => {
    setIsNewChatOpen(true);
    newChatSheetRef.current?.snapToIndex(0);
  }, []);

  const closeNewChatSheet = useCallback(() => {
    newChatSheetRef.current?.close();
    setIsNewChatOpen(false);
    setUserSearchQuery('');
  }, []);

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
      closeNewChatSheet();
      void roomsQuery.refetch();
      router.push(`/chats/${room.id}` as never);
    },
  });

  const totalUnreadRooms = useMemo(() => {
    const items = roomsQuery.data?.items ?? [];
    return items.filter((r) => (unreadCounts[r.roomJid] ?? 0) > 0).length;
  }, [roomsQuery.data, unreadCounts]);

  const filteredRooms = useMemo(() => {
    const items = roomsQuery.data?.items ?? [];
    const q = searchText.trim().toLowerCase();

    return items.filter((room) => {
      const display = resolveRoomDisplay(room, currentUserId);
      const roomUnread = unreadCounts[room.roomJid] ?? 0;

      if (activeFolder === 'unread' && roomUnread <= 0) return false;
      if (activeFolder === 'dm' && !display.isDirect) return false;
      if (activeFolder === 'group' && display.isDirect) return false;

      if (!q) return true;
      const preview = livePreviews[room.roomJid] ?? '';
      return (
        display.title.toLowerCase().includes(q) ||
        preview.toLowerCase().includes(q)
      );
    });
  }, [
    roomsQuery.data,
    searchText,
    activeFolder,
    currentUserId,
    livePreviews,
    unreadCounts,
  ]);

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

  const folderHeaderTitle =
    activeFolder === 'all'
      ? 'All Conversations'
      : activeFolder === 'unread'
        ? 'Unread Messages'
        : activeFolder === 'dm'
          ? 'Direct Messages'
          : 'Group Chats';
  return (
    <View className="flex-1 bg-surface-primary">
      <TopNavigation
        variant="root"
        title="Chats"
        rightSlot={
          <IconButton
            accessibilityLabel="New Chat"
            onPress={openNewChatSheet}
            icon={
              <Ionicons
                name="create-outline"
                size={23}
                color={colors.text.primary}
              />
            }
          />
        }
      />

      {/* Search Bar + LINE-Style Folder Filter Chips */}
      <View className="bg-surface-primary border-b border-border-hairline pb-2.5">
        <View className="px-4 pb-2.5">
          <SearchBar
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search chats and messages..."
            shape="pill"
          />
        </View>

        <ChipGroup layout="scroll">
          {CHAT_FOLDERS.map((folder) => {
            const label =
              folder.id === 'unread' && totalUnreadRooms > 0
                ? `${folder.label} (${totalUnreadRooms})`
                : folder.label;

            return (
              <Chip
                key={folder.id}
                label={label}
                selected={activeFolder === folder.id}
                onPress={() => setActiveFolder(folder.id)}
              />
            );
          })}
        </ChipGroup>
      </View>

      <View className="flex-1 w-full max-w-[680px] self-center">
        {roomsQuery.isLoading ? (
          <View className="flex-1 items-center justify-center">
            <Spinner size="lg" tone="brand" />
          </View>
        ) : filteredRooms.length === 0 ? (
          <Empty
            icon={
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={28}
                color={colors.brand[700]}
              />
            }
            title={
              searchText.trim()
                ? 'No matching chats'
                : activeFolder !== 'all'
                  ? `No ${folderHeaderTitle.toLowerCase()}`
                  : 'No conversations yet'
            }
            description={
              searchText.trim()
                ? 'Try searching for a different contact or room name.'
                : activeFolder !== 'all'
                  ? 'Switch back to All to see your active conversations.'
                  : 'Tap the compose icon in the top right to message a friend.'
            }
            actionLabel={
              activeFolder !== 'all'
                ? 'Show All Chats'
                : !searchText.trim()
                  ? 'Start a Chat'
                  : undefined
            }
            actionVariant={activeFolder !== 'all' ? 'tinted' : 'primary'}
            onAction={
              activeFolder !== 'all'
                ? () => setActiveFolder('all')
                : !searchText.trim()
                  ? openNewChatSheet
                  : undefined
            }
          />
        ) : (
          <FlashList
            data={filteredRooms}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={
              <ListHeader
                title={folderHeaderTitle}
                count={filteredRooms.length}
                variant="section"
              />
            }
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

      {/* New Chat User Search Bottom Sheet */}
      <BottomSheet
        ref={newChatSheetRef}
        mode="modal"
        snapPoints={['65%', '90%']}
        initialIndex={-1}
        enableDynamicSizing={false}
        title="New Message"
        onClose={closeNewChatSheet}
        onChange={(idx) => {
          if (idx === -1) {
            setIsNewChatOpen(false);
            setUserSearchQuery('');
          }
        }}
      >
        <View className="pb-3">
          <SearchBar
            value={userSearchQuery}
            onChangeText={setUserSearchQuery}
            placeholder="Search by name or @handle..."
            shape="pill"
            showCancelOnFocus={false}
            autoFocus={isNewChatOpen}
          />
        </View>

        {userSearchQuery.trim().length < 2 ? (
          <View className="py-12 items-center">
            <Text className="text-[13px] leading-[18px] text-text-secondary">
              Type at least 2 characters to find people
            </Text>
          </View>
        ) : userSearchQueryResult.isLoading ? (
          <View className="py-12 items-center">
            <Spinner size="md" tone="brand" />
          </View>
        ) : candidateUsers.length === 0 ? (
          <View className="py-12 items-center">
            <Text className="text-[13px] leading-[18px] text-text-secondary">
              No users found matching "{userSearchQuery.trim()}"
            </Text>
          </View>
        ) : (
          <View className="-mx-4">
            {candidateUsers.map((person, idx) => (
              <ListRow
                key={person.userId}
                variant="compact"
                title={person.displayName}
                subtitle={`@${person.handle}`}
                disabled={createDmMutation.isPending}
                onPress={() => createDmMutation.mutate(person.userId)}
                showDivider={idx < candidateUsers.length - 1}
                leading={
                  <Profile
                    name={person.displayName}
                    uri={person.avatarUrl}
                    size="md"
                  />
                }
                trailing={
                  <Ionicons
                    name="chatbubble-outline"
                    size={20}
                    color={colors.brand[700]}
                  />
                }
              />
            ))}
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

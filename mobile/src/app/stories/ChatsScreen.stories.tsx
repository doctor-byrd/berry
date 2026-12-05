import React, { useMemo, useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Screens/2. Chats Inbox Screen',
};

type ChatCategory = 'all' | 'unread' | 'friends' | 'groups' | 'apps';

interface ConversationItem {
  id: string;
  name: string;
  lastMessage: string;
  timestamp: string;
  unreadCount: number;
  category: 'friends' | 'groups' | 'apps';
  isOnline?: boolean;
  isPinned?: boolean;
  isMuted?: boolean;
  avatarBg: string;
  initials: string;
}

const CONVERSATIONS: ConversationItem[] = [
  {
    id: 'c1',
    name: 'Maya Chen',
    lastMessage: 'Let’s meet near the coffee shop around 2:30!',
    timestamp: '1:38 PM',
    unreadCount: 2,
    category: 'friends',
    isOnline: true,
    isPinned: true,
    avatarBg: colors.brand[700],
    initials: 'MC',
  },
  {
    id: 'c2',
    name: 'Weekend Hiking Crew (6)',
    lastMessage: 'Alex: Trail map link is pinned in the group notes.',
    timestamp: '12:52 PM',
    unreadCount: 9,
    category: 'groups',
    isPinned: true,
    avatarBg: colors.brand[900],
    initials: 'WH',
  },
  {
    id: 'c3',
    name: 'Metro Rides',
    lastMessage: 'Your driver has arrived at Pickup Zone B.',
    timestamp: '11:40 AM',
    unreadCount: 1,
    category: 'apps',
    avatarBg: colors.brand[500],
    initials: 'MR',
  },
  {
    id: 'c4',
    name: 'Jordan Rivera',
    lastMessage: 'Sent you the updated design tokens file.',
    timestamp: '10:15 AM',
    unreadCount: 0,
    category: 'friends',
    isOnline: true,
    avatarBg: '#4B5563',
    initials: 'JR',
  },
  {
    id: 'c5',
    name: 'City Events Hub',
    lastMessage: '2 passes confirmed for Tonight’s Night Market.',
    timestamp: 'Yesterday',
    unreadCount: 0,
    category: 'apps',
    avatarBg: colors.brand[700],
    initials: 'CE',
  },
  {
    id: 'c6',
    name: 'Product & Design Sync',
    lastMessage: 'Sam: Ready to review the mobile screen prototypes?',
    timestamp: 'Yesterday',
    unreadCount: 4,
    category: 'groups',
    isMuted: true,
    avatarBg: '#374151',
    initials: 'PD',
  },
  {
    id: 'c7',
    name: 'Priya Nair',
    lastMessage: 'Sounds great, talk soon!',
    timestamp: 'Wed',
    unreadCount: 0,
    category: 'friends',
    avatarBg: '#6B7280',
    initials: 'PN',
  },
];

const ChatsScreenView: React.FC = () => {
  const [activeFilter, setActiveFilter] = useState<ChatCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChatName, setSelectedChatName] = useState<string | null>(null);

  const unreadTotal = useMemo(
    () => CONVERSATIONS.reduce((sum, c) => sum + c.unreadCount, 0),
    []
  );

  const filterTabs: { id: ChatCategory; label: string; count?: number }[] = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: 'Unread', count: unreadTotal },
    { id: 'friends', label: 'Friends' },
    { id: 'groups', label: 'Groups' },
    { id: 'apps', label: 'Mini Apps' },
  ];

  const filteredConversations = useMemo(() => {
    return CONVERSATIONS.filter((chat) => {
      const matchesSearch =
        !searchQuery.trim() ||
        chat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        chat.lastMessage.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;
      if (activeFilter === 'all') return true;
      if (activeFilter === 'unread') return chat.unreadCount > 0;
      return chat.category === activeFilter;
    });
  }, [activeFilter, searchQuery]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: 390,
        height: 760,
        backgroundColor: colors.surface.primary,
        border: `1px solid ${colors.border.hairline}`,
        borderRadius: 32,
        overflow: 'hidden',
        boxShadow: '0 12px 32px rgba(17, 24, 39, 0.08)',
      }}
    >
      {/* Top Header + Search + Filter Pills */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: colors.surface.primary,
          borderBottom: `1px solid ${colors.border.hairline}`,
          paddingBottom: 10,
        }}
      >
        {/* Title Bar */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: spacing.headerHeight,
            paddingLeft: spacing.screenX,
            paddingRight: spacing.screenX,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <span style={typography.screenTitle}>Chats</span>
            {unreadTotal > 0 && (
              <span
                style={{
                  ...typography.badge,
                  paddingLeft: 7,
                  paddingRight: 7,
                  height: 20,
                  borderRadius: radius.full,
                  backgroundColor: colors.brand[50],
                  color: colors.brand[900],
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {unreadTotal}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <button
              type="button"
              onClick={() => setSelectedChatName('Started New Chat')}
              aria-label="New chat"
              style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', display: 'flex' }}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={colors.text.primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div style={{ paddingLeft: spacing.screenX, paddingRight: spacing.screenX, marginBottom: 10 }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              height: 36,
              paddingLeft: 12,
              paddingRight: 12,
              backgroundColor: colors.surface.secondary,
              borderRadius: radius.full,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={colors.text.muted} strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search messages or contacts"
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                backgroundColor: 'transparent',
                fontSize: 14,
                color: colors.text.primary,
              }}
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  border: 'none',
                  background: 'none',
                  fontSize: 12,
                  color: colors.text.muted,
                  cursor: 'pointer',
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Filter Pills */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingLeft: spacing.screenX,
            paddingRight: spacing.screenX,
            overflowX: 'auto',
          }}
        >
          {filterTabs.map((tab) => {
            const isActive = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  height: 30,
                  paddingLeft: 12,
                  paddingRight: 12,
                  borderRadius: radius.full,
                  border: isActive ? 'none' : `1px solid ${colors.border.hairline}`,
                  backgroundColor: isActive ? colors.brand[700] : colors.surface.primary,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: isActive ? '600' : '500',
                    color: isActive ? colors.text.inverse : colors.text.secondary,
                  }}
                >
                  {tab.label}
                </span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: '700',
                      paddingLeft: 5,
                      paddingRight: 5,
                      borderRadius: radius.full,
                      backgroundColor: isActive ? colors.brand[900] : colors.brand[50],
                      color: isActive ? colors.text.inverse : colors.brand[900],
                    }}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Conversation List */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
        {filteredConversations.length === 0 ? (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 32,
              gap: 6,
            }}
          >
            <span style={typography.sectionHeader}>No matching chats</span>
            <span style={{ ...typography.preview, textAlign: 'center' }}>
              Try clearing your search or switching to another filter tab.
            </span>
          </div>
        ) : (
          filteredConversations.map((chat) => {
            const isApp = chat.category === 'apps';
            return (
              <div
                key={chat.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedChatName(`Opening thread: ${chat.name}`)}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  height: spacing.rowHeight.chat,
                  paddingLeft: spacing.screenX,
                  paddingRight: spacing.screenX,
                  backgroundColor: colors.surface.primary,
                  borderBottom: `1px solid ${colors.border.subtle}`,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {/* Avatar */}
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <div
                    style={{
                      width: 50,
                      height: 50,
                      borderRadius: isApp ? radius.xl : radius.full,
                      backgroundColor: chat.avatarBg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ fontSize: 16, fontWeight: '700', color: colors.text.inverse }}>
                      {chat.initials}
                    </span>
                  </div>
                  {chat.isOnline && !isApp && (
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 1,
                        right: 1,
                        width: 12,
                        height: 12,
                        borderRadius: radius.full,
                        backgroundColor: colors.status.success,
                        border: `2px solid ${colors.surface.primary}`,
                      }}
                    />
                  )}
                </div>

                {/* Middle Content */}
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                    marginLeft: 12,
                    marginRight: 10,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <span
                      style={{
                        ...typography.itemTitle,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {chat.name}
                    </span>
                    {isApp && (
                      <span
                        style={{
                          fontSize: 9,
                          fontWeight: '700',
                          color: colors.brand[700],
                          backgroundColor: colors.brand[50],
                          paddingLeft: 5,
                          paddingRight: 5,
                          borderRadius: radius.sm,
                          flexShrink: 0,
                        }}
                      >
                        APP
                      </span>
                    )}
                    {chat.isPinned && (
                      <span style={{ fontSize: 12, color: colors.brand[500], flexShrink: 0 }}>•</span>
                    )}
                  </div>

                  <span
                    style={{
                      ...typography.preview,
                      color: chat.unreadCount > 0 ? colors.text.primary : colors.text.secondary,
                      fontWeight: chat.unreadCount > 0 ? '500' : '400',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {chat.lastMessage}
                  </span>
                </div>

                {/* Right Timestamp & Unread Badge */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: 6,
                    flexShrink: 0,
                  }}
                >
                  <span style={typography.caption}>{chat.timestamp}</span>
                  {chat.unreadCount > 0 ? (
                    <span
                      style={{
                        ...typography.badge,
                        minWidth: 20,
                        height: 20,
                        paddingLeft: 6,
                        paddingRight: 6,
                        borderRadius: radius.full,
                        backgroundColor: chat.isMuted ? colors.text.muted : colors.brand[700],
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {chat.unreadCount}
                    </span>
                  ) : (
                    <div style={{ height: 20 }} />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Selected Thread Banner */}
      {selectedChatName && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingLeft: 16,
            paddingRight: 16,
            paddingTop: 10,
            paddingBottom: 10,
            backgroundColor: colors.brand[900],
          }}
        >
          <span style={{ fontSize: 12, fontWeight: '600', color: colors.text.inverse }}>
            {selectedChatName}
          </span>
          <button
            type="button"
            onClick={() => setSelectedChatName(null)}
            style={{
              border: 'none',
              background: 'none',
              color: colors.brand[100],
              fontSize: 11,
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
};

export const DefaultChatsScreen = {
  render: () => <ChatsScreenView />,
};


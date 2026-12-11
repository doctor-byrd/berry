import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Messaging/Chat List & Bubbles',
};

interface ChatListItemData {
  id: string;
  name: string;
  lastMessage: string;
  timestamp: string;
  unreadCount?: number;
  isOnline?: boolean;
  isOfficial?: boolean;
  isPinned?: boolean;
  isMuted?: boolean;
  avatarBg: string;
  initials: string;
}

const ChatListRow: React.FC<{
  item: ChatListItemData;
  selected?: boolean;
  onPress?: () => void;
}> = ({ item, selected = false, onPress }) => {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onPress}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        height: spacing.rowHeight.chat,
        paddingLeft: spacing.screenX,
        paddingRight: spacing.screenX,
        backgroundColor: selected
          ? colors.brand[50]
          : hovered
          ? colors.surface.secondary
          : colors.surface.primary,
        borderBottom: `1px solid ${colors.border.subtle}`,
        cursor: 'pointer',
        transition: 'background-color 120ms ease',
      }}
    >
      {/* Avatar (Circle for users, Squircle for Official/Mini App accounts) */}
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <div
          style={{
            width: 50,
            height: 50,
            borderRadius: item.isOfficial ? radius.xl : radius.full,
            backgroundColor: item.avatarBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              fontSize: 16,
              fontWeight: '700',
              color: colors.text.inverse,
            }}
          >
            {item.initials}
          </span>
        </div>

        {/* Online Presence Dot */}
        {item.isOnline && !item.isOfficial && (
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

      {/* Middle: Sender Name & Preview */}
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
            {item.name}
          </span>

          {item.isOfficial && (
            <span
              style={{
                fontSize: 10,
                fontWeight: '700',
                color: colors.brand[700],
                backgroundColor: colors.brand[50],
                paddingLeft: 6,
                paddingRight: 6,
                paddingTop: 1,
                paddingBottom: 1,
                borderRadius: radius.sm,
                flexShrink: 0,
              }}
            >
              APP
            </span>
          )}

          {item.isPinned && (
            <span style={{ fontSize: 11, color: colors.brand[500], flexShrink: 0 }}>•</span>
          )}
        </div>

        <span
          style={{
            ...typography.preview,
            color:
              item.unreadCount && item.unreadCount > 0
                ? colors.text.primary
                : colors.text.secondary,
            fontWeight: item.unreadCount && item.unreadCount > 0 ? '500' : '400',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {item.lastMessage}
        </span>
      </div>

      {/* Right: Timestamp & Unread Counter */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: 6,
          flexShrink: 0,
        }}
      >
        <span style={typography.caption}>{item.timestamp}</span>

        {typeof item.unreadCount === 'number' && item.unreadCount > 0 ? (
          <span
            style={{
              ...typography.badge,
              minWidth: 20,
              height: 20,
              paddingLeft: 6,
              paddingRight: 6,
              borderRadius: radius.full,
              backgroundColor: item.isMuted ? colors.text.muted : colors.brand[700],
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {item.unreadCount > 99 ? '99+' : item.unreadCount}
          </span>
        ) : (
          <div style={{ height: 20 }} />
        )}
      </div>
    </div>
  );
};

interface MessageData {
  id: string;
  sender: 'me' | 'them';
  senderName?: string;
  text: string;
  timestamp: string;
  read?: boolean;
}

const MessageBubble: React.FC<{ message: MessageData }> = ({ message }) => {
  const isMe = message.sender === 'me';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isMe ? 'flex-end' : 'flex-start',
        width: '100%',
      }}
    >
      {!isMe && message.senderName && (
        <span
          style={{
            ...typography.caption,
            marginLeft: 4,
            marginBottom: 4,
            color: colors.text.secondary,
          }}
        >
          {message.senderName}
        </span>
      )}

      <div
        style={{
          display: 'flex',
          flexDirection: isMe ? 'row-reverse' : 'row',
          alignItems: 'flex-end',
          gap: 6,
          maxWidth: '82%',
        }}
      >
        {/* Bubble Surface */}
        <div
          style={{
            paddingLeft: 14,
            paddingRight: 14,
            paddingTop: 10,
            paddingBottom: 10,
            backgroundColor: isMe ? colors.brand[700] : colors.surface.primary,
            border: isMe ? 'none' : `1px solid ${colors.border.hairline}`,
            borderTopLeftRadius: radius.bubble,
            borderTopRightRadius: radius.bubble,
            borderBottomRightRadius: isMe ? radius.bubbleTail : radius.bubble,
            borderBottomLeftRadius: isMe ? radius.bubble : radius.bubbleTail,
          }}
        >
          <span
            style={{
              ...typography.body,
              color: isMe ? colors.text.inverse : colors.text.primary,
              wordBreak: 'break-word',
            }}
          >
            {message.text}
          </span>
        </div>

        {/* Side Metadata (Read Receipt + Timestamp) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isMe ? 'flex-end' : 'flex-start',
            flexShrink: 0,
            paddingBottom: 2,
          }}
        >
          {isMe && message.read && (
            <span
              style={{
                fontSize: 10,
                fontWeight: '600',
                color: colors.brand[700],
                lineHeight: '12px',
              }}
            >
              Read
            </span>
          )}
          <span style={{ ...typography.caption, fontSize: 10 }}>
            {message.timestamp}
          </span>
        </div>
      </div>
    </div>
  );
};

const SAMPLE_CHATS: ChatListItemData[] = [
  {
    id: '1',
    name: 'Maya Chen',
    lastMessage: 'Sounds good! Let me send you the location pin.',
    timestamp: '1:28 PM',
    unreadCount: 2,
    isOnline: true,
    isPinned: true,
    avatarBg: colors.brand[700],
    initials: 'MC',
  },
  {
    id: '2',
    name: 'Weekend Hiking Crew (6)',
    lastMessage: 'Alex: Are we meeting at the trailhead at 8?',
    timestamp: '12:45 PM',
    unreadCount: 14,
    avatarBg: colors.brand[900],
    initials: 'WH',
  },
  {
    id: '3',
    name: 'City Transit Mini App',
    lastMessage: 'Your express pass receipt #4821 is ready.',
    timestamp: '11:10 AM',
    unreadCount: 1,
    isOfficial: true,
    avatarBg: colors.brand[500],
    initials: 'CT',
  },
  {
    id: '4',
    name: 'Jordan Rivera',
    lastMessage: 'Thanks again for helping with the prototype!',
    timestamp: 'Yesterday',
    isOnline: false,
    avatarBg: '#4B5563',
    initials: 'JR',
  },
  {
    id: '5',
    name: 'Design System Updates',
    lastMessage: 'New indigo token palette published to v1.2',
    timestamp: 'Tue',
    unreadCount: 5,
    isMuted: true,
    avatarBg: '#6B7280',
    initials: 'DS',
  },
];

const INITIAL_MESSAGES: MessageData[] = [
  {
    id: 'm1',
    sender: 'them',
    senderName: 'Maya Chen',
    text: 'Hey! Have you tested the new Mini App launcher layout yet?',
    timestamp: '1:24 PM',
  },
  {
    id: 'm2',
    sender: 'me',
    text: 'Just finished putting together the design tokens and navigation shell.',
    timestamp: '1:25 PM',
    read: true,
  },
  {
    id: 'm3',
    sender: 'me',
    text: 'The high-contrast indigo bubbles look super crisp on the light gray canvas.',
    timestamp: '1:26 PM',
    read: true,
  },
  {
    id: 'm4',
    sender: 'them',
    senderName: 'Maya Chen',
    text: 'Awesome, let’s review the service grid cards next!',
    timestamp: '1:28 PM',
  },
];

export const ChatInboxList = {
  render: () => {
    const [selectedId, setSelectedId] = useState<string>('1');

    return (
      <div
        style={{
          width: 390,
          backgroundColor: colors.surface.primary,
          border: `1px solid ${colors.border.hairline}`,
          borderRadius: radius['2xl'],
          overflow: 'hidden',
        }}
      >
        {SAMPLE_CHATS.map((chat) => (
          <ChatListRow
            key={chat.id}
            item={chat}
            selected={selectedId === chat.id}
            onPress={() => setSelectedId(chat.id)}
          />
        ))}
      </div>
    );
  },
};

export const ConversationThread = {
  render: () => {
    const [messages, setMessages] = useState<MessageData[]>(INITIAL_MESSAGES);
    const [draft, setDraft] = useState('');

    const handleSend = () => {
      if (!draft.trim()) return;
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          sender: 'me',
          text: draft.trim(),
          timestamp: '1:33 PM',
          read: false,
        },
      ]);
      setDraft('');
    };

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 390,
          height: 540,
          backgroundColor: colors.surface.secondary,
          border: `1px solid ${colors.border.hairline}`,
          borderRadius: radius['2xl'],
          overflow: 'hidden',
        }}
      >
        {/* Thread Header */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: spacing.headerHeight,
            paddingLeft: spacing.screenX,
            paddingRight: spacing.screenX,
            backgroundColor: colors.surface.primary,
            borderBottom: `1px solid ${colors.border.hairline}`,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={typography.itemTitle}>Maya Chen</span>
            <span style={{ ...typography.caption, color: colors.status.success }}>Online</span>
          </div>
          <span style={{ ...typography.caption, color: colors.brand[700], fontWeight: '600' }}>
            Info
          </span>
        </div>

        {/* Messages Feed */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            padding: spacing.screenX,
            overflowY: 'auto',
          }}
        >
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}
        </div>

        {/* Message Input Bar */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            padding: 10,
            backgroundColor: colors.surface.primary,
            borderTop: `1px solid ${colors.border.hairline}`,
          }}
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Write a message..."
            style={{
              flex: 1,
              height: 38,
              paddingLeft: 14,
              paddingRight: 14,
              borderRadius: radius.full,
              border: 'none',
              outline: 'none',
              backgroundColor: colors.surface.secondary,
              fontSize: 14,
              color: colors.text.primary,
            }}
          />
          <button
            type="button"
            onClick={handleSend}
            style={{
              height: 38,
              paddingLeft: 16,
              paddingRight: 16,
              borderRadius: radius.full,
              border: 'none',
              backgroundColor: draft.trim() ? colors.brand[700] : colors.surface.tertiary,
              color: draft.trim() ? colors.text.inverse : colors.text.muted,
              fontWeight: '600',
              fontSize: 13,
              cursor: draft.trim() ? 'pointer' : 'default',
            }}
          >
            Send
          </button>
        </div>
      </div>
    );
  },
};

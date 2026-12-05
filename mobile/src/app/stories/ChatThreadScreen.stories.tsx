import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Screens/3. Chat Conversation Screen',
};

interface RichMiniAppCard {
  appName: string;
  appInitials: string;
  title: string;
  subtitle: string;
  actionLabel: string;
}

interface ThreadMessage {
  id: string;
  sender: 'me' | 'them';
  text?: string;
  miniAppCard?: RichMiniAppCard;
  sticker?: StickerMessageData;
  timestamp: string;
  read?: boolean;
}

interface StickerMessageData {
  packId: string;
  stickerId: string;
  label: string;
  glyph: string;
  bgTint: string;
}

interface StickerPackMock {
  id: string;
  title: string;
  tabLabel: string;
  items: StickerMessageData[];
}

const INITIAL_THREAD: ThreadMessage[] = [
  {
    id: 't1',
    sender: 'them',
    text: 'Hey! Are we still on for the evening market tonight?',
    timestamp: '1:18 PM',
  },
  {
    id: 't2',
    sender: 'me',
    text: 'Yes! I just grabbed two entry passes through the Events Mini App.',
    timestamp: '1:20 PM',
    read: true,
  },
  {
    id: 't3',
    sender: 'me',
    miniAppCard: {
      appName: 'City Events Hub',
      appInitials: 'CE',
      title: 'Weekend Night Market Pass',
      subtitle: 'Today • 6:30 PM • Main Plaza Gate B',
      actionLabel: 'View Ticket',
    },
    timestamp: '1:20 PM',
    read: true,
  },
  {
    id: 't4',
    sender: 'them',
    text: 'Awesome, saved it to my passes! Want me to book a shared ride around 6:00?',
    timestamp: '1:24 PM',
  },
];

const QUICK_ATTACHMENTS = [
  { id: 'photo', label: 'Photos', initials: 'PH' },
  { id: 'rides', label: 'Share Ride', initials: 'MR' },
  { id: 'events', label: 'Events', initials: 'CE' },
  { id: 'split', label: 'Split Bill', initials: 'SB' },
];

const STICKER_PACKS: StickerPackMock[] = [
  {
    id: 'pack-mascots',
    title: 'Indigo Mascots',
    tabLabel: 'Mascots',
    items: [
      { packId: 'pack-mascots', stickerId: 's1', label: 'Wave Hi!', glyph: '👋', bgTint: colors.brand[50] },
      { packId: 'pack-mascots', stickerId: 's2', label: 'On My Way', glyph: '🚀', bgTint: colors.brand[50] },
      { packId: 'pack-mascots', stickerId: 's3', label: 'Big Thanks', glyph: '💜', bgTint: colors.brand[50] },
      { packId: 'pack-mascots', stickerId: 's4', label: 'Celebration', glyph: '🎉', bgTint: colors.brand[50] },
      { packId: 'pack-mascots', stickerId: 's5', label: 'Thinking...', glyph: '🤔', bgTint: colors.brand[50] },
      { packId: 'pack-mascots', stickerId: 's6', label: 'Approved!', glyph: '✨', bgTint: colors.brand[50] },
    ],
  },
  {
    id: 'pack-vibes',
    title: 'Daily Vibes',
    tabLabel: 'Vibes',
    items: [
      { packId: 'pack-vibes', stickerId: 'v1', label: 'Coffee Break', glyph: '☕', bgTint: '#F3F4F6' },
      { packId: 'pack-vibes', stickerId: 'v2', label: 'Food Time', glyph: '🍜', bgTint: '#F3F4F6' },
      { packId: 'pack-vibes', stickerId: 'v3', label: 'Night Out', glyph: '🎶', bgTint: '#F3F4F6' },
      { packId: 'pack-vibes', stickerId: 'v4', label: 'Let’s Go', glyph: '🔥', bgTint: '#F3F4F6' },
    ],
  },
];

const ChatThreadScreenView: React.FC = () => {
  const [messages, setMessages] = useState<ThreadMessage[]>(INITIAL_THREAD);
  const [draft, setDraft] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bannerInfo, setBannerInfo] = useState<string | null>(null);
  const [stickerDrawerOpen, setStickerDrawerOpen] = useState(false);
  const [activePackId, setActivePackId] = useState<string>(STICKER_PACKS[0].id);
  const [previewSticker, setPreviewSticker] = useState<StickerMessageData | null>(null);

  const currentPack =
    STICKER_PACKS.find((p) => p.id === activePackId) ?? STICKER_PACKS[0];

  const handleSendSticker = (sticker: StickerMessageData) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `stk-${Date.now()}`,
        sender: 'me',
        sticker,
        timestamp: '1:45 PM',
        read: false,
      },
    ]);
    setPreviewSticker(null);
  };

  const handleSend = () => {
    if (!draft.trim()) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        sender: 'me',
        text: draft.trim(),
        timestamp: '1:44 PM',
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
        height: 760,
        backgroundColor: colors.surface.secondary,
        border: `1px solid ${colors.border.hairline}`,
        borderRadius: 32,
        overflow: 'hidden',
        boxShadow: '0 12px 32px rgba(17, 24, 39, 0.08)',
      }}
    >
      {/* Top Thread Header */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: spacing.headerHeight,
          paddingLeft: 12,
          paddingRight: spacing.screenX,
          backgroundColor: colors.surface.primary,
          borderBottom: `1px solid ${colors.border.hairline}`,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            onClick={() => setBannerInfo('Navigated back to Chats Inbox')}
            aria-label="Back"
            style={{
              background: 'none',
              border: 'none',
              padding: 4,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={colors.text.primary} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          {/* Contact Avatar */}
          <div style={{ position: 'relative' }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: radius.full,
                backgroundColor: colors.brand[700],
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 13, fontWeight: '700', color: colors.text.inverse }}>MC</span>
            </div>
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 10,
                height: 10,
                borderRadius: radius.full,
                backgroundColor: colors.status.success,
                border: `2px solid ${colors.surface.primary}`,
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ ...typography.itemTitle, fontSize: 15 }}>Maya Chen</span>
            <span style={{ ...typography.caption, color: colors.status.success }}>Active now</span>
          </div>
        </div>

        {/* Right Header Actions */}
        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={() => setBannerInfo('Opened Chat Search')}
            aria-label="Search in chat"
            style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', display: 'flex' }}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke={colors.text.primary} strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setBannerInfo('Opened Chat Settings & Shared Media')}
            aria-label="Conversation menu"
            style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', display: 'flex' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={colors.text.primary} strokeWidth="2">
              <line x1="3" y1="7" x2="21" y2="7" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="17" x2="21" y2="17" />
            </svg>
          </button>
        </div>
      </div>
      {/* Scrollable Message Stream */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          padding: spacing.screenX,
          gap: 12,
          overflowY: 'auto',
        }}
      >
        {/* Date Pill */}
        <div
          style={{
            alignSelf: 'center',
            paddingLeft: 12,
            paddingRight: 12,
            paddingTop: 4,
            paddingBottom: 4,
            borderRadius: radius.full,
            backgroundColor: colors.surface.tertiary,
            marginBottom: 4,
          }}
        >
          <span style={{ ...typography.caption, color: colors.text.secondary }}>Today</span>
        </div>

        {messages.map((msg) => {
          const isMe = msg.sender === 'me';

          return (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                flexDirection: isMe ? 'row-reverse' : 'row',
                alignItems: 'flex-end',
                gap: 6,
                width: '100%',
              }}
            >
              {/* Standard Text Bubble */}
              {msg.text && (
                <div
                  style={{
                    maxWidth: '76%',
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
                    }}
                  >
                    {msg.text}
                  </span>
                </div>
              )}

              {msg.sticker && (
                <div
                  style={{
                    width: 124,
                    height: 124,
                    borderRadius: radius['2xl'],
                    backgroundColor: msg.sticker.bgTint,
                    border: `1.5px solid ${colors.brand[100]}`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                  }}
                >
                  <span style={{ fontSize: 52, lineHeight: '58px' }}>{msg.sticker.glyph}</span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: colors.brand[900],
                      backgroundColor: colors.surface.primary,
                      paddingLeft: 8,
                      paddingRight: 8,
                      paddingTop: 2,
                      paddingBottom: 2,
                      borderRadius: radius.full,
                    }}
                  >
                    {msg.sticker.label}
                  </span>
                </div>
              )}              {msg.sticker && (
                <div
                  style={{
                    width: 124,
                    height: 124,
                    borderRadius: radius['2xl'],
                    backgroundColor: msg.sticker.bgTint,
                    border: `1.5px solid ${colors.brand[100]}`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                  }}
                >
                  <span style={{ fontSize: 52, lineHeight: '58px' }}>{msg.sticker.glyph}</span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: colors.brand[900],
                      backgroundColor: colors.surface.primary,
                      paddingLeft: 8,
                      paddingRight: 8,
                      paddingTop: 2,
                      paddingBottom: 2,
                      borderRadius: radius.full,
                    }}
                  >
                    {msg.sticker.label}
                  </span>
                </div>
              )}

              {/* Embedded Rich Mini App Card Bubble */}
              {msg.miniAppCard && (
                <div
                  style={{
                    width: 248,
                    backgroundColor: colors.surface.primary,
                    borderRadius: radius['2xl'],
                    border: `1px solid ${colors.border.hairline}`,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingLeft: 12,
                      paddingRight: 12,
                      paddingTop: 8,
                      paddingBottom: 8,
                      backgroundColor: colors.brand[50],
                      borderBottom: `1px solid ${colors.brand[100]}`,
                    }}
                  >
                    <div
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: radius.sm,
                        backgroundColor: colors.brand[700],
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span style={{ fontSize: 9, fontWeight: '700', color: colors.text.inverse }}>
                        {msg.miniAppCard.appInitials}
                      </span>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: '700', color: colors.brand[900] }}>
                      {msg.miniAppCard.appName}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', padding: 12, gap: 4 }}>
                    <span style={typography.itemTitle}>{msg.miniAppCard.title}</span>
                    <span style={typography.preview}>{msg.miniAppCard.subtitle}</span>
                    <button
                      type="button"
                      onClick={() => setBannerInfo(`Launched Mini App: ${msg.miniAppCard?.appName}`)}
                      style={{
                        marginTop: 8,
                        height: 34,
                        borderRadius: radius.md,
                        border: 'none',
                        backgroundColor: colors.brand[700],
                        color: colors.text.inverse,
                        fontSize: 12,
                        fontWeight: '600',
                        cursor: 'pointer',
                      }}
                    >
                      {msg.miniAppCard.actionLabel}
                    </button>
                  </div>
                </div>
              )}

              {/* Read Receipt + Timestamp */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: isMe ? 'flex-end' : 'flex-start',
                  flexShrink: 0,
                  paddingBottom: 2,
                }}
              >
                {isMe && msg.read && (
                  <span style={{ fontSize: 10, fontWeight: '600', color: colors.brand[700] }}>
                    Read
                  </span>
                )}
                <span style={{ ...typography.caption, fontSize: 10 }}>{msg.timestamp}</span>
              </div>
            </div>
          );
        })}
      </div>
      {/* Optional Feedback Banner */}
      {bannerInfo && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingLeft: 16,
            paddingRight: 16,
            paddingTop: 8,
            paddingBottom: 8,
            backgroundColor: colors.brand[900],
          }}
        >
          <span style={{ fontSize: 12, fontWeight: '600', color: colors.text.inverse }}>
            {bannerInfo}
          </span>
          <button
            type="button"
            onClick={() => setBannerInfo(null)}
            style={{
              border: 'none',
              background: 'none',
              color: colors.brand[100],
              fontSize: 11,
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            Close
          </button>
        </div>
      )}

      {/* Bottom Composer Bar */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: colors.surface.primary,
          borderTop: `1px solid ${colors.border.hairline}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingLeft: 12,
            paddingRight: 12,
            paddingTop: 10,
            paddingBottom: 10,
          }}
        >
          {/* Toggle Mini App / Attachment Drawer */}
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label="Toggle mini apps drawer"
            style={{
              width: 36,
              height: 36,
              borderRadius: radius.full,
              border: 'none',
              backgroundColor: drawerOpen ? colors.brand[700] : colors.surface.secondary,
              color: drawerOpen ? colors.text.inverse : colors.text.primary,
              fontSize: 20,
              fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {drawerOpen ? '×' : '+'}
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Message Maya..."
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
              height: 36,
              paddingLeft: 14,
              paddingRight: 14,
              borderRadius: radius.full,
              border: 'none',
              backgroundColor: draft.trim() ? colors.brand[700] : colors.surface.tertiary,
              color: draft.trim() ? colors.text.inverse : colors.text.muted,
              fontSize: 13,
              fontWeight: '600',
              cursor: draft.trim() ? 'pointer' : 'default',
            }}
          >
            Send
          </button>
        </div>

        {/* Expandable Mini App & Media Drawer */}
        {drawerOpen && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-around',
              paddingTop: 12,
              paddingBottom: 16,
              paddingLeft: 12,
              paddingRight: 12,
              borderTop: `1px solid ${colors.border.subtle}`,
              backgroundColor: colors.surface.primary,
            }}
          >
            {QUICK_ATTACHMENTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setBannerInfo(`Selected attachment tool: ${item.label}`);
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: radius.xl,
                    backgroundColor: colors.brand[50],
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: '700', color: colors.brand[700] }}>
                    {item.initials}
                  </span>
                </div>
                <span style={typography.caption}>{item.label}</span>
              </button>
            ))}
          </div>
        )}
      {/* Tap-to-Preview Bar (Appears above composer when a sticker is tapped once) */}
      {previewSticker && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 16px',
            backgroundColor: colors.brand[50],
            borderTop: `1px solid ${colors.brand[100]}`,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 40, lineHeight: '44px' }}>{previewSticker.glyph}</span>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ ...typography.itemTitle, color: colors.brand[900] }}>
                {previewSticker.label}
              </span>
              <span style={typography.caption}>Tap sticker again or Send to post</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => handleSendSticker(previewSticker)}
              style={{
                height: 32,
                paddingLeft: 14,
                paddingRight: 14,
                borderRadius: radius.full,
                border: 'none',
                backgroundColor: colors.brand[700],
                color: colors.text.inverse,
                fontSize: 12,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Send
            </button>
            <button
              type="button"
              onClick={() => setPreviewSticker(null)}
              style={{ border: 'none', background: 'none', color: colors.text.secondary, fontSize: 16, cursor: 'pointer', padding: 4 }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Sticker Toggle Button (Place inside the right edge of your text input pill) */}
      <button
        type="button"
        onClick={() => {
          setDrawerOpen(false);
          setPreviewSticker(null);
          setStickerDrawerOpen((prev) => !prev);
        }}
        aria-label="Toggle sticker picker"
        style={{
          width: 28,
          height: 28,
          borderRadius: radius.full,
          border: 'none',
          backgroundColor: stickerDrawerOpen ? colors.brand[700] : 'transparent',
          color: stickerDrawerOpen ? colors.text.inverse : colors.text.secondary,
          fontSize: 15,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
        }}
      >
        ☺
      </button>

      {/* Expandable Sticker Pack Tray & Grid */}
      {stickerDrawerOpen && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            height: 228,
            borderTop: `1px solid ${colors.border.subtle}`,
            backgroundColor: colors.surface.primary,
          }}
        >
          {/* Pack Tabs */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingLeft: 12,
              paddingRight: 12,
              height: 38,
              borderBottom: `1px solid ${colors.border.subtle}`,
              backgroundColor: colors.surface.secondary,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'row', gap: 6 }}>
              {STICKER_PACKS.map((pack) => {
                const isCurrent = pack.id === currentPack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => {
                      setActivePackId(pack.id);
                      setPreviewSticker(null);
                    }}
                    style={{
                      height: 26,
                      paddingLeft: 10,
                      paddingRight: 10,
                      borderRadius: radius.full,
                      border: 'none',
                      backgroundColor: isCurrent ? colors.brand[700] : 'transparent',
                      color: isCurrent ? colors.text.inverse : colors.text.secondary,
                      fontSize: 11,
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    {pack.tabLabel}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setBannerInfo('Opened Sticker Pack Catalog')}
              style={{
                border: 'none',
                background: 'none',
                color: colors.brand[700],
                fontSize: 11,
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              + Store
            </button>
          </div>

          {/* 4-Column Sticker Grid */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'row',
              flexWrap: 'wrap',
              padding: 10,
              overflowY: 'auto',
              alignContent: 'flex-start',
            }}
          >
            {currentPack.items.map((stk) => {
              const isSelected = previewSticker?.stickerId === stk.stickerId;
              return (
                <button
                  key={stk.stickerId}
                  type="button"
                  onClick={() => (isSelected ? handleSendSticker(stk) : setPreviewSticker(stk))}
                  style={{
                    width: '25%',
                    height: 82,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                    borderRadius: radius.xl,
                    border: isSelected ? `1.5px solid ${colors.brand[700]}` : '1.5px solid transparent',
                    backgroundColor: isSelected ? colors.brand[50] : 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ fontSize: 34, lineHeight: '38px' }}>{stk.glyph}</span>
                  <span
                    style={{
                      ...typography.caption,
                      fontSize: 10,
                      maxWidth: '90%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {stk.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export const DefaultChatThreadScreen = {
  render: () => <ChatThreadScreenView />,
};

import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Prototype/Full Interactive App',
};

type MainTab = 'home' | 'chats' | 'services' | 'profile';

type OverlayRoute =
  | { type: 'none' }
  | { type: 'thread'; contactName: string; initials: string }
  | { type: 'wallet' }
  | { type: 'mini-app'; appName: string; initials: string }
  | { type: 'call'; contactName: string; initials: string }
  | { type: 'auth' };

const CHAT_LIST = [
  { id: 'c1', name: 'Maya Chen', initials: 'MC', msg: 'Let’s meet near the market around 6:30!', time: '1:38 PM', unread: 2 },
  { id: 'c2', name: 'Weekend Crew (6)', initials: 'WC', msg: 'Alex: Shared ride split is ready.', time: '12:52 PM', unread: 5 },
  { id: 'c3', name: 'Metro Rides', initials: 'MR', msg: 'Your ride receipt #4821 is ready.', time: '11:40 AM', unread: 0, isApp: true },
  { id: 'c4', name: 'Jordan Rivera', initials: 'JR', msg: 'Thanks for sending the passes!', time: 'Yesterday', unread: 0 },
];

const MINI_APP_LIST = [
  { id: 'wallet', name: 'Wallet', initials: 'WL', isWallet: true },
  { id: 'rides', name: 'Metro Rides', initials: 'MR' },
  { id: 'events', name: 'City Events', initials: 'CE' },
  { id: 'transit', name: 'Transit Pass', initials: 'TP' },
  { id: 'food', name: 'Quick Bites', initials: 'QB' },
  { id: 'bills', name: 'Split Bills', initials: 'SB' },
  { id: 'park', name: 'Smart Park', initials: 'SP' },
  { id: 'shop', name: 'Local Shop', initials: 'LS' },
];

const FullAppPrototypeView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [overlay, setOverlay] = useState<OverlayRoute>({ type: 'none' });
  const [chatDraft, setChatDraft] = useState('');
  const [threadMessages, setThreadMessages] = useState([
    { id: 'm1', sender: 'them', text: 'Hey! Ready for tonight?' },
    { id: 'm2', sender: 'me', text: 'Yep! Grabbed passes in Events.' },
  ]);

  const sendThreadMessage = () => {
    if (!chatDraft.trim()) return;
    setThreadMessages((prev) => [
      ...prev,
      { id: `m-${Date.now()}`, sender: 'me', text: chatDraft.trim() },
    ]);
    setChatDraft('');
  };

  if (overlay.type === 'auth') {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: 390,
          height: 760,
          backgroundColor: colors.surface.primary,
          border: `1px solid ${colors.border.hairline}`,
          borderRadius: 32,
          padding: 24,
          boxShadow: '0 12px 32px rgba(17, 24, 39, 0.08)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 48 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: radius['2xl'],
              backgroundColor: colors.brand[700],
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontSize: 22, fontWeight: '700', color: colors.text.inverse }}>S</span>
          </div>
          <span style={{ ...typography.screenTitle, fontSize: 26, lineHeight: '32px' }}>
            Welcome back to your social & mini-app hub
          </span>
          <span style={typography.preview}>
            Sign in with SSO to restore your chats, wallet balance, and pinned mini apps.
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setOverlay({ type: 'none' });
            setActiveTab('home');
          }}
          style={{
            height: 50,
            borderRadius: radius.lg,
            border: 'none',
            backgroundColor: colors.brand[700],
            color: colors.text.inverse,
            fontSize: 15,
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          Sign In as Taylor Morgan (@tmorgan)
        </button>
      </div>
    );
  }

  const tabTitles: Record<MainTab, string> = {
    home: 'Home',
    chats: 'Chats',
    services: 'Services',
    profile: 'Profile',
  };
  return (
    <div
      style={{
        position: 'relative',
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
      {/* Top Header */}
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
        <span style={typography.screenTitle}>{tabTitles[activeTab]}</span>

        <button
          type="button"
          onClick={() => setOverlay({ type: 'wallet' })}
          style={{
            height: 30,
            paddingLeft: 12,
            paddingRight: 12,
            borderRadius: radius.full,
            border: 'none',
            backgroundColor: colors.brand[50],
            color: colors.brand[900],
            fontSize: 12,
            fontWeight: '700',
            cursor: 'pointer',
          }}
        >
          Wallet • $142.50
        </button>
      </div>

      {/* Scrollable Tab Body */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
          padding: activeTab === 'chats' ? 0 : spacing.screenX,
          gap: activeTab === 'chats' ? 0 : spacing.sectionGap,
        }}
      >
        {activeTab === 'home' && (
          <>
            <div
              onClick={() => setActiveTab('profile')}
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: colors.surface.primary,
                borderRadius: radius['2xl'],
                border: `1px solid ${colors.border.hairline}`,
                padding: 14,
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: radius.full,
                    backgroundColor: colors.brand[700],
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <span style={{ fontSize: 16, fontWeight: '700', color: colors.text.inverse }}>TM</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={typography.itemTitle}>Taylor Morgan</span>
                  <span style={typography.preview}>Tap to view QR code & settings</span>
                </div>
              </div>
              <span style={{ fontSize: 12, fontWeight: '600', color: colors.brand[700] }}>Profile →</span>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: colors.surface.primary,
                borderRadius: radius['2xl'],
                border: `1px solid ${colors.border.hairline}`,
                padding: 14,
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
                <span style={typography.sectionHeader}>Quick Services</span>
                <span
                  onClick={() => setActiveTab('services')}
                  style={{ fontSize: 12, fontWeight: '600', color: colors.brand[700], cursor: 'pointer' }}
                >
                  All Apps
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
                {MINI_APP_LIST.slice(0, 4).map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() =>
                      app.isWallet
                        ? setOverlay({ type: 'wallet' })
                        : setOverlay({ type: 'mini-app', appName: app.name, initials: app.initials })
                    }
                    style={{
                      width: '23%',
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
                        borderRadius: radius['2xl'],
                        backgroundColor: colors.brand[50],
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span style={{ fontSize: 14, fontWeight: '700', color: colors.brand[700] }}>
                        {app.initials}
                      </span>
                    </div>
                    <span style={typography.miniAppLabel}>{app.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: colors.surface.primary,
                borderRadius: radius['2xl'],
                border: `1px solid ${colors.border.hairline}`,
                padding: 14,
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
                <span style={typography.sectionHeader}>Recent Messages</span>
                <span
                  onClick={() => setActiveTab('chats')}
                  style={{ fontSize: 12, fontWeight: '600', color: colors.brand[700], cursor: 'pointer' }}
                >
                  Inbox (7)
                </span>
              </div>
              {CHAT_LIST.slice(0, 2).map((c) => (
                <div
                  key={c.id}
                  onClick={() => setOverlay({ type: 'thread', contactName: c.name, initials: c.initials })}
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: 6,
                    paddingBottom: 6,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: radius.full,
                        backgroundColor: colors.brand[700],
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span style={{ fontSize: 12, fontWeight: '700', color: colors.text.inverse }}>
                        {c.initials}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={typography.itemTitle}>{c.name}</span>
                      <span style={typography.preview}>{c.msg}</span>
                    </div>
                  </div>
                  <span style={typography.caption}>{c.time}</span>
                </div>
              ))}
            </div>
          </>
        )}
        {activeTab === 'chats' &&
          CHAT_LIST.map((chat) => (
            <div
              key={chat.id}
              onClick={() => setOverlay({ type: 'thread', contactName: chat.name, initials: chat.initials })}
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
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: chat.isApp ? radius.xl : radius.full,
                  backgroundColor: colors.brand[700],
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <span style={{ fontSize: 15, fontWeight: '700', color: colors.text.inverse }}>
                  {chat.initials}
                </span>
              </div>
              <div style={{ flex: 1, marginLeft: 12, minWidth: 0 }}>
                <span style={typography.itemTitle}>{chat.name}</span>
                <div style={{ ...typography.preview, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {chat.msg}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                <span style={typography.caption}>{chat.time}</span>
                {chat.unread > 0 && (
                  <span
                    style={{
                      ...typography.badge,
                      minWidth: 18,
                      height: 18,
                      paddingLeft: 5,
                      paddingRight: 5,
                      borderRadius: radius.full,
                      backgroundColor: colors.brand[700],
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {chat.unread}
                  </span>
                )}
              </div>
            </div>
          ))}

        {activeTab === 'services' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: colors.surface.primary,
              borderRadius: radius['2xl'],
              border: `1px solid ${colors.border.hairline}`,
              padding: 14,
              gap: 10,
            }}
          >
            <span style={typography.sectionHeader}>All Mini Apps</span>
            <div style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap' }}>
              {MINI_APP_LIST.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() =>
                    app.isWallet
                      ? setOverlay({ type: 'wallet' })
                      : setOverlay({ type: 'mini-app', appName: app.name, initials: app.initials })
                  }
                  style={{
                    width: '25%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    paddingTop: 10,
                    paddingBottom: 10,
                    gap: 6,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: radius['2xl'],
                      backgroundColor: colors.brand[50],
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ fontSize: 15, fontWeight: '700', color: colors.brand[700] }}>
                      {app.initials}
                    </span>
                  </div>
                  <span style={typography.miniAppLabel}>{app.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                backgroundColor: colors.surface.primary,
                borderRadius: radius['2xl'],
                border: `1px solid ${colors.border.hairline}`,
                padding: 20,
                gap: 8,
              }}
            >
              <div
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: radius.full,
                  backgroundColor: colors.brand[700],
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span style={{ fontSize: 24, fontWeight: '700', color: colors.text.inverse }}>TM</span>
              </div>
              <span style={typography.sectionHeader}>Taylor Morgan</span>
              <span style={{ ...typography.caption, color: colors.brand[700] }}>@tmorgan</span>
            </div>

            <button
              type="button"
              onClick={() => setOverlay({ type: 'wallet' })}
              style={{
                height: 46,
                borderRadius: radius.xl,
                border: `1px solid ${colors.border.hairline}`,
                backgroundColor: colors.surface.primary,
                color: colors.text.primary,
                fontSize: 14,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Open Wallet & Ledger ($142.50)
            </button>

            <button
              type="button"
              onClick={() => setOverlay({ type: 'auth' })}
              style={{
                height: 46,
                borderRadius: radius.xl,
                border: 'none',
                backgroundColor: colors.brand[50],
                color: colors.status.danger,
                fontSize: 14,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Sign Out (Preview Auth Flow)
            </button>
          </div>
        )}
      </div>

      {/* Persistent Bottom Tab Bar */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          height: spacing.tabBarHeight,
          backgroundColor: colors.surface.primary,
          borderTop: `1px solid ${colors.border.hairline}`,
        }}
      >
        {(['home', 'chats', 'services', 'profile'] as const).map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                background: 'none',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: active ? '700' : '500',
                  color: active ? colors.brand[700] : colors.text.secondary,
                }}
              >
                {tabTitles[tab]}
              </span>
              {active && (
                <div
                  style={{
                    width: 18,
                    height: 3,
                    borderRadius: radius.full,
                    backgroundColor: colors.brand[700],
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
      {/* Overlay 1: Chat Conversation Thread */}
      {overlay.type === 'thread' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: colors.surface.secondary,
            display: 'flex',
            flexDirection: 'column',
            zIndex: 10,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: spacing.headerHeight,
              paddingLeft: 12,
              paddingRight: 16,
              backgroundColor: colors.surface.primary,
              borderBottom: `1px solid ${colors.border.hairline}`,
            }}
          >
            <button
              type="button"
              onClick={() => setOverlay({ type: 'none' })}
              style={{ border: 'none', background: 'none', fontSize: 14, fontWeight: '600', cursor: 'pointer' }}
            >
              ← {overlay.contactName}
            </button>
            <button
              type="button"
              onClick={() =>
                setOverlay({ type: 'call', contactName: overlay.contactName, initials: overlay.initials })
              }
              style={{
                height: 30,
                paddingLeft: 12,
                paddingRight: 12,
                borderRadius: radius.full,
                border: 'none',
                backgroundColor: colors.brand[700],
                color: colors.text.inverse,
                fontSize: 12,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Call
            </button>
          </div>

          <div style={{ flex: 1, padding: 16, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto' }}>
            {threadMessages.map((m) => {
              const isMe = m.sender === 'me';
              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: isMe ? 'flex-end' : 'flex-start',
                    maxWidth: '78%',
                    padding: '10px 14px',
                    borderRadius: radius.bubble,
                    backgroundColor: isMe ? colors.brand[700] : colors.surface.primary,
                    color: isMe ? colors.text.inverse : colors.text.primary,
                    fontSize: 14,
                  }}
                >
                  {m.text}
                </div>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              gap: 8,
              padding: 10,
              backgroundColor: colors.surface.primary,
              borderTop: `1px solid ${colors.border.hairline}`,
            }}
          >
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendThreadMessage()}
              placeholder="Write a message..."
              style={{
                flex: 1,
                height: 38,
                paddingLeft: 14,
                paddingRight: 14,
                borderRadius: radius.full,
                border: 'none',
                backgroundColor: colors.surface.secondary,
                outline: 'none',
              }}
            />
            <button
              type="button"
              onClick={sendThreadMessage}
              style={{
                height: 38,
                paddingLeft: 16,
                paddingRight: 16,
                borderRadius: radius.full,
                border: 'none',
                backgroundColor: colors.brand[700],
                color: colors.text.inverse,
                fontSize: 13,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Send
            </button>
          </div>
        </div>
      )}
      {/* Overlay 2: Active Voice/Video Call */}
      {overlay.type === 'call' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: '#111827',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 32,
            zIndex: 20,
          }}
        >
          <span style={{ fontSize: 12, color: colors.brand[100], fontWeight: '600' }}>
            HD Call Connected • 00:14
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: radius.full,
                backgroundColor: colors.brand[700],
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 30, fontWeight: '700', color: colors.text.inverse }}>
                {overlay.initials}
              </span>
            </div>
            <span style={{ fontSize: 22, fontWeight: '700', color: colors.text.inverse }}>
              {overlay.contactName}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setOverlay({ type: 'thread', contactName: overlay.contactName, initials: overlay.initials })
            }
            style={{
              height: 48,
              paddingLeft: 28,
              paddingRight: 28,
              borderRadius: radius.full,
              border: 'none',
              backgroundColor: colors.status.danger,
              color: colors.text.inverse,
              fontSize: 15,
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            End Call
          </button>
        </div>
      )}

      {/* Overlay 3: Wallet Screen */}
      {overlay.type === 'wallet' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: colors.surface.secondary,
            display: 'flex',
            flexDirection: 'column',
            zIndex: 15,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: spacing.headerHeight,
              paddingLeft: 16,
              paddingRight: 16,
              backgroundColor: colors.surface.primary,
              borderBottom: `1px solid ${colors.border.hairline}`,
            }}
          >
            <button
              type="button"
              onClick={() => setOverlay({ type: 'none' })}
              style={{ border: 'none', background: 'none', fontSize: 14, fontWeight: '600', cursor: 'pointer' }}
            >
              ← Back
            </button>
            <span style={typography.itemTitle}>Wallet</span>
            <div style={{ width: 40 }} />
          </div>

          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                padding: 20,
                borderRadius: radius['2xl'],
                backgroundColor: colors.brand[900],
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <span style={{ fontSize: 11, color: colors.brand[100], fontWeight: '600' }}>
                AVAILABLE BALANCE
              </span>
              <span style={{ fontSize: 28, fontWeight: '700', color: colors.text.inverse }}>
                $142.50 USD
              </span>
            </div>
          </div>
        </div>
      )}
      {/* Overlay 4: Active Mini App Portal */}
      {overlay.type === 'mini-app' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: colors.surface.secondary,
            display: 'flex',
            flexDirection: 'column',
            zIndex: 15,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: spacing.headerHeight,
              paddingLeft: 16,
              paddingRight: 16,
              backgroundColor: colors.surface.primary,
              borderBottom: `1px solid ${colors.border.hairline}`,
            }}
          >
            <span style={typography.itemTitle}>{overlay.appName}</span>
            <button
              type="button"
              onClick={() => setOverlay({ type: 'none' })}
              style={{
                height: 30,
                paddingLeft: 12,
                paddingRight: 12,
                borderRadius: radius.full,
                border: `1px solid ${colors.border.hairline}`,
                backgroundColor: colors.surface.secondary,
                fontSize: 12,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Close
            </button>
          </div>

          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 24,
              gap: 10,
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: radius['2xl'],
                backgroundColor: colors.brand[700],
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 22, fontWeight: '700', color: colors.text.inverse }}>
                {overlay.initials}
              </span>
            </div>
            <span style={typography.sectionHeader}>{overlay.appName} Active Session</span>
            <span style={{ ...typography.preview, textAlign: 'center' }}>
              Running inside the host Mini App portal container.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export const EndToEndSuperAppPrototype = {
  render: () => <FullAppPrototypeView />,
};

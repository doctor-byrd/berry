import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Screens/1. Home Screen',
};

interface QuickService {
  id: string;
  label: string;
  initials: string;
  bg: string;
  color: string;
  badge?: string;
}

interface FavoriteContact {
  id: string;
  name: string;
  initials: string;
  bg: string;
  isOnline?: boolean;
  hasStory?: boolean;
}

interface FeedUpdate {
  id: string;
  sourceName: string;
  sourceInitials: string;
  sourceBg: string;
  timestamp: string;
  title: string;
  summary: string;
  ctaLabel: string;
}

const QUICK_SERVICES: QuickService[] = [
  { id: 'wallet', label: 'Wallet', initials: 'W', bg: colors.brand[50], color: colors.brand[700] },
  { id: 'rides', label: 'Rides', initials: 'R', bg: colors.brand[50], color: colors.brand[700], badge: 'NEW' },
  { id: 'events', label: 'Events', initials: 'E', bg: colors.brand[50], color: colors.brand[700] },
  { id: 'transit', label: 'Transit', initials: 'T', bg: colors.brand[50], color: colors.brand[700] },
];

const FAVORITE_CONTACTS: FavoriteContact[] = [
  { id: 'f1', name: 'Maya', initials: 'MC', bg: colors.brand[700], isOnline: true, hasStory: true },
  { id: 'f2', name: 'Alex', initials: 'AK', bg: colors.brand[900], isOnline: true },
  { id: 'f3', name: 'Jordan', initials: 'JR', bg: '#4B5563', hasStory: true },
  { id: 'f4', name: 'Sam', initials: 'SL', bg: colors.brand[500], isOnline: true },
  { id: 'f5', name: 'Priya', initials: 'PN', bg: '#374151' },
];

const FEED_UPDATES: FeedUpdate[] = [
  {
    id: 'u1',
    sourceName: 'City Events Hub',
    sourceInitials: 'CE',
    sourceBg: colors.brand[700],
    timestamp: '18m ago',
    title: 'Weekend Night Market & Live Music',
    summary: 'Reserve free entry passes and split group tickets directly inside your group chats.',
    ctaLabel: 'Explore Passes',
  },
  {
    id: 'u2',
    sourceName: 'Metro Transit Pass',
    sourceInitials: 'MT',
    sourceBg: colors.brand[900],
    timestamp: '2h ago',
    title: 'Tap-to-Ride Express Sync Enabled',
    summary: 'Your commuter pass is active and ready for instant QR boarding.',
    ctaLabel: 'View Pass',
  },
];

const HomeScreenView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerFeedback = (msg: string) => {
    setToastMessage(msg);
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
      {/* Top Header + Search */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: colors.surface.primary,
          borderBottom: `1px solid ${colors.border.hairline}`,
          paddingBottom: 12,
        }}
      >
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
          <span style={typography.screenTitle}>Home</span>

          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <button
              type="button"
              onClick={() => triggerFeedback('Opened Notifications Drawer')}
              aria-label="Notifications"
              style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', display: 'flex' }}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={colors.text.primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => triggerFeedback('Opened Add Friend / QR Scanner')}
              aria-label="Add Friend"
              style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', display: 'flex' }}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={colors.text.primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <line x1="20" y1="8" x2="20" y2="14" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
            </button>
          </div>
        </div>

        {/* Search Pill */}
        <div style={{ paddingLeft: spacing.screenX, paddingRight: spacing.screenX }}>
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
              placeholder="Search friends, chats, or services"
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                backgroundColor: 'transparent',
                fontSize: 14,
                color: colors.text.primary,
              }}
            />
          </div>
        </div>
      </div>

      {/* Scrollable Home Feed */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          padding: spacing.screenX,
          gap: spacing.sectionGap,
          overflowY: 'auto',
        }}
      >
        {/* User Identity Strip */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => triggerFeedback('Navigated to Profile')}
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
                width: 48,
                height: 48,
                borderRadius: radius.full,
                backgroundColor: colors.brand[700],
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 17, fontWeight: '700', color: colors.text.inverse }}>TM</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={typography.itemTitle}>Taylor Morgan</span>
              <span style={typography.preview}>Exploring new mini apps & local trails</span>
            </div>
          </div>

          <div
            style={{
              paddingLeft: 10,
              paddingRight: 10,
              paddingTop: 5,
              paddingBottom: 5,
              borderRadius: radius.full,
              backgroundColor: colors.brand[50],
            }}
          >
            <span style={{ fontSize: 11, fontWeight: '700', color: colors.brand[900] }}>$142.50</span>
          </div>
        </div>

        {/* Pinned Mini Apps Card */}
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
          <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={typography.sectionHeader}>Quick Services</span>
            <span
              onClick={() => triggerFeedback('Opened All Services Hub')}
              style={{ fontSize: 12, fontWeight: '600', color: colors.brand[700], cursor: 'pointer' }}
            >
              See All
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
            {QUICK_SERVICES.map((svc) => (
              <button
                key={svc.id}
                type="button"
                onClick={() => triggerFeedback(`Launched ${svc.label}`)}
                style={{
                  position: 'relative',
                  width: '23%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  paddingTop: 6,
                  paddingBottom: 6,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: 46,
                    height: 46,
                    borderRadius: radius['2xl'],
                    backgroundColor: svc.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <span style={{ fontSize: 17, fontWeight: '700', color: svc.color }}>{svc.initials}</span>
                  {svc.badge && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -4,
                        right: -6,
                        fontSize: 8,
                        fontWeight: '700',
                        color: colors.text.inverse,
                        backgroundColor: colors.brand[900],
                        paddingLeft: 4,
                        paddingRight: 4,
                        borderRadius: radius.full,
                      }}
                    >
                      {svc.badge}
                    </span>
                  )}
                </div>
                <span style={typography.miniAppLabel}>{svc.label}</span>
              </button>
            ))}
          </div>
        </div>
        {/* Favorites & Friends Horizontal Row */}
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
          <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={typography.sectionHeader}>Favorites (5)</span>
            <span style={typography.caption}>Friends & Groups</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
            {FAVORITE_CONTACTS.map((friend) => (
              <button
                key={friend.id}
                type="button"
                onClick={() => triggerFeedback(`Opened chat with ${friend.name}`)}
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
                    position: 'relative',
                    padding: 2,
                    borderRadius: radius.full,
                    border: friend.hasStory
                      ? `2px solid ${colors.brand[500]}`
                      : '2px solid transparent',
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: radius.full,
                      backgroundColor: friend.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: '700', color: colors.text.inverse }}>
                      {friend.initials}
                    </span>
                  </div>
                  {friend.isOnline && (
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 2,
                        right: 2,
                        width: 10,
                        height: 10,
                        borderRadius: radius.full,
                        backgroundColor: colors.status.success,
                        border: `2px solid ${colors.surface.primary}`,
                      }}
                    />
                  )}
                </div>
                <span style={{ ...typography.caption, color: colors.text.primary }}>{friend.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Official Accounts & Service Updates Feed */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ ...typography.caption, paddingLeft: 4, fontWeight: '600' }}>
            UPDATES & MINI APP HIGHLIGHTS
          </span>

          {FEED_UPDATES.map((item) => (
            <div
              key={item.id}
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
              <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: radius.md,
                      backgroundColor: item.sourceBg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ fontSize: 11, fontWeight: '700', color: colors.text.inverse }}>
                      {item.sourceInitials}
                    </span>
                  </div>
                  <span style={{ ...typography.itemTitle, fontSize: 13 }}>{item.sourceName}</span>
                </div>
                <span style={typography.caption}>{item.timestamp}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={typography.itemTitle}>{item.title}</span>
                <span style={typography.preview}>{item.summary}</span>
              </div>

              <button
                type="button"
                onClick={() => triggerFeedback(`${item.ctaLabel} (${item.sourceName})`)}
                style={{
                  alignSelf: 'flex-start',
                  paddingLeft: 14,
                  paddingRight: 14,
                  height: 32,
                  borderRadius: radius.full,
                  border: 'none',
                  backgroundColor: colors.brand[50],
                  color: colors.brand[900],
                  fontSize: 12,
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                {item.ctaLabel}
              </button>
            </div>
          ))}
        </div>

        {/* Interactive Action Toast */}
        {toastMessage && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingLeft: 14,
              paddingRight: 14,
              paddingTop: 10,
              paddingBottom: 10,
              borderRadius: radius.lg,
              backgroundColor: colors.brand[900],
            }}
          >
            <span style={{ fontSize: 12, fontWeight: '600', color: colors.text.inverse }}>
              {toastMessage}
            </span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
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
      </div>
    </div>
  );
};

export const DefaultHomeScreen = {
  render: () => <HomeScreenView />,
};

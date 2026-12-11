import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Services/Mini App Service Grid',
};

type ServiceIconType =
  | 'wallet'
  | 'rides'
  | 'food'
  | 'events'
  | 'shopping'
  | 'transit'
  | 'bills'
  | 'more';

interface MiniAppItem {
  id: string;
  name: string;
  icon: ServiceIconType;
  badge?: string;
  accentBg?: string;
  accentColor?: string;
}

const ServiceIcon: React.FC<{ type: ServiceIconType; color: string }> = ({ type, color }) => {
  switch (type) {
    case 'wallet':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="3" />
          <path d="M16 12h.01" />
          <path d="M2 10h20" />
        </svg>
      );
    case 'rides':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 17h14v-5l-2-5H7L5 12v5z" />
          <circle cx="7.5" cy="17.5" r="1.5" />
          <circle cx="16.5" cy="17.5" r="1.5" />
        </svg>
      );
    case 'food':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
          <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
          <line x1="6" y1="1" x2="6" y2="4" />
          <line x1="10" y1="1" x2="10" y2="4" />
          <line x1="14" y1="1" x2="14" y2="4" />
        </svg>
      );
    case 'events':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="3" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      );
    case 'shopping':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      );
    case 'transit':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="3" width="16" height="15" rx="3" />
          <path d="M4 11h16" />
          <path d="M8 21l2-3" />
          <path d="M16 21l-2-3" />
        </svg>
      );
    case 'bills':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </svg>
      );
    case 'more':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="1.5" />
          <circle cx="19" cy="12" r="1.5" />
          <circle cx="5" cy="12" r="1.5" />
        </svg>
      );
  }
};

const MiniAppTile: React.FC<{
  item: MiniAppItem;
  onLaunch?: (item: MiniAppItem) => void;
}> = ({ item, onLaunch }) => {
  const [pressed, setPressed] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onLaunch?.(item)}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      style={{
        position: 'relative',
        width: '25%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        paddingTop: 8,
        paddingBottom: 8,
        paddingLeft: 4,
        paddingRight: 4,
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        transform: pressed ? 'scale(0.95)' : 'scale(1)',
        transition: 'transform 100ms ease',
      }}
    >
      {/* Squircle Icon Container */}
      <div
        style={{
          position: 'relative',
          width: 48,
          height: 48,
          borderRadius: radius['2xl'],
          backgroundColor: item.accentBg ?? colors.brand[50],
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ServiceIcon type={item.icon} color={item.accentColor ?? colors.brand[700]} />

        {/* Optional Promo / New Pill Badge */}
        {item.badge && (
          <span
            style={{
              position: 'absolute',
              top: -5,
              right: -8,
              fontSize: 9,
              fontWeight: '700',
              color: colors.text.inverse,
              backgroundColor: colors.brand[900],
              paddingLeft: 5,
              paddingRight: 5,
              paddingTop: 1,
              paddingBottom: 1,
              borderRadius: radius.full,
              border: `1.5px solid ${colors.surface.primary}`,
            }}
          >
            {item.badge}
          </span>
        )}
      </div>

      {/* Label */}
      <span
        style={{
          ...typography.miniAppLabel,
          marginTop: 6,
          textAlign: 'center',
          width: '100%',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {item.name}
      </span>
    </button>
  );
};

const MiniAppGridCard: React.FC<{
  title: string;
  actionLabel?: string;
  items: MiniAppItem[];
  onLaunch?: (item: MiniAppItem) => void;
}> = ({ title, actionLabel, items, onLaunch }) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: colors.surface.primary,
        borderRadius: radius['2xl'],
        border: `1px solid ${colors.border.hairline}`,
        padding: spacing.cardPadding,
        gap: 8,
      }}
    >
      {/* Card Header */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingLeft: 4,
          paddingRight: 4,
        }}
      >
        <span style={typography.sectionHeader}>{title}</span>
        {actionLabel && (
          <span
            style={{
              fontSize: 12,
              fontWeight: '600',
              color: colors.brand[700],
              cursor: 'pointer',
            }}
          >
            {actionLabel}
          </span>
        )}
      </div>

      {/* 4-Column Flex Wrap Grid (React Native Compatible) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          flexWrap: 'wrap',
          width: '100%',
        }}
      >
        {items.map((item) => (
          <MiniAppTile key={item.id} item={item} onLaunch={onLaunch} />
        ))}
      </div>
    </div>
  );
};

const CORE_SERVICES: MiniAppItem[] = [
  { id: 'wallet', name: 'Wallet', icon: 'wallet' },
  { id: 'rides', name: 'Rides', icon: 'rides', badge: 'NEW' },
  { id: 'food', name: 'Food', icon: 'food' },
  { id: 'events', name: 'Events', icon: 'events' },
  { id: 'shopping', name: 'Shop', icon: 'shopping' },
  { id: 'transit', name: 'Transit', icon: 'transit' },
  { id: 'bills', name: 'Utilities', icon: 'bills' },
  {
    id: 'more',
    name: 'All Apps',
    icon: 'more',
    accentBg: colors.surface.secondary,
    accentColor: colors.text.secondary,
  },
];

const RECENT_APPS: MiniAppItem[] = [
  { id: 'rides-recent', name: 'Rides', icon: 'rides' },
  { id: 'events-recent', name: 'Events', icon: 'events' },
  { id: 'transit-recent', name: 'Transit', icon: 'transit' },
  { id: 'wallet-recent', name: 'Wallet', icon: 'wallet' },
];

export const ServicesLauncherGrid = {
  render: () => {
    const [lastLaunched, setLastLaunched] = useState<string | null>(null);

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 390,
          padding: spacing.screenX,
          gap: spacing.sectionGap,
          backgroundColor: colors.surface.secondary,
          borderRadius: radius['2xl'],
        }}
      >
        <MiniAppGridCard
          title="Services"
          actionLabel="Edit"
          items={CORE_SERVICES}
          onLaunch={(item) => setLastLaunched(item.name)}
        />

        {lastLaunched && (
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
              backgroundColor: colors.brand[50],
              borderRadius: radius.lg,
              border: `1px solid ${colors.brand[100]}`,
            }}
          >
            <span style={{ fontSize: 13, fontWeight: '600', color: colors.brand[900] }}>
              Launching Mini App: {lastLaunched}
            </span>
            <button
              type="button"
              onClick={() => setLastLaunched(null)}
              style={{
                border: 'none',
                background: 'none',
                color: colors.brand[700],
                fontSize: 12,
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
  },
};

export const HomeScreenServicesOverview = {
  render: () => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: 390,
        padding: spacing.screenX,
        gap: spacing.sectionGap,
        backgroundColor: colors.surface.secondary,
        borderRadius: radius['2xl'],
      }}
    >
      {/* Featured Promo / Highlight Banner */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 16,
          borderRadius: radius['2xl'],
          backgroundColor: colors.brand[900],
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: '72%' }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: '700',
              color: colors.brand[100],
              letterSpacing: 0.5,
            }}
          >
            FEATURED MINI APP
          </span>
          <span style={{ fontSize: 16, fontWeight: '700', color: colors.text.inverse }}>
            Explore Local Events & Passes
          </span>
          <span style={{ fontSize: 12, color: colors.brand[100] }}>
            Book tickets and share plans directly in chat.
          </span>
        </div>
        <div
          style={{
            paddingLeft: 14,
            paddingRight: 14,
            paddingTop: 8,
            paddingBottom: 8,
            borderRadius: radius.full,
            backgroundColor: colors.surface.primary,
          }}
        >
          <span style={{ fontSize: 12, fontWeight: '700', color: colors.brand[900] }}>
            Open
          </span>
        </div>
      </div>

      {/* Recently Used Strip */}
      <MiniAppGridCard title="Recently Used" items={RECENT_APPS} />

      {/* Full Directory */}
      <MiniAppGridCard title="All Services" actionLabel="See All" items={CORE_SERVICES} />
    </div>
  ),
};

import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Account/Profile & Account Hub',
};

interface UserProfileData {
  name: string;
  handle: string;
  statusMessage: string;
  initials: string;
  walletBalance: string;
  rewardPoints: string;
  savedPasses: number;
}

const ProfileHeaderCard: React.FC<{
  user: UserProfileData;
  onShowQr?: () => void;
  onEditProfile?: () => void;
}> = ({ user, onShowQr, onEditProfile }) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: colors.surface.primary,
        borderRadius: radius['2xl'],
        border: `1px solid ${colors.border.hairline}`,
        padding: spacing.cardPadding,
        gap: 16,
      }}
    >
      {/* Top Row: Avatar + Identity + QR Trigger */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1, minWidth: 0 }}>
          {/* Avatar */}
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: radius.full,
              backgroundColor: colors.brand[700],
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              border: `3px solid ${colors.brand[50]}`,
            }}
          >
            <span style={{ fontSize: 22, fontWeight: '700', color: colors.text.inverse }}>
              {user.initials}
            </span>
          </div>

          {/* Name, Handle & Status */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <span
              style={{
                ...typography.sectionHeader,
                fontSize: 18,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {user.name}
            </span>
            <span style={{ ...typography.caption, color: colors.brand[700], fontWeight: '600' }}>
              {user.handle}
            </span>
            <span
              style={{
                ...typography.preview,
                marginTop: 2,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {user.statusMessage}
            </span>
          </div>
        </div>

        {/* QR Code Quick Button */}
        <button
          type="button"
          onClick={onShowQr}
          aria-label="Show My QR Code"
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.lg,
            backgroundColor: colors.brand[50],
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={colors.brand[900]} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <path d="M14 14h3v3h-3z" />
            <path d="M20 14v7h-7" />
          </svg>
        </button>
      </div>

      {/* Wallet & Quick Metrics Strip */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.surface.secondary,
          borderRadius: radius.xl,
          paddingTop: 12,
          paddingBottom: 12,
        }}
      >
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <span style={typography.caption}>Wallet Balance</span>
          <span style={{ ...typography.itemTitle, color: colors.brand[900] }}>{user.walletBalance}</span>
        </div>

        <div style={{ width: 1, height: 28, backgroundColor: colors.border.hairline }} />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <span style={typography.caption}>Points</span>
          <span style={typography.itemTitle}>{user.rewardPoints}</span>
        </div>

        <div style={{ width: 1, height: 28, backgroundColor: colors.border.hairline }} />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <span style={typography.caption}>Passes</span>
          <span style={typography.itemTitle}>{user.savedPasses}</span>
        </div>
      </div>

      {/* Action Buttons Row */}
      <div style={{ display: 'flex', flexDirection: 'row', gap: 10 }}>
        <button
          type="button"
          onClick={onEditProfile}
          style={{
            flex: 1,
            height: 38,
            borderRadius: radius.lg,
            backgroundColor: colors.brand[50],
            border: 'none',
            color: colors.brand[900],
            fontSize: 13,
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          Edit Profile
        </button>
        <button
          type="button"
          onClick={onShowQr}
          style={{
            flex: 1,
            height: 38,
            borderRadius: radius.lg,
            backgroundColor: colors.surface.primary,
            border: `1px solid ${colors.border.hairline}`,
            color: colors.text.primary,
            fontSize: 13,
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          Share Contact
        </button>
      </div>
    </div>
  );
};

interface MenuRowItem {
  id: string;
  label: string;
  valueText?: string;
  badgeText?: string;
  isDestructive?: boolean;
}

const SettingsMenuGroup: React.FC<{
  title?: string;
  items: MenuRowItem[];
  onSelect?: (id: string) => void;
}> = ({ title, items, onSelect }) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {title && (
        <span style={{ ...typography.caption, paddingLeft: 6, fontWeight: '600', letterSpacing: 0.3 }}>
          {title.toUpperCase()}
        </span>
      )}

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: colors.surface.primary,
          borderRadius: radius['2xl'],
          border: `1px solid ${colors.border.hairline}`,
          overflow: 'hidden',
        }}
      >
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect?.(item.id)}
              onMouseEnter={() => setHoveredId(item.id)}
              onMouseLeave={() => setHoveredId(null)}
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                height: spacing.rowHeight.compact,
                paddingLeft: spacing.cardPadding,
                paddingRight: spacing.cardPadding,
                backgroundColor:
                  hoveredId === item.id ? colors.surface.secondary : colors.surface.primary,
                border: 'none',
                borderBottom: isLast ? 'none' : `1px solid ${colors.border.subtle}`,
                cursor: 'pointer',
                transition: 'background-color 100ms ease',
              }}
            >
              <span
                style={{
                  ...typography.body,
                  fontWeight: '500',
                  color: item.isDestructive ? colors.status.danger : colors.text.primary,
                }}
              >
                {item.label}
              </span>

              <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {item.badgeText && (
                  <span
                    style={{
                      ...typography.badge,
                      fontSize: 10,
                      paddingLeft: 7,
                      paddingRight: 7,
                      paddingTop: 2,
                      paddingBottom: 2,
                      borderRadius: radius.full,
                      backgroundColor: colors.brand[700],
                    }}
                  >
                    {item.badgeText}
                  </span>
                )}

                {item.valueText && (
                  <span style={typography.preview}>{item.valueText}</span>
                )}

                {!item.isDestructive && (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={colors.text.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const SAMPLE_USER: UserProfileData = {
  name: 'Taylor Morgan',
  handle: '@tmorgan',
  statusMessage: 'Exploring new mini apps & local trails',
  initials: 'TM',
  walletBalance: '$142.50',
  rewardPoints: '2,840',
  savedPasses: 4,
};

const ACCOUNT_ITEMS: MenuRowItem[] = [
  { id: 'mini-app-perms', label: 'Connected Mini Apps', valueText: '6 active' },
  { id: 'privacy', label: 'Privacy & Location Sharing', badgeText: 'NEW' },
  { id: 'notifications', label: 'Notifications & Sounds', valueText: 'On' },
];

const GENERAL_ITEMS: MenuRowItem[] = [
  { id: 'appearance', label: 'Appearance', valueText: 'Light' },
  { id: 'help', label: 'Help & Support' },
  { id: 'sign-out', label: 'Sign Out', isDestructive: true },
];

export const ProfileHubOverview = {
  render: () => {
    const [activeAction, setActiveAction] = useState<string | null>(null);

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 390,
          padding: spacing.screenX,
          gap: 16,
          backgroundColor: colors.surface.secondary,
          borderRadius: radius['2xl'],
        }}
      >
        <ProfileHeaderCard
          user={SAMPLE_USER}
          onShowQr={() => setActiveAction('Opened My QR Code Modal')}
          onEditProfile={() => setActiveAction('Opened Edit Profile Sheet')}
        />

        <SettingsMenuGroup
          title="Account & Mini Apps"
          items={ACCOUNT_ITEMS}
          onSelect={(id) => setActiveAction(`Selected menu item: ${id}`)}
        />

        <SettingsMenuGroup
          title="General"
          items={GENERAL_ITEMS}
          onSelect={(id) => setActiveAction(`Selected menu item: ${id}`)}
        />

        {activeAction && (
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
            <span style={{ fontSize: 12, fontWeight: '600', color: colors.brand[900] }}>
              {activeAction}
            </span>
            <button
              type="button"
              onClick={() => setActiveAction(null)}
              style={{
                border: 'none',
                background: 'none',
                color: colors.brand[700],
                fontSize: 12,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Clear
            </button>
          </div>
        )}
      </div>
    );
  },
};


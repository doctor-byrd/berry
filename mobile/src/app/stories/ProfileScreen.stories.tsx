// stories/ProfileScreen.stories.tsx
import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Screens/5. Profile & Settings Screen',
};

interface SettingRow {
  id: string;
  label: string;
  value?: string;
  badge?: string;
  isDanger?: boolean;
}

const ACCOUNT_SETTINGS: SettingRow[] = [
  { id: 'connected-apps', label: 'Connected Mini Apps', value: '6 active' },
  { id: 'privacy-location', label: 'Privacy & Location Permissions', badge: 'REVIEW' },
  { id: 'wallet-security', label: 'Wallet & Payment PIN', value: 'Enabled' },
  { id: 'notifications', label: 'Notifications & Alerts', value: 'On' },
];

const PREFERENCE_SETTINGS: SettingRow[] = [
  { id: 'chats-backup', label: 'Chat History & Media Storage', value: '1.4 GB' },
  { id: 'appearance', label: 'Theme & Display', value: 'Light' },
  { id: 'help', label: 'Help Center & Support' },
  { id: 'logout', label: 'Sign Out', isDanger: true },
];

const ProfileScreenView: React.FC = () => {
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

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
        <span style={typography.screenTitle}>Profile</span>

        <button
          type="button"
          onClick={() => setQrModalOpen(true)}
          aria-label="Show QR Code"
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            height: 32,
            paddingLeft: 12,
            paddingRight: 12,
            borderRadius: radius.full,
            border: 'none',
            backgroundColor: colors.brand[50],
            color: colors.brand[900],
            fontSize: 12,
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={colors.brand[900]} strokeWidth="2.2">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <path d="M14 14h3v3h-3z" />
          </svg>
          <span>My QR</span>
        </button>
      </div>

      {/* Scrollable Screen Body */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          padding: spacing.screenX,
          gap: 16,
          overflowY: 'auto',
        }}
      >
        {/* User Identity & Metrics Card */}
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
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: radius.full,
                backgroundColor: colors.brand[700],
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: `3px solid ${colors.brand[50]}`,
                flexShrink: 0,
              }}
            >
              <span style={{ fontSize: 22, fontWeight: '700', color: colors.text.inverse }}>TM</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
              <span style={{ ...typography.sectionHeader, fontSize: 18 }}>Taylor Morgan</span>
              <span style={{ ...typography.caption, color: colors.brand[700], fontWeight: '600' }}>
                @tmorgan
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
                Exploring new mini apps & local trails
              </span>
            </div>
          </div>

          {/* Wallet / Points / Passes Strip */}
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
              <span style={typography.caption}>Wallet</span>
              <span style={{ ...typography.itemTitle, color: colors.brand[900] }}>$142.50</span>
            </div>
            <div style={{ width: 1, height: 26, backgroundColor: colors.border.hairline }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <span style={typography.caption}>Points</span>
              <span style={typography.itemTitle}>2,840</span>
            </div>
            <div style={{ width: 1, height: 26, backgroundColor: colors.border.hairline }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <span style={typography.caption}>Passes</span>
              <span style={typography.itemTitle}>4</span>
            </div>
          </div>

          {/* Edit & Share Actions */}
          <div style={{ display: 'flex', flexDirection: 'row', gap: 10 }}>
            <button
              type="button"
              onClick={() => setFeedbackToast('Opened Edit Profile Sheet')}
              style={{
                flex: 1,
                height: 38,
                borderRadius: radius.lg,
                border: 'none',
                backgroundColor: colors.brand[50],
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
              onClick={() => setQrModalOpen(true)}
              style={{
                flex: 1,
                height: 38,
                borderRadius: radius.lg,
                border: `1px solid ${colors.border.hairline}`,
                backgroundColor: colors.surface.primary,
                color: colors.text.primary,
                fontSize: 13,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Share Profile
            </button>
          </div>
        </div>

        {/* Account & Mini Apps Settings Group */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ ...typography.caption, paddingLeft: 6, fontWeight: '600' }}>
            ACCOUNT & MINI APPS
          </span>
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
            {ACCOUNT_SETTINGS.map((row, idx) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setFeedbackToast(`Opened: ${row.label}`)}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  height: spacing.rowHeight.compact,
                  paddingLeft: spacing.cardPadding,
                  paddingRight: spacing.cardPadding,
                  backgroundColor: colors.surface.primary,
                  border: 'none',
                  borderBottom:
                    idx === ACCOUNT_SETTINGS.length - 1 ? 'none' : `1px solid ${colors.border.subtle}`,
                  cursor: 'pointer',
                }}
              >
                <span style={{ ...typography.body, fontWeight: '500' }}>{row.label}</span>
                <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {row.badge && (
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
                      {row.badge}
                    </span>
                  )}
                  {row.value && <span style={typography.preview}>{row.value}</span>}
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={colors.text.muted} strokeWidth="2">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* General Preferences Group */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ ...typography.caption, paddingLeft: 6, fontWeight: '600' }}>
            GENERAL
          </span>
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
            {PREFERENCE_SETTINGS.map((row, idx) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setFeedbackToast(`Selected: ${row.label}`)}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  height: spacing.rowHeight.compact,
                  paddingLeft: spacing.cardPadding,
                  paddingRight: spacing.cardPadding,
                  backgroundColor: colors.surface.primary,
                  border: 'none',
                  borderBottom:
                    idx === PREFERENCE_SETTINGS.length - 1 ? 'none' : `1px solid ${colors.border.subtle}`,
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    ...typography.body,
                    fontWeight: '500',
                    color: row.isDanger ? colors.status.danger : colors.text.primary,
                  }}
                >
                  {row.label}
                </span>
                <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {row.value && <span style={typography.preview}>{row.value}</span>}
                  {!row.isDanger && (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={colors.text.muted} strokeWidth="2">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Feedback Toast */}
        {feedbackToast && (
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
              {feedbackToast}
            </span>
            <button
              type="button"
              onClick={() => setFeedbackToast(null)}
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

      {/* Interactive My QR Code Modal */}
      {qrModalOpen && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(17, 24, 39, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <div
            style={{
              width: '100%',
              backgroundColor: colors.surface.primary,
              borderRadius: radius['2xl'],
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <span style={typography.sectionHeader}>My Contact QR Code</span>
            <span style={{ ...typography.preview, textAlign: 'center' }}>
              Friends can scan this code to add you or start a chat instantly.
            </span>

            {/* Stylized QR Placeholder Frame */}
            <div
              style={{
                width: 180,
                height: 180,
                borderRadius: radius['2xl'],
                backgroundColor: colors.brand[50],
                border: `2px solid ${colors.brand[700]}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <svg width="96" height="96" viewBox="0 0 24 24" fill="none" stroke={colors.brand[900]} strokeWidth="1.8">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <path d="M14 14h3v3h-3z" />
                <path d="M17 17h4v4h-4z" />
                <path d="M14 21h2" />
                <path d="M21 14v2" />
              </svg>
              <span style={{ fontSize: 12, fontWeight: '700', color: colors.brand[900] }}>
                @tmorgan
              </span>
            </div>

            <button
              type="button"
              onClick={() => setQrModalOpen(false)}
              style={{
                width: '100%',
                height: 44,
                marginTop: 4,
                borderRadius: radius.lg,
                border: 'none',
                backgroundColor: colors.brand[700],
                color: colors.text.inverse,
                fontSize: 14,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const DefaultProfileScreen = {
  render: () => <ProfileScreenView />,
};


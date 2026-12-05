import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Services/Mini App Container & Permissions',
};

interface MiniAppMetadata {
  id: string;
  name: string;
  developer: string;
  initials: string;
  verified?: boolean;
}

interface PermissionScope {
  id: string;
  title: string;
  description: string;
  required?: boolean;
}

const MiniAppHostHeader: React.FC<{
  app: MiniAppMetadata;
  onMorePress?: () => void;
  onClosePress?: () => void;
}> = ({ app, onMorePress, onClosePress }) => {
  return (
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
      {/* Left: Mini App Identity */}
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: radius.md,
            backgroundColor: colors.brand[700],
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 12, fontWeight: '700', color: colors.text.inverse }}>
            {app.initials}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <span
              style={{
                ...typography.itemTitle,
                fontSize: 14,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {app.name}
            </span>
            {app.verified && (
              <span
                style={{
                  fontSize: 9,
                  fontWeight: '700',
                  color: colors.brand[700],
                  backgroundColor: colors.brand[50],
                  paddingLeft: 5,
                  paddingRight: 5,
                  borderRadius: radius.sm,
                }}
              >
                VERIFIED
              </span>
            )}
          </div>
          <span style={{ ...typography.caption, fontSize: 10 }}>by {app.developer}</span>
        </div>
      </div>

      {/* Right: Host Capsule Control Pill (More + Close) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          height: 32,
          borderRadius: radius.full,
          border: `1px solid ${colors.border.hairline}`,
          backgroundColor: colors.surface.secondary,
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={onMorePress}
          aria-label="Mini app options"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 38,
            height: '100%',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={colors.text.primary} strokeWidth="2.2">
            <circle cx="12" cy="12" r="1" />
            <circle cx="19" cy="12" r="1" />
            <circle cx="5" cy="12" r="1" />
          </svg>
        </button>

        <div style={{ width: 1, height: 16, backgroundColor: colors.border.hairline }} />

        <button
          type="button"
          onClick={onClosePress}
          aria-label="Close mini app"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 38,
            height: '100%',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={colors.text.primary} strokeWidth="2.2" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>
  );
};

const PermissionConsentSheet: React.FC<{
  app: MiniAppMetadata;
  scopes: PermissionScope[];
  onAllow: (grantedIds: string[]) => void;
  onDecline: () => void;
}> = ({ app, scopes, onAllow, onDecline }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(
    scopes.map((s) => s.id)
  );

  const toggleScope = (scope: PermissionScope) => {
    if (scope.required) return;
    setSelectedIds((prev) =>
      prev.includes(scope.id) ? prev.filter((id) => id !== scope.id) : [...prev, scope.id]
    );
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: colors.surface.primary,
        borderTopLeftRadius: radius['2xl'],
        borderTopRightRadius: radius['2xl'],
        borderTop: `1px solid ${colors.border.hairline}`,
        padding: 20,
        gap: 16,
        boxShadow: '0 -8px 24px rgba(17, 24, 39, 0.08)',
      }}
    >
      {/* Drag Handle */}
      <div
        style={{
          alignSelf: 'center',
          width: 36,
          height: 4,
          borderRadius: radius.full,
          backgroundColor: colors.surface.tertiary,
          marginTop: -6,
        }}
      />

      {/* App Request Summary */}
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: radius.xl,
            backgroundColor: colors.brand[700],
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 16, fontWeight: '700', color: colors.text.inverse }}>
            {app.initials}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={typography.sectionHeader}>{app.name}</span>
          <span style={typography.preview}>requests access to the following information:</span>
        </div>
      </div>

      {/* Permission Scopes List */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          borderRadius: radius.xl,
          border: `1px solid ${colors.border.hairline}`,
          overflow: 'hidden',
        }}
      >
        {scopes.map((scope, index) => {
          const isChecked = selectedIds.includes(scope.id);
          const isLast = index === scopes.length - 1;

          return (
            <div
              key={scope.id}
              role="button"
              tabIndex={0}
              onClick={() => toggleScope(scope)}
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 14,
                gap: 12,
                backgroundColor: colors.surface.primary,
                borderBottom: isLast ? 'none' : `1px solid ${colors.border.subtle}`,
                cursor: scope.required ? 'default' : 'pointer',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
                <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <span style={typography.itemTitle}>{scope.title}</span>
                  {scope.required && (
                    <span style={{ ...typography.caption, color: colors.brand[700], fontWeight: '600' }}>
                      Required
                    </span>
                  )}
                </div>
                <span style={typography.preview}>{scope.description}</span>
              </div>

              {/* Checkbox Indicator */}
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: radius.sm,
                  backgroundColor: isChecked ? colors.brand[700] : colors.surface.primary,
                  border: isChecked ? 'none' : `1.5px solid ${colors.border.hairline}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {isChecked && (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={colors.text.inverse} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', flexDirection: 'row', gap: 10, marginTop: 4 }}>
        <button
          type="button"
          onClick={onDecline}
          style={{
            flex: 1,
            height: 46,
            borderRadius: radius.lg,
            backgroundColor: colors.surface.secondary,
            border: 'none',
            color: colors.text.primary,
            fontSize: 15,
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => onAllow(selectedIds)}
          style={{
            flex: 1,
            height: 46,
            borderRadius: radius.lg,
            backgroundColor: colors.brand[700],
            border: 'none',
            color: colors.text.inverse,
            fontSize: 15,
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          Allow & Continue
        </button>
      </div>
    </div>
  );
};

const SAMPLE_MINI_APP: MiniAppMetadata = {
  id: 'city-rides',
  name: 'Metro Rides',
  developer: 'Urban Mobility Labs',
  initials: 'MR',
  verified: true,
};

const SAMPLE_SCOPES: PermissionScope[] = [
  {
    id: 'profile',
    title: 'Basic Profile',
    description: 'Display name and avatar for driver identification.',
    required: true,
  },
  {
    id: 'approx-location',
    title: 'Approximate Location',
    description: 'Find nearby pickup zones within 500m.',
  },
  {
    id: 'notifications',
    title: 'Service Messages',
    description: 'Send ride arrival alerts and receipts to your chat inbox.',
  },
];

export const MiniAppWithPermissionPrompt = {
  render: () => {
    const [sheetOpen, setSheetOpen] = useState(true);
    const [statusBanner, setStatusBanner] = useState<string | null>(null);

    return (
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          width: 390,
          height: 720,
          backgroundColor: colors.surface.secondary,
          border: `1px solid ${colors.border.hairline}`,
          borderRadius: 32,
          overflow: 'hidden',
        }}
      >
        {/* Host Top Bar */}
        <MiniAppHostHeader
          app={SAMPLE_MINI_APP}
          onMorePress={() => setSheetOpen(true)}
          onClosePress={() => setStatusBanner('Closed Mini App session')}
        />

        {/* Simulated Mini App WebView / Canvas */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            gap: 12,
          }}
        >
          <span style={{ ...typography.sectionHeader, color: colors.brand[900] }}>
            Third-Party Mini App Viewport
          </span>
          <span style={{ ...typography.preview, textAlign: 'center' }}>
            Embedded Mini App UI renders seamlessly beneath the standardized host capsule bar.
          </span>

          {statusBanner && (
            <div
              style={{
                paddingLeft: 14,
                paddingRight: 14,
                paddingTop: 8,
                paddingBottom: 8,
                borderRadius: radius.full,
                backgroundColor: colors.brand[50],
                border: `1px solid ${colors.brand[100]}`,
              }}
            >
              <span style={{ fontSize: 12, fontWeight: '600', color: colors.brand[900] }}>
                {statusBanner}
              </span>
            </div>
          )}

          {!sheetOpen && (
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              style={{
                marginTop: 8,
                paddingLeft: 16,
                paddingRight: 16,
                height: 36,
                borderRadius: radius.full,
                border: `1px solid ${colors.border.hairline}`,
                backgroundColor: colors.surface.primary,
                color: colors.brand[700],
                fontSize: 13,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Re-open Permission Sheet
            </button>
          )}
        </div>

        {/* Dimmed Backdrop + Bottom Permission Sheet */}
        {sheetOpen && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              top: spacing.headerHeight,
              backgroundColor: 'rgba(17, 24, 39, 0.42)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
            }}
          >
            <PermissionConsentSheet
              app={SAMPLE_MINI_APP}
              scopes={SAMPLE_SCOPES}
              onAllow={(granted) => {
                setSheetOpen(false);
                setStatusBanner(`Granted ${granted.length} permission scopes`);
              }}
              onDecline={() => {
                setSheetOpen(false);
                setStatusBanner('Permission request declined');
              }}
            />
          </div>
        )}
      </div>
    );
  },
};


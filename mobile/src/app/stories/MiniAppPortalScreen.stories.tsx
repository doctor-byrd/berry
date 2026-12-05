import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Screens/9. Active Mini App Portal Screen',
};

interface RideOption {
  id: string;
  tier: string;
  eta: string;
  seats: string;
  price: string;
}

const RIDE_OPTIONS: RideOption[] = [
  { id: 'standard', tier: 'Metro Standard', eta: '3 min away', seats: '4 seats', price: '$14.50' },
  { id: 'shared', tier: 'Group Split Ride', eta: '5 min away', seats: 'Up to 4 friends', price: '$9.25' },
  { id: 'xl', tier: 'Metro XL Van', eta: '7 min away', seats: '6 seats', price: '$22.00' },
];

const MiniAppPortalScreenView: React.FC = () => {
  const [selectedRide, setSelectedRide] = useState<string>('shared');
  const [hostMenuOpen, setHostMenuOpen] = useState(false);
  const [permsModalOpen, setPermsModalOpen] = useState(false);
  const [locationScope, setLocationScope] = useState<'approx' | 'live'>('approx');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const activeTier = RIDE_OPTIONS.find((r) => r.id === selectedRide) ?? RIDE_OPTIONS[0];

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
      {/* Host Platform Top Chrome */}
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
          zIndex: 2,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: radius.md,
              backgroundColor: colors.brand[700],
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontSize: 12, fontWeight: '700', color: colors.text.inverse }}>MR</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <span style={{ ...typography.itemTitle, fontSize: 14 }}>Metro Rides</span>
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
            </div>
            <span style={{ ...typography.caption, fontSize: 10 }}>
              Location: {locationScope === 'approx' ? 'Approximate (500m)' : 'Live Session'}
            </span>
          </div>
        </div>

        {/* Standardized Capsule Control Pill */}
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
          }}
        >
          <button
            type="button"
            onClick={() => setHostMenuOpen(true)}
            aria-label="Mini App Host Options"
            style={{
              width: 38,
              height: '100%',
              border: 'none',
              background: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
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
            onClick={() => setStatusBanner('Closed Mini App Portal and returned to host')}
            aria-label="Close Mini App"
            style={{
              width: 38,
              height: '100%',
              border: 'none',
              background: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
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
      {/* Embedded Mini App Content Viewport */}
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
        {/* Route Summary Card */}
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
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 10, height: 10, borderRadius: radius.full, backgroundColor: colors.brand[700] }} />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={typography.caption}>PICKUP</span>
              <span style={typography.itemTitle}>Current Zone • Central Station</span>
            </div>
          </div>

          <div style={{ height: 1, backgroundColor: colors.border.subtle, marginLeft: 20 }} />

          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 10, height: 10, borderRadius: radius.sm, backgroundColor: colors.brand[900] }} />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={typography.caption}>DESTINATION</span>
              <span style={typography.itemTitle}>Main Plaza Night Market</span>
            </div>
          </div>
        </div>

        {/* Ride Tier Selector */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: colors.surface.primary,
            borderRadius: radius['2xl'],
            border: `1px solid ${colors.border.hairline}`,
            padding: 14,
            gap: 8,
          }}
        >
          <span style={typography.sectionHeader}>Choose Ride Tier</span>

          {RIDE_OPTIONS.map((option) => {
            const isSelected = selectedRide === option.id;
            return (
              <div
                key={option.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedRide(option.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 12,
                  borderRadius: radius.xl,
                  backgroundColor: isSelected ? colors.brand[50] : colors.surface.secondary,
                  border: isSelected
                    ? `1.5px solid ${colors.brand[700]}`
                    : '1.5px solid transparent',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={typography.itemTitle}>{option.tier}</span>
                  <span style={typography.preview}>
                    {option.eta} • {option.seats}
                  </span>
                </div>
                <span style={{ fontSize: 15, fontWeight: '700', color: colors.brand[900] }}>
                  {option.price}
                </span>
              </div>
            );
          })}
        </div>

        {/* Wallet Pay & Share-to-Chat Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto' }}>
          <button
            type="button"
            onClick={() =>
              setStatusBanner(`Paid ${activeTier.price} via Host Wallet for ${activeTier.tier}`)
            }
            style={{
              height: 48,
              borderRadius: radius.lg,
              border: 'none',
              backgroundColor: colors.brand[700],
              color: colors.text.inverse,
              fontSize: 15,
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            Confirm & Pay {activeTier.price} with Wallet
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusBanner(`Shared ${activeTier.tier} card to Maya Chen's chat`)
            }
            style={{
              height: 42,
              borderRadius: radius.lg,
              border: 'none',
              backgroundColor: colors.brand[50],
              color: colors.brand[900],
              fontSize: 13,
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            Share Ride Card in Chat
          </button>
        </div>

        {/* Status Toast */}
        {statusBanner && (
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
              {statusBanner}
            </span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              style={{
                border: 'none',
                background: 'none',
                color: colors.brand[100],
                fontSize: 11,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              OK
            </button>
          </div>
        )}
      </div>
      {/* Host Options Bottom Sheet */}
      {hostMenuOpen && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(17, 24, 39, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            zIndex: 10,
          }}
        >
          <div
            style={{
              backgroundColor: colors.surface.primary,
              borderTopLeftRadius: radius['2xl'],
              borderTopRightRadius: radius['2xl'],
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={typography.sectionHeader}>Metro Rides Options</span>
              <span style={typography.caption}>v2.4.1</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
              {[
                {
                  id: 'share',
                  label: 'Send to Chat',
                  code: '↗',
                  action: () => {
                    setHostMenuOpen(false);
                    setStatusBanner('Opened Chat Recipient Picker');
                  },
                },
                {
                  id: 'perms',
                  label: 'Permissions',
                  code: '⚙',
                  action: () => {
                    setHostMenuOpen(false);
                    setPermsModalOpen(true);
                  },
                },
                {
                  id: 'pin',
                  label: 'Pin to Home',
                  code: '★',
                  action: () => {
                    setHostMenuOpen(false);
                    setStatusBanner('Pinned Metro Rides to Quick Services');
                  },
                },
                {
                  id: 'reload',
                  label: 'Reload App',
                  code: '↻',
                  action: () => {
                    setHostMenuOpen(false);
                    setStatusBanner('Reloaded Mini App container');
                  },
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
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
                      width: 48,
                      height: 48,
                      borderRadius: radius.xl,
                      backgroundColor: colors.brand[50],
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ fontSize: 18, fontWeight: '700', color: colors.brand[700] }}>
                      {item.code}
                    </span>
                  </div>
                  <span style={{ ...typography.caption, color: colors.text.primary, textAlign: 'center' }}>
                    {item.label}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setHostMenuOpen(false)}
              style={{
                height: 44,
                borderRadius: radius.lg,
                border: 'none',
                backgroundColor: colors.surface.secondary,
                color: colors.text.primary,
                fontSize: 14,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {/* Active Runtime Permission Scope Drawer */}
      {permsModalOpen && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(17, 24, 39, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            zIndex: 10,
          }}
        >
          <div
            style={{
              backgroundColor: colors.surface.primary,
              borderTopLeftRadius: radius['2xl'],
              borderTopRightRadius: radius['2xl'],
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <span style={typography.sectionHeader}>Data & Location Access</span>
            <span style={typography.preview}>
              Control how much location precision Metro Rides can access during this session.
            </span>

            {(['approx', 'live'] as const).map((tier) => {
              const active = locationScope === tier;
              return (
                <div
                  key={tier}
                  role="button"
                  tabIndex={0}
                  onClick={() => setLocationScope(tier)}
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 12,
                    borderRadius: radius.xl,
                    backgroundColor: active ? colors.brand[50] : colors.surface.secondary,
                    border: active ? `1.5px solid ${colors.brand[700]}` : '1.5px solid transparent',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={typography.itemTitle}>
                      {tier === 'approx' ? 'Approximate Zone (500m)' : 'Precise Live Tracking'}
                    </span>
                    <span style={typography.preview}>
                      {tier === 'approx'
                        ? 'Recommended for browsing nearby rides'
                        : 'Active only while a ride is in progress'}
                    </span>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: '700', color: colors.brand[700] }}>
                    {active ? 'Active' : 'Select'}
                  </span>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setPermsModalOpen(false);
                setStatusBanner(
                  `Updated location scope to ${
                    locationScope === 'approx' ? 'Approximate (500m)' : 'Live Session'
                  }`
                );
              }}
              style={{
                height: 44,
                borderRadius: radius.lg,
                border: 'none',
                backgroundColor: colors.brand[700],
                color: colors.text.inverse,
                fontSize: 14,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Save Permissions
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const ActiveMiniAppPortal = {
  render: () => <MiniAppPortalScreenView />,
};

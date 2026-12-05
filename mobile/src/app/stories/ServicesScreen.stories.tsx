import React, { useMemo, useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Screens/4. Services & Mini Apps Screen',
};

type ServiceCategory = 'all' | 'mobility' | 'lifestyle' | 'finance';

interface MiniAppEntry {
  id: string;
  name: string;
  tagline: string;
  initials: string;
  category: Exclude<ServiceCategory, 'all'>;
  badge?: string;
  isRecent?: boolean;
  isTrending?: boolean;
}

const MINI_APPS: MiniAppEntry[] = [
  { id: 'wallet', name: 'Wallet', tagline: 'Instant peer-to-peer transfers & QR pay', initials: 'WL', category: 'finance', isRecent: true },
  { id: 'rides', name: 'Metro Rides', tagline: 'On-demand rides & shared commutes', initials: 'MR', category: 'mobility', badge: 'NEW', isRecent: true, isTrending: true },
  { id: 'events', name: 'City Events', tagline: 'Local concerts, markets & group passes', initials: 'CE', category: 'lifestyle', isRecent: true, isTrending: true },
  { id: 'transit', name: 'Transit Pass', tagline: 'Tap-to-board rail & bus commuter cards', initials: 'TP', category: 'mobility', isRecent: true },
  { id: 'food', name: 'Quick Bites', tagline: 'Group food orders & pickup deals', initials: 'QB', category: 'lifestyle', isTrending: true },
  { id: 'bills', name: 'Split & Bills', tagline: 'Split shared expenses right in chat', initials: 'SB', category: 'finance' },
  { id: 'parking', name: 'Smart Park', tagline: 'Find & reserve nearby garage spots', initials: 'SP', category: 'mobility' },
  { id: 'shop', name: 'Local Market', tagline: 'Neighborhood shops & same-day delivery', initials: 'LM', category: 'lifestyle' },
];

const ServicesScreenView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory>('all');
  const [launchedApp, setLaunchedApp] = useState<MiniAppEntry | null>(null);

  const categories: { id: ServiceCategory; label: string }[] = [
    { id: 'all', label: 'All Services' },
    { id: 'mobility', label: 'Mobility & Maps' },
    { id: 'lifestyle', label: 'Lifestyle' },
    { id: 'finance', label: 'Finance' },
  ];

  const filteredApps = useMemo(() => {
    return MINI_APPS.filter((app) => {
      const matchesCat = selectedCategory === 'all' || app.category === selectedCategory;
      const matchesQuery =
        !searchQuery.trim() ||
        app.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        app.tagline.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesQuery;
    });
  }, [searchQuery, selectedCategory]);

  const recentApps = useMemo(() => MINI_APPS.filter((a) => a.isRecent), []);
  const trendingApps = useMemo(() => MINI_APPS.filter((a) => a.isTrending), []);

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
      {/* Top Header + Search + Category Chips */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: colors.surface.primary,
          borderBottom: `1px solid ${colors.border.hairline}`,
          paddingBottom: 10,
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
          <span style={typography.screenTitle}>Services</span>
          <button
            type="button"
            onClick={() => setLaunchedApp(MINI_APPS[0])}
            style={{
              height: 30,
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
            My Apps
          </button>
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
              placeholder="Search mini apps & services"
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

        {/* Category Filter Pills */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            gap: 6,
            paddingLeft: spacing.screenX,
            paddingRight: spacing.screenX,
            overflowX: 'auto',
          }}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                style={{
                  height: 30,
                  paddingLeft: 12,
                  paddingRight: 12,
                  borderRadius: radius.full,
                  border: active ? 'none' : `1px solid ${colors.border.hairline}`,
                  backgroundColor: active ? colors.brand[700] : colors.surface.primary,
                  color: active ? colors.text.inverse : colors.text.secondary,
                  fontSize: 12,
                  fontWeight: active ? '600' : '500',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>
      {/* Scrollable Hub Content */}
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
        {/* Featured Banner (Shown on 'All Services' with no active search) */}
        {selectedCategory === 'all' && !searchQuery.trim() && (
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
              <span style={{ fontSize: 10, fontWeight: '700', color: colors.brand[100], letterSpacing: 0.5 }}>
                SPOTLIGHT MINI APP
              </span>
              <span style={{ fontSize: 16, fontWeight: '700', color: colors.text.inverse }}>
                Metro Rides & Group Split
              </span>
              <span style={{ fontSize: 12, color: colors.brand[100] }}>
                Request a ride and split the fare directly in chat.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLaunchedApp(MINI_APPS[1])}
              style={{
                paddingLeft: 14,
                paddingRight: 14,
                height: 34,
                borderRadius: radius.full,
                border: 'none',
                backgroundColor: colors.surface.primary,
                color: colors.brand[900],
                fontSize: 12,
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              Open
            </button>
          </div>
        )}

        {/* Recently Used Strip */}
        {selectedCategory === 'all' && !searchQuery.trim() && (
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
            <span style={typography.sectionHeader}>Recently Used</span>
            <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between' }}>
              {recentApps.map((app) => (
                <button
                  key={`recent-${app.id}`}
                  type="button"
                  onClick={() => setLaunchedApp(app)}
                  style={{
                    width: '24%',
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
                    <span style={{ fontSize: 15, fontWeight: '700', color: colors.brand[700] }}>
                      {app.initials}
                    </span>
                  </div>
                  <span
                    style={{
                      ...typography.miniAppLabel,
                      width: '100%',
                      textAlign: 'center',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {app.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Categorized 4-Column Mini App Grid */}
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
            <span style={typography.sectionHeader}>
              {categories.find((c) => c.id === selectedCategory)?.label}
            </span>
            <span style={typography.caption}>{filteredApps.length} apps</span>
          </div>

          {filteredApps.length === 0 ? (
            <span style={{ ...typography.preview, padding: 16, textAlign: 'center' }}>
              No mini apps match your search.
            </span>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', width: '100%' }}>
              {filteredApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setLaunchedApp(app)}
                  style={{
                    width: '25%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    paddingTop: 8,
                    paddingBottom: 8,
                    gap: 6,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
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
                    {app.badge && (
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
                        {app.badge}
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      ...typography.miniAppLabel,
                      width: '100%',
                      textAlign: 'center',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {app.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        {/* Trending Directory Rows */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: colors.surface.primary,
            borderRadius: radius['2xl'],
            border: `1px solid ${colors.border.hairline}`,
            padding: 14,
            gap: 12,
          }}
        >
          <span style={typography.sectionHeader}>Popular This Week</span>
          {trendingApps.map((app) => (
            <div
              key={`trend-${app.id}`}
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: radius.xl,
                    backgroundColor: colors.brand[700],
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: '700', color: colors.text.inverse }}>
                    {app.initials}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span style={typography.itemTitle}>{app.name}</span>
                  <span
                    style={{
                      ...typography.preview,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {app.tagline}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setLaunchedApp(app)}
                style={{
                  height: 30,
                  paddingLeft: 14,
                  paddingRight: 14,
                  borderRadius: radius.full,
                  border: 'none',
                  backgroundColor: colors.brand[50],
                  color: colors.brand[900],
                  fontSize: 12,
                  fontWeight: '600',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                Open
              </button>
            </div>
          ))}
        </div>

        {/* Active Launch Confirmation Banner */}
        {launchedApp && (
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
              Launching Mini App: {launchedApp.name}
            </span>
            <button
              type="button"
              onClick={() => setLaunchedApp(null)}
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

export const DefaultServicesScreen = {
  render: () => <ServicesScreenView />,
};

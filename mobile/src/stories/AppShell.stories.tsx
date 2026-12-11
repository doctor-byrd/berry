import React, { useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Navigation/App Shell',
};

type TabId = 'home' | 'chats' | 'services' | 'profile';

interface NavTab {
  id: TabId;
  label: string;
  unreadCount?: number;
}

const TABS: NavTab[] = [
  { id: 'home', label: 'Home' },
  { id: 'chats', label: 'Chats', unreadCount: 12 },
  { id: 'services', label: 'Services' },
  { id: 'profile', label: 'Profile' },
];

const TabIcon: React.FC<{ id: TabId; active: boolean }> = ({ id, active }) => {
  const strokeColor = active ? colors.brand[700] : colors.text.secondary;
  const fillColor = active ? colors.brand[50] : 'none';

  switch (id) {
    case 'home':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill={fillColor} stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z" />
        </svg>
      );
    case 'chats':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill={fillColor} stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      );
    case 'services':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill={fillColor} stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" rx="2" />
          <rect x="14" y="3" width="7" height="7" rx="2" />
          <rect x="14" y="14" width="7" height="7" rx="2" />
          <rect x="3" y="14" width="7" height="7" rx="2" />
        </svg>
      );
    case 'profile':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill={fillColor} stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6" />
        </svg>
      );
  }
};

interface AppShellProps {
  initialTab?: TabId;
  showSearch?: boolean;
  searchPlaceholder?: string;
}

const AppShellPreview: React.FC<AppShellProps> = ({
  initialTab = 'chats',
  showSearch = true,
  searchPlaceholder = 'Search chats, friends, and mini apps',
}) => {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');

  const activeTitle = TABS.find((t) => t.id === activeTab)?.label ?? 'Home';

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
      {/* Top Header + Optional Search Bar */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: colors.surface.primary,
          borderBottom: `1px solid ${colors.border.hairline}`,
          paddingBottom: showSearch ? 12 : 0,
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
          <span style={typography.screenTitle}>{activeTitle}</span>

          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <button
              type="button"
              aria-label="Scan code"
              style={{
                background: 'none',
                border: 'none',
                padding: 4,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={colors.text.primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                <line x1="7" y1="12" x2="17" y2="12" />
              </svg>
            </button>

            <button
              type="button"
              aria-label="New action"
              style={{
                background: 'none',
                border: 'none',
                padding: 4,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={colors.text.primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <line x1="12" y1="8" x2="12" y2="16" />
                <line x1="8" y1="12" x2="16" y2="12" />
              </svg>
            </button>
          </div>
        </div>

        {showSearch && (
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
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={colors.text.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                style={{
                  flex: 1,
                  border: 'none',
                  outline: 'none',
                  backgroundColor: 'transparent',
                  fontSize: 14,
                  color: colors.text.primary,
                }}
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={{
                    border: 'none',
                    background: 'none',
                    color: colors.text.muted,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Scrollable Screen Body */}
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
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 1,
            backgroundColor: colors.surface.primary,
            borderRadius: radius['2xl'],
            border: `1px dashed ${colors.border.hairline}`,
            padding: 24,
            gap: 8,
          }}
        >
          <span style={{ ...typography.sectionHeader, color: colors.brand[700] }}>
            {activeTitle} Content Canvas
          </span>
          <span style={{ ...typography.preview, textAlign: 'center' }}>
            Screen modules, lists, and mini app cards render inside this container.
          </span>
        </div>
      </div>

      {/* Bottom Tab Bar */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          height: spacing.tabBarHeight,
          backgroundColor: colors.surface.primary,
          borderTop: `1px solid ${colors.border.hairline}`,
          paddingLeft: 8,
          paddingRight: 8,
        }}
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                position: 'relative',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                height: '100%',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <div style={{ position: 'relative', display: 'flex' }}>
                <TabIcon id={tab.id} active={isActive} />
                {typeof tab.unreadCount === 'number' && tab.unreadCount > 0 && (
                  <span
                    style={{
                      ...typography.badge,
                      position: 'absolute',
                      top: -4,
                      right: -12,
                      minWidth: 18,
                      height: 16,
                      paddingLeft: 5,
                      paddingRight: 5,
                      borderRadius: radius.full,
                      backgroundColor: colors.status.danger,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {tab.unreadCount > 99 ? '99+' : tab.unreadCount}
                  </span>
                )}
              </div>

              <span
                style={{
                  fontSize: 11,
                  fontWeight: isActive ? '700' : '500',
                  color: isActive ? colors.brand[700] : colors.text.secondary,
                }}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// --- STORIES ---

export const DefaultWithSearch = {
  render: () => <AppShellPreview initialTab="chats" showSearch={true} />,
};

export const WithoutSearch = {
  render: () => <AppShellPreview initialTab="services" showSearch={false} />,
};

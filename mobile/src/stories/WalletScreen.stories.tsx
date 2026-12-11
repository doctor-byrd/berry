import React, { useMemo, useState } from 'react';
import { colors, radius, spacing, typography } from '../lib/design';

export default {
  title: 'Screens/6. Wallet & QR Pay Screen',
};

type LedgerFilter = 'all' | 'incoming' | 'outgoing';

interface LedgerEntry {
  id: string;
  counterparty: string;
  note: string;
  timestamp: string;
  amount: string;
  direction: 'incoming' | 'outgoing';
  categoryTag: string;
  initials: string;
}

const LEDGER_ENTRIES: LedgerEntry[] = [
  {
    id: 'tx-101',
    counterparty: 'Maya Chen',
    note: 'Night Market Pass split',
    timestamp: 'Today, 1:22 PM',
    amount: '+$24.00',
    direction: 'incoming',
    categoryTag: 'P2P Transfer',
    initials: 'MC',
  },
  {
    id: 'tx-102',
    counterparty: 'Metro Rides',
    note: 'Shared ride • Downtown',
    timestamp: 'Today, 11:42 AM',
    amount: '-$14.50',
    direction: 'outgoing',
    categoryTag: 'Mini App',
    initials: 'MR',
  },
  {
    id: 'tx-103',
    counterparty: 'City Events Hub',
    note: '2x General Admission',
    timestamp: 'Yesterday',
    amount: '-$48.00',
    direction: 'outgoing',
    categoryTag: 'Mini App',
    initials: 'CE',
  },
  {
    id: 'tx-104',
    counterparty: 'Instant Bank Top-Up',
    note: 'Verified ACH Deposit',
    timestamp: 'Dec 2',
    amount: '+$150.00',
    direction: 'incoming',
    categoryTag: 'Deposit',
    initials: 'BK',
  },
  {
    id: 'tx-105',
    counterparty: 'Quick Bites',
    note: 'Group lunch order #819',
    timestamp: 'Dec 1',
    amount: '-$19.00',
    direction: 'outgoing',
    categoryTag: 'QR Pay',
    initials: 'QB',
  },
];

const WalletScreenView: React.FC = () => {
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [balanceHidden, setBalanceHidden] = useState(false);
  const [qrSheetMode, setQrSheetMode] = useState<'pay' | 'receive' | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const visibleEntries = useMemo(() => {
    if (filter === 'all') return LEDGER_ENTRIES;
    return LEDGER_ENTRIES.filter((entry) => entry.direction === filter);
  }, [filter]);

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
        <span style={typography.screenTitle}>Wallet</span>

        <button
          type="button"
          onClick={() => setActionBanner('Opened Ledger & Statements')}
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
          Activity
        </button>
      </div>

      {/* Scrollable Wallet Content */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          padding: spacing.screenX,
          gap: 14,
          overflowY: 'auto',
        }}
      >
        {/* High-Contrast Indigo Balance Card */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            padding: 18,
            borderRadius: radius['2xl'],
            backgroundColor: colors.brand[900],
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: '600', color: colors.brand[100] }}>
              AVAILABLE BALANCE
            </span>
            <button
              type="button"
              onClick={() => setBalanceHidden((prev) => !prev)}
              style={{
                border: 'none',
                backgroundColor: colors.brand[700],
                color: colors.text.inverse,
                fontSize: 11,
                fontWeight: '600',
                paddingLeft: 10,
                paddingRight: 10,
                height: 24,
                borderRadius: radius.full,
                cursor: 'pointer',
              }}
            >
              {balanceHidden ? 'Show' : 'Hide'}
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 30, fontWeight: '700', color: colors.text.inverse, letterSpacing: -0.5 }}>
              {balanceHidden ? '••••••' : '$142.50'}
            </span>
            <span style={{ fontSize: 12, fontWeight: '600', color: colors.brand[100] }}>USD</span>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingTop: 10,
              borderTop: `1px solid ${colors.brand[700]}`,
            }}
          >
            <span style={{ fontSize: 11, color: colors.brand[100] }}>Account ID: •••• 4829</span>
            <span style={{ fontSize: 11, fontWeight: '600', color: colors.text.inverse }}>
              2,840 Rewards Pts
            </span>
          </div>
        </div>

        {/* 4 Quick Payment Action Triggers */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'space-between',
            backgroundColor: colors.surface.primary,
            borderRadius: radius['2xl'],
            border: `1px solid ${colors.border.hairline}`,
            paddingTop: 14,
            paddingBottom: 14,
            paddingLeft: 8,
            paddingRight: 8,
          }}
        >
          {[
            { id: 'send', label: 'Send', badge: '↗', onClick: () => setActionBanner('Opened P2P Send Money Flow') },
            { id: 'pay', label: 'QR Pay', badge: '⊞', onClick: () => setQrSheetMode('pay') },
            { id: 'receive', label: 'Receive', badge: '↙', onClick: () => setQrSheetMode('receive') },
            { id: 'topup', label: 'Top Up', badge: '+', onClick: () => setActionBanner('Opened Instant Top-Up Sheet') },
          ].map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={act.onClick}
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
                  width: 44,
                  height: 44,
                  borderRadius: radius.xl,
                  backgroundColor: colors.brand[50],
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span style={{ fontSize: 18, fontWeight: '700', color: colors.brand[700] }}>
                  {act.badge}
                </span>
              </div>
              <span style={typography.miniAppLabel}>{act.label}</span>
            </button>
          ))}
        </div>
        {/* Ledger Transactions Card */}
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
          <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={typography.sectionHeader}>Recent Ledger</span>

            {/* Compact Filter Pills */}
            <div style={{ display: 'flex', flexDirection: 'row', gap: 4 }}>
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'incoming', label: 'In' },
                  { id: 'outgoing', label: 'Out' },
                ] as { id: LedgerFilter; label: string }[]
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    style={{
                      height: 26,
                      paddingLeft: 10,
                      paddingRight: 10,
                      borderRadius: radius.full,
                      border: 'none',
                      backgroundColor: active ? colors.brand[700] : colors.surface.secondary,
                      color: active ? colors.text.inverse : colors.text.secondary,
                      fontSize: 11,
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transaction Rows */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {visibleEntries.map((entry, idx) => {
              const isIncoming = entry.direction === 'incoming';
              return (
                <div
                  key={entry.id}
                  onClick={() => setActionBanner(`Receipt ${entry.id}: ${entry.counterparty} (${entry.amount})`)}
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: 10,
                    paddingBottom: 10,
                    borderBottom:
                      idx === visibleEntries.length - 1 ? 'none' : `1px solid ${colors.border.subtle}`,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: radius.xl,
                        backgroundColor: isIncoming ? colors.brand[50] : colors.surface.secondary,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: '700',
                          color: isIncoming ? colors.brand[700] : colors.text.primary,
                        }}
                      >
                        {entry.initials}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <span
                        style={{
                          ...typography.itemTitle,
                          fontSize: 14,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {entry.counterparty}
                      </span>
                      <span
                        style={{
                          ...typography.preview,
                          fontSize: 12,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {entry.note} • {entry.timestamp}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: '700',
                        color: isIncoming ? colors.status.success : colors.text.primary,
                      }}
                    >
                      {entry.amount}
                    </span>
                    <span style={{ ...typography.caption, fontSize: 10 }}>{entry.categoryTag}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Toast */}
        {actionBanner && (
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
              {actionBanner}
            </span>
            <button
              type="button"
              onClick={() => setActionBanner(null)}
              style={{
                border: 'none',
                background: 'none',
                color: colors.brand[100],
                fontSize: 11,
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
      {/* Interactive QR Pay / Receive Modal Sheet */}
      {qrSheetMode && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(17, 24, 39, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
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
              alignItems: 'center',
              gap: 14,
            }}
          >
            {/* Mode Switcher Tabs */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                backgroundColor: colors.surface.secondary,
                borderRadius: radius.full,
                padding: 3,
                width: '100%',
              }}
            >
              {(['pay', 'receive'] as const).map((mode) => {
                const active = qrSheetMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setQrSheetMode(mode)}
                    style={{
                      flex: 1,
                      height: 32,
                      borderRadius: radius.full,
                      border: 'none',
                      backgroundColor: active ? colors.brand[700] : 'transparent',
                      color: active ? colors.text.inverse : colors.text.secondary,
                      fontSize: 12,
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    {mode === 'pay' ? 'Merchant QR Pay' : 'Receive Money'}
                  </button>
                );
              })}
            </div>

            <span style={typography.sectionHeader}>
              {qrSheetMode === 'pay' ? 'Show Code to Pay' : 'Scan to Send to @tmorgan'}
            </span>

            {/* QR Frame */}
            <div
              style={{
                width: 176,
                height: 176,
                borderRadius: radius['2xl'],
                backgroundColor: colors.brand[50],
                border: `2px solid ${colors.brand[700]}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <svg width="92" height="92" viewBox="0 0 24 24" fill="none" stroke={colors.brand[900]} strokeWidth="1.8">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <path d="M14 14h3v3h-3z" />
                <path d="M17 17h4v4h-4z" />
              </svg>
              <span style={{ fontSize: 11, fontWeight: '700', color: colors.brand[900] }}>
                {qrSheetMode === 'pay' ? 'Auto-refreshes in 45s' : 'Wallet Balance: $142.50'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setQrSheetMode(null)}
              style={{
                width: '100%',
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
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const DefaultWalletScreen = {
  render: () => <WalletScreenView />,
};

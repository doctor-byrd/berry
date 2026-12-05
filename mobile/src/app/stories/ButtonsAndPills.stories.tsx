import React, { useState } from 'react';
import { colors, radius, typography } from '../lib/design';

export default {
  title: 'Design System/Core Buttons & Action Pills',
};

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'md' | 'sm';

interface AppButtonProps {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  onPress?: () => void;
}

const AppButton: React.FC<AppButtonProps> = ({
  label,
  variant = 'primary',
  size = 'md',
  disabled = false,
  fullWidth = false,
  leftIcon,
  onPress,
}) => {
  const [pressed, setPressed] = useState(false);

  const getBackgroundColor = () => {
    if (disabled) return colors.surface.tertiary;
    switch (variant) {
      case 'primary':
        return pressed ? colors.brand[900] : colors.brand[700];
      case 'secondary':
        return pressed ? colors.brand[100] : colors.brand[50];
      case 'ghost':
        return pressed ? colors.surface.secondary : colors.surface.primary;
      case 'danger':
        return pressed ? '#DC2626' : colors.status.danger;
    }
  };

  const getTextColor = () => {
    if (disabled) return colors.text.muted;
    switch (variant) {
      case 'primary':
      case 'danger':
        return colors.text.inverse;
      case 'secondary':
        return colors.brand[900];
      case 'ghost':
        return colors.text.primary;
    }
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPress}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        width: fullWidth ? '100%' : 'auto',
        height: size === 'md' ? 48 : 36,
        paddingLeft: size === 'md' ? 18 : 14,
        paddingRight: size === 'md' ? 18 : 14,
        backgroundColor: getBackgroundColor(),
        border:
          variant === 'ghost' && !disabled
            ? `1px solid ${colors.border.hairline}`
            : 'none',
        borderRadius: size === 'md' ? radius.lg : radius.md,
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'background-color 120ms ease, transform 80ms ease',
        transform: pressed && !disabled ? 'scale(0.985)' : 'scale(1)',
      }}
    >
      {leftIcon}
      <span
        style={{
          ...typography.itemTitle,
          fontSize: size === 'md' ? 15 : 13,
          color: getTextColor(),
        }}
      >
        {label}
      </span>
    </button>
  );
};

interface ActionPillProps {
  label: string;
  active?: boolean;
  badgeCount?: number;
  onPress?: () => void;
}

const ActionPill: React.FC<ActionPillProps> = ({
  label,
  active = false,
  badgeCount,
  onPress,
}) => {
  return (
    <button
      type="button"
      onClick={onPress}
      style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 32,
        paddingLeft: 14,
        paddingRight: 14,
        borderRadius: radius.full,
        border: active ? 'none' : `1px solid ${colors.border.hairline}`,
        backgroundColor: active ? colors.brand[700] : colors.surface.primary,
        cursor: 'pointer',
        transition: 'all 120ms ease',
      }}
    >
      <span
        style={{
          fontSize: 13,
          fontWeight: active ? '600' : '500',
          color: active ? colors.text.inverse : colors.text.secondary,
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </span>
      {typeof badgeCount === 'number' && badgeCount > 0 && (
        <span
          style={{
            ...typography.badge,
            fontSize: 10,
            paddingLeft: 6,
            paddingRight: 6,
            height: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.full,
            backgroundColor: active ? colors.brand[900] : colors.brand[50],
            color: active ? colors.text.inverse : colors.brand[900],
          }}
        >
          {badgeCount}
        </span>
      )}
    </button>
  );
};

// --- STORIES ---

export const ButtonVariants = {
  render: () => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        maxWidth: 380,
        padding: 20,
        backgroundColor: colors.surface.secondary,
        borderRadius: radius['2xl'],
      }}
    >
      <span style={typography.sectionHeader}>Primary & Secondary Actions</span>
      <AppButton label="Start Chat" variant="primary" fullWidth />
      <AppButton label="Open Mini App" variant="secondary" fullWidth />
      <AppButton label="Manage Permissions" variant="ghost" fullWidth />
      <AppButton label="Block Account" variant="danger" fullWidth />
      <AppButton label="Unavailable" variant="primary" disabled fullWidth />

      <span style={{ ...typography.sectionHeader, marginTop: 8 }}>
        Compact Row Buttons (Friend / Official Account Rows)
      </span>
      <div style={{ display: 'flex', flexDirection: 'row', gap: 10 }}>
        <AppButton label="Add" variant="primary" size="sm" />
        <AppButton label="Following" variant="secondary" size="sm" />
        <AppButton label="Share" variant="ghost" size="sm" />
      </div>
    </div>
  ),
};

export const FilterAndCategoryPills = {
  render: () => {
    const [selected, setSelected] = useState('All');
    const categories = [
      { label: 'All', count: 0 },
      { label: 'Unread', count: 4 },
      { label: 'Friends', count: 0 },
      { label: 'Groups', count: 2 },
      { label: 'Official Accounts', count: 1 },
    ];

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          maxWidth: 420,
          padding: 16,
          backgroundColor: colors.surface.primary,
          border: `1px solid ${colors.border.hairline}`,
          borderRadius: radius['2xl'],
        }}
      >
        <span style={typography.sectionHeader}>LINE-Style Chat Filter Bar</span>
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          {categories.map((cat) => (
            <ActionPill
              key={cat.label}
              label={cat.label}
              badgeCount={cat.count}
              active={selected === cat.label}
              onPress={() => setSelected(cat.label)}
            />
          ))}
        </div>
      </div>
    );
  },
};

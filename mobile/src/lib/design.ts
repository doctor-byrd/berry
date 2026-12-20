import type { Theme } from '@ant-design/react-native/lib/style';

export const platform_name = "Berry";

export const colors = {
  brand: {
    900: '#560591', // Deep Indigo — Pressed states, high-contrast headers
    700: '#7214B8', // Primary Brand — Primary CTAs, active tabs, sent bubbles
    500: '#9333EA', // Interactive Accent — Links, toggles, active indicators
    300: '#B86DF5', // Soft Highlight — Focus rings, subtle borders
    100: '#D49EFC', // Light Lavender — Soft badges, hover/selected tints
    50: '#F6EBFE',  // Ultra-Light Tint — Subtle banners, active pills
  },
  surface: {
    primary: '#FFFFFF',   // Main app canvas, cards, headers, bottom tab bar
    secondary: '#F5F6F8', // Grouped hub sections, search inputs, chat canvas
    tertiary: '#EBEDF0',  // Pressed neutral rows, skeleton loaders, tags
  },
  border: {
    hairline: '#E5E7EB',  // 1px list dividers, card borders, input outlines
    subtle: '#F3F4F6',    // Ultra-light inner dividers
  },
  text: {
    primary: '#111827',   // Screen titles, sender names, message body
    secondary: '#6B7280', // Message previews, timestamps, inactive tabs
    muted: '#9CA3AF',     // Placeholders, disabled labels, metadata
    inverse: '#FFFFFF',   // Text on brand-700/900 buttons and sent bubbles
  },
  status: {
    success: '#10B981',   // Online presence dots, completed states
    danger: '#EF4444',    // Unread count badges, destructive actions
    warning: '#F59E0B',   // Pending states, service alerts
  },
} as const;

export const spacing = {
  screenX: 16,      // Standard horizontal screen padding (px-4)
  sectionGap: 12,   // Vertical gap between grouped cards (gap-3)
  cardPadding: 16,  // Standard internal card padding (p-4)
  headerHeight: 56, // Top navigation bar height
  tabBarHeight: 60, // Bottom tab bar height (excluding safe area)
  rowHeight: {
    chat: 68,       // Standard LINE-style chat list row
    compact: 52,    // Settings / menu row
  },
} as const;

export const radius = {
  none: 0,
  sm: 6,
  md: 10,
  lg: 12,     // Buttons & inputs (rounded-xl)
  xl: 14,     // Mini App / Official Account squircle avatars
  '2xl': 16,  // Cards & section containers (rounded-2xl)
  bubble: 18, // Chat bubbles (use 4px on the tail corner)
  bubbleTail: 4,
  full: 9999, // User avatars, pills, search bars (rounded-full)
} as const;

export const typography = {
  screenTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
    color: colors.text.primary,
  },
  sectionHeader: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700' as const,
    color: colors.text.primary,
  },
  itemTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600' as const,
    color: colors.text.primary,
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '400' as const,
    color: colors.text.primary,
  },
  preview: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
    color: colors.text.secondary,
  },
  caption: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '500' as const,
    color: colors.text.muted,
  },
  badge: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700' as const,
    color: colors.text.inverse,
  },
  miniAppLabel: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '500' as const,
    color: colors.text.primary,
  },
} as const;

/**
 * Cross-platform elevation & shadow presets (iOS shadow* + Android elevation) whisper-quiet surface lift so cards and bubbles stay calm.
 */
export const elevation = {
  flat: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  ring: {
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  raised: {
    // Whisper-quiet lift for incoming chat bubbles & grouped cards
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  floating: {
    // Popovers, floating action triggers, sticky banners
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  modal: {
    // Bottom sheets, ActionSheets, and dialogs
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 8,
  },
} as const;

/**
 * Animation durations (ms) and easing curves for Reanimated / Animated / CSS.
 */
export const motion = {
  duration: {
    instant: 75,  // Micro-taps, icon toggles
    fast: 100,    // Button press feedback, hover states
    base: 200,    // Chat bubble entry, tab transitions, fades
    sheet: 280,   // Bottom sheets, ActionSheet, modal slides
  },
  easing: {
    // Standard browser/platform ease: cubic-bezier(0.25, 0.1, 0.25, 1)
    standard: [0.25, 0.1, 0.25, 1] as const,
    // Snappy deceleration for incoming messages & sheets
    decelerate: [0, 0, 0.2, 1] as const,
    // Quick exit for dismissed toasts/modals
    accelerate: [0.4, 0, 1, 1] as const,
  },
  css: {
    easeStandard: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
    easeDecelerate: 'cubic-bezier(0, 0, 0.2, 1)',
    easeAccelerate: 'cubic-bezier(0.4, 0, 1, 1)',
  },
} as const;

/**
 * Reusable NativeWind / Tailwind class strings mapped to our hex tokens.
 * Keeps Storybook web prototypes and Expo NativeWind components aligned.
 */
export const tw = {
  surface: {
    primary: 'bg-[#FFFFFF]',
    secondary: 'bg-[#F5F6F8]',
    tertiary: 'bg-[#EBEDF0]',
    brandTint: 'bg-[#F6EBFE]',
  },
  border: {
    hairline: 'border border-[#E5E7EB]',
    dividerBottom: 'border-b border-[#E5E7EB]',
    dividerTop: 'border-t border-[#E5E7EB]',
  },
  elevation: {
    flat: 'shadow-none',
    raised: 'shadow-xs',
    floating: 'shadow-md',
    modal: 'shadow-xl',
  },
  button: {
    primary: 'bg-[#7214B8] active:bg-[#560591] rounded-xl h-12 px-4 items-center justify-center',
    primaryText: 'text-[#FFFFFF] font-semibold text-[15px]',
    secondary: 'bg-[#F6EBFE] active:bg-[#D49EFC]/40 rounded-xl h-12 px-4 items-center justify-center',
    secondaryText: 'text-[#560591] font-semibold text-[15px]',
    ghost: 'bg-[#FFFFFF] border border-[#E5E7EB] active:bg-[#F5F6F8] rounded-xl h-11 px-4 items-center justify-center',
    ghostText: 'text-[#111827] font-semibold text-[15px]',
  },
  input: {
    searchPill: 'bg-[#F5F6F8] rounded-full h-9 px-3.5 flex-row items-center',
  },
} as const;

/**
 * Ant Design React Native Provider theme overrides mapped to design tokens.
 */
export const antTheme: Partial<Theme> = {
  // Brand Indigo Scale
  brand_primary: colors.brand[700],       // '#7214B8'
  brand_primary_tap: colors.brand[900],   // '#560591'

  // Status Colors
  brand_success: colors.status.success,   // '#10B981'
  brand_warning: colors.status.warning,   // '#F59E0B'
  brand_error: colors.status.danger,      // '#EF4444'

  // Neutral Surfaces & Borders
  fill_base: colors.surface.primary,      // '#FFFFFF'
  fill_body: colors.surface.secondary,    // '#F5F6F8'
  fill_tap: colors.surface.tertiary,      // '#EBEDF0'
  border_color_base: colors.border.hairline, // '#E5E7EB'

  // Typography
  color_text_base: colors.text.primary,         // '#111827'
  color_text_caption: colors.text.secondary,    // '#6B7280'
  color_text_placeholder: colors.text.muted,    // '#9CA3AF'
  color_text_base_inverse: colors.text.inverse, // '#FFFFFF'

  // Radii & Spacing
  radius_sm: radius.sm,          // 6
  radius_md: radius.lg,          // 12 (Buttons & Inputs)
  radius_lg: radius['2xl'],      // 16 (Cards & Containers)
  h_spacing_lg: spacing.screenX, // 16 (WingBlank lg)
};

export const design = {
  colors,
  spacing,
  radius,
  typography,
  elevation,
  motion,
  tw,
  platform_name,
} as const;

export type DesignTokens = typeof design;

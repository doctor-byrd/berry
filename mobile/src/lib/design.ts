export const platform_name = 'Berry';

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
    success: '#10B981',   // Online presence dots, verified badges, completed states
    danger: '#EF4444',    // Unread count badges, destructive actions, error states
    warning: '#F59E0B',   // Pending states, service alerts
  },
} as const;

export const spacing = {
  screenX: 16,      // Standard horizontal screen padding (px-screen-x / px-4)
  sectionGap: 12,   // Vertical gap between grouped cards (gap-section-gap / gap-3)
  cardPadding: 16,  // Standard internal card padding (p-card-p / p-4)
  headerHeight: 56, // Top navigation bar height (h-header)
  tabBarHeight: 60, // Bottom tab bar height excluding safe area (h-tab-bar)
  touchMin: 44,     // Minimum accessible tap target (min-h-touch min-w-touch)
  rowHeight: {
    chat: 68,       // Standard chat list row (h-row-chat)
    compact: 52,    // Settings / menu row (h-row-compact)
  },
} as const;

export const radius = {
  none: 0,
  xs: 4,      // Checkboxes, inline tags
  sm: 6,      // Compact badges, small thumbnails
  md: 10,     // Inputs, Search Bars, Snackbars
  lg: 12,     // Cards, Image Grids, Video Player, Box Buttons (rounded-xl)
  xl: 14,     // Mini App / Official Account squircle avatars (rounded-squircle)
  sheet: 14,  // Strict, non-modifiable Bottom Sheet top radius (rounded-t-sheet)
  '2xl': 16,  // Popups & large section containers (rounded-2xl)
  bubble: 18, // Chat bubbles (rounded-bubble)
  bubbleTail: 4,
  full: 9999, // User avatars, Capsule Buttons, Chips, Switches (rounded-full)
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
 * Cross-platform elevation & shadow presets (iOS shadow* + Android elevation)
 * Whisper-quiet surface lift so cards and bubbles stay calm.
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
    // Bottom sheets, Popups, and dialogs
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
    sheet: 280,   // Bottom sheets, modal slides
  },
  easing: {
    standard: [0.25, 0.1, 0.25, 1] as const,
    decelerate: [0, 0, 0.2, 1] as const,
    accelerate: [0.4, 0, 1, 1] as const,
  },
  css: {
    easeStandard: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
    easeDecelerate: 'cubic-bezier(0, 0, 0.2, 1)',
    easeAccelerate: 'cubic-bezier(0.4, 0, 1, 1)',
  },
} as const;

/**
 * Reusable NativeWind / Tailwind semantic class strings.
 * Keeps Storybook web prototypes and Expo NativeWind components aligned.
 */
export const tw = {
  surface: {
    primary: 'bg-surface-primary',
    secondary: 'bg-surface-secondary',
    tertiary: 'bg-surface-tertiary',
    brandTint: 'bg-brand-50',
  },
  border: {
    hairline: 'border border-border-hairline',
    dividerBottom: 'border-b border-border-hairline',
    dividerTop: 'border-t border-border-hairline',
  },
  elevation: {
    flat: 'shadow-none',
    raised: 'shadow-xs',
    floating: 'shadow-md',
    modal: 'shadow-xl',
  },
  button: {
    primary: 'bg-brand-700 active:bg-brand-900 rounded-xl h-12 px-4 items-center justify-center',
    primaryText: 'text-text-inverse font-semibold text-[15px]',
    secondary: 'bg-brand-50 active:bg-brand-100 rounded-xl h-12 px-4 items-center justify-center',
    secondaryText: 'text-brand-700 font-semibold text-[15px]',
    destructive: 'bg-status-danger active:opacity-90 rounded-xl h-12 px-4 items-center justify-center',
    destructiveText: 'text-text-inverse font-semibold text-[15px]',
    outline: 'bg-surface-primary border border-border-hairline active:bg-surface-tertiary rounded-xl h-11 px-4 items-center justify-center',
    outlineText: 'text-text-primary font-semibold text-[15px]',
  },
  input: {
    searchPill: 'bg-surface-secondary rounded-full h-9 px-3.5 flex-row items-center',
  },
} as const;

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

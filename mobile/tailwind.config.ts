import type { Config } from 'tailwindcss';
import { colors, spacing, radius, motion } from './src/lib/design';

const config: Config = {
  content: [
    './src/**/*.{js,jsx,ts,tsx}',
    './App.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brand: colors.brand,
        surface: colors.surface,
        border: colors.border,
        text: colors.text,
        status: colors.status,
      },
      spacing: {
        'screen-x': `${spacing.screenX}px`,
        'section-gap': `${spacing.sectionGap}px`,
        'card-p': `${spacing.cardPadding}px`,
        header: `${spacing.headerHeight}px`,
        'tab-bar': `${spacing.tabBarHeight}px`,
        touch: `${spacing.touchMin}px`,
        'row-chat': `${spacing.rowHeight.chat}px`,
        'row-compact': `${spacing.rowHeight.compact}px`,
      },
      borderRadius: {
        xs: `${radius.xs}px`,
        sm: `${radius.sm}px`,
        md: `${radius.md}px`,
        lg: `${radius.lg}px`,
        squircle: `${radius.xl}px`,
        sheet: `${radius.sheet}px`,
        bubble: `${radius.bubble}px`,
        'bubble-tail': `${radius.bubbleTail}px`,
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          '"Noto Sans SC"',
          'sans-serif',
        ],
      },
      transitionDuration: {
        instant: `${motion.duration.instant}ms`,
        fast: `${motion.duration.fast}ms`,
        base: `${motion.duration.base}ms`,
        sheet: `${motion.duration.sheet}ms`,
      },
      transitionTimingFunction: {
        standard: motion.css.easeStandard,
        decelerate: motion.css.easeDecelerate,
        accelerate: motion.css.easeAccelerate,
      },
    },
  },
  plugins: [],
};

export default config;

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  bg: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceSoft: '#F3ECE2',
  surfaceTint: '#FBF0EA',
  surfaceSage: '#EAF3F0',
  surfaceAmber: '#FDF4E6',
  surfaceDanger: '#FDECEC',
  border: '#EAE0D5',
  ink: '#261710',
  inkMuted: '#6E5B50',
  inkSubtle: '#9A887D',
  primary: '#B8532A',
  primaryDark: '#2C1A11',
  sage: '#2A6F5B',
  amber: '#C67A1E',
  danger: '#C0392B',
  white: '#FFFFFF',
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const Shadow = {
  card: {
    shadowColor: '#261710',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  floating: {
    shadowColor: '#261710',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 6,
  },
} as const;

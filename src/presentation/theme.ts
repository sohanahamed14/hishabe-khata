// LAYER 4: PRESENTATION — Polished Hishabee-inspired slate & golden-amber design system.

import { Platform } from 'react-native';

export const colors = {
  brandYellow: '#FACC15',
  brandYellowDark: '#EAB308',
  brandYellowDeep: '#CA8A04',
  brandYellowSoft: '#FEF9C3',
  ink: '#0F172A',
  inkSoft: '#1E293B',
  inkMuted: '#334155',
  bg: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFC',
  muted: '#64748B',
  subtle: '#94A3B8',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  blue: '#1D4ED8',
  blueSoft: '#DBEAFE',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  success: '#15803D',
  successSoft: '#DCFCE7',
  purple: '#7C3AED',
  purpleSoft: '#EDE9FE',
  teal: '#0F766E',
  tealSoft: '#CCFBF1',
  pink: '#BE185D',
  pinkSoft: '#FCE7F3',
  orange: '#C2410C',
  orangeSoft: '#FFEDD5',
} as const;

export const radius = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const shadows = {
  sm: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
    },
    android: { elevation: 1.5 },
    default: {},
  }),
  md: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
    },
    android: { elevation: 3 },
    default: {},
  }),
  lg: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.14,
      shadowRadius: 16,
    },
    android: { elevation: 6 },
    default: {},
  }),
} as const;

export const methodColors = {
  cash: { fg: '#15803D', bg: '#DCFCE7', label: 'CASH' },
  bkash: { fg: '#BE185D', bg: '#FCE7F3', label: 'bKash' },
  nagad: { fg: '#C2410C', bg: '#FFEDD5', label: 'Nagad' },
  card: { fg: '#1D4ED8', bg: '#DBEAFE', label: 'Card' },
} as const;

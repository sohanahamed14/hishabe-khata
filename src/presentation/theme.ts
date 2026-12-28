// LAYER 4: PRESENTATION — Hishabe Khata 2.0 Fintech Design System (Light + Dark Mode).

import React, { createContext, useContext, useMemo } from 'react';
import { Platform, StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

export type ThemeScheme = 'light' | 'dark';

export interface Palette {
  brandYellow: string;
  brandYellowDark: string;
  brandYellowDeep: string;
  brandYellowSoft: string;
  accent: string;
  accentSoft: string;
  accentFg: string;
  ink: string;
  inkSoft: string;
  inkMuted: string;
  bg: string;
  surface: string;
  surfaceAlt: string;
  muted: string;
  subtle: string;
  border: string;
  borderStrong: string;
  heroBg: string;
  heroSurface: string;
  heroBorder: string;
  heroText: string;
  heroSub: string;
  heroGold: string;
  headerBg: string;
  headerText: string;
  headerSub: string;
  chipActiveBg: string;
  chipActiveFg: string;
  segmentTrack: string;
  blue: string;
  blueSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  success: string;
  successSoft: string;
  purple: string;
  purpleSoft: string;
  teal: string;
  tealSoft: string;
  pink: string;
  pinkSoft: string;
  orange: string;
  orangeSoft: string;
}

export const lightColors: Palette = {
  brandYellow: '#F59E0B',
  brandYellowDark: '#D97706',
  brandYellowDeep: '#B45309',
  brandYellowSoft: '#FEF3C7',
  accent: '#059669',
  accentSoft: '#D1FAE5',
  accentFg: '#FFFFFF',
  ink: '#0B1220',
  inkSoft: '#162032',
  inkMuted: '#334155',
  bg: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFC',
  muted: '#64748B',
  subtle: '#94A3B8',
  border: '#E5EAF1',
  borderStrong: '#CBD5E1',
  heroBg: '#0B1220',
  heroSurface: '#152036',
  heroBorder: '#24324B',
  heroText: '#F8FAFC',
  heroSub: '#94A3B8',
  heroGold: '#FACC15',
  headerBg: '#0B1220',
  headerText: '#F8FAFC',
  headerSub: '#94A3B8',
  chipActiveBg: '#0B1220',
  chipActiveFg: '#FACC15',
  segmentTrack: '#E2E8F0',
  blue: '#2563EB',
  blueSoft: '#DBEAFE',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  success: '#059669',
  successSoft: '#DCFCE7',
  purple: '#7C3AED',
  purpleSoft: '#EDE9FE',
  teal: '#0D9488',
  tealSoft: '#CCFBF1',
  pink: '#DB2777',
  pinkSoft: '#FCE7F3',
  orange: '#EA580C',
  orangeSoft: '#FFEDD5',
};

export const darkColors: Palette = {
  brandYellow: '#FACC15',
  brandYellowDark: '#EAB308',
  brandYellowDeep: '#FDE047',
  brandYellowSoft: '#3B2F0B',
  accent: '#10B981',
  accentSoft: '#064E3B',
  accentFg: '#052E16',
  ink: '#F8FAFC',
  inkSoft: '#E2E8F0',
  inkMuted: '#CBD5E1',
  bg: '#090E17',
  surface: '#111827',
  surfaceAlt: '#192338',
  muted: '#94A3B8',
  subtle: '#64748B',
  border: '#1F2937',
  borderStrong: '#334155',
  heroBg: '#111B2E',
  heroSurface: '#1B2842',
  heroBorder: '#2C3D5E',
  heroText: '#F8FAFC',
  heroSub: '#94A3B8',
  heroGold: '#FACC15',
  headerBg: '#090E17',
  headerText: '#F8FAFC',
  headerSub: '#94A3B8',
  chipActiveBg: '#FACC15',
  chipActiveFg: '#0B1220',
  segmentTrack: '#1E293B',
  blue: '#60A5FA',
  blueSoft: '#172554',
  danger: '#F87171',
  dangerSoft: '#450A0A',
  warning: '#FBBF24',
  warningSoft: '#451A03',
  success: '#34D399',
  successSoft: '#064E3B',
  purple: '#A78BFA',
  purpleSoft: '#2E1065',
  teal: '#2DD4BF',
  tealSoft: '#134E4A',
  pink: '#F472B6',
  pinkSoft: '#500724',
  orange: '#FB923C',
  orangeSoft: '#431407',
};

// Default export preserved for backward compatibility.
export const colors = lightColors;

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999,
} as const;

export const tabularNums = { fontVariant: ['tabular-nums'] as ('tabular-nums')[] };

export const shadows = {
  sm: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 3,
    },
    android: { elevation: 1.5 },
    default: {},
  }),
  md: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 10,
    },
    android: { elevation: 3 },
    default: {},
  }),
  lg: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.18,
      shadowRadius: 18,
    },
    android: { elevation: 7 },
    default: {},
  }),
} as const;

export function getMethodColors(c: Palette) {
  return {
    cash: { fg: c.success, bg: c.successSoft, label: 'CASH' },
    bkash: { fg: c.pink, bg: c.pinkSoft, label: 'bKash' },
    nagad: { fg: c.orange, bg: c.orangeSoft, label: 'Nagad' },
    card: { fg: c.blue, bg: c.blueSoft, label: 'Card' },
  } as const;
}

export const methodColors = getMethodColors(lightColors);

interface ThemeContextValue {
  scheme: ThemeScheme;
  isDark: boolean;
  colors: Palette;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  scheme: 'light',
  isDark: false,
  colors: lightColors,
  toggleTheme: () => {},
});

export function ThemeProvider({
  scheme,
  toggleTheme,
  children,
}: {
  scheme: ThemeScheme;
  toggleTheme: () => void;
  children: React.ReactNode;
}) {
  const value = useMemo<ThemeContextValue>(
    () => ({
      scheme,
      isDark: scheme === 'dark',
      colors: scheme === 'dark' ? darkColors : lightColors,
      toggleTheme,
    }),
    [scheme, toggleTheme]
  );
  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

type NamedStyleMap = Record<string, ViewStyle | TextStyle | ImageStyle>;

export function useThemedStyles<T extends NamedStyleMap>(
  factory: (c: Palette, isDark: boolean) => T
): T {
  const { colors: palette, isDark } = useTheme();
  return useMemo(() => StyleSheet.create(factory(palette, isDark)) as T, [palette, isDark, factory]);
}

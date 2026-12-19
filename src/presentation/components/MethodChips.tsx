import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { PaymentMethod } from '../../domain/types';
import { getMethodColors, radius, useTheme, useThemedStyles, type Palette } from '../theme';

const METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'card'];

interface Props {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  exclude?: PaymentMethod;
}

const createStyles = (c: Palette) => ({
  row: { flexDirection: 'row' as const, gap: 6 },
  chip: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.surfaceAlt,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 5,
  },
  chipActive: {
    backgroundColor: c.chipActiveBg,
    borderColor: c.chipActiveBg,
  },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  text: { fontSize: 11, fontWeight: '800' as const, color: c.inkMuted },
  textActive: { color: c.chipActiveFg, fontWeight: '900' as const },
});

export function MethodChips({ value, onChange, exclude }: Props) {
  const { colors: c } = useTheme();
  const styles = useThemedStyles(createStyles);
  const mcMap = getMethodColors(c);
  const items = exclude ? METHODS.filter((m) => m !== exclude) : METHODS;

  return (
    <View style={styles.row}>
      {items.map((m) => {
        const active = value === m;
        const mc = mcMap[m];
        return (
          <Pressable
            key={m}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onChange(m)}
          >
            <View style={[styles.dot, { backgroundColor: active ? c.chipActiveFg : mc.fg }]} />
            <Text style={[styles.text, active && styles.textActive]} numberOfLines={1}>
              {mc.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

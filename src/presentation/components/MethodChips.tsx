import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PaymentMethod } from '../../domain/types';
import { colors, methodColors, radius } from '../theme';

const METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'card'];

interface Props {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
}

export function MethodChips({ value, onChange }: Props) {
  return (
    <View style={styles.row}>
      {METHODS.map((m) => {
        const active = value === m;
        const mc = methodColors[m];
        return (
          <Pressable
            key={m}
            style={[
              styles.chip,
              active ? { backgroundColor: colors.ink, borderColor: colors.ink } : { backgroundColor: colors.surfaceAlt },
            ]}
            onPress={() => onChange(m)}
          >
            <View style={[styles.dot, { backgroundColor: active ? colors.brandYellow : mc.fg }]} />
            <Text style={[styles.text, active && styles.textActive]} numberOfLines={1}>
              {mc.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  chip: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  text: { fontSize: 11, fontWeight: '800', color: colors.inkMuted },
  textActive: { color: colors.brandYellow, fontWeight: '900' },
});

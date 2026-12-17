import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PaymentMethod } from '../../domain/types';
import { colors } from '../theme';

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
        return (
          <Pressable
            key={m}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onChange(m)}
          >
            <Text style={[styles.text, active && styles.textActive]}>{m.toUpperCase()}</Text>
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
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: 'center',
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  text: { fontSize: 11, fontWeight: '700', color: colors.ink },
  textActive: { color: colors.brandYellow, fontWeight: '900' },
});

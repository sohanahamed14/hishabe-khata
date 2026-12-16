import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { CashAdjustmentInput } from '../../application/useCases';
import { buildCashBook, formatDate, formatTaka } from '../../domain/calculations';
import type { DashboardSummary, KhataSnapshot } from '../../domain/types';
import { colors } from '../theme';

interface Props {
  snapshot: KhataSnapshot;
  summary: DashboardSummary;
  onSetOpeningCash: (amount: number) => Promise<boolean>;
  onAddAdjustment: (input: CashAdjustmentInput) => Promise<boolean>;
}

export function CashBoxScreen({ snapshot, summary, onSetOpeningCash, onAddAdjustment }: Props) {
  const [openingInput, setOpeningInput] = useState(String(snapshot.openingCash));
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [countedCash, setCountedCash] = useState('');

  const entries = buildCashBook(snapshot).slice(0, 20);
  const parsedCounted = countedCash.trim() === '' ? null : Number(countedCash);
  const diff =
    parsedCounted !== null && Number.isFinite(parsedCounted)
      ? parsedCounted - summary.drawerCash
      : null;

  const handleAdjustment = async () => {
    const ok = await onAddAdjustment({
      direction,
      amount: Number(amount) || 0,
      note,
    });
    if (ok) {
      setAmount('');
      setNote('');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Expected Drawer Cash</Text>
        <Text style={styles.heroValue}>{formatTaka(summary.drawerCash)}</Text>
        <Text style={styles.heroSub}>
          Opening {formatTaka(snapshot.openingCash)} • All-time In {formatTaka(summary.cashIn)} • Out{' '}
          {formatTaka(summary.cashOut)}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Opening Cash Float</Text>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Opening Cash (৳)"
            keyboardType="numeric"
            value={openingInput}
            onChangeText={setOpeningInput}
          />
          <Pressable
            style={styles.darkBtn}
            onPress={() => void onSetOpeningCash(Number(openingInput) || 0)}
          >
            <Text style={styles.darkBtnText}>Save</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Add Cash In / Cash Out</Text>
        <View style={styles.segment}>
          <Pressable
            style={[styles.segBtn, direction === 'in' && styles.segIn]}
            onPress={() => setDirection('in')}
          >
            <Text style={[styles.segText, direction === 'in' && styles.segTextActive]}>+ Cash In</Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, direction === 'out' && styles.segOut]}
            onPress={() => setDirection('out')}
          >
            <Text style={[styles.segText, direction === 'out' && styles.segTextActive]}>− Cash Out</Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Amount (৳)"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Note (e.g. Owner Draw)"
            value={note}
            onChangeText={setNote}
          />
        </View>
        <Pressable style={styles.btn} onPress={() => void handleAdjustment()}>
          <Text style={styles.btnText}>Record Entry</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Reconcile Physical Drawer</Text>
        <TextInput
          style={styles.input}
          placeholder="Counted cash in drawer (৳)"
          keyboardType="numeric"
          value={countedCash}
          onChangeText={setCountedCash}
        />
        {diff !== null && (
          <View
            style={[
              styles.diffBadge,
              diff === 0 ? styles.diffOk : diff > 0 ? styles.diffPlus : styles.diffShort,
            ]}
          >
            <Text
              style={[
                styles.diffText,
                diff === 0 ? styles.diffTextOk : diff > 0 ? styles.diffTextPlus : styles.diffTextShort,
              ]}
            >
              {diff === 0
                ? 'Exact Match ✓'
                : diff > 0
                  ? `Surplus +${formatTaka(diff)}`
                  : `Shortage ${formatTaka(diff)}`}
            </Text>
          </View>
        )}
      </View>

      <Text style={styles.sectionTitle}>Cash Box Ledger ({entries.length})</Text>
      {entries.map((e) => (
        <View key={e.id} style={styles.entryRow}>
          <View style={styles.flex}>
            <Text style={styles.entryTitle} numberOfLines={1}>
              {e.label}
            </Text>
            <Text style={styles.entryDate}>{formatDate(e.createdAt)}</Text>
          </View>
          <Text style={[styles.entryAmt, { color: e.direction === 'in' ? colors.success : colors.danger }]}>
            {e.direction === 'in' ? '+' : '-'}
            {formatTaka(e.amount)}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  hero: { backgroundColor: colors.ink, padding: 16, borderRadius: 14, gap: 4 },
  heroLabel: { color: '#D1D5DB', fontSize: 12, fontWeight: '700' },
  heroValue: { color: colors.brandYellow, fontSize: 26, fontWeight: '900' },
  heroSub: { color: '#9CA3AF', fontSize: 11 },
  card: { backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.bg },
  darkBtn: { backgroundColor: colors.ink, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 8 },
  darkBtnText: { color: colors.brandYellow, fontWeight: '800', fontSize: 13 },
  segment: { flexDirection: 'row', gap: 8 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  segIn: { backgroundColor: colors.successSoft, borderColor: colors.success },
  segOut: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
  segText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  segTextActive: { color: colors.ink, fontWeight: '900' },
  btn: { backgroundColor: colors.brandYellow, paddingVertical: 11, borderRadius: 8, alignItems: 'center' },
  btnText: { color: colors.ink, fontWeight: '900' },
  diffBadge: { padding: 10, borderRadius: 8, alignItems: 'center' },
  diffOk: { backgroundColor: colors.successSoft },
  diffPlus: { backgroundColor: colors.blueSoft },
  diffShort: { backgroundColor: colors.dangerSoft },
  diffText: { fontWeight: '900', fontSize: 13 },
  diffTextOk: { color: colors.success },
  diffTextPlus: { color: colors.blue },
  diffTextShort: { color: colors.danger },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  entryRow: { backgroundColor: colors.surface, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 8 },
  entryTitle: { fontSize: 13, fontWeight: '700', color: colors.ink },
  entryDate: { fontSize: 11, color: colors.muted },
  entryAmt: { fontSize: 14, fontWeight: '900' },
});

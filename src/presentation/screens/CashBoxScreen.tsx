import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { CashAdjustmentInput } from '../../application/useCases';
import { buildCashBook, formatDate, formatTaka } from '../../domain/calculations';
import type { DashboardSummary, KhataSnapshot, PaymentMethod } from '../../domain/types';
import { MethodChips } from '../components/MethodChips';
import { parseNumberInput } from '../contactActions';
import { colors } from '../theme';

type WalletFilter = 'all' | PaymentMethod;
const FILTERS: { key: WalletFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'cash', label: 'Cash' },
  { key: 'bkash', label: 'bKash' },
  { key: 'nagad', label: 'Nagad' },
  { key: 'card', label: 'Card' },
];

interface Props {
  snapshot: KhataSnapshot;
  summary: DashboardSummary;
  busy?: boolean;
  onSetOpeningCash: (amount: number) => Promise<boolean>;
  onAddAdjustment: (input: CashAdjustmentInput) => Promise<boolean>;
  onError: (msg: string) => void;
}

export function CashBoxScreen({
  snapshot,
  summary,
  busy = false,
  onSetOpeningCash,
  onAddAdjustment,
  onError,
}: Props) {
  const [openingInput, setOpeningInput] = useState(String(snapshot.openingCash));
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [adjMethod, setAdjMethod] = useState<PaymentMethod>('cash');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [countedCash, setCountedCash] = useState('');
  const [walletFilter, setWalletFilter] = useState<WalletFilter>('all');

  useEffect(() => {
    setOpeningInput(String(snapshot.openingCash));
  }, [snapshot.openingCash]);

  const { allEntries, cashIn, cashOut } = useMemo(() => {
    const list = buildCashBook(snapshot);
    let inSum = 0;
    let outSum = 0;
    for (const e of list) {
      if (e.paymentMethod !== 'cash') continue;
      if (e.direction === 'in') inSum += e.amount;
      else outSum += e.amount;
    }
    return { allEntries: list, cashIn: inSum, cashOut: outSum };
  }, [snapshot]);

  const filteredEntries = useMemo(
    () =>
      walletFilter === 'all'
        ? allEntries
        : allEntries.filter((e) => e.paymentMethod === walletFilter),
    [allEntries, walletFilter]
  );

  const entries = filteredEntries.slice(0, 25);
  const parsedCounted = countedCash.trim() === '' ? null : parseNumberInput(countedCash);
  const diff =
    parsedCounted !== null && Number.isFinite(parsedCounted)
      ? parsedCounted - summary.drawerCash
      : null;

  const handleSaveOpening = async () => {
    const val = parseNumberInput(openingInput);
    if (!Number.isFinite(val) || val < 0) {
      onError('Enter a valid non-negative opening cash amount.');
      return;
    }
    await onSetOpeningCash(val);
  };

  const handleAdjustment = async () => {
    const val = parseNumberInput(amount);
    if (!Number.isFinite(val) || val <= 0) {
      onError('Enter a valid positive amount.');
      return;
    }
    const ok = await onAddAdjustment({
      direction,
      amount: val,
      paymentMethod: adjMethod,
      note,
    });
    if (ok) {
      setAmount('');
      setNote('');
    }
  };

  const w = summary.walletBalances;

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Physical Cash Drawer (Cash Only)</Text>
        <Text style={styles.heroValue}>{formatTaka(summary.drawerCash)}</Text>
        <Text style={styles.heroSub}>
          Opening {formatTaka(snapshot.openingCash)} • Cash In {formatTaka(cashIn)} • Cash Out{' '}
          {formatTaka(cashOut)}
        </Text>
      </View>

      <View style={styles.walletGrid}>
        <WalletTile label="bKash" value={formatTaka(w.bkash)} accent={colors.danger} />
        <WalletTile label="Nagad" value={formatTaka(w.nagad)} accent={colors.warning} />
        <WalletTile label="Card / Bank" value={formatTaka(w.card)} accent={colors.blue} />
        <WalletTile label="All Wallets" value={formatTaka(summary.totalLiquidBalance)} accent={colors.success} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Opening Cash Float</Text>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Opening Cash (৳)"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={openingInput}
            onChangeText={setOpeningInput}
          />
          <Pressable
            style={[styles.darkBtn, busy && styles.disabled]}
            disabled={busy}
            onPress={() => void handleSaveOpening()}
          >
            <Text style={styles.darkBtnText}>Save</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Add Cash / Wallet Entry</Text>
        <View style={styles.segment}>
          <Pressable
            style={[styles.segBtn, direction === 'in' && styles.segIn]}
            onPress={() => setDirection('in')}
          >
            <Text style={[styles.segText, direction === 'in' && styles.segTextActive]}>+ Money In</Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, direction === 'out' && styles.segOut]}
            onPress={() => setDirection('out')}
          >
            <Text style={[styles.segText, direction === 'out' && styles.segTextActive]}>− Money Out</Text>
          </Pressable>
        </View>
        <MethodChips value={adjMethod} onChange={setAdjMethod} />
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Amount (৳)"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Note (e.g. Owner Draw)"
            placeholderTextColor={colors.muted}
            value={note}
            onChangeText={setNote}
          />
        </View>
        <Pressable
          style={[styles.btn, busy && styles.disabled]}
          disabled={busy}
          onPress={() => void handleAdjustment()}
        >
          <Text style={styles.btnText}>{busy ? 'Saving…' : 'Record Entry'}</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Reconcile Physical Cash Drawer</Text>
        <TextInput
          style={styles.input}
          placeholder="Counted cash notes in drawer (৳)"
          placeholderTextColor={colors.muted}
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
                ? 'Exact Cash Match ✓'
                : diff > 0
                  ? `Cash Surplus +${formatTaka(diff)}`
                  : `Cash Shortage ${formatTaka(diff)}`}
            </Text>
          </View>
        )}
      </View>

      <Text style={styles.sectionTitle}>
        Wallet Ledger ({filteredEntries.length > 25 ? `Latest 25 of ${filteredEntries.length}` : filteredEntries.length})
      </Text>
      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <Pressable
            key={f.key}
            style={[styles.filterChip, walletFilter === f.key && styles.filterChipActive]}
            onPress={() => setWalletFilter(f.key)}
          >
            <Text style={[styles.filterText, walletFilter === f.key && styles.filterTextActive]}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {entries.length === 0 && (
        <View style={styles.entryRow}>
          <Text style={styles.entryDate}>No entries for this wallet yet.</Text>
        </View>
      )}
      {entries.map((e) => (
        <View key={e.id} style={styles.entryRow}>
          <View style={styles.flex}>
            <Text style={styles.entryTitle} numberOfLines={1}>
              {e.label}
            </Text>
            <Text style={styles.entryDate}>
              {formatDate(e.createdAt)} • {e.paymentMethod.toUpperCase()}
            </Text>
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

function WalletTile({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <View style={styles.walletTile}>
      <Text style={styles.walletLabel}>{label}</Text>
      <Text style={[styles.walletVal, { color: accent }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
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
  walletGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  walletTile: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  walletLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  walletVal: { fontSize: 16, fontWeight: '900' },
  card: { backgroundColor: colors.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.bg,
    color: colors.ink,
  },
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
  filterRow: { flexDirection: 'row', gap: 6 },
  filterChip: { flex: 1, paddingVertical: 7, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  filterChipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  filterText: { fontSize: 11, fontWeight: '700', color: colors.muted },
  filterTextActive: { color: colors.brandYellow, fontWeight: '900' },
  entryRow: { backgroundColor: colors.surface, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 8 },
  entryTitle: { fontSize: 13, fontWeight: '700', color: colors.ink },
  entryDate: { fontSize: 11, color: colors.muted },
  entryAmt: { fontSize: 14, fontWeight: '900' },
  disabled: { opacity: 0.45 },
});

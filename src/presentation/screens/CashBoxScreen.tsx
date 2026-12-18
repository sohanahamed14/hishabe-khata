import React, { memo, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { CashAdjustmentInput, TransferWalletInput } from '../../application/useCases';
import { buildCashBook, formatDate, formatTaka, roundMoney } from '../../domain/calculations';
import type {
  CashEntry,
  DashboardSummary,
  KhataSnapshot,
  PaymentMethod,
  StaffRole,
} from '../../domain/types';
import { MethodChips } from '../components/MethodChips';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  HeroCard,
  Input,
  LoadMoreButton,
  SectionHeader,
  SegmentedControl,
} from '../components/ui';
import { parseNumberInput } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { colors, methodColors, radius } from '../theme';

type WalletFilter = 'all' | PaymentMethod;
const PAGE_SIZE = 25;

const FILTERS: { key: WalletFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'cash', label: 'Cash' },
  { key: 'bkash', label: 'bKash' },
  { key: 'nagad', label: 'Nagad' },
  { key: 'card', label: 'Card' },
];

interface Props {
  lang: Lang;
  snapshot: KhataSnapshot;
  summary: DashboardSummary;
  activeRole?: StaffRole;
  busy?: boolean;
  onSetOpeningCash: (amount: number) => Promise<boolean>;
  onAddAdjustment: (input: CashAdjustmentInput) => Promise<boolean>;
  onTransferWallet: (input: TransferWalletInput) => Promise<boolean>;
  onError: (msg: string) => void;
}

const LedgerRow = memo(function LedgerRow({ entry }: { entry: CashEntry }) {
  const mc = methodColors[entry.paymentMethod];
  return (
    <View style={styles.entryRow}>
      <View style={[styles.walletDot, { backgroundColor: mc.fg }]} />
      <View style={styles.flex}>
        <Text style={styles.entryTitle} numberOfLines={1}>
          {entry.label}
        </Text>
        <Text style={styles.entryDate}>
          {formatDate(entry.createdAt)} • {mc.label}
        </Text>
      </View>
      <Text
        style={[
          styles.entryAmt,
          { color: entry.direction === 'in' ? colors.success : colors.danger },
        ]}
      >
        {entry.direction === 'in' ? '+' : '-'}
        {formatTaka(entry.amount)}
      </Text>
    </View>
  );
});

export function CashBoxScreen({
  lang,
  snapshot,
  summary,
  activeRole = 'owner',
  busy = false,
  onSetOpeningCash,
  onAddAdjustment,
  onTransferWallet,
  onError,
}: Props) {
  const t = copy[lang];
  const isSalesOnly = activeRole === 'sales';
  const [openingInput, setOpeningInput] = useState(String(snapshot.openingCash));
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [adjMethod, setAdjMethod] = useState<PaymentMethod>('cash');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [fromMethod, setFromMethod] = useState<PaymentMethod>('cash');
  const [toMethod, setToMethod] = useState<PaymentMethod>('bkash');
  const [transferAmt, setTransferAmt] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [countedCash, setCountedCash] = useState('');
  const [walletFilter, setWalletFilter] = useState<WalletFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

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
    return { allEntries: list, cashIn: roundMoney(inSum), cashOut: roundMoney(outSum) };
  }, [snapshot]);

  const effectiveWalletFilter: WalletFilter = isSalesOnly ? 'cash' : walletFilter;
  const filteredEntries = useMemo(
    () =>
      effectiveWalletFilter === 'all'
        ? allEntries
        : allEntries.filter((e) => e.paymentMethod === effectiveWalletFilter),
    [allEntries, effectiveWalletFilter]
  );

  const shownEntries = filteredEntries.slice(0, visibleCount);
  const parsedCounted = countedCash.trim() === '' ? null : parseNumberInput(countedCash);
  const diff =
    parsedCounted !== null && Number.isFinite(parsedCounted)
      ? roundMoney(parsedCounted - summary.drawerCash)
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
      paymentMethod: isSalesOnly ? 'cash' : adjMethod,
      note,
    });
    if (ok) {
      setAmount('');
      setNote('');
    }
  };

  const handleTransfer = async () => {
    if (fromMethod === toMethod) {
      onError('Select two different wallets to transfer.');
      return;
    }
    const val = parseNumberInput(transferAmt);
    if (!Number.isFinite(val) || val <= 0) {
      onError('Enter a valid positive transfer amount.');
      return;
    }
    const ok = await onTransferWallet({
      fromMethod,
      toMethod,
      amount: val,
      note: transferNote,
    });
    if (ok) {
      setTransferAmt('');
      setTransferNote('');
    }
  };

  const swapWallets = () => {
    setFromMethod(toMethod);
    setToMethod(fromMethod);
  };

  const w = summary.walletBalances;

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <HeroCard
        label={t.cashDrawer}
        value={formatTaka(summary.drawerCash)}
        sub={`Opening ${formatTaka(snapshot.openingCash)} • In ${formatTaka(cashIn)} • Out ${formatTaka(cashOut)}`}
        right={
          !isSalesOnly ? (
            <View style={styles.totalPill}>
              <Text style={styles.totalPillLabel}>{t.allWallets}</Text>
              <Text style={styles.totalPillVal}>{formatTaka(summary.totalLiquidBalance)}</Text>
            </View>
          ) : undefined
        }
      />

      {!isSalesOnly && (
        <>
          <View style={styles.walletGrid}>
            <WalletTile label="bKash" value={formatTaka(w.bkash)} color={methodColors.bkash.fg} bg={methodColors.bkash.bg} />
            <WalletTile label="Nagad" value={formatTaka(w.nagad)} color={methodColors.nagad.fg} bg={methodColors.nagad.bg} />
            <WalletTile label="Card / Bank" value={formatTaka(w.card)} color={methodColors.card.fg} bg={methodColors.card.bg} />
            <WalletTile label="Cash Drawer" value={formatTaka(w.cash)} color={methodColors.cash.fg} bg={methodColors.cash.bg} />
          </View>

          <Card>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{t.transferWallet}</Text>
              <Button label="⇄ Swap" tone="soft" compact onPress={swapWallets} />
            </View>
            <Text style={styles.subLabel}>From Wallet</Text>
            <MethodChips value={fromMethod} onChange={setFromMethod} />
            <Text style={styles.subLabel}>To Wallet</Text>
            <MethodChips value={toMethod} onChange={setToMethod} />
            <View style={styles.row}>
              <Input
                style={styles.flex}
                placeholder="Amount (৳)"
                keyboardType="numeric"
                value={transferAmt}
                onChangeText={setTransferAmt}
              />
              <Input
                style={styles.flex}
                placeholder="Note (opt)"
                value={transferNote}
                onChangeText={setTransferNote}
              />
            </View>
            <Button
              label={
                busy
                  ? t.loading
                  : `Transfer ${methodColors[fromMethod].label} → ${methodColors[toMethod].label}`
              }
              tone="dark"
              disabled={busy || fromMethod === toMethod}
              onPress={() => void handleTransfer()}
            />
          </Card>

          <Card>
            <Text style={styles.cardTitle}>Opening Cash Float</Text>
            <View style={styles.row}>
              <Input
                style={styles.flex}
                placeholder="Opening Cash (৳)"
                keyboardType="numeric"
                value={openingInput}
                onChangeText={setOpeningInput}
              />
              <Button
                label={t.save}
                tone="dark"
                compact
                disabled={busy}
                onPress={() => void handleSaveOpening()}
                style={styles.inlineBtn}
              />
            </View>
          </Card>
        </>
      )}

      <Card>
        <Text style={styles.cardTitle}>
          {isSalesOnly ? 'Add Cash Drawer Entry' : 'Add Cash / Wallet Entry'}
        </Text>
        <SegmentedControl
          value={direction}
          onChange={setDirection}
          options={[
            { key: 'in', label: '+ Money In' },
            { key: 'out', label: '− Money Out' },
          ]}
        />
        {!isSalesOnly && <MethodChips value={adjMethod} onChange={setAdjMethod} />}
        <View style={styles.row}>
          <Input
            style={styles.flex}
            placeholder="Amount (৳)"
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
          <Input
            style={styles.flex}
            placeholder="Note (e.g. Owner Draw)"
            value={note}
            onChangeText={setNote}
          />
        </View>
        <Button
          label={busy ? t.loading : 'Record Entry'}
          disabled={busy}
          onPress={() => void handleAdjustment()}
        />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Reconcile Physical Cash Drawer</Text>
        <Input
          placeholder="Counted cash notes in drawer (৳)"
          keyboardType="numeric"
          value={countedCash}
          onChangeText={setCountedCash}
        />
        {diff !== null && (
          <Badge
            label={
              diff === 0
                ? 'Exact Cash Match ✓'
                : diff > 0
                  ? `Cash Surplus +${formatTaka(diff)}`
                  : `Cash Shortage ${formatTaka(diff)}`
            }
            tone={diff === 0 ? 'success' : diff > 0 ? 'info' : 'danger'}
          />
        )}
      </Card>

      <SectionHeader
        title={isSalesOnly ? 'Cash Drawer Ledger' : 'Wallet Ledger'}
        count={filteredEntries.length}
      />
      {!isSalesOnly && (
        <SegmentedControl
          value={walletFilter}
          onChange={(next) => {
            setWalletFilter(next);
            setVisibleCount(PAGE_SIZE);
          }}
          options={FILTERS}
        />
      )}

      {filteredEntries.length === 0 ? (
        <EmptyState icon="💰" title="No entries for this wallet yet" />
      ) : (
        shownEntries.map((e) => <LedgerRow key={e.id} entry={e} />)
      )}

      <LoadMoreButton
        shown={shownEntries.length}
        total={filteredEntries.length}
        onPress={() => setVisibleCount((c) => c + PAGE_SIZE)}
      />
    </ScrollView>
  );
}

function WalletTile({
  label,
  value,
  color,
  bg,
}: {
  label: string;
  value: string;
  color: string;
  bg: string;
}) {
  return (
    <View style={[styles.walletTile, { backgroundColor: bg }]}>
      <Text style={[styles.walletLabel, { color }]}>{label}</Text>
      <Text style={[styles.walletVal, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10, paddingBottom: 24 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalPill: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
    alignItems: 'flex-end',
  },
  totalPillLabel: { color: '#CBD5E1', fontSize: 10, fontWeight: '700' },
  totalPillVal: { color: '#FFFFFF', fontSize: 13, fontWeight: '900', marginTop: 1 },
  walletGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  walletTile: {
    flexBasis: '48%',
    flexGrow: 1,
    padding: 12,
    borderRadius: radius.md,
    gap: 2,
  },
  walletLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.2 },
  walletVal: { fontSize: 17, fontWeight: '900' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  subLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  inlineBtn: { minWidth: 78, paddingVertical: 10 },
  entryRow: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  walletDot: { width: 8, height: 8, borderRadius: 4 },
  entryTitle: { fontSize: 13, fontWeight: '700', color: colors.ink },
  entryDate: { fontSize: 11, color: colors.muted, marginTop: 1 },
  entryAmt: { fontSize: 14, fontWeight: '900' },
});

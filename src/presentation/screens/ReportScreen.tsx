import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  buildCashBook,
  buildReportText,
  buildSalesCsv,
  buildStockCsv,
  computeDashboardSummary,
  formatDate,
  formatTaka,
  inPeriod,
  topProducts,
} from '../../domain/calculations';
import type { KhataSnapshot, Period } from '../../domain/types';
import { shareText } from '../contactActions';
import { colors } from '../theme';

interface Props {
  snapshot: KhataSnapshot;
  onError: (msg: string) => void;
}

const PERIODS: { key: Period; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: '7 Days' },
  { key: 'month', label: '30 Days' },
  { key: 'all', label: 'All Time' },
];

export function ReportScreen({ snapshot, onError }: Props) {
  const [period, setPeriod] = useState<Period>('today');

  const { summary, top, cashBook } = useMemo(
    () => ({
      summary: computeDashboardSummary(snapshot, period),
      top: topProducts(snapshot, period),
      cashBook: buildCashBook(snapshot)
        .filter((entry) => inPeriod(entry.createdAt, period))
        .slice(0, 15),
    }),
    [snapshot, period]
  );
  const maxVal = Math.max(summary.totalSales, summary.totalPurchases, summary.totalExpenses, 1);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.segment}>
        {PERIODS.map((p) => (
          <Pressable
            key={p.key}
            style={[styles.segBtn, period === p.key && styles.segBtnActive]}
            onPress={() => setPeriod(p.key)}
          >
            <Text style={[styles.segText, period === p.key && styles.segTextActive]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.profitCard}>
        <Text style={styles.profitLabel}>Net Profit (Gross Profit − Expenses)</Text>
        <Text style={styles.profitValue}>{formatTaka(summary.netProfit)}</Text>
        <Text style={styles.profitSub}>
          Gross {formatTaka(summary.grossProfit)} • {summary.salesCount} sale(s)
        </Text>
      </View>

      <Pressable
        style={styles.shareBtn}
        onPress={() => void shareText(buildReportText(snapshot, period), onError)}
      >
        <Text style={styles.shareText}>Share Business Statement</Text>
      </Pressable>

      <View style={styles.csvRow}>
        <Pressable
          style={styles.csvBtn}
          onPress={() => void shareText(buildSalesCsv(snapshot), onError, 'sales.csv')}
        >
          <Text style={styles.csvText}>Export Sales CSV</Text>
        </Pressable>
        <Pressable
          style={styles.csvBtn}
          onPress={() => void shareText(buildStockCsv(snapshot), onError, 'stock.csv')}
        >
          <Text style={styles.csvText}>Export Stock CSV</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Cash Flow</Text>
        <View style={styles.cashRow}>
          <CashBox label="Cash In" value={formatTaka(summary.cashIn)} color={colors.success} />
          <CashBox label="Cash Out" value={formatTaka(summary.cashOut)} color={colors.danger} />
          <CashBox label="Drawer Now" value={formatTaka(summary.drawerCash)} color={colors.ink} />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Sales vs Purchases vs Expenses</Text>
        <BarRow label="Sales" amount={summary.totalSales} ratio={summary.totalSales / maxVal} color={colors.success} />
        <BarRow label="Purchases" amount={summary.totalPurchases} ratio={summary.totalPurchases / maxVal} color={colors.blue} />
        <BarRow label="Expenses" amount={summary.totalExpenses} ratio={summary.totalExpenses / maxVal} color={colors.danger} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Top Selling Products</Text>
        {top.length === 0 && <Text style={styles.empty}>No sales in this period.</Text>}
        {top.map((row, index) => (
          <StatLine
            key={row.productName}
            label={`${index + 1}. ${row.productName} (×${row.quantity})`}
            value={formatTaka(row.revenue)}
          />
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Balance & Wallets (right now)</Text>
        <StatLine label="Cash Drawer (physical)" value={formatTaka(summary.walletBalances.cash)} />
        <StatLine label="bKash wallet" value={formatTaka(summary.walletBalances.bkash)} />
        <StatLine label="Nagad wallet" value={formatTaka(summary.walletBalances.nagad)} />
        <StatLine label="Card / Bank" value={formatTaka(summary.walletBalances.card)} />
        <StatLine label="Total liquid balance" value={formatTaka(summary.totalLiquidBalance)} />
        <StatLine label="Inventory value (cost)" value={formatTaka(summary.stockValue)} />
        <StatLine label="Customers owe you" value={formatTaka(summary.customerDue)} />
        <StatLine label="You owe suppliers" value={formatTaka(summary.supplierDue)} />
        <StatLine label="Active EMI remaining" value={formatTaka(summary.activeEmiRemaining)} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Cash Book</Text>
        {cashBook.length === 0 && <Text style={styles.empty}>No cash movement in this period.</Text>}
        {cashBook.map((entry) => (
          <View key={entry.id} style={styles.statLine}>
            <View style={styles.flex}>
              <Text style={styles.statLabel} numberOfLines={1}>{entry.label}</Text>
              <Text style={styles.statDate}>
                {formatDate(entry.createdAt)} • {entry.paymentMethod.toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.statVal, { color: entry.direction === 'in' ? colors.success : colors.danger }]}>
              {entry.direction === 'in' ? '+' : '-'}
              {formatTaka(entry.amount)}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function CashBox({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.cashBox}>
      <Text style={styles.cashLabel}>{label}</Text>
      <Text style={[styles.cashValue, { color }]}>{value}</Text>
    </View>
  );
}

function BarRow({ label, amount, ratio, color }: { label: string; amount: number; ratio: number; color: string }) {
  return (
    <View style={styles.barBlock}>
      <View style={styles.barHeader}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={[styles.barValue, { color }]}>{formatTaka(amount)}</Text>
      </View>
      <View style={styles.barTrack}>
        <View
          style={[
            styles.barFill,
            {
              width: amount <= 0 ? '0%' : `${Math.max(3, Math.round(ratio * 100))}%`,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
}

function StatLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statLine}>
      <Text style={[styles.statLabel, styles.flex]} numberOfLines={1}>{label}</Text>
      <Text style={styles.statVal}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12 },
  flex: { flex: 1 },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 10, padding: 4, borderWidth: 1, borderColor: colors.border },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.brandYellow },
  segText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  segTextActive: { color: colors.ink, fontWeight: '800' },
  profitCard: { backgroundColor: colors.ink, padding: 16, borderRadius: 14, gap: 4 },
  profitLabel: { color: '#D1D5DB', fontSize: 12, fontWeight: '600' },
  profitValue: { color: colors.brandYellow, fontSize: 26, fontWeight: '900' },
  profitSub: { color: '#9CA3AF', fontSize: 12, marginTop: 4 },
  shareBtn: { backgroundColor: colors.brandYellow, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  shareText: { color: colors.ink, fontWeight: '900', fontSize: 14 },
  csvRow: { flexDirection: 'row', gap: 8 },
  csvBtn: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  csvText: { color: colors.ink, fontWeight: '800', fontSize: 12 },
  card: { backgroundColor: colors.surface, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 10 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  cashRow: { flexDirection: 'row', gap: 8 },
  cashBox: { flex: 1, backgroundColor: colors.bg, padding: 10, borderRadius: 10, alignItems: 'center' },
  cashLabel: { fontSize: 11, color: colors.muted, fontWeight: '700' },
  cashValue: { fontSize: 15, fontWeight: '900', marginTop: 2 },
  barBlock: { gap: 5 },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  barLabel: { fontSize: 13, fontWeight: '600', color: colors.ink },
  barValue: { fontSize: 13, fontWeight: '800' },
  barTrack: { height: 10, borderRadius: 6, backgroundColor: colors.bg, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 6 },
  empty: { fontSize: 12, color: colors.muted },
  statLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.bg, gap: 8 },
  statLabel: { fontSize: 13, color: colors.ink, fontWeight: '600' },
  statDate: { fontSize: 11, color: colors.muted },
  statVal: { fontSize: 13, color: colors.ink, fontWeight: '800' },
});

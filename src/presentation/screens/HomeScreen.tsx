import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { describeSale, formatTaka } from '../../domain/calculations';
import type { DashboardSummary, Sale } from '../../domain/types';
import { copy, type Lang } from '../i18n';
import { colors } from '../theme';

export type ScreenKey =
  | 'home'
  | 'sell'
  | 'buy'
  | 'due'
  | 'stock'
  | 'expense'
  | 'contact'
  | 'history'
  | 'report'
  | 'settings';

interface Props {
  lang: Lang;
  summary: DashboardSummary;
  sales: Sale[];
  onNavigate: (screen: ScreenKey) => void;
}

export function HomeScreen({ lang, summary, sales, onNavigate }: Props) {
  const t = copy[lang];

  const menuItems: { key: ScreenKey; label: string; badge: string; bg: string; fg: string }[] = [
    { key: 'sell', label: t.sell, badge: 'POS', bg: colors.brandYellowSoft, fg: colors.ink },
    { key: 'buy', label: t.buy, badge: 'BUY', bg: colors.blueSoft, fg: colors.blue },
    { key: 'due', label: t.dueBook, badge: 'BAKI', bg: colors.dangerSoft, fg: colors.danger },
    { key: 'stock', label: t.stock, badge: 'STK', bg: colors.successSoft, fg: colors.success },
    { key: 'expense', label: t.expense, badge: 'EXP', bg: colors.warningSoft, fg: colors.warning },
    { key: 'contact', label: t.contact, badge: 'CRM', bg: colors.purpleSoft, fg: colors.purple },
    { key: 'history', label: t.history, badge: 'LOG', bg: colors.brandYellowSoft, fg: colors.ink },
    { key: 'report', label: t.report, badge: 'RPT', bg: colors.blueSoft, fg: colors.blue },
  ];

  const recent = sales.filter((s) => !s.voided).slice(0, 4);

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.yellowBand} />

      <View style={styles.content}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <SummaryCell label={t.todaySell} value={formatTaka(summary.totalSales)} color={colors.success} />
            <View style={styles.dividerV} />
            <SummaryCell label={t.customerDue} value={formatTaka(summary.customerDue)} color={colors.danger} />
          </View>
          <View style={styles.dividerH} />
          <View style={styles.summaryRow}>
            <SummaryCell label={t.todayExpense} value={formatTaka(summary.totalExpenses)} color={colors.warning} />
            <View style={styles.dividerV} />
            <SummaryCell label={t.todayProfit} value={formatTaka(summary.netProfit)} color={colors.ink} />
          </View>
        </View>

        {summary.lowStockCount > 0 && (
          <Pressable style={styles.alertBanner} onPress={() => onNavigate('stock')}>
            <Text style={styles.alertText}>
              ⚠ {summary.lowStockCount} item(s) low on stock — Tap to restock
            </Text>
          </Pressable>
        )}

        <Text style={styles.sectionTitle}>{t.quickMenu}</Text>
        <View style={styles.grid}>
          {menuItems.map((item) => (
            <Pressable key={item.key} style={styles.tile} onPress={() => onNavigate(item.key)}>
              <View style={[styles.iconCircle, { backgroundColor: item.bg }]}>
                <Text style={[styles.iconText, { color: item.fg }]}>{item.badge}</Text>
              </View>
              <Text style={styles.tileLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.ctaRow}>
          <Pressable style={styles.primaryCta} onPress={() => onNavigate('sell')}>
            <Text style={styles.primaryCtaText}>+ {t.sell} (POS)</Text>
          </Pressable>
          <Pressable style={styles.secondaryCta} onPress={() => onNavigate('buy')}>
            <Text style={styles.secondaryCtaText}>+ {t.buy}</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>{t.recentActivity}</Text>
        {recent.map((sale) => (
          <View key={sale.id} style={styles.saleRow}>
            <View style={styles.saleInfo}>
              <Text style={styles.saleName} numberOfLines={1}>
                {describeSale(sale)}
              </Text>
              <Text style={styles.saleMeta}>
                {sale.paymentMethod.toUpperCase()}
                {sale.customerName ? ` • ${sale.customerName}` : ''}
                {sale.dueAmount > 0 ? ` • Due ${formatTaka(sale.dueAmount)}` : ''}
              </Text>
            </View>
            <Text style={styles.saleAmount}>{formatTaka(sale.totalAmount)}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function SummaryCell({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.summaryCell}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 24 },
  yellowBand: {
    height: 54,
    backgroundColor: colors.brandYellow,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  content: { paddingHorizontal: 14, marginTop: -44, gap: 12 },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 3,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center' },
  summaryCell: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  summaryLabel: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  summaryValue: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  dividerV: { width: 1, height: 34, backgroundColor: colors.border },
  dividerH: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  alertBanner: {
    backgroundColor: colors.dangerSoft,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  alertText: { color: colors.danger, fontSize: 13, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.ink, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '23%',
    flexGrow: 1,
    maxWidth: '24%',
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  iconCircle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 11, fontWeight: '900' },
  tileLabel: { fontSize: 11, fontWeight: '700', color: colors.ink },
  ctaRow: { flexDirection: 'row', gap: 10 },
  primaryCta: { flex: 1, backgroundColor: colors.brandYellow, paddingVertical: 13, borderRadius: 10, alignItems: 'center' },
  primaryCtaText: { color: colors.ink, fontWeight: '800', fontSize: 14 },
  secondaryCta: { flex: 1, backgroundColor: colors.ink, paddingVertical: 13, borderRadius: 10, alignItems: 'center' },
  secondaryCtaText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  saleRow: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  saleInfo: { flex: 1 },
  saleName: { fontSize: 14, fontWeight: '700', color: colors.ink },
  saleMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  saleAmount: { fontSize: 15, fontWeight: '800', color: colors.success },
});

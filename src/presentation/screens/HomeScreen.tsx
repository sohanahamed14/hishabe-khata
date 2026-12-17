import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { describeSale, formatTaka } from '../../domain/calculations';
import type { DashboardSummary, Sale, StaffRole } from '../../domain/types';
import { copy, type Lang } from '../i18n';
import { colors } from '../theme';

export type ScreenKey =
  | 'home'
  | 'sell'
  | 'buy'
  | 'due'
  | 'stock'
  | 'cashBox'
  | 'emi'
  | 'expense'
  | 'staff'
  | 'contact'
  | 'history'
  | 'report'
  | 'calculator'
  | 'notes'
  | 'trash'
  | 'settings';

interface Props {
  lang: Lang;
  activeRole: StaffRole;
  dailySalesTarget: number;
  summary: DashboardSummary;
  sales: Sale[];
  onNavigate: (screen: ScreenKey) => void;
}

export function HomeScreen({ lang, activeRole, dailySalesTarget, summary, sales, onNavigate }: Props) {
  const t = copy[lang];
  const isSalesOnly = activeRole === 'sales';
  const targetPct = dailySalesTarget > 0 ? Math.min(100, Math.round((summary.totalSales / dailySalesTarget) * 100)) : 0;

  const allMenuItems: {
    key: ScreenKey;
    label: string;
    badge: string;
    bg: string;
    fg: string;
    ownerOnly?: boolean;
  }[] = [
    { key: 'sell', label: t.sell, badge: 'POS', bg: colors.brandYellowSoft, fg: colors.ink },
    { key: 'buy', label: t.buy, badge: 'BUY', bg: colors.blueSoft, fg: colors.blue, ownerOnly: true },
    { key: 'due', label: t.dueBook, badge: 'BAKI', bg: colors.dangerSoft, fg: colors.danger },
    { key: 'stock', label: t.stock, badge: 'STK', bg: colors.successSoft, fg: colors.success },
    { key: 'cashBox', label: t.cashBox, badge: 'CASH', bg: colors.successSoft, fg: colors.success },
    { key: 'emi', label: t.emi, badge: 'EMI', bg: colors.purpleSoft, fg: colors.purple },
    { key: 'expense', label: t.expense, badge: 'EXP', bg: colors.warningSoft, fg: colors.warning },
    { key: 'staff', label: t.staff, badge: 'TEAM', bg: colors.blueSoft, fg: colors.blue },
    { key: 'contact', label: t.contact, badge: 'CRM', bg: colors.purpleSoft, fg: colors.purple },
    { key: 'history', label: t.history, badge: 'LOG', bg: colors.brandYellowSoft, fg: colors.ink },
    { key: 'report', label: t.report, badge: 'RPT', bg: colors.blueSoft, fg: colors.blue, ownerOnly: true },
    { key: 'calculator', label: t.calculator, badge: 'CALC', bg: colors.warningSoft, fg: colors.warning },
  ];

  const menuItems = allMenuItems.filter((item) => !(isSalesOnly && item.ownerOnly));
  const recent = sales.filter((s) => !s.voided).slice(0, 4);

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.yellowBand} />

      <View style={styles.content}>
        {isSalesOnly && (
          <Pressable style={styles.roleBanner} onPress={() => onNavigate('staff')}>
            <Text style={styles.roleBannerText}>
              Staff Mode Active (Profit & Reports hidden) — Tap to unlock Owner
            </Text>
          </Pressable>
        )}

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
            <SummaryCell
              label={t.todayProfit}
              value={isSalesOnly ? 'Restricted' : formatTaka(summary.netProfit)}
              color={isSalesOnly ? colors.muted : colors.ink}
            />
          </View>
        </View>

        {dailySalesTarget > 0 && (
          <Pressable
            style={styles.goalCard}
            onPress={() => {
              if (!isSalesOnly) onNavigate('settings');
            }}
          >
            <View style={styles.goalRow}>
              <Text style={styles.goalTitle}>
                Daily Goal: {formatTaka(summary.totalSales)} / {formatTaka(dailySalesTarget)}
              </Text>
              <Text style={[styles.goalPct, targetPct >= 100 && styles.goalPctDone]}>{targetPct}%</Text>
            </View>
            <View style={styles.goalTrack}>
              <View
                style={[
                  styles.goalFill,
                  {
                    width: targetPct === 0 ? '0%' : `${Math.max(4, targetPct)}%`,
                    backgroundColor: targetPct >= 100 ? colors.success : colors.brandYellowDark,
                  },
                ]}
              />
            </View>
          </Pressable>
        )}

        <Pressable style={styles.notesBanner} onPress={() => onNavigate('notes')}>
          <Text style={styles.notesText}>
            📝 {summary.pendingNotesCount > 0
              ? `${summary.pendingNotesCount} pending note(s)${summary.urgentNotesCount > 0 ? ` (${summary.urgentNotesCount} urgent)` : ''} — Tap to open`
              : `${t.notes} & Reminders — Tap to add`}
          </Text>
        </Pressable>

        {summary.lowStockCount > 0 && (
          <Pressable style={styles.alertBanner} onPress={() => onNavigate('stock')}>
            <Text style={styles.alertText}>
              ⚠ {summary.lowStockCount} item(s) low on stock — Tap to restock
            </Text>
          </Pressable>
        )}

        {(summary.expiredCount > 0 || summary.expiringSoonCount > 0) && (
          <Pressable style={styles.warnBanner} onPress={() => onNavigate('stock')}>
            <Text style={styles.warnText}>
              ⏰ {summary.expiredCount} expired, {summary.expiringSoonCount} expiring soon — Tap Stock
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
          {!isSalesOnly && (
            <Pressable style={styles.secondaryCta} onPress={() => onNavigate('buy')}>
              <Text style={styles.secondaryCtaText}>+ {t.buy}</Text>
            </Pressable>
          )}
        </View>

        <Text style={styles.sectionTitle}>{t.recentActivity}</Text>
        {recent.length === 0 && (
          <View style={styles.saleRow}>
            <Text style={styles.saleMeta}>
              No sales yet. Tap + Sell (POS) to record your first sale.
            </Text>
          </View>
        )}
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
  roleBanner: {
    backgroundColor: colors.ink,
    padding: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  roleBannerText: { color: colors.brandYellow, fontSize: 12, fontWeight: '800' },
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
  warnBanner: {
    backgroundColor: colors.warningSoft,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  warnText: { color: colors.warning, fontSize: 13, fontWeight: '700' },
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
  goalCard: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  goalTitle: { fontSize: 12, fontWeight: '800', color: colors.ink },
  goalPct: { fontSize: 12, fontWeight: '900', color: colors.warning },
  goalPctDone: { color: colors.success },
  goalTrack: { height: 8, borderRadius: 6, backgroundColor: colors.bg, overflow: 'hidden' },
  goalFill: { height: '100%', borderRadius: 6 },
  notesBanner: {
    backgroundColor: colors.blueSoft,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  notesText: { color: colors.blue, fontSize: 12, fontWeight: '800' },
});

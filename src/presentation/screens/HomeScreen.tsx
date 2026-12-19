import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  buildDayEndTallyText,
  computeOverdueDuesSummary,
  describeSale,
  formatDate,
  formatTaka,
  getSaleReturnedTotal,
} from '../../domain/calculations';
import type { DashboardSummary, KhataSnapshot, Sale, StaffRole } from '../../domain/types';
import { Badge, EmptyState, SectionHeader } from '../components/ui';
import { shareText } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { colors, radius, shadows } from '../theme';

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
  snapshot: KhataSnapshot;
  dailySalesTarget: number;
  summary: DashboardSummary;
  sales: Sale[];
  onNavigate: (screen: ScreenKey) => void;
  onError: (msg: string) => void;
}

export function HomeScreen({
  lang,
  activeRole,
  snapshot,
  dailySalesTarget,
  summary,
  sales,
  onNavigate,
  onError,
}: Props) {
  const t = copy[lang];
  const isSalesOnly = activeRole === 'sales';
  const targetPct =
    dailySalesTarget > 0 ? Math.min(100, Math.round((summary.totalSales / dailySalesTarget) * 100)) : 0;
  const overdue = useMemo(() => computeOverdueDuesSummary(snapshot, 7), [snapshot]);

  const menuItems = useMemo(() => {
    const all: {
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
      { key: 'cashBox', label: t.cashBox, badge: 'CASH', bg: colors.tealSoft, fg: colors.teal },
      { key: 'emi', label: t.emi, badge: 'EMI', bg: colors.purpleSoft, fg: colors.purple },
      { key: 'expense', label: t.expense, badge: 'EXP', bg: colors.orangeSoft, fg: colors.orange },
      { key: 'staff', label: t.staff, badge: 'TEAM', bg: colors.blueSoft, fg: colors.blue },
      { key: 'contact', label: t.contact, badge: 'CRM', bg: colors.pinkSoft, fg: colors.pink },
      { key: 'history', label: t.history, badge: 'LOG', bg: colors.brandYellowSoft, fg: colors.brandYellowDeep },
      { key: 'report', label: t.report, badge: 'RPT', bg: colors.blueSoft, fg: colors.blue, ownerOnly: true },
      { key: 'calculator', label: t.calculator, badge: 'CALC', bg: colors.warningSoft, fg: colors.warning },
    ];
    return all.filter((item) => !(isSalesOnly && item.ownerOnly));
  }, [t, isSalesOnly]);

  const recent = useMemo(() => sales.filter((s) => !s.voided).slice(0, 5), [sales]);

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.yellowBand} />

      <View style={styles.content}>
        {isSalesOnly && (
          <Pressable style={styles.roleBanner} onPress={() => onNavigate('staff')}>
            <Text style={styles.roleBannerText}>{t.staffModeBanner}</Text>
          </Pressable>
        )}

        <View style={styles.summaryCard}>
          <View style={styles.summaryTopRow}>
            <View style={styles.flex}>
              <Text style={styles.kpiHeroLabel}>{t.todaySell}</Text>
              <Text style={styles.kpiHeroVal} numberOfLines={1} adjustsFontSizeToFit>
                {formatTaka(summary.totalSales)}
              </Text>
              <Text style={styles.kpiHeroSub}>
                {summary.salesCount} {lang === 'en' ? 'sale(s) today' : 'টি বিক্রি আজ'}
              </Text>
            </View>
            <View style={styles.walletPill}>
              <Text style={styles.walletPillLabel}>{t.liquidBalance}</Text>
              <Text style={styles.walletPillVal} numberOfLines={1}>
                {isSalesOnly ? t.restricted : formatTaka(summary.totalLiquidBalance)}
              </Text>
            </View>
          </View>

          <View style={styles.kpiDivider} />

          <View style={styles.kpiGrid}>
            <SummaryCell
              label={t.customerDue}
              value={formatTaka(summary.customerDue)}
              color="#FCA5A5"
              onPress={() => onNavigate('due')}
            />
            <View style={styles.vLine} />
            <SummaryCell
              label={t.todayExpense}
              value={formatTaka(summary.totalExpenses)}
              color="#FCD34D"
              onPress={() => onNavigate('expense')}
            />
            <View style={styles.vLine} />
            <SummaryCell
              label={t.todayProfit}
              value={isSalesOnly ? t.restricted : formatTaka(summary.netProfit)}
              color={isSalesOnly ? '#94A3B8' : summary.netProfit >= 0 ? '#86EFAC' : '#FCA5A5'}
              onPress={() => {
                if (!isSalesOnly) onNavigate('report');
              }}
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
                {t.dailyGoal}: {formatTaka(summary.totalSales)} / {formatTaka(dailySalesTarget)}
              </Text>
              <Badge
                label={`${targetPct}%`}
                tone={targetPct >= 100 ? 'success' : 'warning'}
              />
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

        <View style={styles.alertStack}>
          <Pressable style={styles.notesBanner} onPress={() => onNavigate('notes')}>
            <Text style={styles.notesText} numberOfLines={1}>
              {summary.pendingNotesCount > 0
                ? `${summary.pendingNotesCount} ${t.pendingNotes}${summary.urgentNotesCount > 0 ? ` (${summary.urgentNotesCount} ${t.urgent})` : ''}`
                : t.notesHint}
            </Text>
            <Text style={styles.bannerArrow}>→</Text>
          </Pressable>

          {overdue.count > 0 && (
            <Pressable style={styles.alertBanner} onPress={() => onNavigate('due')}>
              <Text style={styles.alertText} numberOfLines={1}>
                ! {overdue.count} ({formatTaka(overdue.totalAmount)}) {t.overdueAlert}
              </Text>
              <Text style={styles.alertArrow}>→</Text>
            </Pressable>
          )}

          {summary.lowStockCount > 0 && (
            <Pressable style={styles.alertBanner} onPress={() => onNavigate('stock')}>
              <Text style={styles.alertText} numberOfLines={1}>
                ! {summary.lowStockCount} {t.lowStockAlert}
              </Text>
              <Text style={styles.alertArrow}>→</Text>
            </Pressable>
          )}

          {(summary.expiredCount > 0 || summary.expiringSoonCount > 0) && (
            <Pressable style={styles.warnBanner} onPress={() => onNavigate('stock')}>
              <Text style={styles.warnText} numberOfLines={1}>
                ! {summary.expiredCount + summary.expiringSoonCount} {t.expiryAlert}
              </Text>
              <Text style={styles.warnArrow}>→</Text>
            </Pressable>
          )}
        </View>

        <SectionHeader title={t.quickMenu} />
        <View style={styles.grid}>
          {menuItems.map((item) => (
            <Pressable
              key={item.key}
              style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
              onPress={() => onNavigate(item.key)}
            >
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
          <Pressable
            style={({ pressed }) => [styles.primaryCta, pressed && styles.tilePressed]}
            onPress={() => onNavigate('sell')}
          >
            <Text style={styles.primaryCtaText}>+ {t.sell} (POS)</Text>
          </Pressable>
          {!isSalesOnly && (
            <>
              <Pressable
                style={({ pressed }) => [styles.secondaryCta, pressed && styles.tilePressed]}
                onPress={() => onNavigate('buy')}
              >
                <Text style={styles.secondaryCtaText}>+ {t.buy}</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.tallyCta, pressed && styles.tilePressed]}
                onPress={() => void shareText(buildDayEndTallyText(snapshot, lang), onError)}
              >
                <Text style={styles.tallyCtaText}>{lang === 'en' ? 'Tally' : 'হিসাব'}</Text>
              </Pressable>
            </>
          )}
        </View>

        <SectionHeader
          title={t.recentActivity}
          count={recent.length}
          action={
            sales.length > 0 ? (
              <Pressable onPress={() => onNavigate('history')}>
                <Text style={styles.viewAllText}>
                  {lang === 'en' ? 'View all →' : 'সব দেখুন →'}
                </Text>
              </Pressable>
            ) : undefined
          }
        />
        {recent.length === 0 ? (
          <EmptyState icon="৳" title={t.noSalesYet} subtitle={t.noSalesSub} />
        ) : (
          <View style={styles.feedCard}>
            {recent.map((sale, idx) => {
              const returnedAmt = getSaleReturnedTotal(snapshot.saleReturns, sale.id);
              return (
                <Pressable
                  key={sale.id}
                  style={({ pressed }) => [
                    styles.saleRow,
                    idx < recent.length - 1 && styles.saleRowBorder,
                    pressed && styles.tilePressed,
                  ]}
                  onPress={() => onNavigate('history')}
                >
                  <View style={styles.saleInfo}>
                    <Text style={styles.saleName} numberOfLines={1}>
                      {describeSale(sale)}
                    </Text>
                    <Text style={styles.saleMeta} numberOfLines={1}>
                      {formatDate(sale.createdAt)} • {sale.paymentMethod.toUpperCase()}
                      {sale.customerName ? ` • ${sale.customerName}` : ''}
                    </Text>
                  </View>
                  <View style={styles.saleRight}>
                    <Text style={styles.saleAmount}>{formatTaka(sale.totalAmount)}</Text>
                    {returnedAmt > 0 ? (
                      <Text style={styles.saleRet}>Ret -{formatTaka(returnedAmt)}</Text>
                    ) : sale.dueAmount > 0 ? (
                      <Text style={styles.saleDue}>Due {formatTaka(sale.dueAmount)}</Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function SummaryCell({
  label,
  value,
  color,
  onPress,
}: {
  label: string;
  value: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.summaryCell} onPress={onPress}>
      <Text style={styles.summaryLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.summaryValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: 28 },
  yellowBand: {
    height: 58,
    backgroundColor: colors.brandYellow,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  content: { paddingHorizontal: 14, marginTop: -48, gap: 12 },
  roleBanner: {
    backgroundColor: colors.ink,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
  },
  roleBannerText: { color: colors.brandYellow, fontSize: 12, fontWeight: '800', textAlign: 'center' },
  summaryCard: {
    backgroundColor: colors.ink,
    borderRadius: radius.lg,
    padding: 16,
    gap: 12,
    ...shadows.lg,
  },
  summaryTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  kpiHeroLabel: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  kpiHeroVal: { color: colors.brandYellow, fontSize: 28, fontWeight: '900', marginTop: 2 },
  kpiHeroSub: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
  walletPill: {
    backgroundColor: colors.inkSoft,
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'flex-end',
    maxWidth: 150,
  },
  walletPillLabel: { color: '#94A3B8', fontSize: 10, fontWeight: '700' },
  walletPillVal: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', marginTop: 2 },
  kpiDivider: { height: 1, backgroundColor: '#1E293B' },
  kpiGrid: { flexDirection: 'row', alignItems: 'center' },
  summaryCell: { flex: 1, alignItems: 'center', paddingVertical: 2, paddingHorizontal: 4 },
  summaryLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  summaryValue: { fontSize: 14, fontWeight: '900', marginTop: 3 },
  vLine: { width: 1, height: 30, backgroundColor: '#1E293B' },
  goalCard: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 7,
    ...shadows.sm,
  },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  goalTitle: { fontSize: 12, fontWeight: '800', color: colors.ink, flex: 1 },
  goalTrack: { height: 8, borderRadius: 6, backgroundColor: colors.bg, overflow: 'hidden' },
  goalFill: { height: '100%', borderRadius: 6 },
  alertStack: { gap: 6 },
  notesBanner: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notesText: { flex: 1, color: colors.blue, fontSize: 12, fontWeight: '800' },
  bannerArrow: { color: colors.blue, fontWeight: '900', fontSize: 13 },
  alertBanner: {
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  alertText: { flex: 1, color: colors.danger, fontSize: 12, fontWeight: '800' },
  alertArrow: { color: colors.danger, fontWeight: '900', fontSize: 13 },
  warnBanner: {
    backgroundColor: colors.warningSoft,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    borderColor: '#FDE68A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  warnText: { flex: 1, color: colors.warning, fontSize: 12, fontWeight: '800' },
  warnArrow: { color: colors.warning, fontWeight: '900', fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '23%',
    flexGrow: 1,
    maxWidth: '24%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
    ...shadows.sm,
  },
  tilePressed: { opacity: 0.84, transform: [{ scale: 0.98 }] },
  iconCircle: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  tileLabel: { fontSize: 11, fontWeight: '700', color: colors.ink },
  ctaRow: { flexDirection: 'row', gap: 10 },
  primaryCta: {
    flex: 1.2,
    backgroundColor: colors.brandYellow,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.brandYellowDark,
    ...shadows.sm,
  },
  primaryCtaText: { color: colors.ink, fontWeight: '900', fontSize: 14 },
  secondaryCta: {
    flex: 1,
    backgroundColor: colors.ink,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: 'center',
    ...shadows.sm,
  },
  secondaryCtaText: { color: colors.brandYellow, fontWeight: '900', fontSize: 14 },
  tallyCta: {
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    ...shadows.sm,
  },
  tallyCtaText: { color: colors.ink, fontWeight: '900', fontSize: 13 },
  viewAllText: { fontSize: 12, fontWeight: '800', color: colors.blue },
  feedCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.sm,
  },
  saleRow: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  saleRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.bg },
  saleInfo: { flex: 1 },
  saleName: { fontSize: 13, fontWeight: '800', color: colors.ink },
  saleMeta: { fontSize: 11, color: colors.muted, marginTop: 2 },
  saleRight: { alignItems: 'flex-end' },
  saleAmount: { fontSize: 14, fontWeight: '900', color: colors.success },
  saleDue: { fontSize: 10, fontWeight: '800', color: colors.danger, marginTop: 1 },
  saleRet: { fontSize: 10, fontWeight: '800', color: colors.purple, marginTop: 1 },
});

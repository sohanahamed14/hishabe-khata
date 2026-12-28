import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import {
  buildDayEndTallyText,
  computeBusinessHealth,
  computeDueEmis,
  computeGrowthComparison,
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
import {
  getMethodColors,
  radius,
  shadows,
  tabularNums,
  useTheme,
  useThemedStyles,
  type Palette,
} from '../theme';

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
  | 'quotes'
  | 'trash'
  | 'settings';

export interface NavOptions {
  stockFilter?: 'all' | 'low' | 'out' | 'expiring';
  dueSort?: 'highest' | 'oldest' | 'recent';
}

interface Props {
  lang: Lang;
  activeRole: StaffRole;
  snapshot: KhataSnapshot;
  dayKey?: string;
  dailySalesTarget: number;
  summary: DashboardSummary;
  sales: Sale[];
  onNavigate: (screen: ScreenKey, opts?: NavOptions) => void;
  onError: (msg: string) => void;
}

const createStyles = (c: Palette, isDark: boolean) => ({
  flex: { flex: 1 },
  scroll: { paddingBottom: 108 },
  headerCurve: {
    height: 62,
    backgroundColor: c.headerBg,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  content: { paddingHorizontal: 14, marginTop: -54, gap: 12 },
  roleBanner: {
    backgroundColor: c.warningSoft,
    borderWidth: 1,
    borderColor: c.warning,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    alignItems: 'center' as const,
  },
  roleBannerText: { color: c.warning, fontSize: 12, fontWeight: '800' as const, textAlign: 'center' as const },
  summaryCard: {
    backgroundColor: c.heroBg,
    borderRadius: radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: c.heroBorder,
    gap: 12,
    overflow: 'hidden' as const,
    ...shadows.lg,
  },
  heroAccentBar: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: c.heroGold,
  },
  summaryTopRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 10 },
  labelRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  kpiHeroLabel: { color: c.heroSub, fontSize: 12, fontWeight: '600' as const },
  growthPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  growthText: { fontSize: 10, fontWeight: '900' as const },
  healthPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    backgroundColor: c.heroSurface,
    borderWidth: 1,
    borderColor: c.heroBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    alignSelf: 'flex-start' as const,
    marginTop: 4,
  },
  healthDot: { width: 7, height: 7, borderRadius: 4 },
  healthPillText: { fontSize: 10, fontWeight: '800' as const, color: c.heroText, ...tabularNums },
  kpiHeroVal: { color: c.heroGold, fontSize: 31, fontWeight: '900' as const, marginTop: 2, ...tabularNums },
  kpiHeroSub: { color: c.heroSub, fontSize: 11, fontWeight: '600' as const },
  walletPill: {
    backgroundColor: c.heroSurface,
    borderWidth: 1,
    borderColor: c.heroBorder,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'flex-end' as const,
    maxWidth: 148,
  },
  walletPillLabel: { color: c.heroSub, fontSize: 10, fontWeight: '700' as const },
  walletPillVal: { color: c.heroText, fontSize: 14, fontWeight: '900' as const, marginTop: 2, ...tabularNums },
  walletStrip: {
    flexDirection: 'row' as const,
    gap: 6,
  },
  walletChip: {
    flex: 1,
    backgroundColor: c.heroSurface,
    borderWidth: 1,
    borderColor: c.heroBorder,
    borderRadius: radius.sm,
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: 'center' as const,
    gap: 1,
  },
  walletChipLabel: { fontSize: 9, fontWeight: '800' as const, letterSpacing: 0.3 },
  walletChipVal: { fontSize: 11, fontWeight: '800' as const, color: c.heroText, ...tabularNums },
  kpiDivider: { height: 1, backgroundColor: c.heroBorder },
  kpiGrid: { flexDirection: 'row' as const, alignItems: 'center' as const },
  summaryCell: { flex: 1, alignItems: 'center' as const, paddingVertical: 2, paddingHorizontal: 4 },
  summaryLabel: { fontSize: 11, color: c.heroSub, fontWeight: '600' as const },
  summaryValue: { fontSize: 14, fontWeight: '900' as const, marginTop: 3, ...tabularNums },
  vLine: { width: 1, height: 30, backgroundColor: c.heroBorder },
  quickStrip: { gap: 8, paddingVertical: 2 },
  quickAction: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.borderStrong,
    ...(isDark ? {} : shadows.sm),
  },
  quickActionPrimary: {
    backgroundColor: c.brandYellow,
    borderColor: c.brandYellowDark,
  },
  quickActionText: { fontSize: 12, fontWeight: '800' as const, color: c.ink },
  quickActionPrimaryText: { fontSize: 12, fontWeight: '900' as const, color: '#0B1220' },
  goalCard: {
    backgroundColor: c.surface,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    gap: 7,
    ...(isDark ? {} : shadows.sm),
  },
  goalRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: 8 },
  goalTitle: { fontSize: 12, fontWeight: '800' as const, color: c.ink, flex: 1, ...tabularNums },
  goalTrack: { height: 8, borderRadius: 6, backgroundColor: c.segmentTrack, overflow: 'hidden' as const },
  goalFill: { height: '100%' as const, borderRadius: 6 },
  alertStack: { gap: 6 },
  bannerBase: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
  },
  bannerText: { flex: 1, fontSize: 12, fontWeight: '800' as const },
  bannerArrow: { fontWeight: '900' as const, fontSize: 13 },
  grid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 },
  tile: {
    flexBasis: '23%' as const,
    flexGrow: 1,
    maxWidth: '24%' as const,
    backgroundColor: c.surface,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center' as const,
    borderWidth: 1,
    borderColor: c.border,
    gap: 6,
    position: 'relative' as const,
    ...(isDark ? {} : shadows.sm),
  },
  tileBadge: {
    position: 'absolute' as const,
    top: 5,
    right: 5,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: c.danger,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 4,
  },
  tileBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' as const },
  tilePressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
  iconCircle: { width: 42, height: 42, borderRadius: 14, alignItems: 'center' as const, justifyContent: 'center' as const },
  iconText: { fontSize: 10, fontWeight: '900' as const, letterSpacing: 0.4 },
  tileLabel: { fontSize: 11, fontWeight: '700' as const, color: c.ink },
  viewAllText: { fontSize: 12, fontWeight: '800' as const, color: c.blue },
  feedCard: {
    backgroundColor: c.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: c.border,
    overflow: 'hidden' as const,
    ...(isDark ? {} : shadows.sm),
  },
  saleRow: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  saleRowBorder: { borderBottomWidth: 1, borderBottomColor: c.border },
  saleInfo: { flex: 1 },
  saleName: { fontSize: 13, fontWeight: '800' as const, color: c.ink },
  saleMeta: { fontSize: 11, color: c.muted, marginTop: 2 },
  saleRight: { alignItems: 'flex-end' as const },
  saleAmount: { fontSize: 14, fontWeight: '900' as const, color: c.success, ...tabularNums },
  saleDue: { fontSize: 10, fontWeight: '800' as const, color: c.danger, marginTop: 1 },
  saleRet: { fontSize: 10, fontWeight: '800' as const, color: c.purple, marginTop: 1 },
});

export function HomeScreen({
  lang,
  activeRole,
  snapshot,
  dayKey,
  dailySalesTarget,
  summary,
  sales,
  onNavigate,
  onError,
}: Props) {
  const t = copy[lang];
  const { colors: c } = useTheme();
  const styles = useThemedStyles(createStyles);
  const mcMap = getMethodColors(c);
  const isSalesOnly = activeRole === 'sales';

  const targetPct =
    dailySalesTarget > 0 ? Math.min(100, Math.round((summary.totalSales / dailySalesTarget) * 100)) : 0;
  const overdue = useMemo(() => computeOverdueDuesSummary(snapshot, 7), [snapshot, dayKey]);
  const dueEmis = useMemo(() => computeDueEmis(snapshot), [snapshot, dayKey]);
  const growth = useMemo(() => computeGrowthComparison(snapshot), [snapshot, dayKey]);
  const health = useMemo(() => computeBusinessHealth(snapshot, lang), [snapshot, lang, dayKey]);
  const healthDotColor =
    health.grade === 'excellent' || health.grade === 'good'
      ? '#34D399'
      : health.grade === 'attention'
        ? '#FBBF24'
        : '#F87171';
  const openQuotesCount = useMemo(
    () => (snapshot.quotations ?? []).filter((q) => q.status === 'open').length,
    [snapshot.quotations]
  );

  const menuItems = useMemo(() => {
    const all: {
      key: ScreenKey;
      label: string;
      badge: string;
      bg: string;
      fg: string;
      ownerOnly?: boolean;
      count?: number;
    }[] = [
      { key: 'sell', label: t.sell, badge: 'POS', bg: c.brandYellowSoft, fg: c.brandYellowDeep },
      { key: 'buy', label: t.buy, badge: 'BUY', bg: c.blueSoft, fg: c.blue, ownerOnly: true },
      { key: 'due', label: t.dueBook, badge: 'BAKI', bg: c.dangerSoft, fg: c.danger, count: snapshot.dues.length },
      { key: 'stock', label: t.stock, badge: 'STK', bg: c.successSoft, fg: c.success, count: summary.lowStockCount },
      { key: 'quotes', label: t.quotes, badge: 'QTE', bg: c.purpleSoft, fg: c.purple, count: openQuotesCount },
      { key: 'cashBox', label: t.cashBox, badge: 'CASH', bg: c.tealSoft, fg: c.teal },
      { key: 'emi', label: t.emi, badge: 'EMI', bg: c.purpleSoft, fg: c.purple, count: dueEmis.count },
      { key: 'expense', label: t.expense, badge: 'EXP', bg: c.orangeSoft, fg: c.orange },
      { key: 'staff', label: t.staff, badge: 'TEAM', bg: c.blueSoft, fg: c.blue },
      { key: 'contact', label: t.contact, badge: 'CRM', bg: c.pinkSoft, fg: c.pink },
      { key: 'history', label: t.history, badge: 'LOG', bg: c.brandYellowSoft, fg: c.brandYellowDeep },
      { key: 'report', label: t.report, badge: 'RPT', bg: c.blueSoft, fg: c.blue, ownerOnly: true },
      { key: 'calculator', label: t.calculator, badge: 'CALC', bg: c.warningSoft, fg: c.warning },
    ];
    return all.filter((item) => !(isSalesOnly && item.ownerOnly));
  }, [t, c, isSalesOnly, snapshot.dues.length, summary.lowStockCount, openQuotesCount, dueEmis.count]);

  const recent = useMemo(() => sales.filter((s) => !s.voided).slice(0, 5), [sales]);

  const deltaUp = (growth.salesDeltaPct ?? 0) >= 0;
  const w = summary.walletBalances;

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.headerCurve} />

      <View style={styles.content}>
        {isSalesOnly && (
          <Pressable style={styles.roleBanner} onPress={() => onNavigate('staff')}>
            <Text style={styles.roleBannerText}>{t.staffModeBanner}</Text>
          </Pressable>
        )}

        <View style={styles.summaryCard}>
          <View style={styles.heroAccentBar} />
          <View style={styles.summaryTopRow}>
            <View style={styles.flex}>
              <View style={styles.labelRow}>
                <Text style={styles.kpiHeroLabel}>{t.todaySell}</Text>
                {growth.salesDeltaPct !== null && (
                  <View
                    style={[
                      styles.growthPill,
                      { backgroundColor: deltaUp ? 'rgba(16,185,129,0.2)' : 'rgba(248,113,113,0.2)' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.growthText,
                        { color: deltaUp ? '#34D399' : '#FCA5A5' },
                      ]}
                    >
                      {deltaUp ? '↑' : '↓'} {Math.abs(growth.salesDeltaPct)}%
                    </Text>
                  </View>
                )}
              </View>
              <Text style={styles.kpiHeroVal} numberOfLines={1} adjustsFontSizeToFit>
                {formatTaka(summary.totalSales)}
              </Text>
              <Text style={styles.kpiHeroSub}>
                {summary.salesCount} {lang === 'en' ? 'sale(s) today' : 'টি বিক্রি আজ'}
              </Text>
              {!isSalesOnly && (
                <Pressable style={styles.healthPill} onPress={() => onNavigate('report')}>
                  <View style={[styles.healthDot, { backgroundColor: healthDotColor }]} />
                  <Text style={styles.healthPillText}>
                    {t.shopHealth} {health.score}/100
                  </Text>
                </Pressable>
              )}
            </View>
            <Pressable
              style={styles.walletPill}
              onPress={() => onNavigate('cashBox')}
            >
              <Text style={styles.walletPillLabel}>{t.liquidBalance}</Text>
              <Text style={styles.walletPillVal} numberOfLines={1}>
                {isSalesOnly ? t.restricted : formatTaka(summary.totalLiquidBalance)}
              </Text>
            </Pressable>
          </View>

          {!isSalesOnly && (
            <View style={styles.walletStrip}>
              {(['cash', 'bkash', 'nagad', 'card'] as const).map((m) => (
                <Pressable
                  key={m}
                  style={styles.walletChip}
                  onPress={() => onNavigate('cashBox')}
                >
                  <Text style={[styles.walletChipLabel, { color: mcMap[m].fg }]}>
                    {mcMap[m].label}
                  </Text>
                  <Text style={styles.walletChipVal} numberOfLines={1} adjustsFontSizeToFit>
                    {formatTaka(w[m])}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.kpiDivider} />

          <View style={styles.kpiGrid}>
            <Pressable style={styles.summaryCell} onPress={() => onNavigate('due')}>
              <Text style={styles.summaryLabel} numberOfLines={1}>{t.customerDue}</Text>
              <Text style={[styles.summaryValue, { color: '#FCA5A5' }]} numberOfLines={1} adjustsFontSizeToFit>
                {formatTaka(summary.customerDue)}
              </Text>
            </Pressable>
            <View style={styles.vLine} />
            <Pressable style={styles.summaryCell} onPress={() => onNavigate('expense')}>
              <Text style={styles.summaryLabel} numberOfLines={1}>{t.todayExpense}</Text>
              <Text style={[styles.summaryValue, { color: '#FCD34D' }]} numberOfLines={1} adjustsFontSizeToFit>
                {formatTaka(summary.totalExpenses)}
              </Text>
            </Pressable>
            <View style={styles.vLine} />
            <Pressable
              style={styles.summaryCell}
              onPress={() => {
                if (!isSalesOnly) onNavigate('report');
              }}
            >
              <Text style={styles.summaryLabel} numberOfLines={1}>{t.todayProfit}</Text>
              <Text
                style={[
                  styles.summaryValue,
                  { color: isSalesOnly ? c.heroSub : summary.netProfit >= 0 ? '#34D399' : '#FCA5A5' },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {isSalesOnly ? t.restricted : formatTaka(summary.netProfit)}
              </Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickStrip}
        >
          <Pressable
            style={({ pressed }) => [styles.quickAction, styles.quickActionPrimary, pressed && styles.tilePressed]}
            onPress={() => onNavigate('sell')}
          >
            <Text style={styles.quickActionPrimaryText}>+ {t.sell} (POS)</Text>
          </Pressable>
          {!isSalesOnly && (
            <Pressable
              style={({ pressed }) => [styles.quickAction, pressed && styles.tilePressed]}
              onPress={() => onNavigate('buy')}
            >
              <Text style={styles.quickActionText}>+ {t.buy}</Text>
            </Pressable>
          )}
          <Pressable
            style={({ pressed }) => [styles.quickAction, pressed && styles.tilePressed]}
            onPress={() => onNavigate('due')}
          >
            <Text style={styles.quickActionText}>{t.addBaki}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.quickAction, pressed && styles.tilePressed]}
            onPress={() => onNavigate('expense')}
          >
            <Text style={styles.quickActionText}>+ {t.expense}</Text>
          </Pressable>
          {!isSalesOnly && (
            <Pressable
              style={({ pressed }) => [styles.quickAction, pressed && styles.tilePressed]}
              onPress={() => void shareText(buildDayEndTallyText(snapshot, lang), onError)}
            >
              <Text style={styles.quickActionText}>{lang === 'en' ? 'Share Tally' : 'হিসাব শেয়ার'}</Text>
            </Pressable>
          )}
        </ScrollView>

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
              <Badge label={`${targetPct}%`} tone={targetPct >= 100 ? 'success' : 'warning'} />
            </View>
            <View style={styles.goalTrack}>
              <View
                style={[
                  styles.goalFill,
                  {
                    width: targetPct === 0 ? '0%' : `${Math.max(4, targetPct)}%`,
                    backgroundColor: targetPct >= 100 ? c.success : c.brandYellow,
                  },
                ]}
              />
            </View>
          </Pressable>
        )}

        <View style={styles.alertStack}>
          {overdue.count > 0 && (
            <Pressable
              style={[styles.bannerBase, { backgroundColor: c.dangerSoft, borderColor: c.danger }]}
              onPress={() => onNavigate('due', { dueSort: 'oldest' })}
            >
              <Text style={[styles.bannerText, { color: c.danger }]} numberOfLines={1}>
                ! {overdue.count} ({formatTaka(overdue.totalAmount)}) {t.overdueAlert}
              </Text>
              <Text style={[styles.bannerArrow, { color: c.danger }]}>→</Text>
            </Pressable>
          )}

          {dueEmis.count > 0 && (
            <Pressable
              style={[styles.bannerBase, { backgroundColor: c.purpleSoft, borderColor: c.purple }]}
              onPress={() => onNavigate('emi')}
            >
              <Text style={[styles.bannerText, { color: c.purple }]} numberOfLines={1}>
                ! {dueEmis.count} ({formatTaka(dueEmis.totalDueAmount)}) {t.emiDueAlert}
              </Text>
              <Text style={[styles.bannerArrow, { color: c.purple }]}>→</Text>
            </Pressable>
          )}

          {openQuotesCount > 0 && (
            <Pressable
              style={[styles.bannerBase, { backgroundColor: c.purpleSoft, borderColor: c.purple }]}
              onPress={() => onNavigate('quotes')}
            >
              <Text style={[styles.bannerText, { color: c.purple }]} numberOfLines={1}>
                {openQuotesCount} {t.openQuotesAlert}
              </Text>
              <Text style={[styles.bannerArrow, { color: c.purple }]}>→</Text>
            </Pressable>
          )}

          <Pressable
            style={[styles.bannerBase, { backgroundColor: c.blueSoft, borderColor: c.blue }]}
            onPress={() => onNavigate('notes')}
          >
            <Text style={[styles.bannerText, { color: c.blue }]} numberOfLines={1}>
              {summary.pendingNotesCount > 0
                ? `${summary.pendingNotesCount} ${t.pendingNotes}${summary.urgentNotesCount > 0 ? ` (${summary.urgentNotesCount} ${t.urgent})` : ''}`
                : t.notesHint}
            </Text>
            <Text style={[styles.bannerArrow, { color: c.blue }]}>→</Text>
          </Pressable>

          {summary.lowStockCount > 0 && (
            <Pressable
              style={[styles.bannerBase, { backgroundColor: c.dangerSoft, borderColor: c.danger }]}
              onPress={() => onNavigate('stock', { stockFilter: 'low' })}
            >
              <Text style={[styles.bannerText, { color: c.danger }]} numberOfLines={1}>
                ! {summary.lowStockCount} {t.lowStockAlert}
              </Text>
              <Text style={[styles.bannerArrow, { color: c.danger }]}>→</Text>
            </Pressable>
          )}

          {(summary.expiredCount > 0 || summary.expiringSoonCount > 0) && (
            <Pressable
              style={[styles.bannerBase, { backgroundColor: c.warningSoft, borderColor: c.warning }]}
              onPress={() => onNavigate('stock', { stockFilter: 'expiring' })}
            >
              <Text style={[styles.bannerText, { color: c.warning }]} numberOfLines={1}>
                ! {summary.expiredCount + summary.expiringSoonCount} {t.expiryAlert}
              </Text>
              <Text style={[styles.bannerArrow, { color: c.warning }]}>→</Text>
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
              {item.count !== undefined && item.count > 0 && (
                <View style={styles.tileBadge}>
                  <Text style={styles.tileBadgeText}>{item.count > 99 ? '99+' : item.count}</Text>
                </View>
              )}
              <View style={[styles.iconCircle, { backgroundColor: item.bg }]}>
                <Text style={[styles.iconText, { color: item.fg }]}>{item.badge}</Text>
              </View>
              <Text style={styles.tileLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          ))}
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
              const splitTag =
                sale.paymentSplits && sale.paymentSplits.length > 1
                  ? sale.paymentSplits.map((sp) => sp.method.toUpperCase()).join('+')
                  : sale.paymentMethod.toUpperCase();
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
                      {formatDate(sale.createdAt)} • {splitTag}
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

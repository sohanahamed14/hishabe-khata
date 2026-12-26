import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  buildCashBook,
  buildDayEndTallyText,
  buildDuesCsv,
  buildExpensesCsv,
  buildReportText,
  buildSalesCsv,
  buildStockCsv,
  computeDailyTrend,
  computeDashboardSummary,
  computeDeadStock,
  computeExpenseBreakdown,
  computeGrowthComparison,
  computePaymentBreakdown,
  formatDate,
  formatTaka,
  inPeriod,
  roundMoney,
  topCustomers,
  topProducts,
} from '../../domain/calculations';
import type { KhataSnapshot, Period } from '../../domain/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  HeroCard,
  LoadMoreButton,
  SegmentedControl,
} from '../components/ui';
import { shareText } from '../contactActions';
import { copy, type Lang } from '../i18n';
import { getMethodColors, radius, tabularNums, useTheme, useThemedStyles, type Palette } from '../theme';

const CASH_PAGE_SIZE = 20;

interface Props {
  lang: Lang;
  snapshot: KhataSnapshot;
  dayKey?: string;
  onError: (msg: string) => void;
}

const createStyles = (c: Palette) => ({
  container: { padding: 14, gap: 10, paddingBottom: 108 },
  flex: { flex: 1 },
  heroExtras: { flexDirection: 'row' as const, gap: 12, paddingTop: 6, borderTopWidth: 1, borderTopColor: c.heroBorder },
  heroExtraText: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' as const },
  csvRow: { flexDirection: 'row' as const, gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800' as const, color: c.ink },
  growthRow: { flexDirection: 'row' as const, gap: 8 },
  growthBox: {
    flex: 1,
    backgroundColor: c.surfaceAlt,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: c.border,
    padding: 11,
    gap: 4,
  },
  growthLabel: { fontSize: 11, color: c.muted, fontWeight: '700' as const },
  growthVal: { fontSize: 16, fontWeight: '900' as const, color: c.ink, ...tabularNums },
  cashRow: { flexDirection: 'row' as const, gap: 8 },
  cashBox: {
    flex: 1,
    backgroundColor: c.surfaceAlt,
    padding: 10,
    borderRadius: radius.sm,
    alignItems: 'center' as const,
    borderWidth: 1,
    borderColor: c.border,
  },
  cashLabel: { fontSize: 11, color: c.muted, fontWeight: '700' as const },
  cashValue: { fontSize: 14, fontWeight: '900' as const, marginTop: 2, ...tabularNums },
  barBlock: { gap: 5 },
  barHeader: { flexDirection: 'row' as const, justifyContent: 'space-between' as const },
  barLabel: { fontSize: 13, fontWeight: '600' as const, color: c.ink },
  barValue: { fontSize: 13, fontWeight: '800' as const, ...tabularNums },
  barTrack: { height: 10, borderRadius: 5, backgroundColor: c.segmentTrack, overflow: 'hidden' as const },
  barFill: { height: '100%' as const, borderRadius: 5 },
  empty: { fontSize: 12, color: c.muted },
  statLine: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
    gap: 8,
  },
  statLabel: { fontSize: 13, color: c.ink, fontWeight: '600' as const },
  statDate: { fontSize: 11, color: c.muted },
  statVal: { fontSize: 13, color: c.ink, fontWeight: '800' as const, ...tabularNums },
  boldText: { fontWeight: '900' as const, color: c.ink },
  trendHeader: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: 8 },
  trendToggleWrap: { width: 146 },
  trendChart: { flexDirection: 'row' as const, alignItems: 'flex-end' as const, gap: 6, paddingTop: 6 },
  trendCol: { flex: 1, alignItems: 'center' as const, gap: 4 },
  trendVal: { fontSize: 10, fontWeight: '700' as const, color: c.muted, ...tabularNums },
  trendBarTrack: {
    width: '100%' as const,
    height: 76,
    backgroundColor: c.segmentTrack,
    borderRadius: 6,
    justifyContent: 'flex-end' as const,
    overflow: 'hidden' as const,
  },
  trendBarFill: { width: '100%' as const, borderRadius: 6 },
  trendDate: { fontSize: 10, fontWeight: '700' as const, color: c.inkMuted },
});

function CashBox({ label, value, color }: { label: string; value: string; color: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.cashBox}>
      <Text style={styles.cashLabel}>{label}</Text>
      <Text style={[styles.cashValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function BarRow({
  label,
  amount,
  ratio,
  color,
}: {
  label: string;
  amount: number;
  ratio: number;
  color: string;
}) {
  const styles = useThemedStyles(createStyles);
  const pct = amount <= 0 ? 0 : Math.min(100, Math.max(3, Math.round(ratio * 100)));
  return (
    <View style={styles.barBlock}>
      <View style={styles.barHeader}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={[styles.barValue, { color }]}>{formatTaka(amount)}</Text>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function StatLine({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.statLine}>
      <Text style={[styles.statLabel, styles.flex, bold && styles.boldText]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.statVal, bold && styles.boldText]}>{value}</Text>
    </View>
  );
}

export function ReportScreen({ lang, snapshot, dayKey, onError }: Props) {
  const t = copy[lang];
  const { colors: c } = useTheme();
  const styles = useThemedStyles(createStyles);
  const mcMap = getMethodColors(c);
  const [period, setPeriod] = useState<Period>('today');
  const [trendMetric, setTrendMetric] = useState<'sales' | 'profit'>('sales');
  const [cashLimit, setCashLimit] = useState(CASH_PAGE_SIZE);

  const periods: { key: Period; label: string }[] = [
    { key: 'today', label: t.today },
    { key: 'week', label: t.days7 },
    { key: 'month', label: t.days30 },
    { key: 'all', label: t.allTime },
  ];

  const { summary, top, customers, growth, cashBook, paymentSplit, expenseSplit, trend, deadStock } =
    useMemo(
      () => ({
        summary: computeDashboardSummary(snapshot, period),
        top: topProducts(snapshot, period),
        customers: topCustomers(snapshot, period),
        growth: computeGrowthComparison(snapshot),
        cashBook: buildCashBook(snapshot).filter((entry) => inPeriod(entry.createdAt, period)),
        paymentSplit: computePaymentBreakdown(snapshot, period),
        expenseSplit: computeExpenseBreakdown(snapshot, period),
        trend: computeDailyTrend(snapshot, 7),
        deadStock: computeDeadStock(snapshot, 30),
      }),
      [snapshot, period, dayKey]
    );

  const shownCashBook = cashBook.slice(0, cashLimit);
  const maxVal = Math.max(summary.totalSales, summary.totalPurchases, summary.totalExpenses, 1);
  const maxPayVal = Math.max(...paymentSplit.map((p) => Math.max(0, p.amount)), 1);
  const maxExpVal = Math.max(...expenseSplit.map((e) => e.amount), 1);
  const maxTrendVal = Math.max(
    ...trend.map((pt) => Math.abs(trendMetric === 'sales' ? pt.sales : pt.profit)),
    1
  );
  const deadStockCapital = roundMoney(deadStock.reduce((s, d) => s + d.tiedUpCapital, 0));
  const marginPct =
    summary.totalSales > 0 ? Math.round((summary.netProfit / summary.totalSales) * 100) : 0;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <SegmentedControl
        value={period}
        onChange={(next) => {
          setPeriod(next);
          setCashLimit(CASH_PAGE_SIZE);
        }}
        options={periods}
      />

      <HeroCard
        label="Net Profit (Gross − Expenses − Loss)"
        value={formatTaka(summary.netProfit)}
        sub={`Gross ${formatTaka(summary.grossProfit)} • ${summary.salesCount} sale(s)`}
        right={
          <Badge
            label={`${marginPct}% margin`}
            tone={summary.netProfit >= 0 ? 'success' : 'danger'}
          />
        }
      >
        {(summary.totalReturns > 0 || summary.stockLoss > 0) && (
          <View style={styles.heroExtras}>
            {summary.totalReturns > 0 && (
              <Text style={styles.heroExtraText}>Returns: -{formatTaka(summary.totalReturns)}</Text>
            )}
            {summary.stockLoss > 0 && (
              <Text style={styles.heroExtraText}>Stock Loss: -{formatTaka(summary.stockLoss)}</Text>
            )}
          </View>
        )}
      </HeroCard>

      <View style={styles.csvRow}>
        <Button
          label={t.dayEndTally}
          tone="dark"
          onPress={() => void shareText(buildDayEndTallyText(snapshot, lang), onError)}
          style={styles.flex}
        />
        <Button
          label="Statement"
          onPress={() => void shareText(buildReportText(snapshot, period), onError)}
          style={styles.flex}
        />
      </View>

      <View style={styles.csvRow}>
        <Button
          label="Sales CSV"
          tone="soft"
          compact
          onPress={() => void shareText(buildSalesCsv(snapshot), onError, 'sales.csv')}
          style={styles.flex}
        />
        <Button
          label="Stock CSV"
          tone="soft"
          compact
          onPress={() => void shareText(buildStockCsv(snapshot), onError, 'stock.csv')}
          style={styles.flex}
        />
      </View>
      <View style={styles.csvRow}>
        <Button
          label="Dues CSV"
          tone="soft"
          compact
          onPress={() => void shareText(buildDuesCsv(snapshot), onError, 'dues.csv')}
          style={styles.flex}
        />
        <Button
          label="Expenses CSV"
          tone="soft"
          compact
          onPress={() => void shareText(buildExpensesCsv(snapshot), onError, 'expenses.csv')}
          style={styles.flex}
        />
      </View>

      <Card>
        <Text style={styles.cardTitle}>{t.growthTitle}</Text>
        <View style={styles.growthRow}>
          <View style={styles.growthBox}>
            <Text style={styles.growthLabel}>{t.today} ({t.vsYesterday})</Text>
            <Text style={styles.growthVal} numberOfLines={1}>{formatTaka(growth.todaySales)}</Text>
            <Badge
              label={
                growth.salesDeltaPct === null
                  ? '—'
                  : `${growth.salesDeltaPct >= 0 ? '↑ +' : '↓ '}${growth.salesDeltaPct}%`
              }
              tone={
                growth.salesDeltaPct === null
                  ? 'neutral'
                  : growth.salesDeltaPct >= 0
                    ? 'success'
                    : 'danger'
              }
            />
          </View>
          <View style={styles.growthBox}>
            <Text style={styles.growthLabel}>{t.days7} ({t.vsLastWeek})</Text>
            <Text style={styles.growthVal} numberOfLines={1}>{formatTaka(growth.thisWeekSales)}</Text>
            <Badge
              label={
                growth.weekDeltaPct === null
                  ? '—'
                  : `${growth.weekDeltaPct >= 0 ? '↑ +' : '↓ '}${growth.weekDeltaPct}%`
              }
              tone={
                growth.weekDeltaPct === null
                  ? 'neutral'
                  : growth.weekDeltaPct >= 0
                    ? 'success'
                    : 'danger'
              }
            />
          </View>
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Cash Flow</Text>
        <View style={styles.cashRow}>
          <CashBox label="Cash In" value={formatTaka(summary.cashIn)} color={c.success} />
          <CashBox label="Cash Out" value={formatTaka(summary.cashOut)} color={c.danger} />
          <CashBox label="Drawer Now" value={formatTaka(summary.drawerCash)} color={c.ink} />
        </View>
      </Card>

      <Card>
        <View style={styles.trendHeader}>
          <Text style={styles.cardTitle}>{t.trendTitle}</Text>
          <View style={styles.trendToggleWrap}>
            <SegmentedControl<'sales' | 'profit'>
              value={trendMetric}
              onChange={setTrendMetric}
              options={[
                { key: 'sales', label: t.sell },
                { key: 'profit', label: lang === 'en' ? 'Profit' : 'লাভ' },
              ]}
            />
          </View>
        </View>
        <View style={styles.trendChart}>
          {trend.map((pt) => {
            const val = trendMetric === 'sales' ? pt.sales : pt.profit;
            const pct = val === 0 ? 4 : Math.max(8, Math.round((Math.abs(val) / maxTrendVal) * 100));
            const barColor =
              val < 0 ? c.danger : trendMetric === 'sales' ? c.brandYellow : c.success;
            return (
              <View key={pt.dateKey} style={styles.trendCol}>
                <Text style={styles.trendVal} numberOfLines={1}>
                  {val === 0 ? '0' : val >= 1000 ? `${(val / 1000).toFixed(1)}k` : String(Math.round(val))}
                </Text>
                <View style={styles.trendBarTrack}>
                  <View style={[styles.trendBarFill, { height: `${pct}%`, backgroundColor: barColor }]} />
                </View>
                <Text style={styles.trendDate}>{pt.label}</Text>
              </View>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Sales vs Purchases vs Expenses</Text>
        <BarRow label="Sales" amount={summary.totalSales} ratio={summary.totalSales / maxVal} color={c.success} />
        <BarRow label="Purchases" amount={summary.totalPurchases} ratio={summary.totalPurchases / maxVal} color={c.blue} />
        <BarRow label="Expenses" amount={summary.totalExpenses} ratio={summary.totalExpenses / maxVal} color={c.danger} />
        {summary.totalReturns > 0 && (
          <BarRow label="Returns" amount={summary.totalReturns} ratio={summary.totalReturns / maxVal} color={c.warning} />
        )}
        {summary.stockLoss > 0 && (
          <BarRow label="Stock Loss" amount={summary.stockLoss} ratio={summary.stockLoss / maxVal} color={c.purple} />
        )}
      </Card>

      <Card>
        <Text style={styles.cardTitle}>{t.paymentSplit}</Text>
        {paymentSplit.every((p) => p.amount === 0 && p.count === 0) ? (
          <Text style={styles.empty}>No collections in this period.</Text>
        ) : (
          paymentSplit.map((item) => {
            const mc = mcMap[item.method];
            return (
              <BarRow
                key={item.method}
                label={`${mc.label}${item.count > 0 ? ` (${item.count})` : ''}`}
                amount={item.amount}
                ratio={Math.max(0, item.amount) / maxPayVal}
                color={mc.fg}
              />
            );
          })
        )}
      </Card>

      {expenseSplit.length > 0 && (
        <Card>
          <Text style={styles.cardTitle}>{t.expenseByCategory}</Text>
          {expenseSplit.map((item) => (
            <BarRow
              key={item.category}
              label={`${item.category.toUpperCase()} (${item.count})`}
              amount={item.amount}
              ratio={item.amount / maxExpVal}
              color={c.orange}
            />
          ))}
        </Card>
      )}

      <Card>
        <Text style={styles.cardTitle}>Top Selling Products</Text>
        {top.length === 0 ? (
          <Text style={styles.empty}>No sales in this period.</Text>
        ) : (
          top.map((row, index) => (
            <StatLine
              key={row.productName}
              label={`${index + 1}. ${row.productName} (×${row.quantity})`}
              value={formatTaka(row.revenue)}
            />
          ))
        )}
      </Card>

      {customers.length > 0 && (
        <Card>
          <Text style={styles.cardTitle}>{t.topCustomers}</Text>
          {customers.map((row, index) => (
            <StatLine
              key={row.customerName}
              label={`${index + 1}. ${row.customerName} (${row.ordersCount})`}
              value={formatTaka(row.totalSpent)}
            />
          ))}
        </Card>
      )}

      {deadStock.length > 0 && (
        <Card>
          <View style={styles.trendHeader}>
            <Text style={styles.cardTitle}>
              {t.deadStockTitle} ({deadStock.length})
            </Text>
            <Badge label={formatTaka(deadStockCapital)} tone="warning" />
          </View>
          {deadStock.slice(0, 5).map((item) => (
            <StatLine
              key={item.productId}
              label={`${item.productName} (${item.stock} ${item.unit})`}
              value={formatTaka(item.tiedUpCapital)}
            />
          ))}
        </Card>
      )}

      <Card>
        <Text style={styles.cardTitle}>Balance & Wallets (right now)</Text>
        <StatLine label="Cash Drawer (physical)" value={formatTaka(summary.walletBalances.cash)} />
        <StatLine label="bKash wallet" value={formatTaka(summary.walletBalances.bkash)} />
        <StatLine label="Nagad wallet" value={formatTaka(summary.walletBalances.nagad)} />
        <StatLine label="Card / Bank" value={formatTaka(summary.walletBalances.card)} />
        <StatLine label="Total liquid balance" value={formatTaka(summary.totalLiquidBalance)} bold />
        <StatLine label="Inventory value (cost)" value={formatTaka(summary.stockValue)} />
        <StatLine label="Customers owe you" value={formatTaka(summary.customerDue)} />
        <StatLine label="You owe suppliers" value={formatTaka(summary.supplierDue)} />
        <StatLine label="Active EMI remaining" value={formatTaka(summary.activeEmiRemaining)} />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Cash Book ({cashBook.length})</Text>
        {cashBook.length === 0 ? (
          <EmptyState icon="📊" title="No cash movement in this period" />
        ) : (
          shownCashBook.map((entry) => {
            const mc = mcMap[entry.paymentMethod];
            return (
              <View key={entry.id} style={styles.statLine}>
                <View style={styles.flex}>
                  <Text style={styles.statLabel} numberOfLines={1}>
                    {entry.label}
                  </Text>
                  <Text style={styles.statDate}>
                    {formatDate(entry.createdAt)} • {mc.label}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.statVal,
                    { color: entry.direction === 'in' ? c.success : c.danger },
                  ]}
                >
                  {entry.direction === 'in' ? '+' : '-'}
                  {formatTaka(entry.amount)}
                </Text>
              </View>
            );
          })
        )}
        <LoadMoreButton
          shown={shownCashBook.length}
          total={cashBook.length}
          onPress={() => setCashLimit((prev) => prev + CASH_PAGE_SIZE)}
        />
      </Card>
    </ScrollView>
  );
}

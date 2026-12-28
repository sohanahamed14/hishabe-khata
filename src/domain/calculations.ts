// LAYER 1: DOMAIN — Pure business calculations (deterministic, side-effect free).

import type {
  BusinessHealth,
  CashEntry,
  ContactType,
  DailyTrendPoint,
  DashboardSummary,
  DeadStockItem,
  DuePayment,
  EmiPlan,
  ExpenseBreakdownItem,
  ExpenseCategory,
  GlobalSearchResults,
  GrowthComparison,
  HealthGrade,
  HealthTip,
  KhataSnapshot,
  MethodBreakdownItem,
  PartyLedgerEntry,
  PaymentMethod,
  Period,
  Product,
  Quotation,
  ReorderItem,
  Sale,
  SaleReturn,
  ShopProfile,
  TopCustomer,
  TopProduct,
  WalletBalances,
} from './types';

const DAY_MS = 86_400_000;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function roundMoney(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}

export function roundQty(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const r = Math.round(n * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

export function parseLocalizedNumber(raw: string): number {
  let ascii = '';
  for (const ch of raw) {
    const idx = BN_DIGITS.indexOf(ch);
    ascii += idx >= 0 ? String(idx) : ch;
  }
  const cleaned = ascii.replace(/[৳,\s]/g, '');
  if (!cleaned) return NaN;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : NaN;
}

export function computeReturnSummary(
  sale: Sale,
  priorReturns: SaleReturn[],
  returnItems: { productId: string; quantity: number; unitPrice: number }[]
): { returnSubtotal: number; taxAmount: number } {
  let prevReturnTotal = 0;
  let prevTaxRefunded = 0;
  const returnedMap = new Map<string, number>();

  for (const r of priorReturns) {
    prevReturnTotal = roundMoney(prevReturnTotal + r.returnSubtotal);
    prevTaxRefunded = roundMoney(prevTaxRefunded + (r.taxAmount ?? 0));
    for (const it of r.items) {
      returnedMap.set(it.productId, roundQty((returnedMap.get(it.productId) ?? 0) + it.quantity));
    }
  }
  for (const it of returnItems) {
    returnedMap.set(it.productId, roundQty((returnedMap.get(it.productId) ?? 0) + it.quantity));
  }

  const maxRefundable = Math.max(0, roundMoney(sale.totalAmount - prevReturnTotal));
  const remainingTax = Math.max(0, roundMoney((sale.taxAmount ?? 0) - prevTaxRefunded));
  const allReturnedAfter =
    sale.items.length > 0 &&
    sale.items.every((it) => (returnedMap.get(it.productId) ?? 0) >= it.quantity);

  if (allReturnedAfter) {
    return {
      returnSubtotal: maxRefundable,
      taxAmount: Math.min(maxRefundable, remainingTax),
    };
  }

  const rawReturnSubtotal = roundMoney(
    returnItems.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0)
  );
  const discountRatio =
    sale.subtotal > 0 ? Math.max(0, (sale.subtotal - sale.discount) / sale.subtotal) : 1;
  const discountedBase = roundMoney(rawReturnSubtotal * discountRatio);
  const taxAmount =
    sale.taxPercent && sale.taxPercent > 0 && remainingTax > 0
      ? Math.min(remainingTax, roundMoney((discountedBase * sale.taxPercent) / 100))
      : 0;
  const returnSubtotal = Math.min(maxRefundable, roundMoney(discountedBase + taxAmount));
  return {
    returnSubtotal,
    taxAmount: Math.min(taxAmount, returnSubtotal),
  };
}

function compareIsoDesc(a: string, b: string): number {
  return a < b ? 1 : a > b ? -1 : 0;
}

export function toLocalDateKey(date: Date = new Date()): string {
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidDateKey(value: string): boolean {
  const trimmed = value.trim();
  if (!DATE_KEY_RE.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isLowStock(product: Product): boolean {
  return product.stock <= product.lowStockThreshold;
}

export function getExpiryStatus(
  product: Product,
  now: Date = new Date()
): 'none' | 'ok' | 'soon' | 'expired' {
  const raw = product.expiryDate?.trim();
  if (!raw || !isValidDateKey(raw)) return 'none';
  const parsed = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'none';

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diffDays = (parsed.getTime() - startOfToday) / DAY_MS;
  if (diffDays < 0) return 'expired';
  if (diffDays <= 30) return 'soon';
  return 'ok';
}

export function getEmiRemaining(plan: EmiPlan): number {
  const paidInstallments = plan.payments.reduce((sum, p) => sum + p.amount, 0);
  return Math.max(0, roundMoney(plan.totalAmount - plan.downPayment - paidInstallments));
}

export function getNextEmiDueDate(plan: EmiPlan): string | null {
  if (getEmiRemaining(plan) <= 0) return null;
  const start = new Date(plan.startDate);
  if (Number.isNaN(start.getTime())) return null;
  const targetMonthIndex = start.getUTCMonth() + plan.paidCount + 1;
  const targetYear = start.getUTCFullYear() + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const day = Math.min(start.getUTCDate(), lastDay);
  const next = new Date(Date.UTC(targetYear, targetMonth, day));
  return next.toISOString().slice(0, 10);
}

export function inPeriod(iso: string, period: Period, now: Date = new Date()): boolean {
  if (period === 'all') return true;
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return false;
  if (period === 'today') return at.toDateString() === now.toDateString();
  const days = period === 'week' ? 7 : 30;
  const diff = now.getTime() - at.getTime();
  return diff >= 0 && diff <= days * DAY_MS;
}

export function getDaysSince(iso: string, now: Date = new Date()): number {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime()) || Number.isNaN(now.getTime())) return 0;
  const startThen = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
  const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.max(0, Math.floor((startNow - startThen) / DAY_MS));
}

function getVoidedSaleIds(snapshot: KhataSnapshot): Set<string> {
  const ids = new Set<string>();
  for (const s of snapshot.sales) {
    if (s.voided) ids.add(s.id);
  }
  return ids;
}

function methodOf(m?: PaymentMethod): PaymentMethod {
  return m === 'bkash' || m === 'nagad' || m === 'card' ? m : 'cash';
}

// Cash book is DERIVED from existing records — no extra state to keep in sync.
export function buildCashBook(snapshot: KhataSnapshot): CashEntry[] {
  const entries: CashEntry[] = [];
  const voidedSaleIds = getVoidedSaleIds(snapshot);

  for (const sale of snapshot.sales) {
    if (sale.voided || sale.paidAmount <= 0) continue;
    if (sale.paymentSplits && sale.paymentSplits.length > 0) {
      for (const split of sale.paymentSplits) {
        if (split.amount <= 0) continue;
        const pm = methodOf(split.method);
        entries.push({
          id: `sale_${sale.id}_${pm}`,
          label: `Sale (${pm.toUpperCase()})`,
          direction: 'in',
          amount: split.amount,
          paymentMethod: pm,
          createdAt: sale.createdAt,
        });
      }
      continue;
    }
    const pm = methodOf(sale.paymentMethod);
    entries.push({
      id: `sale_${sale.id}`,
      label: `Sale (${pm.toUpperCase()})`,
      direction: 'in',
      amount: sale.paidAmount,
      paymentMethod: pm,
      createdAt: sale.createdAt,
    });
  }
  for (const ret of snapshot.saleReturns ?? []) {
    if (ret.refundAmount <= 0 || voidedSaleIds.has(ret.saleId)) continue;
    const pm = methodOf(ret.paymentMethod);
    entries.push({
      id: `ret_${ret.id}`,
      label: ret.customerName ? `Return refund: ${ret.customerName}` : 'Sale Return Refund',
      direction: 'out',
      amount: ret.refundAmount,
      paymentMethod: pm,
      createdAt: ret.createdAt,
    });
  }
  for (const tr of snapshot.walletTransfers ?? []) {
    if (tr.amount <= 0) continue;
    const from = methodOf(tr.fromMethod);
    const to = methodOf(tr.toMethod);
    const suffix = tr.note ? ` • ${tr.note}` : '';
    entries.push({
      id: `tr_out_${tr.id}`,
      label: `Transfer to ${to.toUpperCase()}${suffix}`,
      direction: 'out',
      amount: tr.amount,
      paymentMethod: from,
      createdAt: tr.createdAt,
    });
    entries.push({
      id: `tr_in_${tr.id}`,
      label: `Transfer from ${from.toUpperCase()}${suffix}`,
      direction: 'in',
      amount: tr.amount,
      paymentMethod: to,
      createdAt: tr.createdAt,
    });
  }
  for (const pay of snapshot.duePayments) {
    const isCustomer = pay.type === 'customer';
    const pm = methodOf(pay.paymentMethod);
    entries.push({
      id: `due_${pay.id}`,
      label: isCustomer ? `Due collected: ${pay.partyName}` : `Paid supplier: ${pay.partyName}`,
      direction: isCustomer ? 'in' : 'out',
      amount: pay.amount,
      paymentMethod: pm,
      createdAt: pay.createdAt,
    });
  }
  for (const purchase of snapshot.purchases) {
    if (purchase.paidAmount <= 0) continue;
    entries.push({
      id: `pur_${purchase.id}`,
      label: `Purchase: ${purchase.productName}`,
      direction: 'out',
      amount: purchase.paidAmount,
      paymentMethod: methodOf(purchase.paymentMethod),
      createdAt: purchase.createdAt,
    });
  }
  for (const expense of snapshot.expenses) {
    entries.push({
      id: `exp_${expense.id}`,
      label: `Expense: ${expense.title}`,
      direction: 'out',
      amount: expense.amount,
      paymentMethod: methodOf(expense.paymentMethod),
      createdAt: expense.createdAt,
    });
  }
  for (const adj of snapshot.cashAdjustments) {
    entries.push({
      id: `adj_${adj.id}`,
      label: adj.note || (adj.direction === 'in' ? 'Cash In' : 'Cash Out'),
      direction: adj.direction,
      amount: adj.amount,
      paymentMethod: methodOf(adj.paymentMethod),
      createdAt: adj.createdAt,
    });
  }
  for (const plan of snapshot.emiPlans) {
    if (plan.downPayment > 0) {
      entries.push({
        id: `emi_down_${plan.id}`,
        label: `EMI Down: ${plan.customerName}`,
        direction: 'in',
        amount: plan.downPayment,
        paymentMethod: methodOf(plan.downPaymentMethod),
        createdAt: plan.startDate,
      });
    }
    for (const p of plan.payments) {
      entries.push({
        id: `emi_pay_${p.id}`,
        label: `EMI Installment: ${plan.customerName}`,
        direction: 'in',
        amount: p.amount,
        paymentMethod: methodOf(p.paymentMethod),
        createdAt: p.paidAt,
      });
    }
  }

  return entries.sort((a, b) => compareIsoDesc(a.createdAt, b.createdAt));
}

export function getSaleReturnedQtyByProduct(
  snapshot: KhataSnapshot,
  saleId: string
): Map<string, number> {
  const map = new Map<string, number>();
  for (const ret of snapshot.saleReturns ?? []) {
    if (ret.saleId !== saleId) continue;
    for (const item of ret.items) {
      map.set(item.productId, roundQty((map.get(item.productId) ?? 0) + item.quantity));
    }
  }
  return map;
}

export function getSaleReturnedTotal(saleReturns: SaleReturn[] | undefined, saleId: string): number {
  let sum = 0;
  for (const ret of saleReturns ?? []) {
    if (ret.saleId === saleId) sum += ret.returnSubtotal;
  }
  return roundMoney(sum);
}

export function computeWalletBalances(snapshot: KhataSnapshot): WalletBalances {
  const balances: WalletBalances = {
    cash: snapshot.openingCash,
    bkash: 0,
    nagad: 0,
    card: 0,
  };
  for (const entry of buildCashBook(snapshot)) {
    const sign = entry.direction === 'in' ? 1 : -1;
    balances[entry.paymentMethod] = roundMoney(balances[entry.paymentMethod] + sign * entry.amount);
  }
  return balances;
}

export function computeDashboardSummary(
  snapshot: KhataSnapshot,
  period: Period = 'all',
  now: Date = new Date()
): DashboardSummary {
  const voidedSaleIds = getVoidedSaleIds(snapshot);
  const sales = snapshot.sales.filter((s) => !s.voided && inPeriod(s.createdAt, period, now));
  const returns = (snapshot.saleReturns ?? []).filter(
    (r) => !voidedSaleIds.has(r.saleId) && inPeriod(r.createdAt, period, now)
  );
  const purchases = snapshot.purchases.filter((p) => inPeriod(p.createdAt, period, now));
  const expenses = snapshot.expenses.filter((e) => inPeriod(e.createdAt, period, now));
  const stockLoss = roundMoney(
    (snapshot.stockLogs ?? [])
      .filter((l) => l.costImpact < 0 && inPeriod(l.createdAt, period, now))
      .reduce((sum, l) => sum + Math.abs(l.costImpact), 0)
  );
  const allCash = buildCashBook(snapshot);
  const cash = allCash.filter((c) => !c.id.startsWith('tr_') && inPeriod(c.createdAt, period, now));

  const grossSales = sales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalReturns = roundMoney(returns.reduce((sum, r) => sum + r.returnSubtotal, 0));
  const returnsExTax = roundMoney(
    returns.reduce((sum, r) => sum + (r.returnSubtotal - (r.taxAmount ?? 0)), 0)
  );
  const returnCogs = returns.reduce(
    (sum, r) => sum + r.items.reduce((inner, i) => inner + i.unitCost * i.quantity, 0),
    0
  );
  const totalSales = roundMoney(Math.max(0, grossSales - totalReturns));
  const netSalesExTax =
    sales.reduce((sum, s) => sum + (s.totalAmount - (s.taxAmount ?? 0)), 0) - returnsExTax;
  const totalCogs =
    sales.reduce(
      (sum, s) => sum + s.items.reduce((inner, i) => inner + i.unitCost * i.quantity, 0),
      0
    ) - returnCogs;
  const totalPurchases = roundMoney(purchases.reduce((sum, p) => sum + p.totalCost, 0));
  const totalExpenses = roundMoney(expenses.reduce((sum, e) => sum + e.amount, 0));
  const grossProfit = roundMoney(netSalesExTax - totalCogs);

  const cashIn = roundMoney(
    cash.filter((c) => c.direction === 'in').reduce((sum, c) => sum + c.amount, 0)
  );
  const cashOut = roundMoney(
    cash.filter((c) => c.direction === 'out').reduce((sum, c) => sum + c.amount, 0)
  );

  const walletBalances: WalletBalances = {
    cash: snapshot.openingCash,
    bkash: 0,
    nagad: 0,
    card: 0,
  };
  for (const c of allCash) {
    walletBalances[c.paymentMethod] = roundMoney(
      walletBalances[c.paymentMethod] + (c.direction === 'in' ? c.amount : -c.amount)
    );
  }
  const totalLiquidBalance = roundMoney(
    walletBalances.cash + walletBalances.bkash + walletBalances.nagad + walletBalances.card
  );

  const sumDue = (type: 'customer' | 'supplier') =>
    roundMoney(snapshot.dues.filter((d) => d.type === type).reduce((sum, d) => sum + d.amount, 0));

  let expiringSoonCount = 0;
  let expiredCount = 0;
  let lowStockCount = 0;
  let stockValue = 0;
  for (const p of snapshot.products) {
    if (isLowStock(p)) lowStockCount++;
    stockValue += p.costPrice * p.stock;
    const status = getExpiryStatus(p, now);
    if (status === 'soon') expiringSoonCount++;
    else if (status === 'expired') expiredCount++;
  }

  return {
    totalSales,
    totalReturns,
    salesCount: sales.length,
    totalPurchases,
    totalExpenses,
    grossProfit,
    netProfit: roundMoney(grossProfit - totalExpenses - stockLoss),
    stockLoss,
    cashIn,
    cashOut,
    cashBalance: roundMoney(cashIn - cashOut),
    customerDue: sumDue('customer'),
    supplierDue: sumDue('supplier'),
    lowStockCount,
    stockValue: roundMoney(stockValue),
    expiringSoonCount,
    expiredCount,
    activeEmiRemaining: roundMoney(snapshot.emiPlans.reduce((sum, p) => sum + getEmiRemaining(p), 0)),
    drawerCash: walletBalances.cash,
    walletBalances,
    totalLiquidBalance,
    pendingNotesCount: snapshot.notes.filter((n) => !n.done).length,
    urgentNotesCount: snapshot.notes.filter((n) => !n.done && n.urgent).length,
  };
}

export function topProducts(
  snapshot: KhataSnapshot,
  period: Period,
  limit = 5,
  now: Date = new Date()
): TopProduct[] {
  const voidedSaleIds = getVoidedSaleIds(snapshot);
  const byName = new Map<string, TopProduct>();
  for (const sale of snapshot.sales) {
    if (sale.voided || !inPeriod(sale.createdAt, period, now)) continue;
    for (const item of sale.items) {
      const row = byName.get(item.productName) ?? {
        productName: item.productName,
        quantity: 0,
        revenue: 0,
      };
      row.quantity = roundQty(row.quantity + item.quantity);
      row.revenue = roundMoney(row.revenue + item.unitPrice * item.quantity);
      byName.set(item.productName, row);
    }
  }
  for (const ret of snapshot.saleReturns ?? []) {
    if (voidedSaleIds.has(ret.saleId) || !inPeriod(ret.createdAt, period, now)) continue;
    for (const item of ret.items) {
      const row = byName.get(item.productName);
      if (!row) continue;
      row.quantity = roundQty(Math.max(0, row.quantity - item.quantity));
      row.revenue = roundMoney(Math.max(0, row.revenue - item.unitPrice * item.quantity));
    }
  }
  return [...byName.values()]
    .filter((r) => r.quantity > 0 && r.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

export function computePaymentBreakdown(
  snapshot: KhataSnapshot,
  period: Period = 'all',
  now: Date = new Date()
): MethodBreakdownItem[] {
  const voidedSaleIds = getVoidedSaleIds(snapshot);
  const methods: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'card'];
  const map: Record<PaymentMethod, MethodBreakdownItem> = {
    cash: { method: 'cash', amount: 0, count: 0 },
    bkash: { method: 'bkash', amount: 0, count: 0 },
    nagad: { method: 'nagad', amount: 0, count: 0 },
    card: { method: 'card', amount: 0, count: 0 },
  };
  for (const sale of snapshot.sales) {
    if (sale.voided || sale.paidAmount <= 0 || !inPeriod(sale.createdAt, period, now)) continue;
    if (sale.paymentSplits && sale.paymentSplits.length > 0) {
      for (const split of sale.paymentSplits) {
        if (split.amount <= 0) continue;
        const pm = methodOf(split.method);
        map[pm].amount = roundMoney(map[pm].amount + split.amount);
        map[pm].count += 1;
      }
      continue;
    }
    const pm = methodOf(sale.paymentMethod);
    map[pm].amount = roundMoney(map[pm].amount + sale.paidAmount);
    map[pm].count += 1;
  }
  for (const ret of snapshot.saleReturns ?? []) {
    if (ret.refundAmount <= 0 || voidedSaleIds.has(ret.saleId) || !inPeriod(ret.createdAt, period, now)) {
      continue;
    }
    const pm = methodOf(ret.paymentMethod);
    map[pm].amount = roundMoney(map[pm].amount - ret.refundAmount);
  }
  return methods.map((m) => map[m]);
}

export function computeExpenseBreakdown(
  snapshot: KhataSnapshot,
  period: Period = 'all',
  now: Date = new Date()
): ExpenseBreakdownItem[] {
  const map = new Map<ExpenseCategory, ExpenseBreakdownItem>();
  for (const exp of snapshot.expenses) {
    if (!inPeriod(exp.createdAt, period, now)) continue;
    const row = map.get(exp.category) ?? { category: exp.category, amount: 0, count: 0 };
    row.amount = roundMoney(row.amount + exp.amount);
    row.count += 1;
    map.set(exp.category, row);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount);
}

export function computeDailyTrend(
  snapshot: KhataSnapshot,
  days = 7,
  now: Date = new Date()
): DailyTrendPoint[] {
  const count = Math.max(1, Math.min(31, Math.floor(days)));
  const voidedSaleIds = getVoidedSaleIds(snapshot);
  const byKey = new Map<
    string,
    {
      label: string;
      grossSales: number;
      salesExTax: number;
      returnsTotal: number;
      returnsExTax: number;
      cogs: number;
      returnCogs: number;
      expenses: number;
      stockLoss: number;
    }
  >();
  const keys: string[] = [];

  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = toLocalDateKey(dt);
    const label = `${dt.getDate()}/${dt.getMonth() + 1}`;
    keys.push(key);
    byKey.set(key, {
      label,
      grossSales: 0,
      salesExTax: 0,
      returnsTotal: 0,
      returnsExTax: 0,
      cogs: 0,
      returnCogs: 0,
      expenses: 0,
      stockLoss: 0,
    });
  }

  for (const sale of snapshot.sales) {
    if (sale.voided) continue;
    const key = toLocalDateKey(new Date(sale.createdAt));
    const bucket = byKey.get(key);
    if (!bucket) continue;
    bucket.grossSales += sale.totalAmount;
    bucket.salesExTax += sale.totalAmount - (sale.taxAmount ?? 0);
    bucket.cogs += sale.items.reduce((s, it) => s + it.unitCost * it.quantity, 0);
  }
  for (const ret of snapshot.saleReturns ?? []) {
    if (voidedSaleIds.has(ret.saleId)) continue;
    const key = toLocalDateKey(new Date(ret.createdAt));
    const bucket = byKey.get(key);
    if (!bucket) continue;
    bucket.returnsTotal += ret.returnSubtotal;
    bucket.returnsExTax += ret.returnSubtotal - (ret.taxAmount ?? 0);
    bucket.returnCogs += ret.items.reduce((s, it) => s + it.unitCost * it.quantity, 0);
  }
  for (const exp of snapshot.expenses) {
    const key = toLocalDateKey(new Date(exp.createdAt));
    const bucket = byKey.get(key);
    if (!bucket) continue;
    bucket.expenses += exp.amount;
  }
  for (const log of snapshot.stockLogs ?? []) {
    if (log.costImpact >= 0) continue;
    const key = toLocalDateKey(new Date(log.createdAt));
    const bucket = byKey.get(key);
    if (!bucket) continue;
    bucket.stockLoss += Math.abs(log.costImpact);
  }

  return keys.map((dateKey) => {
    const b = byKey.get(dateKey)!;
    const sales = roundMoney(Math.max(0, b.grossSales - b.returnsTotal));
    const expenses = roundMoney(b.expenses);
    const gross = b.salesExTax - b.returnsExTax - (b.cogs - b.returnCogs);
    const profit = roundMoney(gross - b.expenses - b.stockLoss);
    return { dateKey, label: b.label, sales, expenses, profit };
  });
}

export function computeDeadStock(
  snapshot: KhataSnapshot,
  days = 30,
  now: Date = new Date()
): DeadStockItem[] {
  const soldIds = new Set<string>();
  const cutoffMs = now.getTime() - Math.max(1, days) * DAY_MS;
  for (const sale of snapshot.sales) {
    if (sale.voided) continue;
    const t = new Date(sale.createdAt).getTime();
    if (Number.isNaN(t) || t < cutoffMs) continue;
    for (const item of sale.items) {
      soldIds.add(item.productId);
    }
  }
  const dead: DeadStockItem[] = [];
  for (const p of snapshot.products) {
    if (p.stock <= 0 || soldIds.has(p.id)) continue;
    dead.push({
      productId: p.id,
      productName: p.name,
      stock: p.stock,
      unit: p.unit ?? 'pcs',
      tiedUpCapital: roundMoney(p.stock * p.costPrice),
    });
  }
  return dead.sort((a, b) => b.tiedUpCapital - a.tiedUpCapital);
}

export function computeOverdueDuesSummary(
  snapshot: KhataSnapshot,
  minDays = 7,
  now: Date = new Date()
): { count: number; totalAmount: number } {
  let count = 0;
  let totalAmount = 0;
  for (const due of snapshot.dues) {
    if (due.type !== 'customer') continue;
    if (getDaysSince(due.updatedAt, now) >= minDays) {
      count += 1;
      totalAmount += due.amount;
    }
  }
  return { count, totalAmount: roundMoney(totalAmount) };
}

export function topCustomers(
  snapshot: KhataSnapshot,
  period: Period = 'all',
  limit = 5,
  now: Date = new Date()
): TopCustomer[] {
  const voidedSaleIds = getVoidedSaleIds(snapshot);
  const byKey = new Map<string, TopCustomer>();
  for (const sale of snapshot.sales) {
    if (sale.voided || !inPeriod(sale.createdAt, period, now)) continue;
    const name = sale.customerName?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const row = byKey.get(key) ?? { customerName: name, ordersCount: 0, totalSpent: 0 };
    row.ordersCount += 1;
    row.totalSpent = roundMoney(row.totalSpent + sale.totalAmount);
    byKey.set(key, row);
  }
  for (const ret of snapshot.saleReturns ?? []) {
    if (voidedSaleIds.has(ret.saleId) || !inPeriod(ret.createdAt, period, now)) continue;
    const name = ret.customerName?.trim();
    if (!name) continue;
    const row = byKey.get(name.toLowerCase());
    if (!row) continue;
    row.totalSpent = roundMoney(Math.max(0, row.totalSpent - ret.returnSubtotal));
  }
  return [...byKey.values()]
    .filter((r) => r.totalSpent > 0)
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, limit);
}

function calcDeltaPct(curr: number, prev: number): number | null {
  if (prev <= 0 && curr <= 0) return null;
  if (prev <= 0) return 100;
  return Math.round(((curr - prev) / prev) * 100);
}

export function computeGrowthComparison(
  snapshot: KhataSnapshot,
  now: Date = new Date()
): GrowthComparison {
  const voidedSaleIds = getVoidedSaleIds(snapshot);
  const todayKey = toLocalDateKey(now);
  const yesterdayDt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterdayDt);

  const nowMs = now.getTime();
  const weekMs = 7 * DAY_MS;

  let todaySales = 0;
  let yesterdaySales = 0;
  let thisWeekSales = 0;
  let prevWeekSales = 0;

  for (const sale of snapshot.sales) {
    if (sale.voided) continue;
    const dt = new Date(sale.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = toLocalDateKey(dt);
    if (key === todayKey) todaySales += sale.totalAmount;
    else if (key === yesterdayKey) yesterdaySales += sale.totalAmount;
    const diff = nowMs - dt.getTime();
    if (diff >= 0 && diff <= weekMs) thisWeekSales += sale.totalAmount;
    else if (diff > weekMs && diff <= 2 * weekMs) prevWeekSales += sale.totalAmount;
  }

  for (const ret of snapshot.saleReturns ?? []) {
    if (voidedSaleIds.has(ret.saleId)) continue;
    const dt = new Date(ret.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = toLocalDateKey(dt);
    if (key === todayKey) todaySales -= ret.returnSubtotal;
    else if (key === yesterdayKey) yesterdaySales -= ret.returnSubtotal;
    const diff = nowMs - dt.getTime();
    if (diff >= 0 && diff <= weekMs) thisWeekSales -= ret.returnSubtotal;
    else if (diff > weekMs && diff <= 2 * weekMs) prevWeekSales -= ret.returnSubtotal;
  }

  const tSales = roundMoney(Math.max(0, todaySales));
  const ySales = roundMoney(Math.max(0, yesterdaySales));
  const wSales = roundMoney(Math.max(0, thisWeekSales));
  const pwSales = roundMoney(Math.max(0, prevWeekSales));

  return {
    todaySales: tSales,
    yesterdaySales: ySales,
    salesDeltaPct: calcDeltaPct(tSales, ySales),
    thisWeekSales: wSales,
    prevWeekSales: pwSales,
    weekDeltaPct: calcDeltaPct(wSales, pwSales),
  };
}

export function searchKhata(
  snapshot: KhataSnapshot,
  query: string,
  limitPerGroup = 5
): GlobalSearchResults {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return { products: [], contacts: [], dues: [], sales: [], quotations: [] };
  }
  const match = (s?: string) => (s ? s.toLowerCase().includes(needle) : false);

  return {
    products: snapshot.products
      .filter((p) => match(p.name) || match(p.sku) || match(p.barcode) || match(p.category))
      .slice(0, limitPerGroup),
    contacts: snapshot.contacts
      .filter((c) => match(c.name) || match(c.phone) || match(c.address))
      .slice(0, limitPerGroup),
    dues: snapshot.dues
      .filter((d) => match(d.partyName) || match(d.phone))
      .slice(0, limitPerGroup),
    sales: snapshot.sales
      .filter(
        (s) =>
          match(s.id) ||
          match(s.customerName) ||
          s.items.some((i) => match(i.productName))
      )
      .slice(0, limitPerGroup),
    quotations: (snapshot.quotations ?? [])
      .filter(
        (q) =>
          match(q.id) ||
          match(q.customerName) ||
          match(q.note) ||
          q.items.some((i) => match(i.productName))
      )
      .slice(0, limitPerGroup),
  };
}

export function describeSale(sale: Sale): string {
  const first = sale.items[0];
  if (!first) return 'Empty sale';
  const extra = sale.items.length > 1 ? ` +${sale.items.length - 1} more` : '';
  return `${first.productName} × ${first.quantity}${extra}`;
}

// Fast pure-JS South Asian / BD grouping (12,34,567.89) — avoids slow Hermes Intl calls in lists.
function groupSouthAsian(intStr: string): string {
  if (intStr.length <= 3) return intStr;
  const lastThree = intStr.slice(-3);
  const rest = intStr.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${lastThree}`;
}

export function formatTaka(amount: number): string {
  const safe = roundMoney(amount);
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const [intPart, decPart] = String(abs).split('.');
  const grouped = groupSouthAsian(intPart ?? '0');
  return decPart ? `${sign}৳${grouped}.${decPart}` : `${sign}৳${grouped}`;
}

export function formatDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const day = String(dt.getDate()).padStart(2, '0');
  return `${MONTHS[dt.getMonth()]} ${day}`;
}

export function buildReceiptText(
  sale: Sale,
  shop: ShopProfile,
  lang: 'en' | 'bn' = 'en'
): string {
  const inv = sale.id.slice(-6).toUpperCase();
  const dt = formatDate(sale.createdAt);
  const itemLines = sale.items.map(
    (i) =>
      `${i.productName}\n  ${i.quantity}${i.unit ? ` ${i.unit}` : ''} x ${formatTaka(i.unitPrice)} = ${formatTaka(i.quantity * i.unitPrice)}`
  );
  const splitDesc =
    sale.paymentSplits && sale.paymentSplits.length > 1
      ? sale.paymentSplits
          .map((sp) => `${sp.method.toUpperCase()} ${formatTaka(sp.amount)}`)
          .join(' + ')
      : sale.paymentMethod.toUpperCase();
  if (lang === 'bn') {
    const lines = [
      shop.shopName,
      shop.phone ? `ফোন: ${shop.phone}` : '',
      `রসিদ: #${inv}  তারিখ: ${dt}`,
      '--------------------------',
      ...itemLines,
      '--------------------------',
      `মোট: ${formatTaka(sale.subtotal)}`,
      sale.discount > 0 ? `ছাড়: -${formatTaka(sale.discount)}` : '',
      sale.taxAmount && sale.taxAmount > 0
        ? `ভ্যাট/ট্যাক্স (${sale.taxPercent ?? 0}%): +${formatTaka(sale.taxAmount)}`
        : '',
      `সর্বমোট: ${formatTaka(sale.totalAmount)}`,
      `পরিশোধ (${splitDesc}): ${formatTaka(sale.paidAmount)}`,
      sale.dueAmount > 0 ? `বাকি: ${formatTaka(sale.dueAmount)}` : '',
      sale.customerName ? `কাস্টমার: ${sale.customerName}` : '',
      'ধন্যবাদ! আবার আসবেন।',
    ];
    return lines.filter((line) => line !== '').join('\n');
  }
  const lines = [
    shop.shopName,
    shop.phone ? `Tel: ${shop.phone}` : '',
    `Invoice: ${inv}  Date: ${dt}`,
    '--------------------------',
    ...itemLines,
    '--------------------------',
    `Subtotal: ${formatTaka(sale.subtotal)}`,
    sale.discount > 0 ? `Discount: -${formatTaka(sale.discount)}` : '',
    sale.taxAmount && sale.taxAmount > 0
      ? `VAT/Tax (${sale.taxPercent ?? 0}%): +${formatTaka(sale.taxAmount)}`
      : '',
    `Total: ${formatTaka(sale.totalAmount)}`,
    `Paid (${splitDesc}): ${formatTaka(sale.paidAmount)}`,
    sale.dueAmount > 0 ? `DUE: ${formatTaka(sale.dueAmount)}` : '',
    sale.customerName ? `Customer: ${sale.customerName}` : '',
    'Thank you!',
  ];
  return lines.filter((line) => line !== '').join('\n');
}

export function buildQuotationText(
  quote: Quotation,
  shop: ShopProfile,
  lang: 'en' | 'bn' = 'en'
): string {
  const ref = quote.id.slice(-6).toUpperCase();
  const dt = formatDate(quote.createdAt);
  const itemLines = quote.items.map(
    (i) =>
      `${i.productName}\n  ${i.quantity}${i.unit ? ` ${i.unit}` : ''} x ${formatTaka(i.unitPrice)} = ${formatTaka(i.quantity * i.unitPrice)}`
  );
  if (lang === 'bn') {
    const lines = [
      shop.shopName,
      shop.phone ? `ফোন: ${shop.phone}` : '',
      `কোটেশন / দরপত্র: #${ref}  তারিখ: ${dt}`,
      quote.validUntil ? `মেয়াদ: ${quote.validUntil} পর্যন্ত` : '',
      quote.customerName ? `কাস্টমার: ${quote.customerName}` : '',
      '--------------------------',
      ...itemLines,
      '--------------------------',
      `মোট: ${formatTaka(quote.subtotal)}`,
      quote.discount > 0 ? `ছাড়: -${formatTaka(quote.discount)}` : '',
      quote.taxAmount && quote.taxAmount > 0
        ? `ভ্যাট/ট্যাক্স (${quote.taxPercent ?? 0}%): +${formatTaka(quote.taxAmount)}`
        : '',
      `আনুমানিক সর্বমোট: ${formatTaka(quote.totalAmount)}`,
      quote.note ? `নোট: ${quote.note}` : '',
      'ধন্যবাদ! এটি একটি মূল্য প্রস্তাব (রসিদ নয়)।',
    ];
    return lines.filter((line) => line !== '').join('\n');
  }
  const lines = [
    shop.shopName,
    shop.phone ? `Tel: ${shop.phone}` : '',
    `QUOTATION: #${ref}  Date: ${dt}`,
    quote.validUntil ? `Valid Until: ${quote.validUntil}` : '',
    quote.customerName ? `Customer: ${quote.customerName}` : '',
    '--------------------------',
    ...itemLines,
    '--------------------------',
    `Subtotal: ${formatTaka(quote.subtotal)}`,
    quote.discount > 0 ? `Discount: -${formatTaka(quote.discount)}` : '',
    quote.taxAmount && quote.taxAmount > 0
      ? `VAT/Tax (${quote.taxPercent ?? 0}%): +${formatTaka(quote.taxAmount)}`
      : '',
    `Estimated Total: ${formatTaka(quote.totalAmount)}`,
    quote.note ? `Note: ${quote.note}` : '',
    'Thank you! (Price estimate only, not an invoice.)',
  ];
  return lines.filter((line) => line !== '').join('\n');
}

export function buildDueReminderText(
  partyName: string,
  amount: number,
  shopName: string,
  lang: 'en' | 'bn' = 'en'
): string {
  if (lang === 'bn') {
    return `আসসালামু আলাইকুম ${partyName}, ${shopName}-এ আপনার বাকি পরিমাণ ${formatTaka(amount)}। অনুগ্রহ করে সুবিধামতো পরিশোধ করুন। ধন্যবাদ।`;
  }
  return `Dear ${partyName}, your due balance at ${shopName} is ${formatTaka(amount)}. Please pay soon. Thank you.`;
}

export function buildEmiReminderText(
  customerName: string,
  installmentAmount: number,
  itemName: string,
  shopName: string,
  nextDue: string | null,
  remaining: number,
  lang: 'en' | 'bn' = 'en'
): string {
  if (lang === 'bn') {
    return `আসসালামু আলাইকুম ${customerName}, ${shopName}-এ আপনার ${itemName}-এর কিস্তি ${formatTaka(installmentAmount)}${nextDue ? ` (${nextDue} তারিখে)` : ''} প্রদেয়। মোট বাকি: ${formatTaka(remaining)}। ধন্যবাদ।`;
  }
  return `Dear ${customerName}, your EMI installment of ${formatTaka(installmentAmount)} for ${itemName} at ${shopName} is due${nextDue ? ` on ${nextDue}` : ''}. Remaining: ${formatTaka(remaining)}.`;
}

export function buildDayEndTallyText(
  snapshot: KhataSnapshot,
  lang: 'en' | 'bn' = 'en',
  now: Date = new Date()
): string {
  const s = computeDashboardSummary(snapshot, 'today', now);
  const split = computePaymentBreakdown(snapshot, 'today', now);
  const byMethod = Object.fromEntries(split.map((item) => [item.method, item.amount])) as Record<
    PaymentMethod,
    number
  >;
  const dueCollected = roundMoney(
    snapshot.duePayments
      .filter((dp) => dp.type === 'customer' && inPeriod(dp.createdAt, 'today', now))
      .reduce((sum, dp) => sum + dp.amount, 0)
  );
  const supplierPaid = roundMoney(
    snapshot.duePayments
      .filter((dp) => dp.type === 'supplier' && inPeriod(dp.createdAt, 'today', now))
      .reduce((sum, dp) => sum + dp.amount, 0)
  );
  let emiCollected = 0;
  for (const plan of snapshot.emiPlans) {
    if (plan.downPayment > 0 && inPeriod(plan.startDate, 'today', now)) {
      emiCollected += plan.downPayment;
    }
    for (const p of plan.payments) {
      if (inPeriod(p.paidAt, 'today', now)) emiCollected += p.amount;
    }
  }
  emiCollected = roundMoney(emiCollected);
  const dateLabel = toLocalDateKey(now);

  if (lang === 'bn') {
    return [
      `${snapshot.shop.shopName} — আজকের হিসাব (${dateLabel})`,
      '==============================',
      `মোট বিক্রি (${s.salesCount}): ${formatTaka(s.totalSales)}`,
      s.totalReturns > 0 ? `রিটার্ন: -${formatTaka(s.totalReturns)}` : '',
      `ক্যাশ: ${formatTaka(byMethod.cash)} | bKash: ${formatTaka(byMethod.bkash)} | Nagad: ${formatTaka(byMethod.nagad)} | কার্ড: ${formatTaka(byMethod.card)}`,
      dueCollected > 0 ? `বাকি আদায়: ${formatTaka(dueCollected)}` : '',
      emiCollected > 0 ? `কিস্তি আদায়: ${formatTaka(emiCollected)}` : '',
      supplierPaid > 0 ? `সাপ্লায়ার পরিশোধ: ${formatTaka(supplierPaid)}` : '',
      `মোট খরচ: ${formatTaka(s.totalExpenses)}`,
      s.stockLoss > 0 ? `স্টক ক্ষতি: -${formatTaka(s.stockLoss)}` : '',
      `নিট লাভ: ${formatTaka(s.netProfit)}`,
      '------------------------------',
      `ক্যাশ ড্রয়ার: ${formatTaka(s.drawerCash)}`,
      `সকল ওয়ালেট: ${formatTaka(s.totalLiquidBalance)}`,
      `মোট কাস্টমার বাকি: ${formatTaka(s.customerDue)}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `${snapshot.shop.shopName} — Day-End Tally (${dateLabel})`,
    '==============================',
    `Today's Sales (${s.salesCount}): ${formatTaka(s.totalSales)}`,
    s.totalReturns > 0 ? `Returns: -${formatTaka(s.totalReturns)}` : '',
    `Cash: ${formatTaka(byMethod.cash)} | bKash: ${formatTaka(byMethod.bkash)} | Nagad: ${formatTaka(byMethod.nagad)} | Card: ${formatTaka(byMethod.card)}`,
    dueCollected > 0 ? `Due Collected: ${formatTaka(dueCollected)}` : '',
    emiCollected > 0 ? `EMI Collected: ${formatTaka(emiCollected)}` : '',
    supplierPaid > 0 ? `Supplier Paid: ${formatTaka(supplierPaid)}` : '',
    `Today's Expenses: ${formatTaka(s.totalExpenses)}`,
    s.stockLoss > 0 ? `Stock Loss: -${formatTaka(s.stockLoss)}` : '',
    `Net Profit: ${formatTaka(s.netProfit)}`,
    '------------------------------',
    `Cash Drawer Now: ${formatTaka(s.drawerCash)}`,
    `All Wallets Total: ${formatTaka(s.totalLiquidBalance)}`,
    `Total Customer Due: ${formatTaka(s.customerDue)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildReportText(
  snapshot: KhataSnapshot,
  period: Period,
  now: Date = new Date(),
  lang: 'en' | 'bn' = 'en'
): string {
  const s = computeDashboardSummary(snapshot, period, now);
  const top = topProducts(snapshot, period, 5, now);

  if (lang === 'bn') {
    const periodLabels: Record<Period, string> = {
      today: 'আজ',
      week: 'গত ৭ দিন',
      month: 'গত ৩০ দিন',
      all: 'সব সময়',
    };
    const lines = [
      `${snapshot.shop.shopName} — ব্যবসার হিসাব বিবরণী (${periodLabels[period]})`,
      `তারিখ: ${formatDate(now.toISOString())}`,
      '==============================',
      `মোট বিক্রি (${s.salesCount}): ${formatTaka(s.totalSales)}`,
      s.totalReturns > 0 ? `রিটার্ন: -${formatTaka(s.totalReturns)}` : '',
      `মোট কেনা: ${formatTaka(s.totalPurchases)}`,
      `মোট খরচ: ${formatTaka(s.totalExpenses)}`,
      s.stockLoss > 0 ? `স্টক ক্ষতি: -${formatTaka(s.stockLoss)}` : '',
      `মোট লাভ (গ্রস): ${formatTaka(s.grossProfit)}`,
      `নিট লাভ: ${formatTaka(s.netProfit)}`,
      '------------------------------',
      `ক্যাশ জমা: ${formatTaka(s.cashIn)}`,
      `ক্যাশ খরচ: ${formatTaka(s.cashOut)}`,
      `ক্যাশ ড্রয়ার: ${formatTaka(s.drawerCash)}`,
      `bKash: ${formatTaka(s.walletBalances.bkash)} | Nagad: ${formatTaka(s.walletBalances.nagad)} | কার্ড: ${formatTaka(s.walletBalances.card)}`,
      `মোট লিকুইড ব্যালেন্স: ${formatTaka(s.totalLiquidBalance)}`,
      '------------------------------',
      `স্টক মূল্য (ক্রয়মূল্যে): ${formatTaka(s.stockValue)}`,
      `কাস্টমার বাকি (পাওনা): ${formatTaka(s.customerDue)}`,
      `সাপ্লায়ার বাকি (দেনা): ${formatTaka(s.supplierDue)}`,
      `চলমান কিস্তি বাকি: ${formatTaka(s.activeEmiRemaining)}`,
    ];
    if (top.length > 0) {
      lines.push('------------------------------', 'শীর্ষ বিক্রিত পণ্য:');
      top.forEach((p, idx) => {
        lines.push(`${idx + 1}. ${p.productName} (x${p.quantity}) — ${formatTaka(p.revenue)}`);
      });
    }
    return lines.filter((line) => line !== '').join('\n');
  }

  const periodLabels: Record<Period, string> = {
    today: 'Today',
    week: 'Last 7 Days',
    month: 'Last 30 Days',
    all: 'All Time',
  };

  const lines = [
    `${snapshot.shop.shopName} — Business Statement (${periodLabels[period]})`,
    `Generated: ${formatDate(now.toISOString())}`,
    '==============================',
    `Sales (${s.salesCount}): ${formatTaka(s.totalSales)}`,
    s.totalReturns > 0 ? `Returns: -${formatTaka(s.totalReturns)}` : '',
    `Purchases: ${formatTaka(s.totalPurchases)}`,
    `Expenses: ${formatTaka(s.totalExpenses)}`,
    s.stockLoss > 0 ? `Stock Loss (Damage/Exp): -${formatTaka(s.stockLoss)}` : '',
    `Gross Profit: ${formatTaka(s.grossProfit)}`,
    `Net Profit: ${formatTaka(s.netProfit)}`,
    '------------------------------',
    `Cash In: ${formatTaka(s.cashIn)}`,
    `Cash Out: ${formatTaka(s.cashOut)}`,
    `Drawer Cash: ${formatTaka(s.drawerCash)}`,
    `bKash: ${formatTaka(s.walletBalances.bkash)} | Nagad: ${formatTaka(s.walletBalances.nagad)} | Card: ${formatTaka(s.walletBalances.card)}`,
    `Total Liquid Balance: ${formatTaka(s.totalLiquidBalance)}`,
    '------------------------------',
    `Stock Value (Cost): ${formatTaka(s.stockValue)}`,
    `Customer Due (Receivable): ${formatTaka(s.customerDue)}`,
    `Supplier Due (Payable): ${formatTaka(s.supplierDue)}`,
    `Active EMI Remaining: ${formatTaka(s.activeEmiRemaining)}`,
  ];

  if (top.length > 0) {
    lines.push('------------------------------', 'Top Selling Products:');
    top.forEach((p, idx) => {
      lines.push(`${idx + 1}. ${p.productName} (x${p.quantity}) — ${formatTaka(p.revenue)}`);
    });
  }

  return lines.filter((line) => line !== '').join('\n');
}

export function buildPartyLedger(
  snapshot: KhataSnapshot,
  partyName: string,
  type: ContactType
): { entries: PartyLedgerEntry[]; currentDue: number } {
  const needle = partyName.trim().toLowerCase();
  const entries: PartyLedgerEntry[] = [];
  const voidedSaleIds = getVoidedSaleIds(snapshot);

  if (type === 'customer') {
    for (const sale of snapshot.sales) {
      if (sale.voided || sale.customerName?.trim().toLowerCase() !== needle) continue;
      entries.push({
        id: `sale_${sale.id}`,
        date: sale.createdAt,
        label: `Sale: ${describeSale(sale)}`,
        debit: sale.totalAmount,
        credit: sale.paidAmount,
      });
    }
    for (const ret of snapshot.saleReturns ?? []) {
      if (voidedSaleIds.has(ret.saleId) || ret.customerName?.trim().toLowerCase() !== needle) continue;
      const refundTag = ret.refundAmount > 0 ? ` (Refunded ${formatTaka(ret.refundAmount)})` : '';
      entries.push({
        id: `ret_${ret.id}`,
        date: ret.createdAt,
        label: `Return${ret.reason ? `: ${ret.reason}` : ''}${refundTag}`,
        debit: 0,
        credit: ret.dueReduced,
      });
    }
  } else {
    for (const purchase of snapshot.purchases) {
      if (purchase.supplierName.trim().toLowerCase() !== needle) continue;
      entries.push({
        id: `pur_${purchase.id}`,
        date: purchase.createdAt,
        label: `Purchase: ${purchase.productName} × ${purchase.quantity}`,
        debit: purchase.paidAmount,
        credit: purchase.totalCost,
      });
    }
  }

  for (const md of snapshot.manualDues ?? []) {
    if (md.type !== type || md.partyName.trim().toLowerCase() !== needle) continue;
    entries.push({
      id: `md_${md.id}`,
      date: md.createdAt,
      label: md.note ? `Baki: ${md.note}` : 'Opening / Manual Baki',
      debit: type === 'customer' ? md.amount : 0,
      credit: type === 'customer' ? 0 : md.amount,
    });
  }

  for (const pay of snapshot.duePayments) {
    if (pay.type !== type || pay.partyName.trim().toLowerCase() !== needle) continue;
    entries.push({
      id: `dp_${pay.id}`,
      date: pay.createdAt,
      label: type === 'customer' ? 'Due Collected' : 'Supplier Paid',
      debit: type === 'customer' ? 0 : pay.amount,
      credit: type === 'customer' ? pay.amount : 0,
    });
  }

  entries.sort((a, b) => compareIsoDesc(a.date, b.date));
  const currentDue =
    snapshot.dues.find((d) => d.type === type && d.partyName.trim().toLowerCase() === needle)
      ?.amount ?? 0;

  return { entries, currentDue };
}

export function buildPartyStatementText(
  snapshot: KhataSnapshot,
  partyName: string,
  type: ContactType,
  lang: 'en' | 'bn' = 'en'
): string {
  const { entries, currentDue } = buildPartyLedger(snapshot, partyName, type);
  if (lang === 'bn') {
    const lines = [
      `${snapshot.shop.shopName} — ${type === 'customer' ? 'কাস্টমার' : 'সাপ্লায়ার'} হিসাব বিবরণী`,
      `নাম: ${partyName}`,
      `বর্তমান বাকি: ${formatTaka(currentDue)}`,
      '--------------------------',
      ...entries.slice(0, 15).map((e) => {
        const bill = type === 'customer' ? e.debit : e.credit;
        const paid = type === 'customer' ? e.credit : e.debit;
        const parts = [
          `${formatDate(e.date)} • ${e.label}`,
          bill > 0 ? `বিল: ${formatTaka(bill)}` : '',
          paid > 0 ? `পরিশোধ: ${formatTaka(paid)}` : '',
        ].filter(Boolean);
        return parts.join(' | ');
      }),
      '--------------------------',
      'ধন্যবাদ!',
    ];
    return lines.join('\n');
  }

  const lines = [
    `${snapshot.shop.shopName} — ${type === 'customer' ? 'Customer' : 'Supplier'} Statement`,
    `Party: ${partyName}`,
    `Current Balance: ${formatTaka(currentDue)}`,
    '--------------------------',
    ...entries.slice(0, 15).map((e) => {
      const bill = type === 'customer' ? e.debit : e.credit;
      const paid = type === 'customer' ? e.credit : e.debit;
      const parts = [
        `${formatDate(e.date)} • ${e.label}`,
        bill > 0 ? `Bill: ${formatTaka(bill)}` : '',
        paid > 0 ? `Paid: ${formatTaka(paid)}` : '',
      ].filter(Boolean);
      return parts.join(' | ');
    }),
    '--------------------------',
    'Thank you!',
  ];
  return lines.join('\n');
}

export function buildReorderList(
  products: Product[],
  now: Date = new Date()
): ReorderItem[] {
  const list: ReorderItem[] = [];
  for (const p of products) {
    const low = isLowStock(p);
    const exp = getExpiryStatus(p, now);
    if (!low && exp !== 'soon' && exp !== 'expired') continue;
    const suggestedQty = Math.max(5, p.lowStockThreshold * 3 - p.stock);
    list.push({
      productId: p.id,
      productName: p.name,
      currentStock: p.stock,
      suggestedQty,
      estimatedCost: suggestedQty * p.costPrice,
      reason: low ? 'low-stock' : 'expiring',
    });
  }
  return list;
}

export function buildReorderText(items: ReorderItem[], shopName: string): string {
  const totalCost = items.reduce((sum, i) => sum + i.estimatedCost, 0);
  const lines = [
    `${shopName} — Purchase Reorder List`,
    '--------------------------',
    ...items.map(
      (i, idx) =>
        `${idx + 1}. ${i.productName} — Order ${i.suggestedQty} (Current: ${i.currentStock}, Est: ${formatTaka(i.estimatedCost)})`
    ),
    '--------------------------',
    `Total Estimated Cost: ${formatTaka(totalCost)}`,
  ];
  return lines.join('\n');
}

function csvEscape(val: string | number | undefined): string {
  if (val === undefined) return '';
  let s = String(val);
  if (typeof val === 'string' && /^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildSalesCsv(snapshot: KhataSnapshot): string {
  const header = 'Date,Invoice,Items,Subtotal,Discount,Tax,Total,Paid,Due,Returned,Method,Customer,Status';
  const rows = snapshot.sales.map((s) => {
    const returned = s.voided ? 0 : getSaleReturnedTotal(snapshot.saleReturns, s.id);
    const status = s.voided ? 'VOIDED' : returned > 0 ? 'RETURNED' : 'OK';
    return [
      toLocalDateKey(new Date(s.createdAt)),
      s.id.slice(-6).toUpperCase(),
      s.items.map((i) => `${i.productName} x${i.quantity}`).join('; '),
      s.subtotal,
      s.discount,
      s.taxAmount ?? 0,
      s.totalAmount,
      s.paidAmount,
      s.dueAmount,
      returned,
      s.paymentSplits && s.paymentSplits.length > 1
        ? s.paymentSplits.map((sp) => sp.method.toUpperCase()).join('+')
        : s.paymentMethod.toUpperCase(),
      s.customerName ?? '',
      status,
    ]
      .map(csvEscape)
      .join(',');
  });
  return [header, ...rows].join('\n');
}

export function buildStockCsv(snapshot: KhataSnapshot): string {
  const header = 'SKU,Barcode,Name,Category,Unit,Cost,Sell,Stock,LowStockAt,Expiry,WarrantyMonths';
  const rows = snapshot.products.map((p) =>
    [
      p.sku,
      p.barcode ?? '',
      p.name,
      p.category,
      p.unit ?? 'pcs',
      p.costPrice,
      p.sellPrice,
      p.stock,
      p.lowStockThreshold,
      p.expiryDate ?? '',
      p.warrantyMonths ?? '',
    ]
      .map(csvEscape)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildDuesCsv(snapshot: KhataSnapshot, now: Date = new Date()): string {
  const header = 'Type,Party,Phone,Amount,DaysPending,UpdatedAt';
  const rows = snapshot.dues.map((d) =>
    [
      d.type.toUpperCase(),
      d.partyName,
      d.phone,
      d.amount,
      getDaysSince(d.updatedAt, now),
      toLocalDateKey(new Date(d.updatedAt)),
    ]
      .map(csvEscape)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildExpensesCsv(snapshot: KhataSnapshot): string {
  const header = 'Date,Title,Category,Amount,Wallet';
  const rows = snapshot.expenses.map((e) =>
    [
      toLocalDateKey(new Date(e.createdAt)),
      e.title,
      e.category.toUpperCase(),
      e.amount,
      methodOf(e.paymentMethod).toUpperCase(),
    ]
      .map(csvEscape)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildDuePaymentReceiptText(
  payment: DuePayment,
  remainingAfter: number,
  shop: ShopProfile,
  lang: 'en' | 'bn' = 'en'
): string {
  const safeRemaining = Math.max(0, roundMoney(remainingAfter));
  const previousBalance = roundMoney(safeRemaining + payment.amount);
  const method = (payment.paymentMethod ?? 'cash').toUpperCase();
  const dt = formatDate(payment.createdAt);
  const isCustomer = payment.type === 'customer';

  if (lang === 'bn') {
    const title = isCustomer ? 'বাকি পরিশোধের রসিদ' : 'সাপ্লায়ার পেমেন্ট রসিদ';
    const lines = [
      shop.shopName,
      shop.phone ? `ফোন: ${shop.phone}` : '',
      `${title}  তারিখ: ${dt}`,
      '--------------------------',
      `${isCustomer ? 'কাস্টমার' : 'সাপ্লায়ার'}: ${payment.partyName}`,
      `পূর্বের বাকি: ${formatTaka(previousBalance)}`,
      `পরিশোধ (${method}): ${formatTaka(payment.amount)}`,
      safeRemaining <= 0
        ? 'অবশিষ্ট বাকি: ৳0 (সম্পূর্ণ পরিশোধিত ✓)'
        : `অবশিষ্ট বাকি: ${formatTaka(safeRemaining)}`,
      '--------------------------',
      'ধন্যবাদ!',
    ];
    return lines.filter((line) => line !== '').join('\n');
  }

  const title = isCustomer ? 'DUE PAYMENT RECEIPT' : 'SUPPLIER PAYMENT RECEIPT';
  const lines = [
    shop.shopName,
    shop.phone ? `Tel: ${shop.phone}` : '',
    `${title}  Date: ${dt}`,
    '--------------------------',
    `${isCustomer ? 'Customer' : 'Supplier'}: ${payment.partyName}`,
    `Previous Balance: ${formatTaka(previousBalance)}`,
    `Paid (${method}): ${formatTaka(payment.amount)}`,
    safeRemaining <= 0
      ? 'Remaining Balance: ৳0 (SETTLED IN FULL ✓)'
      : `Remaining Balance: ${formatTaka(safeRemaining)}`,
    '--------------------------',
    'Thank you!',
  ];
  return lines.filter((line) => line !== '').join('\n');
}

export function buildPriceListText(
  products: Product[],
  shop: ShopProfile,
  lang: 'en' | 'bn' = 'en'
): string {
  const inStock = products.filter((p) => p.stock > 0);
  const dt = formatDate(new Date().toISOString());
  const header =
    lang === 'bn'
      ? [
          `${shop.shopName} — মূল্য তালিকা (${dt})`,
          shop.phone ? `ফোন: ${shop.phone}` : '',
          '--------------------------',
        ].filter(Boolean)
      : [
          `${shop.shopName} — Price List (${dt})`,
          shop.phone ? `Tel: ${shop.phone}` : '',
          '--------------------------',
        ].filter(Boolean);

  if (inStock.length === 0) {
    header.push(lang === 'bn' ? 'বর্তমানে কোনো পণ্য স্টকে নেই।' : 'No in-stock products available.');
    return header.join('\n');
  }

  const grouped = new Map<string, Product[]>();
  for (const p of inStock) {
    const cat = p.category?.trim() || 'General';
    const arr = grouped.get(cat) ?? [];
    arr.push(p);
    grouped.set(cat, arr);
  }

  const lines = [...header];
  const sortedCats = [...grouped.keys()].sort((a, b) => a.localeCompare(b));
  for (const cat of sortedCats) {
    lines.push(`[${cat}]`);
    const items = grouped.get(cat)!.sort((a, b) => a.name.localeCompare(b.name));
    for (const p of items) {
      lines.push(`• ${p.name} — ${formatTaka(p.sellPrice)} / ${p.unit ?? 'pcs'}`);
    }
  }
  return lines.join('\n');
}

export function getFastMovingProducts(
  snapshot: KhataSnapshot,
  limit = 6,
  now: Date = new Date()
): Product[] {
  const stats = new Map<string, { qty: number; revenue: number }>();
  for (const sale of snapshot.sales) {
    if (sale.voided || !inPeriod(sale.createdAt, 'month', now)) continue;
    for (const item of sale.items) {
      const prev = stats.get(item.productId) ?? { qty: 0, revenue: 0 };
      prev.qty = roundQty(prev.qty + item.quantity);
      prev.revenue = roundMoney(prev.revenue + item.unitPrice * item.quantity);
      stats.set(item.productId, prev);
    }
  }

  return snapshot.products
    .filter((p) => p.stock > 0 && (stats.get(p.id)?.qty ?? 0) > 0)
    .sort((a, b) => {
      const sa = stats.get(a.id)!;
      const sb = stats.get(b.id)!;
      if (sb.qty !== sa.qty) return sb.qty - sa.qty;
      return sb.revenue - sa.revenue;
    })
    .slice(0, limit);
}

export function computeDueEmis(
  snapshot: KhataSnapshot,
  now: Date = new Date()
): { count: number; totalDueAmount: number; planIds: string[] } {
  const todayKey = toLocalDateKey(now);
  let count = 0;
  let totalDueAmount = 0;
  const planIds: string[] = [];
  for (const plan of snapshot.emiPlans) {
    const remaining = getEmiRemaining(plan);
    if (remaining <= 0) continue;
    const nextDue = getNextEmiDueDate(plan);
    if (nextDue && nextDue <= todayKey) {
      count += 1;
      totalDueAmount += Math.min(plan.installmentAmount, remaining);
      planIds.push(plan.id);
    }
  }
  return { count, totalDueAmount: roundMoney(totalDueAmount), planIds };
}

export function buildOverdueSummaryText(
  snapshot: KhataSnapshot,
  minDays = 7,
  lang: 'en' | 'bn' = 'en',
  now: Date = new Date()
): string {
  const items = snapshot.dues
    .filter((d) => d.type === 'customer' && getDaysSince(d.updatedAt, now) >= minDays)
    .sort((a, b) => b.amount - a.amount);
  const total = roundMoney(items.reduce((sum, d) => sum + d.amount, 0));
  const dt = toLocalDateKey(now);

  if (lang === 'bn') {
    if (items.length === 0) {
      return `${snapshot.shop.shopName} — ${minDays}+ দিনের কোনো বকেয়া বাকি নেই। (${dt})`;
    }
    return [
      `${snapshot.shop.shopName} — বকেয়া আদায়ের তালিকা (${dt})`,
      `${minDays}+ দিন পুরনো: ${items.length} জন • মোট ${formatTaka(total)}`,
      '--------------------------',
      ...items.map(
        (d, idx) =>
          `${idx + 1}. ${d.partyName}${d.phone ? ` (${d.phone})` : ''} — ${formatTaka(d.amount)} • ${getDaysSince(d.updatedAt, now)} দিন`
      ),
      '--------------------------',
      'অনুগ্রহ করে সুবিধামতো পরিশোধের জন্য যোগাযোগ করুন।',
    ].join('\n');
  }

  if (items.length === 0) {
    return `${snapshot.shop.shopName} — No overdue customer dues (${minDays}d+). (${dt})`;
  }
  return [
    `${snapshot.shop.shopName} — Overdue Collection List (${dt})`,
    `Pending ${minDays}d+: ${items.length} account(s) • Total ${formatTaka(total)}`,
    '--------------------------',
    ...items.map(
      (d, idx) =>
        `${idx + 1}. ${d.partyName}${d.phone ? ` (${d.phone})` : ''} — ${formatTaka(d.amount)} • ${getDaysSince(d.updatedAt, now)}d`
    ),
    '--------------------------',
    'Please follow up to collect pending dues.',
  ].join('\n');
}

export function computeBusinessHealth(
  snapshot: KhataSnapshot,
  lang: 'en' | 'bn' = 'en',
  now: Date = new Date()
): BusinessHealth {
  const summary = computeDashboardSummary(snapshot, 'month', now);
  const overdue = computeOverdueDuesSummary(snapshot, 7, now);
  const dueEmis = computeDueEmis(snapshot, now);
  const deadStock = computeDeadStock(snapshot, 30, now);
  const outOfStockCount = snapshot.products.filter((p) => p.stock <= 0).length;

  let profitability = 15;
  if (summary.totalSales > 0) {
    const margin = summary.netProfit / summary.totalSales;
    profitability =
      margin >= 0.2 ? 25 : margin >= 0.12 ? 21 : margin >= 0.05 ? 16 : margin >= 0 ? 10 : 4;
  }

  let creditControl = 25;
  creditControl -= Math.min(15, overdue.count * 4);
  if (summary.totalSales > 0 && summary.customerDue > summary.totalSales * 0.5) creditControl -= 6;
  if (dueEmis.count > 0) creditControl -= Math.min(6, dueEmis.count * 3);
  creditControl = Math.max(0, Math.min(25, creditControl));

  let stockHygiene = 15;
  if (snapshot.products.length > 0) {
    stockHygiene = 25;
    stockHygiene -= Math.min(12, summary.expiredCount * 6);
    stockHygiene -= Math.min(8, summary.lowStockCount * 2);
    stockHygiene -= Math.min(5, outOfStockCount * 3);
    stockHygiene = Math.max(0, Math.min(25, stockHygiene));
  }

  const obligations = summary.supplierDue + summary.totalExpenses;
  let cashCushion = summary.totalLiquidBalance >= 0 ? 25 : 10;
  if (obligations > 0) {
    const ratio = summary.totalLiquidBalance / obligations;
    cashCushion =
      ratio >= 1.5 ? 25 : ratio >= 1.0 ? 20 : ratio >= 0.5 ? 14 : ratio >= 0 ? 8 : 3;
  }

  const score = Math.max(0, Math.min(100, profitability + creditControl + stockHygiene + cashCushion));
  const grade: HealthGrade =
    score >= 85 ? 'excellent' : score >= 65 ? 'good' : score >= 45 ? 'attention' : 'critical';

  const tips: HealthTip[] = [];
  if (summary.expiredCount > 0) {
    tips.push({
      id: 'expired',
      text:
        lang === 'bn'
          ? `${summary.expiredCount} টি পণ্যের মেয়াদ শেষ — স্টক থেকে সরিয়ে নিন।`
          : `${summary.expiredCount} expired product(s) — review & adjust stock.`,
      tone: 'danger',
      targetScreen: 'stock',
    });
  }
  if (overdue.count > 0) {
    tips.push({
      id: 'overdue',
      text:
        lang === 'bn'
          ? `${overdue.count} জনের বাকি ৭+ দিনের পুরনো (${formatTaka(overdue.totalAmount)}) — তাগাদা পাঠান।`
          : `${overdue.count} overdue due(s) (7d+, ${formatTaka(overdue.totalAmount)}) — send reminders.`,
      tone: 'danger',
      targetScreen: 'due',
    });
  }
  if (dueEmis.count > 0) {
    tips.push({
      id: 'emi',
      text:
        lang === 'bn'
          ? `${dueEmis.count} টি কিস্তি প্রদেয় (${formatTaka(dueEmis.totalDueAmount)}) — আদায় করুন।`
          : `${dueEmis.count} EMI installment(s) due (${formatTaka(dueEmis.totalDueAmount)}) — collect now.`,
      tone: 'warning',
      targetScreen: 'emi',
    });
  }
  if (summary.lowStockCount > 0) {
    tips.push({
      id: 'low_stock',
      text:
        lang === 'bn'
          ? `${summary.lowStockCount} টি পণ্যের স্টক কম — রিস্টক করুন।`
          : `${summary.lowStockCount} low-stock item(s) — plan reorder soon.`,
      tone: 'warning',
      targetScreen: 'stock',
    });
  }
  if (summary.netProfit < 0) {
    tips.push({
      id: 'neg_profit',
      text:
        lang === 'bn'
          ? `গত ৩০ দিনে নিট লোকসান ${formatTaka(summary.netProfit)} — খরচ পর্যালোচনা করুন।`
          : `30-day net profit is negative (${formatTaka(summary.netProfit)}) — review expenses.`,
      tone: 'danger',
      targetScreen: 'expense',
    });
  }
  if (deadStock.length > 0) {
    const cap = roundMoney(deadStock.reduce((s, d) => s + d.tiedUpCapital, 0));
    tips.push({
      id: 'dead_stock',
      text:
        lang === 'bn'
          ? `${deadStock.length} টি ধীরগতির পণ্যে ${formatTaka(cap)} আটকে আছে — ছাড়ে বিক্রি করুন।`
          : `${deadStock.length} slow-moving item(s) tie up ${formatTaka(cap)} — consider promos.`,
      tone: 'info',
      targetScreen: 'report',
    });
  }

  const finalTips: HealthTip[] =
    tips.length > 0
      ? tips.slice(0, 3)
      : [
          {
            id: 'all_good',
            text:
              lang === 'bn'
                ? 'সব হিসাব ভালো অবস্থায় আছে — প্রতিদিন বিক্রি লিখে রাখুন।'
                : 'All metrics look healthy — keep logging daily sales.',
            tone: 'success',
            targetScreen: 'report',
          },
        ];

  return {
    score,
    grade,
    pillars: { profitability, creditControl, stockHygiene, cashCushion },
    tips: finalTips,
  };
}

// LAYER 1: DOMAIN — Pure business calculations (deterministic, side-effect free).

import type {
  CashEntry,
  DashboardSummary,
  KhataSnapshot,
  Period,
  Product,
  Sale,
  ShopProfile,
  TopProduct,
} from './types';

const DAY_MS = 86_400_000;

export function isLowStock(product: Product): boolean {
  return product.stock <= product.lowStockThreshold;
}

export function inPeriod(iso: string, period: Period, now: Date = new Date()): boolean {
  if (period === 'all') return true;
  const at = new Date(iso);
  if (period === 'today') return at.toDateString() === now.toDateString();
  const days = period === 'week' ? 7 : 30;
  return now.getTime() - at.getTime() <= days * DAY_MS;
}

// Cash book is DERIVED from existing records — no extra state to keep in sync.
export function buildCashBook(snapshot: KhataSnapshot): CashEntry[] {
  const entries: CashEntry[] = [];

  for (const sale of snapshot.sales) {
    if (sale.voided || sale.paidAmount <= 0) continue;
    entries.push({
      id: `sale_${sale.id}`,
      label: `Sale (${sale.paymentMethod.toUpperCase()})`,
      direction: 'in',
      amount: sale.paidAmount,
      createdAt: sale.createdAt,
    });
  }
  for (const pay of snapshot.duePayments) {
    const isCustomer = pay.type === 'customer';
    entries.push({
      id: `due_${pay.id}`,
      label: isCustomer ? `Due collected: ${pay.partyName}` : `Paid supplier: ${pay.partyName}`,
      direction: isCustomer ? 'in' : 'out',
      amount: pay.amount,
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
      createdAt: purchase.createdAt,
    });
  }
  for (const expense of snapshot.expenses) {
    entries.push({
      id: `exp_${expense.id}`,
      label: `Expense: ${expense.title}`,
      direction: 'out',
      amount: expense.amount,
      createdAt: expense.createdAt,
    });
  }

  return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function computeDashboardSummary(
  snapshot: KhataSnapshot,
  period: Period = 'all',
  now: Date = new Date()
): DashboardSummary {
  const sales = snapshot.sales.filter((s) => !s.voided && inPeriod(s.createdAt, period, now));
  const purchases = snapshot.purchases.filter((p) => inPeriod(p.createdAt, period, now));
  const expenses = snapshot.expenses.filter((e) => inPeriod(e.createdAt, period, now));
  const cash = buildCashBook(snapshot).filter((c) => inPeriod(c.createdAt, period, now));

  const totalSales = sales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalCogs = sales.reduce(
    (sum, s) => sum + s.items.reduce((inner, i) => inner + i.unitCost * i.quantity, 0),
    0
  );
  const totalPurchases = purchases.reduce((sum, p) => sum + p.totalCost, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const grossProfit = totalSales - totalCogs;

  const cashIn = cash.filter((c) => c.direction === 'in').reduce((sum, c) => sum + c.amount, 0);
  const cashOut = cash.filter((c) => c.direction === 'out').reduce((sum, c) => sum + c.amount, 0);

  const sumDue = (type: 'customer' | 'supplier') =>
    snapshot.dues.filter((d) => d.type === type).reduce((sum, d) => sum + d.amount, 0);

  return {
    totalSales,
    salesCount: sales.length,
    totalPurchases,
    totalExpenses,
    grossProfit,
    netProfit: grossProfit - totalExpenses,
    cashIn,
    cashOut,
    cashBalance: cashIn - cashOut,
    customerDue: sumDue('customer'),
    supplierDue: sumDue('supplier'),
    lowStockCount: snapshot.products.filter(isLowStock).length,
    stockValue: snapshot.products.reduce((sum, p) => sum + p.costPrice * p.stock, 0),
  };
}

export function topProducts(
  snapshot: KhataSnapshot,
  period: Period,
  limit = 5,
  now: Date = new Date()
): TopProduct[] {
  const byName = new Map<string, TopProduct>();
  for (const sale of snapshot.sales) {
    if (sale.voided || !inPeriod(sale.createdAt, period, now)) continue;
    for (const item of sale.items) {
      const row = byName.get(item.productName) ?? {
        productName: item.productName,
        quantity: 0,
        revenue: 0,
      };
      row.quantity += item.quantity;
      row.revenue += item.unitPrice * item.quantity;
      byName.set(item.productName, row);
    }
  }
  return [...byName.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

export function describeSale(sale: Sale): string {
  const first = sale.items[0];
  if (!first) return 'Empty sale';
  const extra = sale.items.length > 1 ? ` +${sale.items.length - 1} more` : '';
  return `${first.productName} × ${first.quantity}${extra}`;
}

export function formatTaka(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}৳${Math.abs(amount).toLocaleString('en-BD')}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toDateString().slice(4, 10);
}

export function buildReceiptText(sale: Sale, shop: ShopProfile): string {
  const lines = [
    shop.shopName,
    shop.phone ? `Tel: ${shop.phone}` : '',
    `Invoice: ${sale.id.slice(-6).toUpperCase()}  Date: ${formatDate(sale.createdAt)}`,
    '--------------------------',
    ...sale.items.map(
      (i) => `${i.productName}\n  ${i.quantity} x ${formatTaka(i.unitPrice)} = ${formatTaka(i.quantity * i.unitPrice)}`
    ),
    '--------------------------',
    `Subtotal: ${formatTaka(sale.subtotal)}`,
    sale.discount > 0 ? `Discount: -${formatTaka(sale.discount)}` : '',
    `Total: ${formatTaka(sale.totalAmount)}`,
    `Paid (${sale.paymentMethod.toUpperCase()}): ${formatTaka(sale.paidAmount)}`,
    sale.dueAmount > 0 ? `DUE: ${formatTaka(sale.dueAmount)}` : '',
    sale.customerName ? `Customer: ${sale.customerName}` : '',
    'Thank you!',
  ];
  return lines.filter((line) => line !== '').join('\n');
}

// Pure unit tests for Domain & Application layers — plain Node.js, no React, no Android.
// Run: npm test

import assert from 'node:assert/strict';
import test from 'node:test';
import { createKhataUseCases } from '../src/application/useCases.ts';
import {
  buildCashBook,
  buildDayEndTallyText,
  buildDuePaymentReceiptText,
  buildDueReminderText,
  buildDuesCsv,
  buildEmiReminderText,
  buildExpensesCsv,
  buildOverdueSummaryText,
  buildPartyLedger,
  buildPartyStatementText,
  buildPriceListText,
  buildQuotationText,
  buildReceiptText,
  buildReorderList,
  buildReportText,
  buildSalesCsv,
  buildStockCsv,
  computeBusinessHealth,
  computeDailyTrend,
  computeDashboardSummary,
  computeDeadStock,
  computeDueEmis,
  computeExpenseBreakdown,
  computeGrowthComparison,
  computeOverdueDuesSummary,
  computePaymentBreakdown,
  computeReturnSummary,
  computeWalletBalances,
  formatDate,
  formatTaka,
  getDaysSince,
  getEmiRemaining,
  getExpiryStatus,
  getFastMovingProducts,
  getNextEmiDueDate,
  inPeriod,
  parseLocalizedNumber,
  searchKhata,
  topCustomers,
  topProducts,
} from '../src/domain/calculations.ts';
import { InMemoryKhataRepository } from '../src/infrastructure/inMemoryRepo.ts';
import { createEmptySnapshot, createSeedSnapshot } from '../src/infrastructure/seed.ts';

function setup() {
  const repo = new InMemoryKhataRepository(createSeedSnapshot());
  return createKhataUseCases(repo);
}

const jamalSale = {
  items: [
    { productId: 'p1', quantity: 2 },
    { productId: 'p5', quantity: 5 },
  ],
  discount: 60,
  paidAmount: 400,
  paymentMethod: 'cash' as const,
  customerName: 'Jamal Traders',
};

test('recordSale: multi-item cart with discount and partial payment creates customer due', async () => {
  const useCases = setup();
  const after = await useCases.recordSale(jamalSale);

  const sale = after.sales[0]!;
  assert.equal(sale.items.length, 2);
  assert.equal(sale.subtotal, 1060);
  assert.equal(sale.totalAmount, 1000);
  assert.equal(sale.dueAmount, 600);
  assert.equal(after.products.find((p) => p.id === 'p1')!.stock, 12);
  assert.equal(after.products.find((p) => p.id === 'p5')!.stock, 13);

  const due = after.dues.find((d) => d.partyName === 'Jamal Traders');
  assert.equal(due?.type, 'customer');
  assert.equal(due?.amount, 600);
});

test('recordSale: rejects overselling, empty cart, and due without customer', async () => {
  const useCases = setup();
  await assert.rejects(
    () => useCases.recordSale({ ...jamalSale, items: [{ productId: 'p4', quantity: 99 }], paidAmount: 0 }),
    /Insufficient stock/
  );
  await assert.rejects(() => useCases.recordSale({ ...jamalSale, items: [] }), /at least one product/);
  await assert.rejects(
    () => useCases.recordSale({ ...jamalSale, customerName: '' }),
    /Customer name is required/
  );
});

test('voidSale restores stock, removes the due, and excludes sale from totals', async () => {
  const useCases = setup();
  const created = await useCases.recordSale(jamalSale);
  const voided = await useCases.voidSale(created.sales[0]!.id);

  assert.equal(voided.products.find((p) => p.id === 'p1')!.stock, 14);
  assert.equal(voided.products.find((p) => p.id === 'p5')!.stock, 18);
  assert.equal(voided.dues.some((d) => d.partyName === 'Jamal Traders'), false);
  assert.equal(computeDashboardSummary(voided).salesCount, 3);
  await assert.rejects(() => useCases.voidSale(created.sales[0]!.id), /already voided/);
});

test('recordPurchase adds stock and tracks unpaid supplier payable', async () => {
  const useCases = setup();
  const after = await useCases.recordPurchase({
    productId: 'p2',
    supplierName: 'City Wholesale',
    quantity: 10,
    unitCost: 150,
    paidAmount: 1000,
  });
  assert.equal(after.products.find((p) => p.id === 'p2')!.stock, 14);
  const due = after.dues.find((d) => d.type === 'supplier' && d.partyName === 'City Wholesale');
  assert.equal(due?.amount, 500);
  assert.equal(due?.phone, '01612-334455');
});

test('collectDue supports partial payment, logs it, and removes the due when settled', async () => {
  const useCases = setup();
  const partial = await useCases.collectDue({ dueId: 'due_1', amount: 350 });
  assert.equal(partial.dues.find((d) => d.id === 'due_1')!.amount, 500);
  assert.equal(partial.duePayments[0]!.amount, 350);

  const settled = await useCases.collectDue({ dueId: 'due_2', amount: 320 });
  assert.equal(settled.dues.some((d) => d.id === 'due_2'), false);
  await assert.rejects(() => useCases.collectDue({ dueId: 'due_1', amount: 99999 }), /Cannot exceed/);
});

test('addProduct, updateProduct, deleteProduct (Recycle Bin) & restoreTrashItem', async () => {
  const useCases = setup();
  const added = await useCases.addProduct({
    name: 'Mustard Oil',
    category: 'Grocery',
    costPrice: 120,
    sellPrice: 145,
    stock: 8,
    barcode: '8909999',
    warrantyMonths: 6,
  });
  const id = added.products[0]!.id;
  assert.equal(added.products[0]!.barcode, '8909999');

  const updated = await useCases.updateProduct({
    id,
    name: 'Mustard Oil 500ml',
    costPrice: 125,
    sellPrice: 150,
    lowStockThreshold: 3,
  });
  assert.equal(updated.products[0]!.name, 'Mustard Oil 500ml');
  assert.equal(updated.products[0]!.lowStockThreshold, 3);

  const deleted = await useCases.deleteProduct(id);
  assert.equal(deleted.products.some((p) => p.id === id), false);
  assert.equal(deleted.trash.length, 1);
  assert.equal(deleted.trash[0]!.kind, 'product');

  const restored = await useCases.restoreTrashItem(deleted.trash[0]!.id);
  assert.equal(restored.products.some((p) => p.id === id), true);
  assert.equal(restored.trash.length, 0);
});

test('deleteExpense moves to trash and emptyTrash clears it', async () => {
  const useCases = setup();
  const afterDel = await useCases.deleteExpense('exp_1');
  assert.equal(afterDel.expenses.length, 0);
  assert.equal(afterDel.trash.length, 1);

  const emptied = await useCases.emptyTrash();
  assert.equal(emptied.trash.length, 0);
});

test('Cash Box: opening cash & manual cash adjustments update drawerCash & separate wallets', async () => {
  const useCases = setup();
  await useCases.setOpeningCash(2000);
  const afterAdj = await useCases.addCashAdjustment({
    direction: 'out',
    amount: 500,
    note: 'Owner Draw',
  });

  const summary = computeDashboardSummary(afterAdj, 'all');
  // Cash-only inflows: 1140 (sale_1) + 200 (dp_1) + 1000 (adj_1) + 600 (emi down) + 500 (emi pay) = 3440
  // Cash-only outflows: 2900 (pur_1) + 180 (exp_1) + 500 (Owner Draw) = 3580
  // Physical Cash Drawer = 2000 + 3440 - 3580 = 1860; bKash = 700 (sale_2); Total Liquid = 2560
  assert.equal(summary.drawerCash, 1860);
  assert.equal(summary.walletBalances.cash, 1860);
  assert.equal(summary.walletBalances.bkash, 700);
  assert.equal(summary.walletBalances.nagad, 0);
  assert.equal(summary.walletBalances.card, 0);
  assert.equal(summary.totalLiquidBalance, 2560);
});

test('EMI: createEmiPlan & payEmiInstallment update remaining balance & cash book', async () => {
  const useCases = setup();
  const created = await useCases.createEmiPlan({
    customerName: 'Hasan Ali',
    phone: '01700-111222',
    itemName: 'Smart TV',
    totalAmount: 15000,
    downPayment: 3000,
    installmentCount: 6,
  });

  const plan = created.emiPlans[0]!;
  assert.equal(plan.installmentAmount, 2000);
  assert.equal(getEmiRemaining(plan), 12000);

  const afterPay = await useCases.payEmiInstallment(plan.id);
  const updated = afterPay.emiPlans.find((p) => p.id === plan.id)!;
  assert.equal(updated.paidCount, 1);
  assert.equal(getEmiRemaining(updated), 10000);
});

test('Staff: addStaff, toggleStaffAttendance, and payStaffSalary create salary expense', async () => {
  const useCases = setup();
  const added = await useCases.addStaff({
    name: 'Mina',
    phone: '01900-222333',
    role: 'manager',
    monthlySalary: 15000,
  });
  const mina = added.staff[0]!;
  const att = await useCases.toggleStaffAttendance(mina.id, '2026-12-16');
  assert.deepEqual(att.staff[0]!.attendanceDates, ['2026-12-16']);

  const paid = await useCases.payStaffSalary(mina.id);
  assert.equal(paid.expenses[0]!.category, 'salary');
  assert.equal(paid.expenses[0]!.amount, 15000);
});

test('getExpiryStatus classifies expired, soon, ok, and none', () => {
  const now = new Date('2026-12-16T10:00:00Z');
  const base = createSeedSnapshot().products[0]!;
  assert.equal(getExpiryStatus({ ...base, expiryDate: undefined }, now), 'none');
  assert.equal(getExpiryStatus({ ...base, expiryDate: '2026-12-10' }, now), 'expired');
  assert.equal(getExpiryStatus({ ...base, expiryDate: '2026-12-25' }, now), 'soon');
  assert.equal(getExpiryStatus({ ...base, expiryDate: '2027-06-01' }, now), 'ok');
});

test('dashboard summary is correct for all-time and today', () => {
  const snapshot = createSeedSnapshot();

  const all = computeDashboardSummary(snapshot, 'all');
  assert.equal(all.totalSales, 2140);
  assert.equal(all.grossProfit, 260);
  assert.equal(all.totalExpenses, 180);
  assert.equal(all.netProfit, 80);
  assert.equal(all.customerDue, 1170);
  assert.equal(all.supplierDue, 500);
  assert.equal(all.activeEmiRemaining, 2500); // 3600 - 600 - 500

  const today = computeDashboardSummary(snapshot, 'today');
  assert.equal(today.totalSales, 1840);
  assert.equal(today.netProfit, 20);
  assert.equal(today.cashIn, 1840 + 1000); // sales + adj_1
  assert.equal(today.cashOut, 180);
});

test('cash book includes sales, due payments, purchases, expenses, adjustments & EMI', () => {
  const book = buildCashBook(createSeedSnapshot());
  const cashIn = book.filter((e) => e.direction === 'in').reduce((s, e) => s + e.amount, 0);
  const cashOut = book.filter((e) => e.direction === 'out').reduce((s, e) => s + e.amount, 0);
  assert.equal(cashIn, 1140 + 700 + 200 + 1000 + 600 + 500);
  assert.equal(cashOut, 2900 + 180);
});

test('topProducts ranks by revenue & buildReportText formats statement', () => {
  const snapshot = createSeedSnapshot();
  const top = topProducts(snapshot, 'all');
  assert.equal(top[0]!.productName, 'Miniket Rice (5kg)');
  assert.equal(top[0]!.revenue, 1140);

  const statement = buildReportText(snapshot, 'all');
  assert.match(statement, /Business Statement/);
  assert.match(statement, /Drawer Cash:/);
  assert.match(statement, /Active EMI Remaining:/);
});

test('receipt text lists items, total, paid and due', async () => {
  const useCases = setup();
  const after = await useCases.recordSale(jamalSale);
  const text = buildReceiptText(after.sales[0]!, after.shop);
  assert.match(text, /Hishabe Khata/);
  assert.match(text, /Total: ৳1,000/);
  assert.match(text, /DUE: ৳600/);
  assert.match(text, /Jamal Traders/);
});

test('backup export then import restores data; bad input is rejected', async () => {
  const useCases = setup();
  const json = await useCases.exportBackup();

  const other = createKhataUseCases(
    new InMemoryKhataRepository({ ...createSeedSnapshot(), products: [] })
  );
  const restored = await other.importBackup(json);
  assert.equal(restored.products.length, 5);

  await assert.rejects(() => other.importBackup('not json'), /not valid JSON/);
  await assert.rejects(() => other.importBackup('{"foo":1}'), /Invalid backup/);
});

test('recordSale with VAT/Tax computes taxAmount, totalAmount & receipt VAT line', async () => {
  const useCases = setup();
  const after = await useCases.recordSale({
    items: [{ productId: 'p1', quantity: 2 }], // 760
    discount: 60, // afterDiscount = 700
    taxPercent: 10, // tax = 70
    paidAmount: 770,
    paymentMethod: 'card',
  });
  const sale = after.sales[0]!;
  assert.equal(sale.taxPercent, 10);
  assert.equal(sale.taxAmount, 70);
  assert.equal(sale.totalAmount, 770);

  const receipt = buildReceiptText(sale, after.shop);
  assert.match(receipt, /VAT\/Tax \(10%\): \+৳70/);
});

test('recordQuickSale logs sale without touching stock & tracks partial due', async () => {
  const useCases = setup();
  const before = await useCases.getSnapshot();
  const after = await useCases.recordQuickSale({
    itemName: 'Custom Bulk Order',
    amount: 500,
    paidAmount: 200,
    paymentMethod: 'bkash',
    customerName: 'Nadia Store',
  });

  assert.deepEqual(
    after.products.map((p) => p.stock),
    before.products.map((p) => p.stock)
  );
  const due = after.dues.find((d) => d.partyName === 'Nadia Store');
  assert.equal(due?.amount, 300);
});

test('buildPartyLedger & buildPartyStatementText cover customer and supplier', () => {
  const snapshot = createSeedSnapshot();
  const cust = buildPartyLedger(snapshot, 'Rahim Store', 'customer');
  assert.equal(cust.currentDue, 850);
  assert.ok(cust.entries.length >= 1);

  const sup = buildPartyLedger(snapshot, 'Dhaka Rice Mill', 'supplier');
  assert.equal(sup.currentDue, 500);
  assert.ok(sup.entries.length >= 1);

  const stmt = buildPartyStatementText(snapshot, 'Rahim Store', 'customer');
  assert.match(stmt, /Customer Statement/);
  assert.match(stmt, /Rahim Store/);
});

test('buildReorderList & restockAllLow restock low-stock items', async () => {
  const useCases = setup();
  const initial = await useCases.getSnapshot();
  const reorder = buildReorderList(initial.products);
  assert.ok(reorder.some((i) => i.productId === 'p2'));
  assert.ok(reorder.some((i) => i.productId === 'p4'));

  const restocked = await useCases.restockAllLow();
  assert.ok(restocked.products.find((p) => p.id === 'p2')!.stock > 5);
  assert.ok(restocked.products.find((p) => p.id === 'p4')!.stock > 5);
});

test('Shop Notes: add, toggle, delete & pending/urgent summary counts', async () => {
  const useCases = setup();
  const added = await useCases.addNote({
    text: 'Call sugar supplier',
    dueDate: '2026-12-20',
    urgent: true,
  });
  const noteId = added.notes[0]!.id;
  const s1 = computeDashboardSummary(added, 'all');
  assert.equal(s1.pendingNotesCount, 3); // 2 seed + 1 new
  assert.equal(s1.urgentNotesCount, 2);

  const toggled = await useCases.toggleNote(noteId);
  assert.equal(toggled.notes[0]!.done, true);
  assert.equal(computeDashboardSummary(toggled, 'all').pendingNotesCount, 2);

  const deleted = await useCases.deleteNote(noteId);
  assert.equal(deleted.notes.some((n) => n.id === noteId), false);
});

test('buildSalesCsv & buildStockCsv format valid CSV output', () => {
  const snapshot = createSeedSnapshot();
  const salesCsv = buildSalesCsv(snapshot);
  assert.match(salesCsv, /^Date,Invoice,Items,/);
  assert.match(salesCsv, /Miniket Rice/);

  const stockCsv = buildStockCsv(snapshot);
  assert.match(stockCsv, /^SKU,Barcode,Name,/);
  assert.match(stockCsv, /8901001/);
});

test('createEmptySnapshot starts completely blank with zero totals', () => {
  const empty = createEmptySnapshot('newshop@gmail.com');
  assert.equal(empty.shop.ownerName, 'newshop');
  assert.equal(empty.products.length, 0);
  assert.equal(empty.sales.length, 0);
  assert.equal(empty.purchases.length, 0);
  assert.equal(empty.dues.length, 0);
  assert.equal(empty.duePayments.length, 0);
  assert.equal(empty.expenses.length, 0);
  assert.equal(empty.contacts.length, 0);
  assert.equal(empty.openingCash, 0);
  assert.equal(empty.cashAdjustments.length, 0);
  assert.equal(empty.emiPlans.length, 0);
  assert.equal(empty.staff.length, 0);
  assert.equal(empty.trash.length, 0);
  assert.equal(empty.notes.length, 0);

  const summary = computeDashboardSummary(empty, 'all');
  assert.equal(summary.totalSales, 0);
  assert.equal(summary.drawerCash, 0);
  assert.equal(summary.customerDue, 0);
  assert.equal(summary.netProfit, 0);
});

test('per-account repositories keep new accounts completely isolated', async () => {
  const userA = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('alice@shop.com'))
  );
  const userB = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('bob@shop.com'))
  );

  await userA.addProduct({
    name: 'Tea',
    category: 'Beverage',
    costPrice: 50,
    sellPrice: 80,
    stock: 10,
  });
  await userA.recordQuickSale({
    amount: 200,
    paidAmount: 200,
    paymentMethod: 'cash',
  });

  const snapB = await userB.getSnapshot();
  assert.equal(snapB.products.length, 0);
  assert.equal(snapB.sales.length, 0);
  assert.equal(computeDashboardSummary(snapB, 'all').totalSales, 0);
});

test('VAT/Tax is excluded from grossProfit and netProfit', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const added = await useCases.addProduct({
    name: 'Rice',
    category: 'Grocery',
    costPrice: 100,
    sellPrice: 150,
    stock: 10,
  });
  const after = await useCases.recordSale({
    items: [{ productId: added.products[0]!.id, quantity: 2 }], // subtotal 300, cost 200
    discount: 0,
    taxPercent: 10, // tax 30 -> total 330
    paidAmount: 330,
    paymentMethod: 'cash',
  });
  const summary = computeDashboardSummary(after, 'all');
  assert.equal(summary.totalSales, 330);
  assert.equal(summary.grossProfit, 100); // 300 ex-tax - 200 cost, NOT 130
  assert.equal(summary.netProfit, 100);
});

test('getNextEmiDueDate clamps month-end dates and formatters handle edge cases', () => {
  const jan31Plan = {
    id: 'emi_x',
    customerName: 'Test',
    phone: '',
    itemName: 'TV',
    totalAmount: 3000,
    downPayment: 0,
    installmentCount: 3,
    paidCount: 0,
    installmentAmount: 1000,
    startDate: '2026-01-31T10:00:00.000Z',
    payments: [],
  };
  assert.equal(getNextEmiDueDate(jan31Plan), '2026-02-28');
  assert.equal(formatDate('not-a-date'), '');
  assert.equal(formatTaka(Number.NaN), '৳0');
  assert.equal(formatTaka(-0), '৳0');
  assert.equal(formatTaka(0.1 + 0.2), '৳0.3');

  const now = new Date('2026-12-17T10:00:00.000Z');
  assert.equal(inPeriod('not-a-date', 'week', now), false);
  assert.equal(inPeriod('2027-01-01T00:00:00.000Z', 'week', now), false);
});

test('supplier statement labels Bill and Paid accurately (not inverted)', () => {
  const snapshot = createSeedSnapshot();
  const stmt = buildPartyStatementText(snapshot, 'Dhaka Rice Mill', 'supplier');
  assert.match(stmt, /Bill: ৳3,400 \| Paid: ৳2,900/);
});

test('CSV export neutralizes spreadsheet formula injection', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const snap = await useCases.addProduct({
    name: '=CMD|calc',
    category: 'General',
    costPrice: 10,
    sellPrice: 20,
    stock: 5,
  });
  const csv = buildStockCsv(snap);
  assert.match(csv, /'=CMD\|calc/);
});

test('use cases reject NaN/Infinity, invalid dates, and corrupt backups', async () => {
  const useCases = setup();
  await assert.rejects(
    () => useCases.recordSale({ ...jamalSale, discount: Number.NaN }),
    /non-negative/
  );
  await assert.rejects(
    () => useCases.recordSale({ ...jamalSale, paidAmount: Number.NaN }),
    /valid number/
  );
  await assert.rejects(
    () => useCases.addProduct({ name: 'X', category: 'G', costPrice: Number.NaN, sellPrice: 10, stock: 1 }),
    /valid cost/
  );
  await assert.rejects(
    () =>
      useCases.addProduct({
        name: 'Milk',
        category: 'Dairy',
        costPrice: 50,
        sellPrice: 70,
        stock: 5,
        expiryDate: '2026-02-31',
      }),
    /valid calendar date/
  );
  await assert.rejects(
    () => useCases.addNote({ text: 'Check', dueDate: 'invalid', urgent: false }),
    /YYYY-MM-DD/
  );
  await assert.rejects(
    () =>
      useCases.recordPurchase({
        productId: 'p1',
        supplierName: 'Sup',
        quantity: 2,
        unitCost: 100,
        paidAmount: 500,
      }),
    /between 0 and total cost/
  );
  await assert.rejects(
    () =>
      useCases.importBackup(
        '{"shop":{},"products":[],"sales":[],"purchases":[],"dues":[],"duePayments":[],"expenses":[],"contacts":[]}'
      ),
    /Invalid backup/
  );
});

test('concurrent mutations serialize without losing updates', async () => {
  const inner = new InMemoryKhataRepository(createSeedSnapshot());
  const slowRepo = {
    async load() {
      await new Promise((r) => setTimeout(r, 2));
      return inner.load();
    },
    async save(snap: Awaited<ReturnType<typeof inner.load>>) {
      await new Promise((r) => setTimeout(r, 2));
      return inner.save(snap);
    },
  };
  const useCases = createKhataUseCases(slowRepo);
  await Promise.all([
    useCases.restockProduct({ productId: 'p1', addedQty: 5 }),
    useCases.restockProduct({ productId: 'p1', addedQty: 5 }),
    useCases.restockProduct({ productId: 'p1', addedQty: 5 }),
    useCases.restockProduct({ productId: 'p1', addedQty: 5 }),
    useCases.restockProduct({ productId: 'p1', addedQty: 5 }),
  ]);
  const after = await useCases.getSnapshot();
  assert.equal(after.products.find((p) => p.id === 'p1')!.stock, 14 + 25);
});

test('setOwnerPin validates PIN format and addContact prevents duplicates + backfills due phone', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  await assert.rejects(() => useCases.setOwnerPin('12'), /4 to 8 digits/);
  await assert.rejects(() => useCases.setOwnerPin('abcd'), /4 to 8 digits/);
  const pinned = await useCases.setOwnerPin('8492');
  assert.equal(pinned.shop.ownerPin, '8492');

  await useCases.recordQuickSale({
    amount: 500,
    paidAmount: 100,
    paymentMethod: 'cash',
    customerName: 'Nayeem',
  });
  const withContact = await useCases.addContact({
    name: 'Nayeem',
    phone: '01711-998877',
    type: 'customer',
  });
  assert.equal(withContact.dues[0]!.phone, '01711-998877');
  await assert.rejects(
    () => useCases.addContact({ name: 'nayeem', phone: '01800-000000', type: 'customer' }),
    /already exists/
  );
});

test('Separate wallets track Cash, bKash, Nagad, and Card independently across all flows', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  await useCases.setOpeningCash(1000);
  await useCases.recordQuickSale({
    amount: 600,
    paidAmount: 600,
    paymentMethod: 'nagad',
  });
  await useCases.addExpense({
    title: 'Internet Bill',
    category: 'utility',
    amount: 200,
    paymentMethod: 'nagad',
  });
  await useCases.addCashAdjustment({
    direction: 'in',
    amount: 500,
    paymentMethod: 'bkash',
    note: 'bKash transfer in',
  });
  const snap = await useCases.addCashAdjustment({
    direction: 'out',
    amount: 100,
    paymentMethod: 'cash',
    note: 'Tea snacks',
  });
  const wallets = computeWalletBalances(snap);
  assert.equal(wallets.cash, 900);
  assert.equal(wallets.bkash, 500);
  assert.equal(wallets.nagad, 400);
  assert.equal(wallets.card, 0);
});

test('addManualDue creates opening baki and appears in Party Ledger & Statement', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const after = await useCases.addManualDue({
    partyName: 'Kamal Traders',
    phone: '01722-334455',
    type: 'customer',
    amount: 1500,
    note: 'Opening Baki',
  });
  assert.equal(after.dues[0]!.amount, 1500);
  const ledger = buildPartyLedger(after, 'Kamal Traders', 'customer');
  assert.equal(ledger.currentDue, 1500);
  assert.equal(ledger.entries.length, 1);
  assert.match(ledger.entries[0]!.label, /Opening Baki/);

  const afterCollect = await useCases.collectDue({
    dueId: after.dues[0]!.id,
    amount: 500,
    paymentMethod: 'bkash',
  });
  assert.equal(afterCollect.dues[0]!.amount, 1000);
  assert.equal(computeWalletBalances(afterCollect).bkash, 500);
});

test('Product category, custom unit, and direct stock adjustment work end-to-end', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const added = await useCases.addProduct({
    name: 'Basmati Rice',
    category: 'Grocery',
    unit: 'kg',
    costPrice: 120,
    sellPrice: 150,
    stock: 20,
    lowStockThreshold: 4,
  });
  const p = added.products[0]!;
  assert.equal(p.unit, 'kg');
  assert.equal(p.category, 'Grocery');
  assert.equal(p.lowStockThreshold, 4);

  const updated = await useCases.updateProduct({
    id: p.id,
    name: 'Basmati Rice Premium',
    category: 'Grains',
    unit: 'bag',
    costPrice: 125,
    sellPrice: 160,
    stock: 15,
    lowStockThreshold: 3,
  });
  assert.equal(updated.products[0]!.category, 'Grains');
  assert.equal(updated.products[0]!.unit, 'bag');
  assert.equal(updated.products[0]!.stock, 15);

  const sold = await useCases.recordSale({
    items: [{ productId: p.id, quantity: 2 }],
    discount: 0,
    paidAmount: 320,
    paymentMethod: 'cash',
  });
  const receipt = buildReceiptText(sold.sales[0]!, sold.shop);
  assert.match(receipt, /2 bag x ৳160/);
  assert.match(buildStockCsv(sold), /Grains,bag,/);
});

test('Edit & Delete Contacts (with due merge), Staff, and EMI Plans', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  // Contact rename + due merge when walk-in due already exists under target name
  await useCases.addManualDue({ partyName: 'Raju', type: 'customer', amount: 300 });
  await useCases.addManualDue({ partyName: 'Raju Store', type: 'customer', amount: 200 });
  const cAdded = await useCases.addContact({
    name: 'Raju',
    phone: '01700-111111',
    type: 'customer',
  });
  const cUpdated = await useCases.updateContact({
    id: cAdded.contacts[0]!.id,
    name: 'Raju Store',
    phone: '01700-222222',
    address: 'Uttara',
  });
  assert.equal(cUpdated.dues.length, 1);
  assert.equal(cUpdated.dues[0]!.partyName, 'Raju Store');
  assert.equal(cUpdated.dues[0]!.amount, 500);
  assert.equal(cUpdated.dues[0]!.phone, '01700-222222');

  const cDeleted = await useCases.deleteContact(cUpdated.contacts[0]!.id);
  assert.equal(cDeleted.contacts.length, 0);
  assert.equal(cDeleted.dues.length, 1); // Due stays intact

  // Staff edit & delete
  const sAdded = await useCases.addStaff({
    name: 'Nabil',
    phone: '01811-111111',
    role: 'sales',
    monthlySalary: 10000,
  });
  const sUpdated = await useCases.updateStaff({
    id: sAdded.staff[0]!.id,
    name: 'Nabil Ahmed',
    phone: '01811-999999',
    role: 'manager',
    monthlySalary: 14000,
  });
  assert.equal(sUpdated.staff[0]!.role, 'manager');
  assert.equal(sUpdated.staff[0]!.monthlySalary, 14000);
  const sDeleted = await useCases.deleteStaff(sUpdated.staff[0]!.id);
  assert.equal(sDeleted.staff.length, 0);

  // EMI edit, wallet installment, & delete
  const eAdded = await useCases.createEmiPlan({
    customerName: 'Tarek',
    phone: '01911-000000',
    itemName: 'Fridge',
    totalAmount: 20000,
    downPayment: 5000,
    downPaymentMethod: 'card',
    installmentCount: 5,
  });
  assert.equal(computeWalletBalances(eAdded).card, 5000);
  const eUpdated = await useCases.updateEmiPlan({
    id: eAdded.emiPlans[0]!.id,
    customerName: 'Tarek Hasan',
    phone: '01911-222222',
    itemName: 'Walton Fridge',
  });
  assert.equal(eUpdated.emiPlans[0]!.itemName, 'Walton Fridge');
  const ePaid = await useCases.payEmiInstallment(eUpdated.emiPlans[0]!.id, 'bkash');
  assert.equal(computeWalletBalances(ePaid).bkash, 3000);
  const eDeleted = await useCases.deleteEmiPlan(ePaid.emiPlans[0]!.id);
  assert.equal(eDeleted.emiPlans.length, 0);
});

test('Decimal prices/quantities round cleanly with zero phantom due', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const added = await useCases.addProduct({
    name: 'Spice',
    category: 'Grocery',
    unit: 'kg',
    costPrice: 10.1,
    sellPrice: 10.1,
    stock: 10,
  });
  // 0.3 * 10.1 = 3.0300000000000002 in raw IEEE-754
  const sold = await useCases.recordSale({
    items: [{ productId: added.products[0]!.id, quantity: 0.3 }],
    discount: 0,
    paidAmount: 3.03,
    paymentMethod: 'cash',
  });
  assert.equal(sold.sales[0]!.totalAmount, 3.03);
  assert.equal(sold.sales[0]!.dueAmount, 0);
  assert.equal(sold.dues.length, 0);
});

test('returnSale: partial return restores stock, reduces due first, refunds excess, and voidSale does not double-restore', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const prod = await useCases.addProduct({
    name: 'Oil',
    category: 'Grocery',
    unit: 'ltr',
    costPrice: 100,
    sellPrice: 150,
    stock: 10,
  });
  const pid = prod.products[0]!.id;
  // Sell 4 ltr = 600, discount 100 => total 500, paid 200 cash, due 300
  const sold = await useCases.recordSale({
    items: [{ productId: pid, quantity: 4 }],
    discount: 100,
    paidAmount: 200,
    paymentMethod: 'cash',
    customerName: 'Karim',
  });
  const saleId = sold.sales[0]!.id;
  assert.equal(sold.products[0]!.stock, 6);
  assert.equal(sold.dues[0]!.amount, 300);

  // Return 1 ltr (prorated 150 * 500/600 = 125): reduces due 300 -> 175, wallet refund 0
  const ret1 = await useCases.returnSale({
    saleId,
    items: [{ productId: pid, quantity: 1 }],
    reason: 'Leaked bottle',
  });
  assert.equal(ret1.products[0]!.stock, 7);
  assert.equal(ret1.dues[0]!.amount, 175);
  assert.equal(ret1.saleReturns![0]!.refundAmount, 0);
  assert.equal(ret1.saleReturns![0]!.dueReduced, 125);

  // Return 2 more ltr (prorated 300 * 500/600 = 250): clears remaining due 175, refunds 75 from bkash
  const ret2 = await useCases.returnSale({
    saleId,
    items: [{ productId: pid, quantity: 2 }],
    paymentMethod: 'bkash',
  });
  assert.equal(ret2.products[0]!.stock, 9);
  assert.equal(ret2.dues.length, 0);
  assert.equal(ret2.saleReturns![0]!.dueReduced, 175);
  assert.equal(ret2.saleReturns![0]!.refundAmount, 75);
  assert.equal(computeWalletBalances(ret2).bkash, -75);

  // Cannot return more than remaining sold qty (1)
  await assert.rejects(
    () => useCases.returnSale({ saleId, items: [{ productId: pid, quantity: 2 }] }),
    /Cannot return more than 1/
  );

  // Summary reflects returns & CSV marks RETURNED
  const summary = computeDashboardSummary(ret2, 'all');
  assert.equal(summary.totalReturns, 375);
  assert.equal(summary.totalSales, 125);
  assert.match(buildSalesCsv(ret2), /RETURNED/);

  // Party ledger includes customer sale returns
  const ledger = buildPartyLedger(ret2, 'Karim', 'customer');
  assert.ok(ledger.entries.some((e) => /Return/i.test(e.label)));

  // voidSale after partial returns restores only remaining 1 ltr (9 -> 10) and leaves due at 0
  const afterVoid = await useCases.voidSale(saleId);
  assert.equal(afterVoid.products[0]!.stock, 10);
  assert.equal(afterVoid.dues.length, 0);
});

test('voidPurchase reverses stock & supplier due, and rejects when insufficient stock', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const added = await useCases.addProduct({
    name: 'Sugar',
    category: 'Grocery',
    unit: 'kg',
    costPrice: 100,
    sellPrice: 120,
    stock: 2,
  });
  const pid = added.products[0]!.id;
  const bought = await useCases.recordPurchase({
    productId: pid,
    supplierName: 'Mega Mill',
    quantity: 5,
    unitCost: 100,
    paidAmount: 200,
  });
  const purId = bought.purchases[0]!.id;
  assert.equal(bought.products[0]!.stock, 7);
  assert.equal(bought.dues[0]!.amount, 300);

  // Sell 4 so stock becomes 3 (< purchased qty 5) -> voidPurchase must reject
  const sold = await useCases.recordSale({
    items: [{ productId: pid, quantity: 4 }],
    discount: 0,
    paidAmount: 480,
    paymentMethod: 'cash',
  });
  await assert.rejects(() => useCases.voidPurchase(purId), /only 3 left in stock/);

  // Void that sale so stock returns to 7, then voidPurchase cleanly reverts stock->2 and due->0
  await useCases.voidSale(sold.sales[0]!.id);
  const undone = await useCases.voidPurchase(purId);
  assert.equal(undone.products[0]!.stock, 2);
  assert.equal(undone.dues.length, 0);
  assert.equal(undone.purchases.length, 0);
});

test('adjustStock logs damage/expired/lost costImpact into stockLoss and prevents negative stock', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const added = await useCases.addProduct({
    name: 'Milk',
    category: 'Dairy',
    unit: 'pcs',
    costPrice: 80,
    sellPrice: 100,
    stock: 5,
  });
  const pid = added.products[0]!.id;
  const damaged = await useCases.adjustStock({
    productId: pid,
    delta: -2,
    reason: 'damage',
    note: 'Torn packs',
  });
  assert.equal(damaged.products[0]!.stock, 3);
  assert.equal(damaged.stockLogs![0]!.costImpact, -160);
  assert.equal(computeDashboardSummary(damaged, 'all').stockLoss, 160);

  const found = await useCases.adjustStock({
    productId: pid,
    delta: 1,
    reason: 'found',
  });
  assert.equal(found.products[0]!.stock, 4);
  assert.equal(found.stockLogs![0]!.costImpact, 0);

  await assert.rejects(
    () => useCases.adjustStock({ productId: pid, delta: -10, reason: 'lost' }),
    /Cannot reduce below 0/
  );
});

test('transferWallet moves balance between wallets and rejects invalid transfers', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  await useCases.setOpeningCash(2000);
  await assert.rejects(
    () => useCases.transferWallet({ fromMethod: 'cash', toMethod: 'cash', amount: 500 }),
    /two different wallets/
  );
  await assert.rejects(
    () => useCases.transferWallet({ fromMethod: 'cash', toMethod: 'bkash', amount: 0 }),
    /greater than zero/
  );
  const after = await useCases.transferWallet({
    fromMethod: 'cash',
    toMethod: 'bkash',
    amount: 750,
    note: 'Cash in to bKash',
  });
  const wallets = computeWalletBalances(after);
  assert.equal(wallets.cash, 1250);
  assert.equal(wallets.bkash, 750);
  assert.equal(buildCashBook(after).filter((e) => e.id.startsWith('tr_')).length, 2);
});

test('updateExpense updates title, category, amount, and wallet', async () => {
  const useCases = setup();
  const expId = 'exp_1';
  const updated = await useCases.updateExpense({
    id: expId,
    title: 'Electric Bill',
    category: 'utility',
    amount: 450,
    paymentMethod: 'nagad',
  });
  const exp = updated.expenses.find((e) => e.id === expId)!;
  assert.equal(exp.title, 'Electric Bill');
  assert.equal(exp.category, 'utility');
  assert.equal(exp.amount, 450);
  assert.equal(exp.paymentMethod, 'nagad');
  assert.equal(computeWalletBalances(updated).nagad, -450);
});

test('formatTaka uses South Asian grouping and handles fractional qty precision', () => {
  assert.equal(formatTaka(1234567.5), '৳12,34,567.5');
  assert.equal(formatTaka(0), '৳0');
  assert.equal(formatTaka(-500), '-৳500');
  assert.equal(formatTaka(Number.NaN), '৳0');
  assert.equal(formatTaka(100000), '৳1,00,000');

  const p = 1;
  assert.equal(Math.round((p - 0.3 - 0.2) * 1000) / 1000, 0.5);
});

test('netProfit deducts stockLoss and voidSale excludes prior return refunds from wallets/summary', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const added = await useCases.addProduct({
    name: 'Cooking Oil',
    category: 'Grocery',
    unit: 'L',
    costPrice: 100,
    sellPrice: 150,
    stock: 10,
  });
  const pid = added.products[0]!.id;

  // Sell 4 (600, profit 200), then lose 1 damaged (cost 100) -> netProfit = 200 - 100 = 100
  const sold = await useCases.recordSale({
    items: [{ productId: pid, quantity: 4 }],
    discount: 0,
    paidAmount: 600,
    paymentMethod: 'cash',
    customerName: 'Nayeem',
  });
  const damaged = await useCases.adjustStock({
    productId: pid,
    delta: -1,
    reason: 'damage',
  });
  const s1 = computeDashboardSummary(damaged, 'all');
  assert.equal(s1.grossProfit, 200);
  assert.equal(s1.stockLoss, 100);
  assert.equal(s1.netProfit, 100);

  // Partial return 2 units (refund 300 from bKash), then void the sale -> cash=0, bkash=0, returns=0
  const returned = await useCases.returnSale({
    saleId: sold.sales[0]!.id,
    items: [{ productId: pid, quantity: 2 }],
    paymentMethod: 'bkash',
  });
  assert.equal(topProducts(returned, 'all')[0]!.quantity, 2);
  assert.equal(topProducts(returned, 'all')[0]!.revenue, 300);

  const voided = await useCases.voidSale(sold.sales[0]!.id);
  const wallets = computeWalletBalances(voided);
  assert.equal(wallets.cash, 0);
  assert.equal(wallets.bkash, 0);
  const s2 = computeDashboardSummary(voided, 'all');
  assert.equal(s2.totalSales, 0);
  assert.equal(s2.totalReturns, 0);
  assert.equal(s2.grossProfit, 0);
  assert.equal(s2.netProfit, -100); // only the damaged item stock loss remains
  assert.equal(topProducts(voided, 'all').length, 0);
});

test('wallet transfers do not inflate cashIn/cashOut and returnSale aggregates duplicate lines', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  await useCases.setOpeningCash(3000);
  const afterTransfer = await useCases.transferWallet({
    fromMethod: 'cash',
    toMethod: 'bkash',
    amount: 1000,
  });
  const summary = computeDashboardSummary(afterTransfer, 'all');
  assert.equal(summary.cashIn, 0);
  assert.equal(summary.cashOut, 0);
  assert.equal(summary.walletBalances.cash, 2000);
  assert.equal(summary.walletBalances.bkash, 1000);

  const added = await useCases.addProduct({
    name: 'Soap',
    category: 'Personal Care',
    costPrice: 40,
    sellPrice: 50,
    stock: 10,
  });
  const pid = added.products[0]!.id;
  const sold = await useCases.recordSale({
    items: [{ productId: pid, quantity: 3 }],
    discount: 0,
    paidAmount: 150,
    paymentMethod: 'cash',
  });
  // Duplicate productId lines summing to 4 (> 3 sold) must be rejected
  await assert.rejects(
    () =>
      useCases.returnSale({
        saleId: sold.sales[0]!.id,
        items: [
          { productId: pid, quantity: 2 },
          { productId: pid, quantity: 2 },
        ],
      }),
    /Cannot return more than 3/
  );
});

test('decimal VAT (7.5%), restockAllLow & direct stock edit logs work cleanly', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const added = await useCases.addProduct({
    name: 'Flour',
    category: 'Grocery',
    unit: 'kg',
    costPrice: 50,
    sellPrice: 100,
    stock: 2,
    lowStockThreshold: 5,
  });
  const pid = added.products[0]!.id;
  const sold = await useCases.recordSale({
    items: [{ productId: pid, quantity: 1 }],
    discount: 0,
    taxPercent: 7.5,
    paidAmount: 107.5,
    paymentMethod: 'cash',
  });
  assert.equal(sold.sales[0]!.taxAmount, 7.5);
  assert.equal(sold.sales[0]!.totalAmount, 107.5);
  assert.equal(sold.sales[0]!.dueAmount, 0);

  const quick = await useCases.recordQuickSale({
    amount: 100,
    taxPercent: 7.5,
    paidAmount: 107.5,
    paymentMethod: 'bkash',
  });
  assert.equal(quick.sales[0]!.taxAmount, 7.5);

  const restocked = await useCases.restockAllLow();
  assert.ok((restocked.stockLogs ?? []).some((l) => l.reason === 'restock' && l.productId === pid));

  const edited = await useCases.updateProduct({
    id: pid,
    name: 'Flour',
    costPrice: 50,
    sellPrice: 100,
    stock: 10,
    lowStockThreshold: 5,
  });
  assert.equal(edited.stockLogs![0]!.reason, 'recount');
});

test('holdCart & deleteHeldCart persist parked carts and validate input', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  await assert.rejects(() => useCases.holdCart({ items: [] }), /at least one item/);

  const held = await useCases.holdCart({
    items: [{ productId: 'p1', quantity: 2 }],
    discount: 20,
    taxPercent: 5,
    customerName: 'Salma',
    customerPhone: '01711-000999',
  });
  assert.equal(held.heldCarts!.length, 1);
  assert.equal(held.heldCarts![0]!.label, 'Salma');
  assert.equal(held.heldCarts![0]!.discount, 20);
  assert.equal(held.heldCarts![0]!.taxPercent, 5);

  const removed = await useCases.deleteHeldCart(held.heldCarts![0]!.id);
  assert.equal(removed.heldCarts!.length, 0);
});

test('flexible EMI custom payment updates remaining balance and paidCount accurately', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  await assert.rejects(
    () =>
      useCases.createEmiPlan({
        customerName: 'A',
        phone: '',
        itemName: 'Phone',
        totalAmount: 1000,
        downPayment: 999.999,
        installmentCount: 3,
      }),
    /less than total amount/
  );

  const created = await useCases.createEmiPlan({
    customerName: 'Babul',
    phone: '01712-345678',
    itemName: 'Blender',
    totalAmount: 4000,
    downPayment: 1000,
    installmentCount: 3, // 1000/mo
  });
  const id = created.emiPlans[0]!.id;

  // Partial payment 500 -> paidCount still 0, remaining 2500
  const p1 = await useCases.payEmiInstallment(id, 'bkash', 500);
  assert.equal(p1.emiPlans[0]!.paidCount, 0);
  assert.equal(getEmiRemaining(p1.emiPlans[0]!), 2500);

  // Another 500 -> completes 1 full installment (1000) -> paidCount 1
  const p2 = await useCases.payEmiInstallment(id, 'cash', 500);
  assert.equal(p2.emiPlans[0]!.paidCount, 1);
  assert.equal(getEmiRemaining(p2.emiPlans[0]!), 2000);

  // Reject overpayment
  await assert.rejects(() => useCases.payEmiInstallment(id, 'cash', 2500), /Cannot exceed/);

  // Pay remaining 2000 in full -> settled, paidCount 3
  const settled = await useCases.payEmiInstallment(id, 'nagad', 2000);
  assert.equal(settled.emiPlans[0]!.paidCount, 3);
  assert.equal(getEmiRemaining(settled.emiPlans[0]!), 0);
  assert.equal(computeWalletBalances(settled).nagad, 2000);
});

test('analytics breakdowns, Day-End Tally, bilingual templates, and Dues/Expenses CSV', () => {
  const snapshot = createSeedSnapshot();
  const now = new Date();
  const paySplit = computePaymentBreakdown(snapshot, 'all', now);
  assert.equal(paySplit.find((p) => p.method === 'cash')!.amount, 1140);
  assert.equal(paySplit.find((p) => p.method === 'bkash')!.amount, 700);

  const expSplit = computeExpenseBreakdown(snapshot, 'all', now);
  assert.equal(expSplit[0]!.category, 'utility');
  assert.equal(expSplit[0]!.amount, 180);

  const threeDaysAgo = new Date(now.getTime() - 3 * 86_400_000).toISOString();
  assert.equal(getDaysSince(threeDaysAgo, now), 3);

  const tallyEn = buildDayEndTallyText(snapshot, 'en', now);
  assert.match(tallyEn, /Day-End Tally/);
  assert.match(tallyEn, /Cash Drawer Now:/);
  const tallyBn = buildDayEndTallyText(snapshot, 'bn', now);
  assert.match(tallyBn, /আজকের হিসাব/);

  const bnReceipt = buildReceiptText(snapshot.sales[0]!, snapshot.shop, 'bn');
  assert.match(bnReceipt, /সর্বমোট:/);
  assert.match(buildDueReminderText('Rahim', 500, 'My Shop', 'bn'), /আসসালামু আলাইকুম/);
  assert.match(
    buildEmiReminderText('Rahim', 1000, 'TV', 'My Shop', '2026-12-30', 3000, 'bn'),
    /কিস্তি/
  );

  const duesCsv = buildDuesCsv(snapshot, now);
  assert.match(duesCsv, /^Type,Party,Phone,Amount,DaysPending,UpdatedAt/);
  assert.match(duesCsv, /Rahim Store/);

  const expCsv = buildExpensesCsv(snapshot);
  assert.match(expCsv, /^Date,Title,Category,Amount,Wallet/);
  assert.match(expCsv, /Shop Electricity Bill/);
});

test('returnSale on VAT invoice refunds proportional tax and keeps grossProfit exact', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const added = await useCases.addProduct({
    name: 'Headset',
    category: 'Electronics',
    costPrice: 400,
    sellPrice: 500,
    stock: 10,
  });
  const pid = added.products[0]!.id;
  // 2 x 500 = 1000 + 10% VAT (100) = 1100; cost = 800 -> grossProfit = 200
  const sold = await useCases.recordSale({
    items: [{ productId: pid, quantity: 2 }],
    discount: 0,
    taxPercent: 10,
    paidAmount: 1100,
    paymentMethod: 'cash',
  });
  const saleId = sold.sales[0]!.id;

  // Return 1 unit -> 500 + 50 VAT = 550 refund; remaining 1 unit profit = 100
  const ret1 = await useCases.returnSale({
    saleId,
    items: [{ productId: pid, quantity: 1 }],
  });
  assert.equal(ret1.saleReturns![0]!.returnSubtotal, 550);
  assert.equal(ret1.saleReturns![0]!.taxAmount, 50);
  const s1 = computeDashboardSummary(ret1, 'all');
  assert.equal(s1.totalSales, 550);
  assert.equal(s1.grossProfit, 100);
  assert.equal(s1.netProfit, 100);

  // Return 2nd unit -> totalSales = 0, grossProfit = 0 (never negative -100)
  const ret2 = await useCases.returnSale({
    saleId,
    items: [{ productId: pid, quantity: 1 }],
  });
  const s2 = computeDashboardSummary(ret2, 'all');
  assert.equal(s2.totalSales, 0);
  assert.equal(s2.grossProfit, 0);
  assert.equal(s2.netProfit, 0);
});

test('recordSale supports custom bargained unitPrice per cart line', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const added = await useCases.addProduct({
    name: 'Shirt',
    category: 'General',
    costPrice: 300,
    sellPrice: 500,
    stock: 5,
  });
  const pid = added.products[0]!.id;

  await assert.rejects(
    () =>
      useCases.recordSale({
        items: [{ productId: pid, quantity: 1, unitPrice: 0 }],
        discount: 0,
        paidAmount: 0,
        paymentMethod: 'cash',
      }),
    /selling price must be greater than zero/
  );

  const sold = await useCases.recordSale({
    items: [{ productId: pid, quantity: 2, unitPrice: 450 }],
    discount: 0,
    paidAmount: 900,
    paymentMethod: 'cash',
  });
  assert.equal(sold.sales[0]!.items[0]!.unitPrice, 450);
  assert.equal(sold.sales[0]!.totalAmount, 900);
  assert.equal(computeDashboardSummary(sold, 'all').grossProfit, 300);
});

test('recordBulkPurchase records multi-item supplier invoice, allocates payment, and tracks single due', async () => {
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const s1 = await useCases.addProduct({
    name: 'Rice',
    category: 'Grocery',
    unit: 'kg',
    costPrice: 60,
    sellPrice: 75,
    stock: 10,
  });
  const s2 = await useCases.addProduct({
    name: 'Oil',
    category: 'Grocery',
    unit: 'L',
    costPrice: 150,
    sellPrice: 180,
    stock: 4,
  });
  const p1 = s1.products[0]!.id;
  const p2 = s2.products[0]!.id;

  await assert.rejects(
    () =>
      useCases.recordBulkPurchase({
        supplierName: 'Dhaka Wholesale',
        items: [],
        paidAmount: 0,
      }),
    /at least one item/
  );

  // Rice: 20 x 65 = 1300; Oil: 10 x 155 = 1550 -> total 2850, paid 2000 via bkash, due 850
  const after = await useCases.recordBulkPurchase({
    supplierName: 'Dhaka Wholesale',
    items: [
      { productId: p1, quantity: 20, unitCost: 65 },
      { productId: p2, quantity: 10, unitCost: 155 },
    ],
    paidAmount: 2000,
    paymentMethod: 'bkash',
  });
  assert.equal(after.purchases.length, 2);
  assert.equal(after.products.find((p) => p.id === p1)!.stock, 30);
  assert.equal(after.products.find((p) => p.id === p1)!.costPrice, 65);
  assert.equal(after.products.find((p) => p.id === p2)!.stock, 14);
  assert.equal(after.products.find((p) => p.id === p2)!.costPrice, 155);
  assert.equal(after.dues.length, 1);
  assert.equal(after.dues[0]!.type, 'supplier');
  assert.equal(after.dues[0]!.amount, 850);
  assert.equal(computeWalletBalances(after).bkash, -2000);
});

test('computeDailyTrend, computeDeadStock, computeOverdueDuesSummary & corrupt backup sanitization', async () => {
  const snapshot = createSeedSnapshot();
  const now = new Date();
  const trend = computeDailyTrend(snapshot, 7, now);
  assert.equal(trend.length, 7);
  // Today is last bucket: seed has 1140 + 700 = 1840 sales, 180 expense, profit = 20
  assert.equal(trend[6]!.sales, 1840);
  assert.equal(trend[6]!.expenses, 180);
  assert.equal(trend[6]!.profit, 20);

  // In seed: p1, p2, p5 sold recently; p3 (22 * 118 = 2596) & p4 (3 * 190 = 570) unsold -> dead stock
  const dead = computeDeadStock(snapshot, 30, now);
  assert.equal(dead.length, 2);
  assert.equal(dead[0]!.productId, 'p3');
  assert.equal(dead[0]!.tiedUpCapital, 2596);

  // Overdue customer dues >= 2 days: Rahim Store (3 days ago, 850) qualifies; Karim Mia (1 day) does not
  const overdue = computeOverdueDuesSummary(snapshot, 2, now);
  assert.equal(overdue.count, 1);
  assert.equal(overdue.totalAmount, 850);

  // Corrupt array entries inside backup JSON are stripped cleanly on import
  const useCases = createKhataUseCases(
    new InMemoryKhataRepository(createEmptySnapshot('shop@test.com'))
  );
  const corrupt = JSON.stringify({
    shop: { shopName: 'Safe Shop', ownerName: 'Owner', phone: '' },
    products: [null, 'bad', 123, snapshot.products[0]],
    sales: [null],
    purchases: [],
    dues: [],
    duePayments: [],
    expenses: [],
    contacts: [],
  });
  const imported = await useCases.importBackup(corrupt);
  assert.equal(imported.products.length, 1);
  assert.equal(imported.sales.length, 0);
});

test('v2.0 split payments: recordSale splits wallets, tracks partial due, formats receipt/CSV, and voidSale reverses both', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('split@test.com'));
  const useCases = createKhataUseCases(repo);
  const withProd = await useCases.addProduct({
    name: 'Cooking Oil',
    category: 'Grocery',
    costPrice: 150,
    sellPrice: 200,
    stock: 20,
  });
  const pid = withProd.products[0]!.id;

  // Rejects split total exceeding invoice total (5 * 200 = 1000)
  await assert.rejects(
    () =>
      useCases.recordSale({
        items: [{ productId: pid, quantity: 5 }],
        discount: 0,
        paidAmount: 1200,
        paymentMethod: 'cash',
        paymentSplits: [
          { method: 'cash', amount: 700 },
          { method: 'bkash', amount: 500 },
        ],
      }),
    /between 0 and the total/i
  );

  // Rejects non-positive split amount
  await assert.rejects(
    () =>
      useCases.recordSale({
        items: [{ productId: pid, quantity: 5 }],
        discount: 0,
        paidAmount: 500,
        paymentMethod: 'cash',
        paymentSplits: [
          { method: 'cash', amount: 500 },
          { method: 'bkash', amount: 0 },
        ],
      }),
    /positive|invalid|greater/i
  );

  // Total 1000 -> Cash 400 + bKash 350 = 750 paid, 250 due
  const after = await useCases.recordSale({
    items: [{ productId: pid, quantity: 5 }],
    discount: 0,
    paidAmount: 750,
    customerName: 'Nadia Mart',
    paymentMethod: 'cash',
    paymentSplits: [
      { method: 'cash', amount: 400 },
      { method: 'bkash', amount: 350 },
    ],
  });
  const sale = after.sales[0]!;
  assert.equal(sale.paidAmount, 750);
  assert.equal(sale.dueAmount, 250);
  assert.equal(sale.paymentMethod, 'cash');
  assert.equal(sale.paymentSplits?.length, 2);

  const wallets = computeWalletBalances(after);
  assert.equal(wallets.cash, 400);
  assert.equal(wallets.bkash, 350);

  const breakdown = computePaymentBreakdown(after, 'all');
  assert.equal(breakdown.find((b) => b.method === 'cash')!.amount, 400);
  assert.equal(breakdown.find((b) => b.method === 'bkash')!.amount, 350);

  const receipt = buildReceiptText(sale, { shopName: 'Split Shop', ownerName: 'Owner', phone: '' }, 'en');
  assert.match(receipt, /CASH ৳400 \+ BKASH ৳350/);

  const csv = buildSalesCsv(after);
  assert.match(csv, /CASH\+BKASH/);

  // voidSale reverses both wallets back to 0 and restores stock
  const voided = await useCases.voidSale(sale.id);
  const voidedWallets = computeWalletBalances(voided);
  assert.equal(voidedWallets.cash, 0);
  assert.equal(voidedWallets.bkash, 0);
  assert.equal(voided.products[0]!.stock, 20);
  assert.equal(voided.dues.length, 0);
});

test('v2.0 quotations lifecycle: create, format EN/BN, convert with quoted price & split payment, cancel & delete guards', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('quote@test.com'));
  const useCases = createKhataUseCases(repo);
  const withProd = await useCases.addProduct({
    name: 'Basmati Rice',
    category: 'Grocery',
    costPrice: 100,
    sellPrice: 140,
    stock: 10,
  });
  const pid = withProd.products[0]!.id;

  const created = await useCases.createQuotation({
    customerName: 'Rafi Catering',
    customerPhone: '01711000000',
    items: [{ productId: pid, quantity: 6, unitPrice: 130 }], // bargained price 130 vs 140
    discount: 80,
    validUntil: '2026-12-31',
    note: 'Delivery included',
  });
  assert.equal(created.quotations?.length, 1);
  assert.equal(created.products[0]!.stock, 10); // untouched
  assert.equal(created.dues.length, 0); // untouched

  const q = created.quotations![0]!;
  assert.equal(q.totalAmount, 700); // 6 * 130 - 80 = 700
  assert.equal(q.status, 'open');

  const enText = buildQuotationText(q, { shopName: 'Hishabe Store', ownerName: 'Owner', phone: '' }, 'en');
  assert.match(enText, /QUOTATION/);
  assert.match(enText, /Basmati Rice/);
  assert.match(enText, /Rafi Catering/);

  const bnText = buildQuotationText(q, { shopName: 'হিসাবে স্টোর', ownerName: 'Owner', phone: '' }, 'bn');
  assert.match(bnText, /কোটেশন/);
  assert.match(bnText, /Basmati Rice/);

  // Insufficient stock quote fails to convert
  const tooBig = await useCases.createQuotation({
    customerName: 'Big Order',
    discount: 0,
    items: [{ productId: pid, quantity: 50 }],
  });
  const bigQ = tooBig.quotations![0]!;
  await assert.rejects(
    () => useCases.convertQuotationToSale({ quotationId: bigQ.id, paymentMethod: 'cash', paidAmount: 0 }),
    /stock/i
  );

  // Convert open quote with split payment (300 cash + 200 nagad = 500 paid, 200 due)
  const converted = await useCases.convertQuotationToSale({
    quotationId: q.id,
    paidAmount: 500,
    paymentMethod: 'cash',
    paymentSplits: [
      { method: 'cash', amount: 300 },
      { method: 'nagad', amount: 200 },
    ],
  });
  const convertedQ = converted.quotations!.find((x) => x.id === q.id)!;
  assert.equal(convertedQ.status, 'converted');
  assert.ok(convertedQ.convertedSaleId);
  assert.equal(converted.products[0]!.stock, 4); // 10 - 6
  const sale = converted.sales.find((s) => s.id === convertedQ.convertedSaleId)!;
  assert.equal(sale.items[0]!.unitPrice, 130); // preserved quoted price
  assert.equal(sale.totalAmount, 700);
  assert.equal(sale.paidAmount, 500);
  assert.equal(sale.dueAmount, 200);
  assert.equal(computeWalletBalances(converted).cash, 300);
  assert.equal(computeWalletBalances(converted).nagad, 200);

  // Rejects double conversion and cancelling a converted quote
  await assert.rejects(
    () => useCases.convertQuotationToSale({ quotationId: q.id, paidAmount: 0, paymentMethod: 'cash' }),
    /converted|open/i
  );
  await assert.rejects(() => useCases.cancelQuotation(q.id), /converted|open/i);

  // Cancel and delete open quote
  const cancelled = await useCases.cancelQuotation(bigQ.id);
  assert.equal(cancelled.quotations!.find((x) => x.id === bigQ.id)!.status, 'cancelled');
  const deleted = await useCases.deleteQuotation(bigQ.id);
  assert.equal(deleted.quotations!.some((x) => x.id === bigQ.id), false);
});

test('v2.0 contact creditLimit: validates non-negative, persists, and clears when 0', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('limit@test.com'));
  const useCases = createKhataUseCases(repo);

  await assert.rejects(
    () => useCases.addContact({ name: 'Bad', type: 'customer', phone: '01700000001', creditLimit: -100 }),
    /negative|limit/i
  );

  const added = await useCases.addContact({
    name: 'Hasan Shop',
    type: 'customer',
    phone: '01700000002',
    creditLimit: 5000,
  });
  const c = added.contacts[0]!;
  assert.equal(c.creditLimit, 5000);

  const updated = await useCases.updateContact({
    id: c.id,
    name: c.name,
    type: c.type,
    phone: c.phone,
    creditLimit: 8000,
  });
  assert.equal(updated.contacts[0]!.creditLimit, 8000);

  const cleared = await useCases.updateContact({
    id: c.id,
    name: c.name,
    type: c.type,
    phone: c.phone,
    creditLimit: 0,
  });
  assert.equal(cleared.contacts[0]!.creditLimit, undefined);
});

test('v2.0 analytics & global search: computeGrowthComparison, topCustomers subtracts returns, searchKhata hits all 5 groups', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('analytics@test.com'));
  const useCases = createKhataUseCases(repo);
  const withProd = await useCases.addProduct({
    name: 'Alpha Tea',
    category: 'Beverage',
    costPrice: 80,
    sellPrice: 120,
    stock: 20,
  });
  const pid = withProd.products[0]!.id;
  await useCases.addContact({
    name: 'Alpha Traders',
    type: 'customer',
    phone: '01755555555',
    creditLimit: 1000,
  });
  const afterSale = await useCases.recordSale({
    items: [{ productId: pid, quantity: 5 }],
    discount: 0,
    customerName: 'Alpha Traders',
    paidAmount: 400,
    paymentMethod: 'cash',
  });
  const saleId = afterSale.sales[0]!.id;
  await useCases.returnSale({
    saleId,
    items: [{ productId: pid, quantity: 1 }],
    paymentMethod: 'cash',
  });
  const finalSnap = await useCases.createQuotation({
    customerName: 'Alpha Traders',
    discount: 0,
    items: [{ productId: pid, quantity: 2 }],
  });

  // topCustomers subtracts returned amount: 600 - 120 = 480
  const customers = topCustomers(finalSnap, 'all', 5);
  assert.equal(customers.length, 1);
  assert.equal(customers[0]!.customerName, 'Alpha Traders');
  assert.equal(customers[0]!.totalSpent, 480);

  // computeGrowthComparison reflects today's net sales
  const growth = computeGrowthComparison(finalSnap, new Date());
  assert.equal(growth.todaySales, 480);
  assert.equal(growth.yesterdaySales, 0);
  assert.equal(growth.thisWeekSales, 480);

  // searchKhata matches all 5 entity groups
  const found = searchKhata(finalSnap, 'alpha');
  assert.equal(found.products.length, 1);
  assert.equal(found.contacts.length, 1);
  assert.equal(found.dues.length, 1);
  assert.equal(found.sales.length, 1);
  assert.equal(found.quotations.length, 1);
});

test('v2.1 discounted + VAT returnSale & computeReturnSummary prevent over-refund and reconcile exact total', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('disc@test.com'));
  const useCases = createKhataUseCases(repo);
  const s1 = await useCases.addProduct({
    name: 'Sugar',
    category: 'Grocery',
    costPrice: 80,
    sellPrice: 100,
    stock: 20,
  });
  const s2 = await useCases.addProduct({
    name: 'Salt',
    category: 'Grocery',
    costPrice: 30,
    sellPrice: 50,
    stock: 20,
  });
  const p1 = s1.products.find((p) => p.name === 'Sugar')!.id;
  const p2 = s2.products.find((p) => p.name === 'Salt')!.id;

  // Subtotal = 2*100 + 2*50 = 300, discount = 30 (10%), afterDiscount = 270, VAT 10% = 27, total = 297
  const afterSale = await useCases.recordSale({
    items: [
      { productId: p1, quantity: 2 },
      { productId: p2, quantity: 2 },
    ],
    discount: 30,
    taxPercent: 10,
    paidAmount: 297,
    paymentMethod: 'cash',
  });
  const sale = afterSale.sales[0]!;
  assert.equal(sale.totalAmount, 297);
  assert.equal(sale.taxAmount, 27);

  // Partial return of 1 Sugar (100 * 0.9 = 90 + 9 VAT = 99, NOT 110)
  const preview1 = computeReturnSummary(sale, [], [{ productId: p1, quantity: 1, unitPrice: 100 }]);
  assert.equal(preview1.returnSubtotal, 99);
  assert.equal(preview1.taxAmount, 9);

  const afterRet1 = await useCases.returnSale({
    saleId: sale.id,
    items: [{ productId: p1, quantity: 1 }],
    paymentMethod: 'cash',
  });
  const r1 = afterRet1.saleReturns![0]!;
  assert.equal(r1.returnSubtotal, 99);
  assert.equal(r1.taxAmount, 9);

  // Returning remaining items (1 Sugar + 2 Salt) must reconcile exact totalAmount 297 with zero drift
  const afterRet2 = await useCases.returnSale({
    saleId: sale.id,
    items: [
      { productId: p1, quantity: 1 },
      { productId: p2, quantity: 2 },
    ],
    paymentMethod: 'cash',
  });
  const r2 = afterRet2.saleReturns![0]!;
  assert.equal(r1.returnSubtotal + r2.returnSubtotal, 297);
  assert.equal((r1.taxAmount ?? 0) + (r2.taxAmount ?? 0), 27);
  assert.equal(computeWalletBalances(afterRet2).cash, 0);
});

test('v2.1 holdCart preserves bargained unitPrice and rejects invalid price', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('hold@test.com'));
  const useCases = createKhataUseCases(repo);
  const withProd = await useCases.addProduct({
    name: 'Flour',
    category: 'Grocery',
    costPrice: 50,
    sellPrice: 70,
    stock: 20,
  });
  const pid = withProd.products[0]!.id;

  await assert.rejects(
    () => useCases.holdCart({ items: [{ productId: pid, quantity: 2, unitPrice: 0 }] }),
    /price|zero/i
  );
  const after = await useCases.holdCart({
    items: [{ productId: pid, quantity: 3, unitPrice: 65 }],
    customerName: 'Jamal',
  });
  assert.equal(after.heldCarts![0]!.items[0]!.unitPrice, 65);
  assert.equal(after.heldCarts![0]!.label, 'Jamal');
});

test('v2.1 updateContact syncs quotations & heldCarts, convertQuotationToSale accepts walk-in customerName', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('sync@test.com'));
  const useCases = createKhataUseCases(repo);
  const s1 = await useCases.addProduct({
    name: 'Milk',
    category: 'Dairy',
    costPrice: 60,
    sellPrice: 90,
    stock: 15,
  });
  const pid = s1.products[0]!.id;
  const s2 = await useCases.addContact({
    name: 'Old Name',
    type: 'customer',
    phone: '01711111111',
  });
  const cid = s2.contacts[0]!.id;

  await useCases.createQuotation({
    customerName: 'Old Name',
    discount: 0,
    items: [{ productId: pid, quantity: 2 }],
  });
  await useCases.holdCart({
    customerName: 'Old Name',
    customerPhone: '01711111111',
    items: [{ productId: pid, quantity: 1 }],
  });

  const renamed = await useCases.updateContact({
    id: cid,
    name: 'New Name',
    phone: '01722222222',
  });
  assert.equal(renamed.quotations![0]!.customerName, 'New Name');
  assert.equal(renamed.quotations![0]!.customerPhone, '01722222222');
  assert.equal(renamed.heldCarts![0]!.customerName, 'New Name');
  assert.equal(renamed.heldCarts![0]!.customerPhone, '01722222222');
  assert.equal(renamed.heldCarts![0]!.label, 'New Name');

  // Walk-in quotation converted with partial payment when customerName provided at conversion
  const withWalkIn = await useCases.createQuotation({
    discount: 0,
    items: [{ productId: pid, quantity: 2 }], // total 180
  });
  const walkInId = withWalkIn.quotations![0]!.id;
  await assert.rejects(
    () =>
      useCases.convertQuotationToSale({
        quotationId: walkInId,
        paidAmount: 100,
        paymentMethod: 'cash',
      }),
    /customer name/i
  );
  const converted = await useCases.convertQuotationToSale({
    quotationId: walkInId,
    paidAmount: 100,
    paymentMethod: 'cash',
    customerName: 'Walk-In Buyer',
    customerPhone: '01733333333',
  });
  assert.equal(converted.sales[0]!.customerName, 'Walk-In Buyer');
  assert.equal(converted.sales[0]!.dueAmount, 80);
  assert.equal(converted.dues.find((d) => d.partyName === 'Walk-In Buyer')?.amount, 80);
});

test('v2.1 parseLocalizedNumber, buildDuePaymentReceiptText, buildPriceListText & getFastMovingProducts', async () => {
  // Bangla digits, currency symbol & commas
  assert.equal(parseLocalizedNumber('৫০০'), 500);
  assert.equal(parseLocalizedNumber('১২,৩৪৫.৫০'), 12345.5);
  assert.equal(parseLocalizedNumber('৳২৫০'), 250);
  assert.equal(parseLocalizedNumber('1,250.75'), 1250.75);
  assert.ok(Number.isNaN(parseLocalizedNumber('')));
  assert.ok(Number.isNaN(parseLocalizedNumber('abc')));

  // Due payment receipt EN & BN (partial + settled)
  const shop = { shopName: 'Bismillah Store', ownerName: 'Owner', phone: '01700000000' };
  const pay = {
    id: 'dp_1',
    dueId: 'due_1',
    partyName: 'Karim',
    type: 'customer' as const,
    amount: 400,
    paymentMethod: 'bkash' as const,
    createdAt: new Date().toISOString(),
  };
  const partialEn = buildDuePaymentReceiptText(pay, 600, shop, 'en');
  assert.match(partialEn, /DUE PAYMENT RECEIPT/);
  assert.match(partialEn, /Previous Balance: ৳1,000/);
  assert.match(partialEn, /Paid \(BKASH\): ৳400/);
  assert.match(partialEn, /Remaining Balance: ৳600/);

  const settledBn = buildDuePaymentReceiptText(pay, 0, shop, 'bn');
  assert.match(settledBn, /বাকি পরিশোধের রসিদ/);
  assert.match(settledBn, /সম্পূর্ণ পরিশোধিত/);

  // Price list excludes out-of-stock & never leaks costPrice
  const products = [
    { id: 'p1', name: 'Tea', sku: 'S1', category: 'Beverage', unit: 'pack', costPrice: 123, sellPrice: 180, stock: 5, lowStockThreshold: 2 },
    { id: 'p2', name: 'Oil', sku: 'S2', category: 'Grocery', unit: 'L', costPrice: 145, sellPrice: 195, stock: 0, lowStockThreshold: 2 },
  ];
  const plEn = buildPriceListText(products, shop, 'en');
  assert.match(plEn, /Tea/);
  assert.match(plEn, /৳180/);
  assert.doesNotMatch(plEn, /Oil/);
  assert.doesNotMatch(plEn, /123/);
  const plBn = buildPriceListText(products, shop, 'bn');
  assert.match(plBn, /মূল্য তালিকা/);
  assert.match(plBn, /Tea/);

  // getFastMovingProducts ranks in-stock products by 30d sold qty & skips voided/out-of-stock
  const repo = new InMemoryKhataRepository(createEmptySnapshot('fm@test.com'));
  const useCases = createKhataUseCases(repo);
  const a1 = await useCases.addProduct({ name: 'Fast', category: 'G', costPrice: 10, sellPrice: 20, stock: 50 });
  const a2 = await useCases.addProduct({ name: 'Slow', category: 'G', costPrice: 10, sellPrice: 20, stock: 50 });
  const a3 = await useCases.addProduct({ name: 'SoldOut', category: 'G', costPrice: 10, sellPrice: 20, stock: 5 });
  const idFast = a1.products.find((p) => p.name === 'Fast')!.id;
  const idSlow = a2.products.find((p) => p.name === 'Slow')!.id;
  const idOut = a3.products.find((p) => p.name === 'SoldOut')!.id;
  await useCases.recordSale({ items: [{ productId: idFast, quantity: 10 }], discount: 0, paidAmount: 200, paymentMethod: 'cash' });
  await useCases.recordSale({ items: [{ productId: idSlow, quantity: 2 }], discount: 0, paidAmount: 40, paymentMethod: 'cash' });
  await useCases.recordSale({ items: [{ productId: idOut, quantity: 5 }], discount: 0, paidAmount: 100, paymentMethod: 'cash' });
  const vSale = await useCases.recordSale({ items: [{ productId: idSlow, quantity: 20 }], discount: 0, paidAmount: 400, paymentMethod: 'cash' });
  const finalSnap = await useCases.voidSale(vSale.sales[0]!.id);

  const fast = getFastMovingProducts(finalSnap, 6);
  assert.equal(fast.length, 2);
  assert.equal(fast[0]!.id, idFast);
  assert.equal(fast[1]!.id, idSlow);
});

test('v2.2 voidSale reopens converted quotation', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('qvoid@test.com'));
  const useCases = createKhataUseCases(repo);
  const withProd = await useCases.addProduct({
    name: 'Flour Bag',
    category: 'Grocery',
    costPrice: 100,
    sellPrice: 150,
    stock: 10,
  });
  const pid = withProd.products[0]!.id;
  const quoted = await useCases.createQuotation({
    customerName: 'Hasan',
    discount: 0,
    items: [{ productId: pid, quantity: 3 }],
  });
  const qid = quoted.quotations![0]!.id;

  const converted = await useCases.convertQuotationToSale({
    quotationId: qid,
    paidAmount: 450,
    paymentMethod: 'cash',
  });
  const saleId = converted.quotations![0]!.convertedSaleId!;
  assert.equal(converted.quotations![0]!.status, 'converted');

  const voided = await useCases.voidSale(saleId);
  const reopened = voided.quotations!.find((q) => q.id === qid)!;
  assert.equal(reopened.status, 'open');
  assert.equal(reopened.convertedSaleId, undefined);
  assert.equal(voided.products[0]!.stock, 10);

  // Can be converted again cleanly
  const reconverted = await useCases.convertQuotationToSale({
    quotationId: qid,
    paidAmount: 450,
    paymentMethod: 'bkash',
  });
  assert.equal(reconverted.quotations!.find((q) => q.id === qid)!.status, 'converted');
  assert.equal(reconverted.products[0]!.stock, 7);
});

test('v2.2 purchase, bulk purchase & voidPurchase write stockLogs audit entries', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('plog@test.com'));
  const useCases = createKhataUseCases(repo);
  const s1 = await useCases.addProduct({
    name: 'Soap',
    category: 'Personal',
    costPrice: 40,
    sellPrice: 60,
    stock: 5,
  });
  const s2 = await useCases.addProduct({
    name: 'Brush',
    category: 'Personal',
    costPrice: 20,
    sellPrice: 35,
    stock: 2,
  });
  const p1 = s1.products.find((p) => p.name === 'Soap')!.id;
  const p2 = s2.products.find((p) => p.name === 'Brush')!.id;

  const afterSingle = await useCases.recordPurchase({
    productId: p1,
    supplierName: 'ABC Wholesale',
    quantity: 10,
    unitCost: 42,
    paidAmount: 420,
  });
  assert.equal(afterSingle.stockLogs!.length, 1);
  assert.equal(afterSingle.stockLogs![0]!.delta, 10);
  assert.equal(afterSingle.stockLogs![0]!.reason, 'restock');
  assert.match(afterSingle.stockLogs![0]!.note ?? '', /ABC Wholesale/);

  const afterBulk = await useCases.recordBulkPurchase({
    supplierName: 'XYZ Dist',
    items: [
      { productId: p1, quantity: 4, unitCost: 41 },
      { productId: p2, quantity: 8, unitCost: 22 },
    ],
    paidAmount: 200,
  });
  assert.equal(afterBulk.stockLogs!.length, 3);
  assert.equal(afterBulk.stockLogs!.filter((l) => l.note === 'Purchase: XYZ Dist').length, 2);

  const purId = afterSingle.purchases[0]!.id;
  const afterVoid = await useCases.voidPurchase(purId);
  assert.equal(afterVoid.stockLogs!.length, 4);
  assert.equal(afterVoid.stockLogs![0]!.delta, -10);
  assert.equal(afterVoid.stockLogs![0]!.reason, 'recount');
  assert.match(afterVoid.stockLogs![0]!.note ?? '', /Undo purchase: ABC Wholesale/);
});

test('v2.2 collectDue persists phone on DuePayment after full walk-in settlement', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('walkin@test.com'));
  const useCases = createKhataUseCases(repo);
  const withDue = await useCases.addManualDue({
    partyName: 'Walk-in Karim',
    phone: '01799000111',
    type: 'customer',
    amount: 500,
  });
  const dueId = withDue.dues[0]!.id;

  const settled = await useCases.collectDue({
    dueId,
    amount: 500,
    paymentMethod: 'nagad',
  });
  assert.equal(settled.dues.length, 0);
  assert.equal(settled.duePayments[0]!.phone, '01799000111');
});

test('v2.2 computeDueEmis detects overdue/due-today plans and excludes future/settled plans', () => {
  const now = new Date('2026-06-15T10:00:00.000Z');
  const snapshot = createEmptySnapshot('emi@test.com');
  snapshot.emiPlans = [
    {
      id: 'emi_overdue',
      customerName: 'A',
      phone: '01711111111',
      itemName: 'Fan',
      totalAmount: 3000,
      downPayment: 0,
      installmentCount: 3,
      paidCount: 0,
      installmentAmount: 1000,
      startDate: '2026-05-01T00:00:00.000Z', // nextDue: 2026-06-01 (overdue)
      payments: [],
    },
    {
      id: 'emi_today',
      customerName: 'B',
      phone: '01722222222',
      itemName: 'Iron',
      totalAmount: 1200,
      downPayment: 400,
      installmentCount: 2,
      paidCount: 0,
      installmentAmount: 400,
      startDate: '2026-05-15T00:00:00.000Z', // nextDue: 2026-06-15 (today)
      payments: [],
    },
    {
      id: 'emi_future',
      customerName: 'C',
      phone: '01733333333',
      itemName: 'TV',
      totalAmount: 10000,
      downPayment: 2000,
      installmentCount: 4,
      paidCount: 0,
      installmentAmount: 2000,
      startDate: '2026-06-10T00:00:00.000Z', // nextDue: 2026-07-10 (future)
      payments: [],
    },
    {
      id: 'emi_settled',
      customerName: 'D',
      phone: '01744444444',
      itemName: 'Lamp',
      totalAmount: 500,
      downPayment: 500,
      installmentCount: 1,
      paidCount: 1,
      installmentAmount: 0,
      startDate: '2026-05-01T00:00:00.000Z',
      payments: [],
    },
  ];
  const res = computeDueEmis(snapshot, now);
  assert.equal(res.count, 2);
  assert.equal(res.totalDueAmount, 1400);
  assert.deepEqual(res.planIds, ['emi_overdue', 'emi_today']);
});

test('v2.2 buildDayEndTallyText includes EMI collected & supplier paid in EN and BN', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('tally@test.com'));
  const useCases = createKhataUseCases(repo);
  await useCases.addManualDue({
    partyName: 'Supplier One',
    type: 'supplier',
    amount: 1000,
  });
  const snap1 = await useCases.getSnapshot();
  await useCases.collectDue({
    dueId: snap1.dues[0]!.id,
    amount: 300,
    paymentMethod: 'cash',
  });
  const snap2 = await useCases.createEmiPlan({
    customerName: 'EMI Buyer',
    phone: '01755000000',
    itemName: 'Mixer',
    totalAmount: 2000,
    downPayment: 500,
    installmentCount: 3,
  });
  const finalSnap = await useCases.payEmiInstallment(snap2.emiPlans[0]!.id, 'bkash');

  const enTally = buildDayEndTallyText(finalSnap, 'en');
  assert.match(enTally, /EMI Collected: ৳1,000/);
  assert.match(enTally, /Supplier Paid: ৳300/);

  const bnTally = buildDayEndTallyText(finalSnap, 'bn');
  assert.match(bnTally, /কিস্তি আদায়: ৳1,000/);
  assert.match(bnTally, /সাপ্লায়ার পরিশোধ: ৳300/);
});

test('v2.3 duplicate barcode prevention & Trash restore conflict stripping', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('bc@test.com'));
  const useCases = createKhataUseCases(repo);
  const s1 = await useCases.addProduct({
    name: 'Item A',
    category: 'General',
    costPrice: 10,
    sellPrice: 20,
    stock: 5,
    barcode: '8901234',
  });
  const idA = s1.products[0]!.id;

  // Case-insensitive duplicate rejected on add
  await assert.rejects(
    () =>
      useCases.addProduct({
        name: 'Item B',
        category: 'General',
        costPrice: 10,
        sellPrice: 25,
        stock: 5,
        barcode: '8901234',
      }),
    /already assigned/i
  );

  // Add Item B without barcode, then try updating its barcode to match Item A
  const s2 = await useCases.addProduct({
    name: 'Item B',
    category: 'General',
    costPrice: 10,
    sellPrice: 25,
    stock: 5,
  });
  const idB = s2.products.find((p) => p.name === 'Item B')!.id;
  await assert.rejects(
    () =>
      useCases.updateProduct({
        id: idB,
        name: 'Item B',
        costPrice: 10,
        sellPrice: 25,
        lowStockThreshold: 5,
        barcode: '8901234',
      }),
    /already assigned/i
  );

  // Trash Item A, assign its barcode to Item B, then restore Item A -> barcode stripped cleanly
  const trashed = await useCases.deleteProduct(idA);
  const trashId = trashed.trash[0]!.id;
  await useCases.updateProduct({
    id: idB,
    name: 'Item B',
    costPrice: 10,
    sellPrice: 25,
    lowStockThreshold: 5,
    barcode: '8901234',
  });
  const restored = await useCases.restoreTrashItem(trashId);
  assert.equal(restored.products.find((p) => p.id === idA)!.barcode, undefined);
  assert.equal(restored.products.find((p) => p.id === idB)!.barcode, '8901234');
});

test('v2.3 updateStaff syncs Salary expense title when renamed', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('stf@test.com'));
  const useCases = createKhataUseCases(repo);
  const s1 = await useCases.addStaff({
    name: 'Rafi',
    phone: '01711000222',
    role: 'sales',
    monthlySalary: 12000,
  });
  const staffId = s1.staff[0]!.id;
  await useCases.payStaffSalary(staffId, 'cash');
  const renamed = await useCases.updateStaff({
    id: staffId,
    name: 'Rafi Ahmed',
    phone: '01711000222',
    role: 'manager',
    monthlySalary: 15000,
  });
  assert.equal(renamed.expenses[0]!.title, 'Salary: Rafi Ahmed');
});

test('v2.3 computeBusinessHealth scores healthy vs stressed shops with EN & BN tips', async () => {
  const repo = new InMemoryKhataRepository(createEmptySnapshot('hlth@test.com'));
  const useCases = createKhataUseCases(repo);
  const s1 = await useCases.addProduct({
    name: 'Good Tea',
    category: 'Beverage',
    costPrice: 50,
    sellPrice: 100,
    stock: 20,
    lowStockThreshold: 5,
  });
  const pid = s1.products[0]!.id;
  const healthySnap = await useCases.recordSale({
    items: [{ productId: pid, quantity: 5 }],
    discount: 0,
    paidAmount: 500,
    paymentMethod: 'cash',
  });
  const goodHealth = computeBusinessHealth(healthySnap, 'en');
  assert.ok(goodHealth.score >= 85);
  assert.equal(goodHealth.grade, 'excellent');
  assert.equal(goodHealth.tips[0]!.tone, 'success');

  // Stressed shop: expired stock + overdue due + big expense
  const s2 = await useCases.addProduct({
    name: 'Old Milk',
    category: 'Dairy',
    costPrice: 50,
    sellPrice: 80,
    stock: 3,
    lowStockThreshold: 5,
    expiryDate: '2020-01-01',
  });
  await useCases.addExpense({ title: 'Rent', category: 'rent', amount: 5000, paymentMethod: 'cash' });
  const stressedSnap = await useCases.getSnapshot();
  stressedSnap.dues.push({
    id: 'due_old',
    partyName: 'Late Buyer',
    phone: '01700000009',
    type: 'customer',
    amount: 1200,
    updatedAt: '2020-01-01T00:00:00.000Z',
  });
  const badHealthEn = computeBusinessHealth(stressedSnap, 'en');
  assert.ok(badHealthEn.score < goodHealth.score);
  assert.ok(badHealthEn.tips.some((t) => t.id === 'expired'));
  assert.ok(badHealthEn.tips.some((t) => t.id === 'overdue'));
  const badHealthBn = computeBusinessHealth(stressedSnap, 'bn');
  assert.match(badHealthBn.tips[0]!.text, /মেয়াদ/);
});

test('v2.3 buildOverdueSummaryText, Bangla buildReportText & Bangla buildPartyStatementText', () => {
  const now = new Date('2026-06-20T10:00:00.000Z');
  const snap = createEmptySnapshot('bn@test.com');
  snap.shop.shopName = 'সোহান স্টোর';
  const emptyEn = buildOverdueSummaryText(snap, 7, 'en', now);
  assert.match(emptyEn, /No overdue/);
  const emptyBn = buildOverdueSummaryText(snap, 7, 'bn', now);
  assert.match(emptyBn, /কোনো বকেয়া বাকি নেই/);

  snap.dues.push({
    id: 'd1',
    partyName: 'Rahim',
    phone: '01711111111',
    type: 'customer',
    amount: 950,
    updatedAt: '2026-06-05T00:00:00.000Z',
  });
  const listEn = buildOverdueSummaryText(snap, 7, 'en', now);
  assert.match(listEn, /Overdue Collection List/);
  assert.match(listEn, /Rahim/);
  assert.match(listEn, /15d/);
  const listBn = buildOverdueSummaryText(snap, 7, 'bn', now);
  assert.match(listBn, /বকেয়া আদায়ের তালিকা/);
  assert.match(listBn, /১৫|15 দিন/);

  const repBn = buildReportText(snap, 'month', now, 'bn');
  assert.match(repBn, /ব্যবসার হিসাব বিবরণী/);
  assert.match(repBn, /নিট লাভ/);

  const stmtBn = buildPartyStatementText(snap, 'Rahim', 'customer', 'bn');
  assert.match(stmtBn, /কাস্টমার হিসাব বিবরণী/);
  assert.match(stmtBn, /বর্তমান বাকি: ৳950/);
});

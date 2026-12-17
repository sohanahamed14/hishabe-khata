// Pure unit tests for Domain & Application layers — plain Node.js, no React, no Android.
// Run: npm test

import assert from 'node:assert/strict';
import test from 'node:test';
import { createKhataUseCases } from '../src/application/useCases.ts';
import {
  buildCashBook,
  buildPartyLedger,
  buildPartyStatementText,
  buildReceiptText,
  buildReorderList,
  buildReportText,
  buildSalesCsv,
  buildStockCsv,
  computeDashboardSummary,
  computeWalletBalances,
  formatDate,
  formatTaka,
  getEmiRemaining,
  getExpiryStatus,
  getNextEmiDueDate,
  inPeriod,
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

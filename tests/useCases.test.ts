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
  getEmiRemaining,
  getExpiryStatus,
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

test('Cash Box: opening cash & manual cash adjustments update drawerCash', async () => {
  const useCases = setup();
  await useCases.setOpeningCash(2000);
  const afterAdj = await useCases.addCashAdjustment({
    direction: 'out',
    amount: 500,
    note: 'Owner Draw',
  });

  const summary = computeDashboardSummary(afterAdj, 'all');
  // Seed cashIn: 1140 + 700 + 200 + 1000(adj_1) + 600(emi down) + 500(emi pay) = 4140
  // Seed cashOut: 2900 + 180 + 500(Owner Draw) = 3580
  // Drawer = 2000 + 4140 - 3580 = 2560
  assert.equal(summary.drawerCash, 2560);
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

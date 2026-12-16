// Pure unit tests for Domain & Application layers — plain Node.js, no React, no Android.
// Run: npm test

import assert from 'node:assert/strict';
import test from 'node:test';
import { createKhataUseCases } from '../src/application/useCases.ts';
import {
  buildCashBook,
  buildReceiptText,
  computeDashboardSummary,
  topProducts,
} from '../src/domain/calculations.ts';
import { InMemoryKhataRepository } from '../src/infrastructure/inMemoryRepo.ts';
import { createSeedSnapshot } from '../src/infrastructure/seed.ts';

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
  assert.equal(sale.subtotal, 1060); // 2*380 + 5*60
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
  assert.equal(due?.phone, '01612-334455'); // resolved from contacts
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

test('addProduct, updateProduct and deleteProduct manage the catalog', async () => {
  const useCases = setup();
  const added = await useCases.addProduct({ name: 'Mustard Oil', category: 'Grocery', costPrice: 120, sellPrice: 145, stock: 8 });
  const id = added.products[0]!.id;

  const updated = await useCases.updateProduct({ id, name: 'Mustard Oil 500ml', costPrice: 125, sellPrice: 150, lowStockThreshold: 3 });
  assert.equal(updated.products[0]!.name, 'Mustard Oil 500ml');
  assert.equal(updated.products[0]!.lowStockThreshold, 3);

  const deleted = await useCases.deleteProduct(id);
  assert.equal(deleted.products.some((p) => p.id === id), false);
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

  const today = computeDashboardSummary(snapshot, 'today');
  assert.equal(today.totalSales, 1840); // the 3-day-old due sale is excluded
  assert.equal(today.netProfit, 20); // (1840 - 1640) - 180
  assert.equal(today.cashIn, 1840);
  assert.equal(today.cashOut, 180);
});

test('cash book is derived from sales, due payments, purchases and expenses', () => {
  const book = buildCashBook(createSeedSnapshot());
  const cashIn = book.filter((e) => e.direction === 'in').reduce((s, e) => s + e.amount, 0);
  const cashOut = book.filter((e) => e.direction === 'out').reduce((s, e) => s + e.amount, 0);
  assert.equal(cashIn, 1140 + 700 + 200); // two paid sales + Karim's payment
  assert.equal(cashOut, 2900 + 180); // rice purchase paid + electricity
});

test('topProducts ranks by revenue', () => {
  const top = topProducts(createSeedSnapshot(), 'all');
  assert.equal(top[0]!.productName, 'Miniket Rice (5kg)');
  assert.equal(top[0]!.revenue, 1140);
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

  const other = createKhataUseCases(new InMemoryKhataRepository({ ...createSeedSnapshot(), products: [] }));
  const restored = await other.importBackup(json);
  assert.equal(restored.products.length, 5);

  await assert.rejects(() => other.importBackup('not json'), /not valid JSON/);
  await assert.rejects(() => other.importBackup('{"foo":1}'), /Invalid backup/);
});

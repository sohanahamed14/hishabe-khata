// LAYER 2: APPLICATION — Use Cases (business workflows).
// Orchestrates domain rules + repository ports. No UI code allowed here.

import type { KhataRepository } from '../domain/repositories';
import type {
  CashAdjustment,
  Contact,
  ContactType,
  Due,
  EmiPlan,
  Expense,
  ExpenseCategory,
  KhataSnapshot,
  ManualDue,
  PaymentMethod,
  Product,
  Purchase,
  Sale,
  SaleItem,
  ShopNote,
  StaffMember,
  StaffRole,
  TrashItem,
} from '../domain/types';

export interface CartLineInput {
  productId: string;
  quantity: number;
}

export interface RecordSaleInput {
  items: CartLineInput[];
  discount: number;
  taxPercent?: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  customerName?: string;
  customerPhone?: string;
}

export interface QuickSaleInput {
  itemName?: string;
  amount: number;
  taxPercent?: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  customerName?: string;
  customerPhone?: string;
}

export interface AddNoteInput {
  text: string;
  dueDate?: string;
  urgent: boolean;
}

export interface RecordPurchaseInput {
  productId: string;
  supplierName: string;
  quantity: number;
  unitCost: number;
  paidAmount: number;
  paymentMethod?: PaymentMethod;
}

export interface AddProductInput {
  name: string;
  category: string;
  unit?: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  lowStockThreshold?: number;
  barcode?: string;
  expiryDate?: string;
  warrantyMonths?: number;
}

export interface UpdateProductInput {
  id: string;
  name: string;
  category?: string;
  unit?: string;
  costPrice: number;
  sellPrice: number;
  stock?: number;
  lowStockThreshold: number;
  barcode?: string;
  expiryDate?: string;
  warrantyMonths?: number;
}

export interface UpdateShopInput {
  shopName: string;
  ownerName: string;
  phone: string;
  businessType?: string;
  dailySalesTarget?: number;
}

export interface CollectDueInput {
  dueId: string;
  amount: number;
  paymentMethod?: PaymentMethod;
}

export interface AddManualDueInput {
  partyName: string;
  phone?: string;
  type: ContactType;
  amount: number;
  note?: string;
}

export interface AddExpenseInput {
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod?: PaymentMethod;
}

export interface AddContactInput {
  name: string;
  phone: string;
  type: ContactType;
  address?: string;
}

export interface UpdateContactInput {
  id: string;
  name: string;
  phone: string;
  address?: string;
}

export interface RestockInput {
  productId: string;
  addedQty: number;
}

export interface CashAdjustmentInput {
  direction: 'in' | 'out';
  amount: number;
  paymentMethod?: PaymentMethod;
  note: string;
}

export interface CreateEmiInput {
  customerName: string;
  phone: string;
  itemName: string;
  totalAmount: number;
  downPayment: number;
  downPaymentMethod?: PaymentMethod;
  installmentCount: number;
}

export interface UpdateEmiInput {
  id: string;
  customerName: string;
  phone: string;
  itemName: string;
}

export interface AddStaffInput {
  name: string;
  phone: string;
  role: StaffRole;
  monthlySalary: number;
  pin?: string;
}

export interface UpdateStaffInput {
  id: string;
  name: string;
  phone: string;
  role: StaffRole;
  monthlySalary: number;
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const PIN_RE = /^\d{4,8}$/;

function isPos(n: number): boolean {
  return typeof n === 'number' && Number.isFinite(n) && n > 0;
}

function isNonNeg(n: number): boolean {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

function roundMoney(n: number): number {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}

function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function cleanOptionalDate(val?: string, label = 'Date'): string | undefined {
  const trimmed = val?.trim();
  if (!trimmed) return undefined;
  if (!DATE_KEY_RE.test(trimmed)) {
    throw new Error(`${label} must use YYYY-MM-DD format.`);
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new Error(`${label} is not a valid calendar date.`);
  }
  return trimmed;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function addToDue(
  dues: Due[],
  partyName: string,
  phone: string,
  type: ContactType,
  amount: number,
  now: string
): Due[] {
  const existing = dues.find((d) => d.type === type && sameName(d.partyName, partyName));
  if (existing) {
    return dues.map((d) =>
      d.id === existing.id
        ? { ...d, phone: d.phone || phone, amount: roundMoney(d.amount + amount), updatedAt: now }
        : d
    );
  }
  return [{ id: makeId('due'), partyName, phone, type, amount: roundMoney(amount), updatedAt: now }, ...dues];
}

function findPhone(snapshot: KhataSnapshot, name: string, type: ContactType): string {
  return snapshot.contacts.find((c) => c.type === type && sameName(c.name, name))?.phone ?? '';
}

function isBackupShape(value: unknown): value is KhataSnapshot {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  const coreLists = ['products', 'sales', 'purchases', 'dues', 'duePayments', 'expenses', 'contacts'];
  if (typeof v.shop !== 'object' || v.shop === null || Array.isArray(v.shop)) return false;
  const shop = v.shop as Record<string, unknown>;
  if (typeof shop.shopName !== 'string' || !shop.shopName.trim()) return false;
  return coreLists.every((k) => Array.isArray(v[k]));
}

function normalizeSnapshot(raw: KhataSnapshot): KhataSnapshot {
  const r = raw as Partial<KhataSnapshot>;
  const rawShop = (r.shop ?? {}) as Partial<KhataSnapshot['shop']>;
  return {
    shop: {
      shopName: typeof rawShop.shopName === 'string' && rawShop.shopName.trim() ? rawShop.shopName : 'Hishabe Khata',
      ownerName: typeof rawShop.ownerName === 'string' ? rawShop.ownerName : 'Owner',
      phone: typeof rawShop.phone === 'string' ? rawShop.phone : '',
      businessType: typeof rawShop.businessType === 'string' ? rawShop.businessType : undefined,
      dailySalesTarget:
        typeof rawShop.dailySalesTarget === 'number' && Number.isFinite(rawShop.dailySalesTarget) && rawShop.dailySalesTarget >= 0
          ? rawShop.dailySalesTarget
          : 0,
      ownerPin: typeof rawShop.ownerPin === 'string' && PIN_RE.test(rawShop.ownerPin) ? rawShop.ownerPin : undefined,
    },
    products: Array.isArray(r.products) ? r.products : [],
    sales: Array.isArray(r.sales) ? r.sales : [],
    purchases: Array.isArray(r.purchases) ? r.purchases : [],
    dues: Array.isArray(r.dues) ? r.dues : [],
    manualDues: Array.isArray(r.manualDues) ? r.manualDues : [],
    duePayments: Array.isArray(r.duePayments) ? r.duePayments : [],
    expenses: Array.isArray(r.expenses) ? r.expenses : [],
    contacts: Array.isArray(r.contacts) ? r.contacts : [],
    openingCash: typeof r.openingCash === 'number' && Number.isFinite(r.openingCash) && r.openingCash >= 0 ? r.openingCash : 0,
    cashAdjustments: Array.isArray(r.cashAdjustments) ? r.cashAdjustments : [],
    emiPlans: Array.isArray(r.emiPlans) ? r.emiPlans : [],
    staff: Array.isArray(r.staff) ? r.staff : [],
    trash: Array.isArray(r.trash) ? r.trash : [],
    notes: Array.isArray(r.notes) ? r.notes : [],
  };
}

function cleanMethod(m?: PaymentMethod): PaymentMethod {
  return m === 'bkash' || m === 'nagad' || m === 'card' ? m : 'cash';
}

function cleanOptionalText(val?: string): string | undefined {
  const trimmed = val?.trim();
  return trimmed ? trimmed : undefined;
}

function cleanOptionalMonths(val?: number): number | undefined {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? Math.floor(val) : undefined;
}

export function createKhataUseCases(repo: KhataRepository) {
  // Serialize read-modify-write operations so overlapping taps never lose updates.
  let writeChain: Promise<unknown> = Promise.resolve();
  const mutate = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = writeChain.then(fn, fn);
    writeChain = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  };

  const loadSnapshot = async (): Promise<KhataSnapshot> => normalizeSnapshot(await repo.load());

  return {
    async getSnapshot(): Promise<KhataSnapshot> {
      return loadSnapshot();
    },

    recordSale(input: RecordSaleInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (input.items.length === 0) throw new Error('Add at least one product to the cart.');
        if (!isNonNeg(input.discount)) throw new Error('Discount must be a valid non-negative number.');
        const rawTax = input.taxPercent ?? 0;
        if (!Number.isFinite(rawTax) || rawTax < 0 || rawTax > 100) {
          throw new Error('VAT/Tax percentage must be between 0 and 100.');
        }
        if (!Number.isFinite(input.paidAmount)) {
          throw new Error('Paid amount must be a valid number.');
        }

        const qtyByProduct = new Map<string, number>();
        for (const line of input.items) {
          if (!isPos(line.quantity)) throw new Error('Quantity must be greater than zero.');
          qtyByProduct.set(line.productId, (qtyByProduct.get(line.productId) ?? 0) + line.quantity);
        }

        const snapshot = await loadSnapshot();
        const items: SaleItem[] = [];
        for (const [productId, quantity] of qtyByProduct) {
          const product = snapshot.products.find((p) => p.id === productId);
          if (!product) throw new Error('Product not found.');
          if (product.stock < quantity) {
            throw new Error(`Insufficient stock for ${product.name} (left: ${product.stock}).`);
          }
          items.push({
            productId,
            productName: product.name,
            unit: product.unit,
            quantity,
            unitPrice: product.sellPrice,
            unitCost: product.costPrice,
          });
        }

        const subtotal = roundMoney(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));
        const discount = roundMoney(input.discount);
        if (discount > subtotal) throw new Error('Discount cannot exceed the subtotal.');

        const afterDiscount = roundMoney(subtotal - discount);
        const taxPercent = rawTax;
        const taxAmount = Math.round((afterDiscount * taxPercent) / 100);
        const totalAmount = roundMoney(afterDiscount + taxAmount);
        const paidAmount = roundMoney(input.paidAmount);
        if (paidAmount < 0 || paidAmount > totalAmount) {
          throw new Error('Paid amount must be between 0 and the total.');
        }
        const dueAmount = roundMoney(totalAmount - paidAmount);

        const customerName = input.customerName?.trim() || undefined;
        if (dueAmount > 0 && !customerName) {
          throw new Error('Customer name is required when an amount is due.');
        }

        const now = new Date().toISOString();
        const customerPhone =
          input.customerPhone?.trim() ||
          (customerName ? findPhone(snapshot, customerName, 'customer') : '') ||
          undefined;

        const sale: Sale = {
          id: makeId('sale'),
          items,
          subtotal,
          discount,
          taxPercent: taxPercent > 0 ? taxPercent : undefined,
          taxAmount: taxAmount > 0 ? taxAmount : undefined,
          totalAmount,
          paidAmount,
          dueAmount,
          paymentMethod: input.paymentMethod,
          customerName,
          customerPhone,
          voided: false,
          createdAt: now,
        };

        const products = snapshot.products.map((p) => {
          const sold = qtyByProduct.get(p.id);
          return sold ? { ...p, stock: p.stock - sold } : p;
        });

        const dues =
          dueAmount > 0 && customerName
            ? addToDue(snapshot.dues, customerName, customerPhone ?? '', 'customer', dueAmount, now)
            : snapshot.dues;

        const next: KhataSnapshot = { ...snapshot, products, dues, sales: [sale, ...snapshot.sales] };
        await repo.save(next);
        return next;
      });
    },

    recordQuickSale(input: QuickSaleInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (!isPos(input.amount)) throw new Error('Sale amount must be greater than zero.');
        const rawTax = input.taxPercent ?? 0;
        if (!Number.isFinite(rawTax) || rawTax < 0 || rawTax > 100) {
          throw new Error('VAT/Tax percentage must be between 0 and 100.');
        }
        if (!Number.isFinite(input.paidAmount)) {
          throw new Error('Paid amount must be a valid number.');
        }

        const snapshot = await loadSnapshot();
        const taxPercent = rawTax;
        const baseAmount = roundMoney(input.amount);
        if (!isPos(baseAmount)) throw new Error('Sale amount must be greater than zero.');
        const taxAmount = Math.round((baseAmount * taxPercent) / 100);
        const totalAmount = roundMoney(baseAmount + taxAmount);
        const paidAmount = roundMoney(input.paidAmount);

        if (paidAmount < 0 || paidAmount > totalAmount) {
          throw new Error('Paid amount must be between 0 and the total.');
        }
        const dueAmount = roundMoney(totalAmount - paidAmount);
        const customerName = input.customerName?.trim() || undefined;
        if (dueAmount > 0 && !customerName) {
          throw new Error('Customer name is required when an amount is due.');
        }

        const now = new Date().toISOString();
        const customerPhone =
          input.customerPhone?.trim() ||
          (customerName ? findPhone(snapshot, customerName, 'customer') : '') ||
          undefined;

        const sale: Sale = {
          id: makeId('sale'),
          items: [
            {
              productId: 'quick_tally',
              productName: input.itemName?.trim() || 'Quick Sale',
              quantity: 1,
              unitPrice: baseAmount,
              unitCost: 0,
            },
          ],
          subtotal: baseAmount,
          discount: 0,
          taxPercent: taxPercent > 0 ? taxPercent : undefined,
          taxAmount: taxAmount > 0 ? taxAmount : undefined,
          totalAmount,
          paidAmount,
          dueAmount,
          paymentMethod: input.paymentMethod,
          customerName,
          customerPhone,
          voided: false,
          createdAt: now,
        };

        const dues =
          dueAmount > 0 && customerName
            ? addToDue(snapshot.dues, customerName, customerPhone ?? '', 'customer', dueAmount, now)
            : snapshot.dues;

        const next: KhataSnapshot = { ...snapshot, dues, sales: [sale, ...snapshot.sales] };
        await repo.save(next);
        return next;
      });
    },

    voidSale(saleId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const sale = snapshot.sales.find((s) => s.id === saleId);
        if (!sale) throw new Error('Sale not found.');
        if (sale.voided) throw new Error('Sale is already voided.');

        const now = new Date().toISOString();
        const products = snapshot.products.map((p) => {
          const returned = sale.items
            .filter((i) => i.productId === p.id)
            .reduce((sum, i) => sum + i.quantity, 0);
          return returned > 0 ? { ...p, stock: p.stock + returned } : p;
        });

        let dues = snapshot.dues;
        const customerName = sale.customerName;
        if (sale.dueAmount > 0 && customerName) {
          dues = dues
            .map((d) =>
              d.type === 'customer' && sameName(d.partyName, customerName)
                ? { ...d, amount: Math.max(0, d.amount - sale.dueAmount), updatedAt: now }
                : d
            )
            .filter((d) => d.amount > 0);
        }

        const sales = snapshot.sales.map((s) => (s.id === saleId ? { ...s, voided: true } : s));
        const next: KhataSnapshot = { ...snapshot, products, dues, sales };
        await repo.save(next);
        return next;
      });
    },

    recordPurchase(input: RecordPurchaseInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (!isPos(input.quantity) || !isPos(input.unitCost)) {
          throw new Error('Quantity and unit cost must be greater than zero.');
        }
        const supplierName = input.supplierName.trim();
        if (!supplierName) throw new Error('Supplier name is required.');

        const snapshot = await loadSnapshot();
        const product = snapshot.products.find((p) => p.id === input.productId);
        if (!product) throw new Error('Product not found.');

        const totalCost = roundMoney(input.quantity * input.unitCost);
        const paidAmount = roundMoney(input.paidAmount);
        if (!isNonNeg(paidAmount) || paidAmount > totalCost) {
          throw new Error('Paid amount must be between 0 and total cost.');
        }
        const unpaid = roundMoney(totalCost - paidAmount);
        const now = new Date().toISOString();

        const purchase: Purchase = {
          id: makeId('pur'),
          productId: product.id,
          productName: product.name,
          supplierName,
          quantity: input.quantity,
          unitCost: input.unitCost,
          totalCost,
          paidAmount,
          paymentMethod: cleanMethod(input.paymentMethod),
          createdAt: now,
        };

        const products = snapshot.products.map((p) =>
          p.id === product.id
            ? { ...p, stock: p.stock + input.quantity, costPrice: input.unitCost }
            : p
        );

        const dues =
          unpaid > 0
            ? addToDue(
                snapshot.dues,
                supplierName,
                findPhone(snapshot, supplierName, 'supplier'),
                'supplier',
                unpaid,
                now
              )
            : snapshot.dues;

        const next: KhataSnapshot = {
          ...snapshot,
          products,
          dues,
          purchases: [purchase, ...snapshot.purchases],
        };
        await repo.save(next);
        return next;
      });
    },

    addProduct(input: AddProductInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const name = input.name.trim();
        if (!name) throw new Error('Product name is required.');
        if (!isPos(input.sellPrice) || !isNonNeg(input.costPrice) || !isNonNeg(input.stock)) {
          throw new Error('Enter valid cost, selling price, and stock quantity.');
        }
        const lowThreshold = input.lowStockThreshold ?? 5;
        if (!isNonNeg(lowThreshold)) {
          throw new Error('Low-stock threshold cannot be negative.');
        }
        const expiryDate = cleanOptionalDate(input.expiryDate, 'Expiry date');

        const snapshot = await loadSnapshot();
        const product: Product = {
          id: makeId('prod'),
          name,
          sku: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
          category: input.category.trim() || 'General',
          unit: cleanOptionalText(input.unit) ?? 'pcs',
          costPrice: input.costPrice,
          sellPrice: input.sellPrice,
          stock: input.stock,
          lowStockThreshold: lowThreshold,
          barcode: cleanOptionalText(input.barcode),
          expiryDate,
          warrantyMonths: cleanOptionalMonths(input.warrantyMonths),
        };

        const next: KhataSnapshot = { ...snapshot, products: [product, ...snapshot.products] };
        await repo.save(next);
        return next;
      });
    },

    updateProduct(input: UpdateProductInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const name = input.name.trim();
        if (!name) throw new Error('Product name is required.');
        if (
          !isPos(input.sellPrice) ||
          !isNonNeg(input.costPrice) ||
          !isNonNeg(input.lowStockThreshold) ||
          (input.stock !== undefined && !isNonNeg(input.stock))
        ) {
          throw new Error('Enter valid prices, stock, and low-stock level.');
        }
        const expiryDate = cleanOptionalDate(input.expiryDate, 'Expiry date');

        const snapshot = await loadSnapshot();
        if (!snapshot.products.some((p) => p.id === input.id)) throw new Error('Product not found.');

        const products = snapshot.products.map((p) =>
          p.id === input.id
            ? {
                ...p,
                name,
                category: input.category !== undefined ? input.category.trim() || 'General' : p.category,
                unit: input.unit !== undefined ? cleanOptionalText(input.unit) ?? 'pcs' : p.unit,
                costPrice: input.costPrice,
                sellPrice: input.sellPrice,
                stock: input.stock !== undefined ? input.stock : p.stock,
                lowStockThreshold: input.lowStockThreshold,
                barcode: cleanOptionalText(input.barcode),
                expiryDate,
                warrantyMonths: cleanOptionalMonths(input.warrantyMonths),
              }
            : p
        );
        const next: KhataSnapshot = { ...snapshot, products };
        await repo.save(next);
        return next;
      });
    },

    deleteProduct(productId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const target = snapshot.products.find((p) => p.id === productId);
        if (!target) throw new Error('Product not found.');

        const trashEntry: TrashItem = {
          id: makeId('tr'),
          kind: 'product',
          label: target.name,
          deletedAt: new Date().toISOString(),
          payload: target,
        };
        const next: KhataSnapshot = {
          ...snapshot,
          products: snapshot.products.filter((p) => p.id !== productId),
          trash: [trashEntry, ...snapshot.trash],
        };
        await repo.save(next);
        return next;
      });
    },

    restockProduct(input: RestockInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (!isPos(input.addedQty)) throw new Error('Restock quantity must be positive.');

        const snapshot = await loadSnapshot();
        if (!snapshot.products.some((p) => p.id === input.productId)) {
          throw new Error('Product not found.');
        }
        const products = snapshot.products.map((p) =>
          p.id === input.productId ? { ...p, stock: p.stock + input.addedQty } : p
        );
        const next: KhataSnapshot = { ...snapshot, products };
        await repo.save(next);
        return next;
      });
    },

    collectDue(input: CollectDueInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (!isPos(input.amount)) throw new Error('Amount must be positive.');

        const snapshot = await loadSnapshot();
        const target = snapshot.dues.find((d) => d.id === input.dueId);
        if (!target) throw new Error('Due record not found.');
        const payAmt = roundMoney(input.amount);
        if (!isPos(payAmt)) throw new Error('Amount must be positive.');
        if (payAmt > target.amount) throw new Error(`Cannot exceed current due (${target.amount}).`);

        const now = new Date().toISOString();
        const dues = snapshot.dues
          .map((d) =>
            d.id === target.id ? { ...d, amount: roundMoney(d.amount - payAmt), updatedAt: now } : d
          )
          .filter((d) => d.amount > 0);

        const next: KhataSnapshot = {
          ...snapshot,
          dues,
          duePayments: [
            {
              id: makeId('dp'),
              dueId: target.id,
              partyName: target.partyName,
              type: target.type,
              amount: payAmt,
              paymentMethod: cleanMethod(input.paymentMethod),
              createdAt: now,
            },
            ...snapshot.duePayments,
          ],
        };
        await repo.save(next);
        return next;
      });
    },

    addManualDue(input: AddManualDueInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const partyName = input.partyName.trim();
        if (!partyName) throw new Error('Party name is required.');
        const amt = roundMoney(input.amount);
        if (!isPos(amt)) throw new Error('Due amount must be greater than zero.');

        const snapshot = await loadSnapshot();
        const now = new Date().toISOString();
        const phone = input.phone?.trim() || findPhone(snapshot, partyName, input.type);
        const entry: ManualDue = {
          id: makeId('md'),
          partyName,
          phone,
          type: input.type,
          amount: amt,
          note: cleanOptionalText(input.note),
          createdAt: now,
        };
        const dues = addToDue(snapshot.dues, partyName, phone, input.type, amt, now);
        const next: KhataSnapshot = {
          ...snapshot,
          dues,
          manualDues: [entry, ...(snapshot.manualDues ?? [])],
        };
        await repo.save(next);
        return next;
      });
    },

    addExpense(input: AddExpenseInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const title = input.title.trim();
        if (!title) throw new Error('Expense title is required.');
        if (!isPos(input.amount)) throw new Error('Expense amount must be positive.');

        const snapshot = await loadSnapshot();
        const expense: Expense = {
          id: makeId('exp'),
          title,
          category: input.category,
          amount: input.amount,
          paymentMethod: cleanMethod(input.paymentMethod),
          createdAt: new Date().toISOString(),
        };
        const next: KhataSnapshot = { ...snapshot, expenses: [expense, ...snapshot.expenses] };
        await repo.save(next);
        return next;
      });
    },

    deleteExpense(expenseId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const target = snapshot.expenses.find((e) => e.id === expenseId);
        if (!target) throw new Error('Expense not found.');

        const trashEntry: TrashItem = {
          id: makeId('tr'),
          kind: 'expense',
          label: target.title,
          deletedAt: new Date().toISOString(),
          payload: target,
        };
        const next: KhataSnapshot = {
          ...snapshot,
          expenses: snapshot.expenses.filter((e) => e.id !== expenseId),
          trash: [trashEntry, ...snapshot.trash],
        };
        await repo.save(next);
        return next;
      });
    },

    restoreTrashItem(trashId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const entry = snapshot.trash.find((t) => t.id === trashId);
        if (!entry) throw new Error('Trash item not found.');

        const remainingTrash = snapshot.trash.filter((t) => t.id !== trashId);
        const next: KhataSnapshot =
          entry.kind === 'product'
            ? {
                ...snapshot,
                products: [
                  entry.payload as Product,
                  ...snapshot.products.filter((p) => p.id !== (entry.payload as Product).id),
                ],
                trash: remainingTrash,
              }
            : {
                ...snapshot,
                expenses: [
                  entry.payload as Expense,
                  ...snapshot.expenses.filter((e) => e.id !== (entry.payload as Expense).id),
                ],
                trash: remainingTrash,
              };

        await repo.save(next);
        return next;
      });
    },

    emptyTrash(): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const next: KhataSnapshot = { ...snapshot, trash: [] };
        await repo.save(next);
        return next;
      });
    },

    setOpeningCash(amount: number): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (!isNonNeg(amount)) {
          throw new Error('Opening cash cannot be negative.');
        }
        const snapshot = await loadSnapshot();
        const next: KhataSnapshot = { ...snapshot, openingCash: amount };
        await repo.save(next);
        return next;
      });
    },

    addCashAdjustment(input: CashAdjustmentInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (!isPos(input.amount)) throw new Error('Amount must be greater than zero.');
        const snapshot = await loadSnapshot();
        const adj: CashAdjustment = {
          id: makeId('adj'),
          direction: input.direction,
          amount: input.amount,
          paymentMethod: cleanMethod(input.paymentMethod),
          note: input.note.trim() || (input.direction === 'in' ? 'Manual Cash In' : 'Manual Cash Out'),
          createdAt: new Date().toISOString(),
        };
        const next: KhataSnapshot = {
          ...snapshot,
          cashAdjustments: [adj, ...snapshot.cashAdjustments],
        };
        await repo.save(next);
        return next;
      });
    },

    createEmiPlan(input: CreateEmiInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const customerName = input.customerName.trim();
        const itemName = input.itemName.trim();
        if (!customerName || !itemName) throw new Error('Customer and item name are required.');
        if (!isPos(input.totalAmount)) throw new Error('Total amount must be positive.');
        if (!isNonNeg(input.downPayment) || input.downPayment >= input.totalAmount) {
          throw new Error('Down payment must be less than total amount.');
        }
        if (!isPos(input.installmentCount) || Math.floor(input.installmentCount) < 1) {
          throw new Error('Installments must be at least 1.');
        }

        const financed = input.totalAmount - input.downPayment;
        const installmentCount = Math.floor(input.installmentCount);
        const installmentAmount = Math.ceil(financed / installmentCount);

        const snapshot = await loadSnapshot();
        const plan: EmiPlan = {
          id: makeId('emi'),
          customerName,
          phone: input.phone.trim() || findPhone(snapshot, customerName, 'customer'),
          itemName,
          totalAmount: input.totalAmount,
          downPayment: input.downPayment,
          downPaymentMethod: cleanMethod(input.downPaymentMethod),
          installmentCount,
          paidCount: 0,
          installmentAmount,
          startDate: new Date().toISOString(),
          payments: [],
        };
        const next: KhataSnapshot = { ...snapshot, emiPlans: [plan, ...snapshot.emiPlans] };
        await repo.save(next);
        return next;
      });
    },

    updateEmiPlan(input: UpdateEmiInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const customerName = input.customerName.trim();
        const itemName = input.itemName.trim();
        if (!customerName || !itemName) throw new Error('Customer and item name are required.');

        const snapshot = await loadSnapshot();
        if (!snapshot.emiPlans.some((p) => p.id === input.id)) {
          throw new Error('EMI plan not found.');
        }
        const emiPlans = snapshot.emiPlans.map((p) =>
          p.id === input.id
            ? { ...p, customerName, phone: input.phone.trim(), itemName }
            : p
        );
        const next: KhataSnapshot = { ...snapshot, emiPlans };
        await repo.save(next);
        return next;
      });
    },

    deleteEmiPlan(planId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        if (!snapshot.emiPlans.some((p) => p.id === planId)) {
          throw new Error('EMI plan not found.');
        }
        const next: KhataSnapshot = {
          ...snapshot,
          emiPlans: snapshot.emiPlans.filter((p) => p.id !== planId),
        };
        await repo.save(next);
        return next;
      });
    },

    payEmiInstallment(planId: string, paymentMethod?: PaymentMethod): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const plan = snapshot.emiPlans.find((p) => p.id === planId);
        if (!plan) throw new Error('EMI plan not found.');

        const paidSoFar = plan.payments.reduce((sum, p) => sum + p.amount, 0);
        const remaining = Math.max(0, plan.totalAmount - plan.downPayment - paidSoFar);
        if (remaining <= 0) throw new Error('This EMI plan is already settled.');

        const amount = Math.min(plan.installmentAmount, remaining);
        const payment = {
          id: makeId('ep'),
          amount,
          paymentMethod: cleanMethod(paymentMethod),
          paidAt: new Date().toISOString(),
        };

        const emiPlans = snapshot.emiPlans.map((p) =>
          p.id === planId
            ? { ...p, paidCount: p.paidCount + 1, payments: [...p.payments, payment] }
            : p
        );
        const next: KhataSnapshot = { ...snapshot, emiPlans };
        await repo.save(next);
        return next;
      });
    },

    addStaff(input: AddStaffInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const name = input.name.trim();
        if (!name) throw new Error('Staff name is required.');
        if (!isNonNeg(input.monthlySalary)) throw new Error('Salary cannot be negative.');
        const pin = cleanOptionalText(input.pin);
        if (pin && !PIN_RE.test(pin)) throw new Error('PIN must be 4 to 8 digits.');

        const snapshot = await loadSnapshot();
        const member: StaffMember = {
          id: makeId('stf'),
          name,
          phone: input.phone.trim(),
          role: input.role,
          monthlySalary: input.monthlySalary,
          pin,
          attendanceDates: [],
        };
        const next: KhataSnapshot = { ...snapshot, staff: [member, ...snapshot.staff] };
        await repo.save(next);
        return next;
      });
    },

    updateStaff(input: UpdateStaffInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const name = input.name.trim();
        if (!name) throw new Error('Staff name is required.');
        if (!isNonNeg(input.monthlySalary)) throw new Error('Salary cannot be negative.');

        const snapshot = await loadSnapshot();
        if (!snapshot.staff.some((m) => m.id === input.id)) {
          throw new Error('Staff member not found.');
        }
        const staff = snapshot.staff.map((m) =>
          m.id === input.id
            ? {
                ...m,
                name,
                phone: input.phone.trim(),
                role: input.role,
                monthlySalary: input.monthlySalary,
              }
            : m
        );
        const next: KhataSnapshot = { ...snapshot, staff };
        await repo.save(next);
        return next;
      });
    },

    deleteStaff(staffId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        if (!snapshot.staff.some((m) => m.id === staffId)) {
          throw new Error('Staff member not found.');
        }
        const next: KhataSnapshot = {
          ...snapshot,
          staff: snapshot.staff.filter((m) => m.id !== staffId),
        };
        await repo.save(next);
        return next;
      });
    },

    setOwnerPin(pin: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const cleaned = pin.trim();
        if (!PIN_RE.test(cleaned)) {
          throw new Error('Owner PIN must be 4 to 8 digits.');
        }
        const snapshot = await loadSnapshot();
        const staff = snapshot.staff.map((m) => (m.role === 'owner' ? { ...m, pin: cleaned } : m));
        const next: KhataSnapshot = {
          ...snapshot,
          shop: { ...snapshot.shop, ownerPin: cleaned },
          staff,
        };
        await repo.save(next);
        return next;
      });
    },

    toggleStaffAttendance(staffId: string, dateKey?: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const day = dateKey ? cleanOptionalDate(dateKey, 'Attendance date')! : toLocalDateKey();
        const snapshot = await loadSnapshot();
        if (!snapshot.staff.some((m) => m.id === staffId)) throw new Error('Staff member not found.');

        const staff = snapshot.staff.map((m) => {
          if (m.id !== staffId) return m;
          const present = m.attendanceDates.includes(day);
          return {
            ...m,
            attendanceDates: present
              ? m.attendanceDates.filter((d) => d !== day)
              : [...m.attendanceDates, day],
          };
        });
        const next: KhataSnapshot = { ...snapshot, staff };
        await repo.save(next);
        return next;
      });
    },

    payStaffSalary(staffId: string, paymentMethod?: PaymentMethod): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const member = snapshot.staff.find((m) => m.id === staffId);
        if (!member) throw new Error('Staff member not found.');
        if (!isPos(member.monthlySalary)) throw new Error('Set a positive monthly salary first.');

        const expense: Expense = {
          id: makeId('exp'),
          title: `Salary: ${member.name}`,
          category: 'salary',
          amount: member.monthlySalary,
          paymentMethod: cleanMethod(paymentMethod),
          createdAt: new Date().toISOString(),
        };
        const next: KhataSnapshot = { ...snapshot, expenses: [expense, ...snapshot.expenses] };
        await repo.save(next);
        return next;
      });
    },

    addContact(input: AddContactInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const name = input.name.trim();
        const phone = input.phone.trim();
        if (!name || !phone) throw new Error('Name and phone number are required.');

        const snapshot = await loadSnapshot();
        if (snapshot.contacts.some((c) => c.type === input.type && sameName(c.name, name))) {
          throw new Error(`A ${input.type} named "${name}" already exists.`);
        }
        const contact: Contact = {
          id: makeId('cnt'),
          name,
          phone,
          type: input.type,
          address: input.address?.trim() || undefined,
        };
        // Backfill missing phone numbers on existing dues and EMI plans for this party.
        const dues = snapshot.dues.map((d) =>
          d.type === input.type && sameName(d.partyName, name) && !d.phone ? { ...d, phone } : d
        );
        const emiPlans =
          input.type === 'customer'
            ? snapshot.emiPlans.map((p) =>
                sameName(p.customerName, name) && !p.phone ? { ...p, phone } : p
              )
            : snapshot.emiPlans;
        const next: KhataSnapshot = {
          ...snapshot,
          dues,
          emiPlans,
          contacts: [contact, ...snapshot.contacts],
        };
        await repo.save(next);
        return next;
      });
    },

    updateContact(input: UpdateContactInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const name = input.name.trim();
        const phone = input.phone.trim();
        if (!name || !phone) throw new Error('Name and phone number are required.');

        const snapshot = await loadSnapshot();
        const existing = snapshot.contacts.find((c) => c.id === input.id);
        if (!existing) throw new Error('Contact not found.');
        if (
          snapshot.contacts.some(
            (c) => c.id !== existing.id && c.type === existing.type && sameName(c.name, name)
          )
        ) {
          throw new Error(`A ${existing.type} named "${name}" already exists.`);
        }

        const oldName = existing.name;
        const contacts = snapshot.contacts.map((c) =>
          c.id === existing.id
            ? { ...c, name, phone, address: input.address?.trim() || undefined }
            : c
        );
        const renamedDues = snapshot.dues.map((d) =>
          d.type === existing.type && sameName(d.partyName, oldName)
            ? { ...d, partyName: name, phone }
            : d
        );
        // Merge if renaming collides with an existing walk-in due under the new name.
        const dues: Due[] = [];
        for (const d of renamedDues) {
          const dup = dues.find((x) => x.type === d.type && sameName(x.partyName, d.partyName));
          if (dup) {
            dup.amount += d.amount;
            dup.phone = dup.phone || d.phone;
            if (d.updatedAt > dup.updatedAt) dup.updatedAt = d.updatedAt;
          } else {
            dues.push({ ...d });
          }
        }
        const manualDues = (snapshot.manualDues ?? []).map((md) =>
          md.type === existing.type && sameName(md.partyName, oldName)
            ? { ...md, partyName: name, phone }
            : md
        );
        const duePayments = snapshot.duePayments.map((dp) =>
          dp.type === existing.type && sameName(dp.partyName, oldName)
            ? { ...dp, partyName: name }
            : dp
        );
        const sales =
          existing.type === 'customer'
            ? snapshot.sales.map((s) =>
                s.customerName && sameName(s.customerName, oldName)
                  ? { ...s, customerName: name, customerPhone: phone }
                  : s
              )
            : snapshot.sales;
        const purchases =
          existing.type === 'supplier'
            ? snapshot.purchases.map((p) =>
                sameName(p.supplierName, oldName) ? { ...p, supplierName: name } : p
              )
            : snapshot.purchases;
        const emiPlans =
          existing.type === 'customer'
            ? snapshot.emiPlans.map((e) =>
                sameName(e.customerName, oldName) ? { ...e, customerName: name, phone } : e
              )
            : snapshot.emiPlans;

        const next: KhataSnapshot = {
          ...snapshot,
          contacts,
          dues,
          manualDues,
          duePayments,
          sales,
          purchases,
          emiPlans,
        };
        await repo.save(next);
        return next;
      });
    },

    deleteContact(contactId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        if (!snapshot.contacts.some((c) => c.id === contactId)) {
          throw new Error('Contact not found.');
        }
        const next: KhataSnapshot = {
          ...snapshot,
          contacts: snapshot.contacts.filter((c) => c.id !== contactId),
        };
        await repo.save(next);
        return next;
      });
    },

    updateShop(input: UpdateShopInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const shopName = input.shopName.trim();
        if (!shopName) throw new Error('Shop name is required.');
        if (input.dailySalesTarget !== undefined && !isNonNeg(input.dailySalesTarget)) {
          throw new Error('Daily sales target cannot be negative.');
        }

        const snapshot = await loadSnapshot();
        const next: KhataSnapshot = {
          ...snapshot,
          shop: {
            ...snapshot.shop,
            shopName,
            ownerName: input.ownerName.trim(),
            phone: input.phone.trim(),
            businessType: cleanOptionalText(input.businessType),
            dailySalesTarget:
              input.dailySalesTarget !== undefined
                ? input.dailySalesTarget
                : snapshot.shop.dailySalesTarget,
          },
        };
        await repo.save(next);
        return next;
      });
    },

    restockAllLow(): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const lowIds = new Set(
          snapshot.products.filter((p) => p.stock <= p.lowStockThreshold).map((p) => p.id)
        );
        if (lowIds.size === 0) throw new Error('No low-stock products to restock.');

        const products = snapshot.products.map((p) => {
          if (!lowIds.has(p.id)) return p;
          const added = Math.max(5, p.lowStockThreshold * 3 - p.stock);
          return { ...p, stock: p.stock + added };
        });
        const next: KhataSnapshot = { ...snapshot, products };
        await repo.save(next);
        return next;
      });
    },

    addNote(input: AddNoteInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const text = input.text.trim();
        if (!text) throw new Error('Note text is required.');
        const dueDate = cleanOptionalDate(input.dueDate, 'Due date');

        const snapshot = await loadSnapshot();
        const note: ShopNote = {
          id: makeId('note'),
          text,
          dueDate,
          urgent: input.urgent,
          done: false,
          createdAt: new Date().toISOString(),
        };
        const next: KhataSnapshot = { ...snapshot, notes: [note, ...snapshot.notes] };
        await repo.save(next);
        return next;
      });
    },

    toggleNote(noteId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const notes = snapshot.notes.map((n) =>
          n.id === noteId ? { ...n, done: !n.done } : n
        );
        const next: KhataSnapshot = { ...snapshot, notes };
        await repo.save(next);
        return next;
      });
    },

    deleteNote(noteId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const notes = snapshot.notes.filter((n) => n.id !== noteId);
        const next: KhataSnapshot = { ...snapshot, notes };
        await repo.save(next);
        return next;
      });
    },

    async exportBackup(): Promise<string> {
      return JSON.stringify(await loadSnapshot());
    },

    importBackup(json: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(json);
        } catch {
          throw new Error('Backup is not valid JSON.');
        }
        if (!isBackupShape(parsed)) throw new Error('Invalid backup: missing shop data.');
        const normalized = normalizeSnapshot(parsed);
        await repo.save(normalized);
        return normalized;
      });
    },
  };
}

export type KhataUseCases = ReturnType<typeof createKhataUseCases>;

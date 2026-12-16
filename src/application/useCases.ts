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
}

export interface AddProductInput {
  name: string;
  category: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  barcode?: string;
  expiryDate?: string;
  warrantyMonths?: number;
}

export interface UpdateProductInput {
  id: string;
  name: string;
  costPrice: number;
  sellPrice: number;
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
}

export interface AddExpenseInput {
  title: string;
  category: ExpenseCategory;
  amount: number;
}

export interface AddContactInput {
  name: string;
  phone: string;
  type: ContactType;
  address?: string;
}

export interface RestockInput {
  productId: string;
  addedQty: number;
}

export interface CashAdjustmentInput {
  direction: 'in' | 'out';
  amount: number;
  note: string;
}

export interface CreateEmiInput {
  customerName: string;
  phone: string;
  itemName: string;
  totalAmount: number;
  downPayment: number;
  installmentCount: number;
}

export interface AddStaffInput {
  name: string;
  phone: string;
  role: StaffRole;
  monthlySalary: number;
  pin?: string;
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
      d.id === existing.id ? { ...d, amount: d.amount + amount, updatedAt: now } : d
    );
  }
  return [{ id: makeId('due'), partyName, phone, type, amount, updatedAt: now }, ...dues];
}

function findPhone(snapshot: KhataSnapshot, name: string, type: ContactType): string {
  return snapshot.contacts.find((c) => c.type === type && sameName(c.name, name))?.phone ?? '';
}

function isBackupShape(value: unknown): value is KhataSnapshot {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  const coreLists = ['products', 'sales', 'purchases', 'dues', 'duePayments', 'expenses', 'contacts'];
  return typeof v.shop === 'object' && v.shop !== null && coreLists.every((k) => Array.isArray(v[k]));
}

function normalizeSnapshot(raw: KhataSnapshot): KhataSnapshot {
  const r = raw as Partial<KhataSnapshot>;
  return {
    ...raw,
    openingCash: typeof r.openingCash === 'number' ? r.openingCash : 0,
    cashAdjustments: Array.isArray(r.cashAdjustments) ? r.cashAdjustments : [],
    emiPlans: Array.isArray(r.emiPlans) ? r.emiPlans : [],
    staff: Array.isArray(r.staff) ? r.staff : [],
    trash: Array.isArray(r.trash) ? r.trash : [],
    notes: Array.isArray(r.notes) ? r.notes : [],
  };
}

function cleanOptionalText(val?: string): string | undefined {
  const trimmed = val?.trim();
  return trimmed ? trimmed : undefined;
}

function cleanOptionalMonths(val?: number): number | undefined {
  return typeof val === 'number' && val > 0 ? Math.floor(val) : undefined;
}

export function createKhataUseCases(repo: KhataRepository) {
  return {
    async getSnapshot(): Promise<KhataSnapshot> {
      return normalizeSnapshot(await repo.load());
    },

    async recordSale(input: RecordSaleInput): Promise<KhataSnapshot> {
      if (input.items.length === 0) throw new Error('Add at least one product to the cart.');

      const qtyByProduct = new Map<string, number>();
      for (const line of input.items) {
        if (!(line.quantity > 0)) throw new Error('Quantity must be greater than zero.');
        qtyByProduct.set(line.productId, (qtyByProduct.get(line.productId) ?? 0) + line.quantity);
      }

      const snapshot = await repo.load();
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
          quantity,
          unitPrice: product.sellPrice,
          unitCost: product.costPrice,
        });
      }

      const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      const discount = Math.max(0, input.discount);
      if (discount > subtotal) throw new Error('Discount cannot exceed the subtotal.');

      const afterDiscount = subtotal - discount;
      const taxPercent = Math.max(0, Math.min(100, input.taxPercent ?? 0));
      const taxAmount = Math.round((afterDiscount * taxPercent) / 100);
      const totalAmount = afterDiscount + taxAmount;
      if (input.paidAmount < 0 || input.paidAmount > totalAmount) {
        throw new Error('Paid amount must be between 0 and the total.');
      }
      const dueAmount = totalAmount - input.paidAmount;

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
        paidAmount: input.paidAmount,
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
    },

    async recordQuickSale(input: QuickSaleInput): Promise<KhataSnapshot> {
      if (!(input.amount > 0)) throw new Error('Sale amount must be greater than zero.');

      const snapshot = await repo.load();
      const taxPercent = Math.max(0, Math.min(100, input.taxPercent ?? 0));
      const taxAmount = Math.round((input.amount * taxPercent) / 100);
      const totalAmount = input.amount + taxAmount;

      if (input.paidAmount < 0 || input.paidAmount > totalAmount) {
        throw new Error('Paid amount must be between 0 and the total.');
      }
      const dueAmount = totalAmount - input.paidAmount;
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
            unitPrice: input.amount,
            unitCost: 0,
          },
        ],
        subtotal: input.amount,
        discount: 0,
        taxPercent: taxPercent > 0 ? taxPercent : undefined,
        taxAmount: taxAmount > 0 ? taxAmount : undefined,
        totalAmount,
        paidAmount: input.paidAmount,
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
    },

    async voidSale(saleId: string): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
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
    },

    async recordPurchase(input: RecordPurchaseInput): Promise<KhataSnapshot> {
      if (!(input.quantity > 0) || !(input.unitCost > 0)) {
        throw new Error('Quantity and unit cost must be greater than zero.');
      }
      const supplierName = input.supplierName.trim();
      if (!supplierName) throw new Error('Supplier name is required.');

      const snapshot = await repo.load();
      const product = snapshot.products.find((p) => p.id === input.productId);
      if (!product) throw new Error('Product not found.');

      const totalCost = input.quantity * input.unitCost;
      const paidAmount = Math.max(0, Math.min(totalCost, input.paidAmount));
      const unpaid = totalCost - paidAmount;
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
    },

    async addProduct(input: AddProductInput): Promise<KhataSnapshot> {
      const name = input.name.trim();
      if (!name) throw new Error('Product name is required.');
      if (!(input.sellPrice > 0) || input.costPrice < 0) {
        throw new Error('Enter valid cost and selling prices.');
      }

      const snapshot = await repo.load();
      const product: Product = {
        id: makeId('prod'),
        name,
        sku: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
        category: input.category.trim() || 'General',
        costPrice: input.costPrice,
        sellPrice: input.sellPrice,
        stock: Math.max(0, input.stock),
        lowStockThreshold: 5,
        barcode: cleanOptionalText(input.barcode),
        expiryDate: cleanOptionalText(input.expiryDate),
        warrantyMonths: cleanOptionalMonths(input.warrantyMonths),
      };

      const next: KhataSnapshot = { ...snapshot, products: [product, ...snapshot.products] };
      await repo.save(next);
      return next;
    },

    async updateProduct(input: UpdateProductInput): Promise<KhataSnapshot> {
      const name = input.name.trim();
      if (!name) throw new Error('Product name is required.');
      if (!(input.sellPrice > 0) || input.costPrice < 0 || input.lowStockThreshold < 0) {
        throw new Error('Enter valid prices and low-stock level.');
      }

      const snapshot = await repo.load();
      if (!snapshot.products.some((p) => p.id === input.id)) throw new Error('Product not found.');

      const products = snapshot.products.map((p) =>
        p.id === input.id
          ? {
              ...p,
              name,
              costPrice: input.costPrice,
              sellPrice: input.sellPrice,
              lowStockThreshold: input.lowStockThreshold,
              barcode: cleanOptionalText(input.barcode),
              expiryDate: cleanOptionalText(input.expiryDate),
              warrantyMonths: cleanOptionalMonths(input.warrantyMonths),
            }
          : p
      );
      const next: KhataSnapshot = { ...snapshot, products };
      await repo.save(next);
      return next;
    },

    async deleteProduct(productId: string): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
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
    },

    async restockProduct(input: RestockInput): Promise<KhataSnapshot> {
      if (!(input.addedQty > 0)) throw new Error('Restock quantity must be positive.');

      const snapshot = await repo.load();
      if (!snapshot.products.some((p) => p.id === input.productId)) {
        throw new Error('Product not found.');
      }
      const products = snapshot.products.map((p) =>
        p.id === input.productId ? { ...p, stock: p.stock + input.addedQty } : p
      );
      const next: KhataSnapshot = { ...snapshot, products };
      await repo.save(next);
      return next;
    },

    async collectDue(input: CollectDueInput): Promise<KhataSnapshot> {
      if (!(input.amount > 0)) throw new Error('Amount must be positive.');

      const snapshot = await repo.load();
      const target = snapshot.dues.find((d) => d.id === input.dueId);
      if (!target) throw new Error('Due record not found.');
      if (input.amount > target.amount) throw new Error(`Cannot exceed current due (${target.amount}).`);

      const now = new Date().toISOString();
      const dues = snapshot.dues
        .map((d) =>
          d.id === target.id ? { ...d, amount: d.amount - input.amount, updatedAt: now } : d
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
            amount: input.amount,
            createdAt: now,
          },
          ...snapshot.duePayments,
        ],
      };
      await repo.save(next);
      return next;
    },

    async addExpense(input: AddExpenseInput): Promise<KhataSnapshot> {
      const title = input.title.trim();
      if (!title) throw new Error('Expense title is required.');
      if (!(input.amount > 0)) throw new Error('Expense amount must be positive.');

      const snapshot = await repo.load();
      const expense: Expense = {
        id: makeId('exp'),
        title,
        category: input.category,
        amount: input.amount,
        createdAt: new Date().toISOString(),
      };
      const next: KhataSnapshot = { ...snapshot, expenses: [expense, ...snapshot.expenses] };
      await repo.save(next);
      return next;
    },

    async deleteExpense(expenseId: string): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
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
    },

    async restoreTrashItem(trashId: string): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
      const entry = snapshot.trash.find((t) => t.id === trashId);
      if (!entry) throw new Error('Trash item not found.');

      const remainingTrash = snapshot.trash.filter((t) => t.id !== trashId);
      const next: KhataSnapshot =
        entry.kind === 'product'
          ? { ...snapshot, products: [entry.payload as Product, ...snapshot.products], trash: remainingTrash }
          : { ...snapshot, expenses: [entry.payload as Expense, ...snapshot.expenses], trash: remainingTrash };

      await repo.save(next);
      return next;
    },

    async emptyTrash(): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
      const next: KhataSnapshot = { ...snapshot, trash: [] };
      await repo.save(next);
      return next;
    },

    async setOpeningCash(amount: number): Promise<KhataSnapshot> {
      if (amount < 0 || !Number.isFinite(amount)) {
        throw new Error('Opening cash cannot be negative.');
      }
      const snapshot = await repo.load();
      const next: KhataSnapshot = { ...snapshot, openingCash: amount };
      await repo.save(next);
      return next;
    },

    async addCashAdjustment(input: CashAdjustmentInput): Promise<KhataSnapshot> {
      if (!(input.amount > 0)) throw new Error('Amount must be greater than zero.');
      const snapshot = await repo.load();
      const adj: CashAdjustment = {
        id: makeId('adj'),
        direction: input.direction,
        amount: input.amount,
        note: input.note.trim() || (input.direction === 'in' ? 'Manual Cash In' : 'Manual Cash Out'),
        createdAt: new Date().toISOString(),
      };
      const next: KhataSnapshot = {
        ...snapshot,
        cashAdjustments: [adj, ...snapshot.cashAdjustments],
      };
      await repo.save(next);
      return next;
    },

    async createEmiPlan(input: CreateEmiInput): Promise<KhataSnapshot> {
      const customerName = input.customerName.trim();
      const itemName = input.itemName.trim();
      if (!customerName || !itemName) throw new Error('Customer and item name are required.');
      if (!(input.totalAmount > 0)) throw new Error('Total amount must be positive.');
      if (input.downPayment < 0 || input.downPayment >= input.totalAmount) {
        throw new Error('Down payment must be less than total amount.');
      }
      if (!(input.installmentCount >= 1)) throw new Error('Installments must be at least 1.');

      const financed = input.totalAmount - input.downPayment;
      const installmentCount = Math.floor(input.installmentCount);
      const installmentAmount = Math.ceil(financed / installmentCount);

      const snapshot = await repo.load();
      const plan: EmiPlan = {
        id: makeId('emi'),
        customerName,
        phone: input.phone.trim() || findPhone(snapshot, customerName, 'customer'),
        itemName,
        totalAmount: input.totalAmount,
        downPayment: input.downPayment,
        installmentCount,
        paidCount: 0,
        installmentAmount,
        startDate: new Date().toISOString(),
        payments: [],
      };
      const next: KhataSnapshot = { ...snapshot, emiPlans: [plan, ...snapshot.emiPlans] };
      await repo.save(next);
      return next;
    },

    async payEmiInstallment(planId: string): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
      const plan = snapshot.emiPlans.find((p) => p.id === planId);
      if (!plan) throw new Error('EMI plan not found.');

      const paidSoFar = plan.payments.reduce((sum, p) => sum + p.amount, 0);
      const remaining = Math.max(0, plan.totalAmount - plan.downPayment - paidSoFar);
      if (remaining <= 0) throw new Error('This EMI plan is already settled.');

      const amount = Math.min(plan.installmentAmount, remaining);
      const payment = { id: makeId('ep'), amount, paidAt: new Date().toISOString() };

      const emiPlans = snapshot.emiPlans.map((p) =>
        p.id === planId
          ? { ...p, paidCount: p.paidCount + 1, payments: [...p.payments, payment] }
          : p
      );
      const next: KhataSnapshot = { ...snapshot, emiPlans };
      await repo.save(next);
      return next;
    },

    async addStaff(input: AddStaffInput): Promise<KhataSnapshot> {
      const name = input.name.trim();
      if (!name) throw new Error('Staff name is required.');
      if (input.monthlySalary < 0) throw new Error('Salary cannot be negative.');

      const snapshot = await repo.load();
      const member: StaffMember = {
        id: makeId('stf'),
        name,
        phone: input.phone.trim(),
        role: input.role,
        monthlySalary: input.monthlySalary,
        pin: cleanOptionalText(input.pin),
        attendanceDates: [],
      };
      const next: KhataSnapshot = { ...snapshot, staff: [member, ...snapshot.staff] };
      await repo.save(next);
      return next;
    },

    async toggleStaffAttendance(staffId: string, dateKey?: string): Promise<KhataSnapshot> {
      const day = dateKey ?? new Date().toISOString().slice(0, 10);
      const snapshot = await repo.load();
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
    },

    async payStaffSalary(staffId: string): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
      const member = snapshot.staff.find((m) => m.id === staffId);
      if (!member) throw new Error('Staff member not found.');
      if (!(member.monthlySalary > 0)) throw new Error('Set a positive monthly salary first.');

      const expense: Expense = {
        id: makeId('exp'),
        title: `Salary: ${member.name}`,
        category: 'salary',
        amount: member.monthlySalary,
        createdAt: new Date().toISOString(),
      };
      const next: KhataSnapshot = { ...snapshot, expenses: [expense, ...snapshot.expenses] };
      await repo.save(next);
      return next;
    },

    async addContact(input: AddContactInput): Promise<KhataSnapshot> {
      const name = input.name.trim();
      const phone = input.phone.trim();
      if (!name || !phone) throw new Error('Name and phone number are required.');

      const snapshot = await repo.load();
      const contact: Contact = {
        id: makeId('cnt'),
        name,
        phone,
        type: input.type,
        address: input.address?.trim() || undefined,
      };
      const next: KhataSnapshot = { ...snapshot, contacts: [contact, ...snapshot.contacts] };
      await repo.save(next);
      return next;
    },

    async updateShop(input: UpdateShopInput): Promise<KhataSnapshot> {
      const shopName = input.shopName.trim();
      if (!shopName) throw new Error('Shop name is required.');
      if (input.dailySalesTarget !== undefined && input.dailySalesTarget < 0) {
        throw new Error('Daily sales target cannot be negative.');
      }

      const snapshot = await repo.load();
      const next: KhataSnapshot = {
        ...snapshot,
        shop: {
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
    },

    async restockAllLow(): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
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
    },

    async addNote(input: AddNoteInput): Promise<KhataSnapshot> {
      const text = input.text.trim();
      if (!text) throw new Error('Note text is required.');

      const snapshot = await repo.load();
      const note: ShopNote = {
        id: makeId('note'),
        text,
        dueDate: cleanOptionalText(input.dueDate),
        urgent: input.urgent,
        done: false,
        createdAt: new Date().toISOString(),
      };
      const next: KhataSnapshot = { ...snapshot, notes: [note, ...snapshot.notes] };
      await repo.save(next);
      return next;
    },

    async toggleNote(noteId: string): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
      const notes = snapshot.notes.map((n) =>
        n.id === noteId ? { ...n, done: !n.done } : n
      );
      const next: KhataSnapshot = { ...snapshot, notes };
      await repo.save(next);
      return next;
    },

    async deleteNote(noteId: string): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
      const notes = snapshot.notes.filter((n) => n.id !== noteId);
      const next: KhataSnapshot = { ...snapshot, notes };
      await repo.save(next);
      return next;
    },

    async exportBackup(): Promise<string> {
      return JSON.stringify(await repo.load());
    },

    async importBackup(json: string): Promise<KhataSnapshot> {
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
    },
  };
}

export type KhataUseCases = ReturnType<typeof createKhataUseCases>;

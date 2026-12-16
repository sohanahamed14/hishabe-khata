// LAYER 2: APPLICATION — Use Cases (business workflows).
// Orchestrates domain rules + repository ports. No UI code allowed here.

import type { KhataRepository } from '../domain/repositories';
import type {
  Contact,
  ContactType,
  Due,
  Expense,
  ExpenseCategory,
  KhataSnapshot,
  PaymentMethod,
  Product,
  Purchase,
  Sale,
  SaleItem,
} from '../domain/types';

export interface CartLineInput {
  productId: string;
  quantity: number;
}

export interface RecordSaleInput {
  items: CartLineInput[];
  discount: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  customerName?: string;
  customerPhone?: string;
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
}

export interface UpdateProductInput {
  id: string;
  name: string;
  costPrice: number;
  sellPrice: number;
  lowStockThreshold: number;
}

export interface UpdateShopInput {
  shopName: string;
  ownerName: string;
  phone: string;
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
  const lists = ['products', 'sales', 'purchases', 'dues', 'duePayments', 'expenses', 'contacts'];
  return typeof v.shop === 'object' && v.shop !== null && lists.every((k) => Array.isArray(v[k]));
}

export function createKhataUseCases(repo: KhataRepository) {
  return {
    async getSnapshot(): Promise<KhataSnapshot> {
      return repo.load();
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

      const totalAmount = subtotal - discount;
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
            }
          : p
      );
      const next: KhataSnapshot = { ...snapshot, products };
      await repo.save(next);
      return next;
    },

    async deleteProduct(productId: string): Promise<KhataSnapshot> {
      const snapshot = await repo.load();
      if (!snapshot.products.some((p) => p.id === productId)) throw new Error('Product not found.');
      // Past sales keep their own product name/price copy, so history stays intact.
      const next: KhataSnapshot = {
        ...snapshot,
        products: snapshot.products.filter((p) => p.id !== productId),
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

      const snapshot = await repo.load();
      const next: KhataSnapshot = {
        ...snapshot,
        shop: { shopName, ownerName: input.ownerName.trim(), phone: input.phone.trim() },
      };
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
      await repo.save(parsed);
      return parsed;
    },
  };
}

export type KhataUseCases = ReturnType<typeof createKhataUseCases>;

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
  HeldCart,
  HeldCartItem,
  KhataSnapshot,
  ManualDue,
  PaymentMethod,
  PaymentSplit,
  Product,
  Purchase,
  Quotation,
  Sale,
  SaleItem,
  SaleReturn,
  SaleReturnItem,
  ShopNote,
  StaffMember,
  StaffRole,
  StockAdjustReason,
  StockLog,
  TrashItem,
  WalletTransfer,
} from '../domain/types';

export interface CartLineInput {
  productId: string;
  quantity: number;
  unitPrice?: number;
}

export interface RecordSaleInput {
  items: CartLineInput[];
  discount: number;
  taxPercent?: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  paymentSplits?: PaymentSplit[];
  customerName?: string;
  customerPhone?: string;
}

export interface CreateQuotationInput {
  items: CartLineInput[];
  discount: number;
  taxPercent?: number;
  customerName?: string;
  customerPhone?: string;
  validUntil?: string;
  note?: string;
}

export interface ConvertQuotationInput {
  quotationId: string;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  paymentSplits?: PaymentSplit[];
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

export interface BulkPurchaseLineInput {
  productId: string;
  quantity: number;
  unitCost: number;
}

export interface RecordBulkPurchaseInput {
  supplierName: string;
  items: BulkPurchaseLineInput[];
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

export interface ReturnSaleLineInput {
  productId: string;
  quantity: number;
}

export interface ReturnSaleInput {
  saleId: string;
  items: ReturnSaleLineInput[];
  paymentMethod?: PaymentMethod;
  reason?: string;
}

export interface AdjustStockInput {
  productId: string;
  delta: number;
  reason: StockAdjustReason;
  note?: string;
}

export interface TransferWalletInput {
  fromMethod: PaymentMethod;
  toMethod: PaymentMethod;
  amount: number;
  note?: string;
}

export interface UpdateExpenseInput {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod?: PaymentMethod;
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
  creditLimit?: number;
}

export interface UpdateContactInput {
  id: string;
  name: string;
  phone: string;
  address?: string;
  creditLimit?: number;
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

export interface HoldCartInput {
  label?: string;
  items: HeldCartItem[];
  discount?: number;
  taxPercent?: number;
  customerName?: string;
  customerPhone?: string;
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

function roundQty(n: number): number {
  const r = Math.round(n * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
}

let idSeq = 0;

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

function computeReturnSummary(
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

function makeId(prefix: string): string {
  idSeq = (idSeq + 1) % 10000;
  return `${prefix}_${Date.now()}_${idSeq.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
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

function cleanRecords<T>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is T => Boolean(x) && typeof x === 'object' && !Array.isArray(x));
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
    products: cleanRecords<Product>(r.products),
    sales: cleanRecords<Sale>(r.sales),
    saleReturns: cleanRecords<SaleReturn>(r.saleReturns),
    purchases: cleanRecords<Purchase>(r.purchases),
    dues: cleanRecords<Due>(r.dues),
    manualDues: cleanRecords<ManualDue>(r.manualDues),
    duePayments: cleanRecords<KhataSnapshot['duePayments'][number]>(r.duePayments),
    expenses: cleanRecords<Expense>(r.expenses),
    contacts: cleanRecords<Contact>(r.contacts),
    openingCash: typeof r.openingCash === 'number' && Number.isFinite(r.openingCash) && r.openingCash >= 0 ? roundMoney(r.openingCash) : 0,
    cashAdjustments: cleanRecords<CashAdjustment>(r.cashAdjustments),
    walletTransfers: cleanRecords<WalletTransfer>(r.walletTransfers),
    stockLogs: cleanRecords<StockLog>(r.stockLogs),
    heldCarts: cleanRecords<HeldCart>(r.heldCarts),
    quotations: cleanRecords<Quotation>(r.quotations),
    emiPlans: cleanRecords<EmiPlan>(r.emiPlans),
    staff: cleanRecords<StaffMember>(r.staff),
    trash: cleanRecords<TrashItem>(r.trash),
    notes: cleanRecords<ShopNote>(r.notes),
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

function normalizePaymentSplits(
  rawSplits: PaymentSplit[] | undefined,
  totalAmount: number
): { splits: PaymentSplit[]; paidAmount: number; primaryMethod: PaymentMethod } {
  const map = new Map<PaymentMethod, number>();
  for (const sp of rawSplits ?? []) {
    if (!Number.isFinite(sp.amount) || sp.amount <= 0) {
      throw new Error('Split payment amount must be greater than zero.');
    }
    const amt = roundMoney(sp.amount);
    if (amt <= 0) throw new Error('Split payment amount must be greater than zero.');
    const m = cleanMethod(sp.method);
    map.set(m, roundMoney((map.get(m) ?? 0) + amt));
  }
  const splits = [...map.entries()].map(([method, amount]) => ({ method, amount }));
  const paidAmount = roundMoney(splits.reduce((s, sp) => s + sp.amount, 0));
  if (paidAmount < 0 || paidAmount > totalAmount) {
    throw new Error('Paid amount must be between 0 and the total.');
  }
  let primaryMethod: PaymentMethod = 'cash';
  let maxAmt = -1;
  for (const sp of splits) {
    if (sp.amount > maxAmt) {
      maxAmt = sp.amount;
      primaryMethod = sp.method;
    }
  }
  return { splits, paidAmount, primaryMethod };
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
        const customPriceByProduct = new Map<string, number>();
        for (const line of input.items) {
          if (!isPos(line.quantity)) throw new Error('Quantity must be greater than zero.');
          const q = roundQty(line.quantity);
          if (!isPos(q)) throw new Error('Quantity must be greater than zero.');
          if (line.unitPrice !== undefined) {
            const p = roundMoney(line.unitPrice);
            if (!isPos(p)) throw new Error('Item selling price must be greater than zero.');
            customPriceByProduct.set(line.productId, p);
          }
          qtyByProduct.set(line.productId, roundQty((qtyByProduct.get(line.productId) ?? 0) + q));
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
            unitPrice: customPriceByProduct.get(productId) ?? product.sellPrice,
            unitCost: product.costPrice,
          });
        }

        const subtotal = roundMoney(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));
        const discount = roundMoney(input.discount);
        if (discount > subtotal) throw new Error('Discount cannot exceed the subtotal.');

        const afterDiscount = roundMoney(subtotal - discount);
        const taxPercent = rawTax;
        const taxAmount = roundMoney((afterDiscount * taxPercent) / 100);
        const totalAmount = roundMoney(afterDiscount + taxAmount);

        let paidAmount: number;
        let paymentMethod: PaymentMethod;
        let paymentSplits: PaymentSplit[] | undefined;
        if (input.paymentSplits && input.paymentSplits.length > 0) {
          const norm = normalizePaymentSplits(input.paymentSplits, totalAmount);
          paidAmount = norm.paidAmount;
          paymentMethod = norm.primaryMethod;
          paymentSplits = norm.splits.length > 1 ? norm.splits : undefined;
        } else {
          paidAmount = roundMoney(input.paidAmount);
          if (paidAmount < 0 || paidAmount > totalAmount) {
            throw new Error('Paid amount must be between 0 and the total.');
          }
          paymentMethod = cleanMethod(input.paymentMethod);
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
          paymentMethod,
          paymentSplits,
          customerName,
          customerPhone,
          voided: false,
          createdAt: now,
        };

        const products = snapshot.products.map((p) => {
          const sold = qtyByProduct.get(p.id);
          return sold ? { ...p, stock: Math.max(0, roundQty(p.stock - sold)) } : p;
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
        const taxAmount = roundMoney((baseAmount * taxPercent) / 100);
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
          paymentMethod: cleanMethod(input.paymentMethod),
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

        const prevReturns = (snapshot.saleReturns ?? []).filter((r) => r.saleId === saleId);
        const alreadyReturnedByProd = new Map<string, number>();
        let dueAlreadyReduced = 0;
        for (const r of prevReturns) {
          dueAlreadyReduced = roundMoney(dueAlreadyReduced + r.dueReduced);
          for (const it of r.items) {
            alreadyReturnedByProd.set(
              it.productId,
              roundQty((alreadyReturnedByProd.get(it.productId) ?? 0) + it.quantity)
            );
          }
        }

        const now = new Date().toISOString();
        const products = snapshot.products.map((p) => {
          const sold = sale.items
            .filter((i) => i.productId === p.id)
            .reduce((sum, i) => roundQty(sum + i.quantity), 0);
          const remainingToRestore = Math.max(
            0,
            roundQty(sold - (alreadyReturnedByProd.get(p.id) ?? 0))
          );
          return remainingToRestore > 0
            ? { ...p, stock: roundQty(p.stock + remainingToRestore) }
            : p;
        });

        let dues = snapshot.dues;
        const customerName = sale.customerName;
        const remainingDueToReduce = Math.max(0, roundMoney(sale.dueAmount - dueAlreadyReduced));
        if (remainingDueToReduce > 0 && customerName) {
          dues = dues
            .map((d) =>
              d.type === 'customer' && sameName(d.partyName, customerName)
                ? { ...d, amount: Math.max(0, roundMoney(d.amount - remainingDueToReduce)), updatedAt: now }
                : d
            )
            .filter((d) => d.amount > 0);
        }

        const sales = snapshot.sales.map((s) => (s.id === saleId ? { ...s, voided: true } : s));
        const quotations = (snapshot.quotations ?? []).map((q) =>
          q.convertedSaleId === saleId
            ? { ...q, status: 'open' as const, convertedSaleId: undefined }
            : q
        );
        const next: KhataSnapshot = { ...snapshot, products, dues, sales, quotations };
        await repo.save(next);
        return next;
      });
    },

    returnSale(input: ReturnSaleInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (input.items.length === 0) throw new Error('Select at least one item to return.');

        const snapshot = await loadSnapshot();
        const sale = snapshot.sales.find((s) => s.id === input.saleId);
        if (!sale) throw new Error('Sale not found.');
        if (sale.voided) throw new Error('Cannot return a voided sale.');

        const prevReturns = (snapshot.saleReturns ?? []).filter((r) => r.saleId === sale.id);
        const alreadyReturned = new Map<string, number>();
        let prevDueReduced = 0;
        for (const r of prevReturns) {
          prevDueReduced = roundMoney(prevDueReduced + r.dueReduced);
          for (const it of r.items) {
            alreadyReturned.set(
              it.productId,
              roundQty((alreadyReturned.get(it.productId) ?? 0) + it.quantity)
            );
          }
        }

        const returnQtyByProd = new Map<string, number>();
        for (const req of input.items) {
          if (!Number.isFinite(req.quantity)) {
            throw new Error('Return quantity must be a valid number.');
          }
          const qty = roundQty(req.quantity);
          if (qty < 0) throw new Error('Return quantity cannot be negative.');
          if (qty === 0) continue;
          returnQtyByProd.set(
            req.productId,
            roundQty((returnQtyByProd.get(req.productId) ?? 0) + qty)
          );
        }

        const returnItems: SaleReturnItem[] = [];
        const restoreQty = new Map<string, number>();
        for (const [productId, qty] of returnQtyByProd) {
          const soldLine = sale.items.find((i) => i.productId === productId);
          if (!soldLine) throw new Error('Item not found on this invoice.');
          const prevQty = alreadyReturned.get(productId) ?? 0;
          const maxQty = roundQty(soldLine.quantity - prevQty);
          if (qty > maxQty) {
            throw new Error(`Cannot return more than ${maxQty} of ${soldLine.productName}.`);
          }
          returnItems.push({
            productId: soldLine.productId,
            productName: soldLine.productName,
            unit: soldLine.unit,
            quantity: qty,
            unitPrice: soldLine.unitPrice,
            unitCost: soldLine.unitCost,
          });
          if (soldLine.productId !== 'quick_tally') {
            restoreQty.set(
              soldLine.productId,
              roundQty((restoreQty.get(soldLine.productId) ?? 0) + qty)
            );
          }
        }
        if (returnItems.length === 0) throw new Error('Enter a return quantity greater than zero.');

        // Cap refund value at remaining net invoice total (accounts for discounts, VAT & prior returns).
        const { returnSubtotal, taxAmount } = computeReturnSummary(sale, prevReturns, returnItems);
        const remainingSaleDue = Math.max(0, roundMoney(sale.dueAmount - prevDueReduced));
        const existingCustomerDue = sale.customerName
          ? snapshot.dues.find((d) => d.type === 'customer' && sameName(d.partyName, sale.customerName!))
              ?.amount ?? 0
          : 0;
        const dueReduced = sale.customerName
          ? roundMoney(Math.min(returnSubtotal, remainingSaleDue, existingCustomerDue))
          : 0;
        const refundAmount = roundMoney(Math.max(0, returnSubtotal - dueReduced));
        const now = new Date().toISOString();
        const reason = cleanOptionalText(input.reason);
        const paymentMethod = cleanMethod(input.paymentMethod ?? sale.paymentMethod);

        const newLogs: StockLog[] = [];
        const products = snapshot.products.map((p) => {
          const added = restoreQty.get(p.id);
          if (!added) return p;
          newLogs.push({
            id: makeId('sl'),
            productId: p.id,
            productName: p.name,
            unit: p.unit,
            delta: added,
            reason: 'return',
            note: reason ?? `Return #${sale.id.slice(-6).toUpperCase()}`,
            costImpact: 0,
            createdAt: now,
          });
          return { ...p, stock: roundQty(p.stock + added) };
        });

        const dues =
          dueReduced > 0 && sale.customerName
            ? snapshot.dues
                .map((d) =>
                  d.type === 'customer' && sameName(d.partyName, sale.customerName!)
                    ? { ...d, amount: Math.max(0, roundMoney(d.amount - dueReduced)), updatedAt: now }
                    : d
                )
                .filter((d) => d.amount > 0)
            : snapshot.dues;

        const saleReturn: SaleReturn = {
          id: makeId('ret'),
          saleId: sale.id,
          customerName: sale.customerName,
          items: returnItems,
          returnSubtotal,
          taxAmount: taxAmount > 0 ? taxAmount : undefined,
          dueReduced,
          refundAmount,
          paymentMethod,
          reason,
          createdAt: now,
        };

        const next: KhataSnapshot = {
          ...snapshot,
          products,
          dues,
          saleReturns: [saleReturn, ...(snapshot.saleReturns ?? [])],
          stockLogs: [...newLogs, ...(snapshot.stockLogs ?? [])],
        };
        await repo.save(next);
        return next;
      });
    },

    recordPurchase(input: RecordPurchaseInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const quantity = roundQty(input.quantity);
        const unitCost = roundMoney(input.unitCost);
        if (!isPos(quantity) || !isPos(unitCost)) {
          throw new Error('Quantity and unit cost must be greater than zero.');
        }
        const supplierName = input.supplierName.trim();
        if (!supplierName) throw new Error('Supplier name is required.');

        const snapshot = await loadSnapshot();
        const product = snapshot.products.find((p) => p.id === input.productId);
        if (!product) throw new Error('Product not found.');

        const totalCost = roundMoney(quantity * unitCost);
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
          quantity,
          unitCost,
          totalCost,
          paidAmount,
          paymentMethod: cleanMethod(input.paymentMethod),
          createdAt: now,
        };

        const products = snapshot.products.map((p) =>
          p.id === product.id
            ? { ...p, stock: roundQty(p.stock + quantity), costPrice: unitCost }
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

        const stockLog: StockLog = {
          id: makeId('sl'),
          productId: product.id,
          productName: product.name,
          unit: product.unit,
          delta: quantity,
          reason: 'restock',
          note: `Purchase: ${supplierName}`,
          costImpact: 0,
          createdAt: now,
        };

        const next: KhataSnapshot = {
          ...snapshot,
          products,
          dues,
          purchases: [purchase, ...snapshot.purchases],
          stockLogs: [stockLog, ...(snapshot.stockLogs ?? [])],
        };
        await repo.save(next);
        return next;
      });
    },

    recordBulkPurchase(input: RecordBulkPurchaseInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (input.items.length === 0) throw new Error('Add at least one item to purchase.');
        const supplierName = input.supplierName.trim();
        if (!supplierName) throw new Error('Supplier name is required.');

        const snapshot = await loadSnapshot();
        const productMap = new Map(snapshot.products.map((p) => [p.id, p]));
        const prepared: { product: Product; quantity: number; unitCost: number; totalCost: number }[] = [];
        for (const line of input.items) {
          const quantity = roundQty(line.quantity);
          const unitCost = roundMoney(line.unitCost);
          if (!isPos(quantity) || !isPos(unitCost)) {
            throw new Error('Quantity and unit cost must be greater than zero.');
          }
          const product = productMap.get(line.productId);
          if (!product) throw new Error('Product not found.');
          prepared.push({
            product,
            quantity,
            unitCost,
            totalCost: roundMoney(quantity * unitCost),
          });
        }

        const grandTotal = roundMoney(prepared.reduce((sum, l) => sum + l.totalCost, 0));
        const paidAmount = roundMoney(input.paidAmount);
        if (!isNonNeg(paidAmount) || paidAmount > grandTotal) {
          throw new Error('Paid amount must be between 0 and total cost.');
        }

        const now = new Date().toISOString();
        const method = cleanMethod(input.paymentMethod);
        let remainingPaid = paidAmount;
        const newPurchases: Purchase[] = [];
        const addedQtyByProd = new Map<string, number>();
        const latestCostByProd = new Map<string, number>();

        const newStockLogs: StockLog[] = [];
        for (const line of prepared) {
          const linePaid = roundMoney(Math.min(remainingPaid, line.totalCost));
          remainingPaid = roundMoney(Math.max(0, remainingPaid - linePaid));
          newPurchases.push({
            id: makeId('pur'),
            productId: line.product.id,
            productName: line.product.name,
            supplierName,
            quantity: line.quantity,
            unitCost: line.unitCost,
            totalCost: line.totalCost,
            paidAmount: linePaid,
            paymentMethod: method,
            createdAt: now,
          });
          newStockLogs.push({
            id: makeId('sl'),
            productId: line.product.id,
            productName: line.product.name,
            unit: line.product.unit,
            delta: line.quantity,
            reason: 'restock',
            note: `Purchase: ${supplierName}`,
            costImpact: 0,
            createdAt: now,
          });
          addedQtyByProd.set(
            line.product.id,
            roundQty((addedQtyByProd.get(line.product.id) ?? 0) + line.quantity)
          );
          latestCostByProd.set(line.product.id, line.unitCost);
        }

        const products = snapshot.products.map((p) => {
          const added = addedQtyByProd.get(p.id);
          if (!added) return p;
          return {
            ...p,
            stock: roundQty(p.stock + added),
            costPrice: latestCostByProd.get(p.id) ?? p.costPrice,
          };
        });

        const unpaid = roundMoney(grandTotal - paidAmount);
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
          purchases: [...newPurchases.reverse(), ...snapshot.purchases],
          stockLogs: [...newStockLogs.reverse(), ...(snapshot.stockLogs ?? [])],
        };
        await repo.save(next);
        return next;
      });
    },

    voidPurchase(purchaseId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const pur = snapshot.purchases.find((p) => p.id === purchaseId);
        if (!pur) throw new Error('Purchase record not found.');

        const product = snapshot.products.find((p) => p.id === pur.productId);
        if (product && product.stock < pur.quantity) {
          throw new Error(
            `Cannot undo purchase: only ${product.stock} left in stock (need ${pur.quantity}).`
          );
        }
        const now = new Date().toISOString();
        const products = product
          ? snapshot.products.map((p) =>
              p.id === product.id
                ? { ...p, stock: Math.max(0, roundQty(p.stock - pur.quantity)) }
                : p
            )
          : snapshot.products;

        const unpaid = Math.max(0, roundMoney(pur.totalCost - pur.paidAmount));
        const dues =
          unpaid > 0
            ? snapshot.dues
                .map((d) =>
                  d.type === 'supplier' && sameName(d.partyName, pur.supplierName)
                    ? { ...d, amount: Math.max(0, roundMoney(d.amount - unpaid)), updatedAt: now }
                    : d
                )
                .filter((d) => d.amount > 0)
            : snapshot.dues;

        const extraLogs: StockLog[] = product
          ? [
              {
                id: makeId('sl'),
                productId: product.id,
                productName: product.name,
                unit: product.unit,
                delta: -pur.quantity,
                reason: 'recount',
                note: `Undo purchase: ${pur.supplierName}`,
                costImpact: 0,
                createdAt: now,
              },
            ]
          : [];

        const next: KhataSnapshot = {
          ...snapshot,
          products,
          dues,
          purchases: snapshot.purchases.filter((p) => p.id !== purchaseId),
          stockLogs: [...extraLogs, ...(snapshot.stockLogs ?? [])],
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
        const barcode = cleanOptionalText(input.barcode);

        const snapshot = await loadSnapshot();
        if (barcode) {
          const dup = snapshot.products.find((p) => p.barcode && sameName(p.barcode, barcode));
          if (dup) {
            throw new Error(`Barcode "${barcode}" is already assigned to "${dup.name}".`);
          }
        }
        const existingSkus = new Set(snapshot.products.map((p) => p.sku));
        let sku = `SKU-${Math.floor(1000 + Math.random() * 9000)}`;
        while (existingSkus.has(sku)) {
          sku = `SKU-${Math.floor(10000 + Math.random() * 90000)}`;
        }
        const product: Product = {
          id: makeId('prod'),
          name,
          sku,
          category: input.category.trim() || 'General',
          unit: cleanOptionalText(input.unit) ?? 'pcs',
          costPrice: roundMoney(input.costPrice),
          sellPrice: roundMoney(input.sellPrice),
          stock: roundQty(input.stock),
          lowStockThreshold: roundQty(lowThreshold),
          barcode,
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
        const barcode = cleanOptionalText(input.barcode);

        const snapshot = await loadSnapshot();
        const existing = snapshot.products.find((p) => p.id === input.id);
        if (!existing) throw new Error('Product not found.');
        if (barcode) {
          const dup = snapshot.products.find(
            (p) => p.id !== existing.id && p.barcode && sameName(p.barcode, barcode)
          );
          if (dup) {
            throw new Error(`Barcode "${barcode}" is already assigned to "${dup.name}".`);
          }
        }

        const nextStock = input.stock !== undefined ? roundQty(input.stock) : existing.stock;
        const nextUnit = input.unit !== undefined ? cleanOptionalText(input.unit) ?? 'pcs' : existing.unit;
        const delta = roundQty(nextStock - existing.stock);
        const extraLogs: StockLog[] =
          delta !== 0
            ? [
                {
                  id: makeId('sl'),
                  productId: existing.id,
                  productName: name,
                  unit: nextUnit,
                  delta,
                  reason: 'recount',
                  note: 'Direct stock edit',
                  costImpact: 0,
                  createdAt: new Date().toISOString(),
                },
              ]
            : [];

        const products = snapshot.products.map((p) =>
          p.id === input.id
            ? {
                ...p,
                name,
                category: input.category !== undefined ? input.category.trim() || 'General' : p.category,
                unit: nextUnit,
                costPrice: roundMoney(input.costPrice),
                sellPrice: roundMoney(input.sellPrice),
                stock: nextStock,
                lowStockThreshold: roundQty(input.lowStockThreshold),
                barcode,
                expiryDate,
                warrantyMonths: cleanOptionalMonths(input.warrantyMonths),
              }
            : p
        );
        const next: KhataSnapshot = {
          ...snapshot,
          products,
          stockLogs: [...extraLogs, ...(snapshot.stockLogs ?? [])],
        };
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
        const added = roundQty(input.addedQty);
        if (!isPos(added)) throw new Error('Restock quantity must be positive.');

        const snapshot = await loadSnapshot();
        const target = snapshot.products.find((p) => p.id === input.productId);
        if (!target) throw new Error('Product not found.');
        const products = snapshot.products.map((p) =>
          p.id === input.productId ? { ...p, stock: roundQty(p.stock + added) } : p
        );
        const log: StockLog = {
          id: makeId('sl'),
          productId: target.id,
          productName: target.name,
          unit: target.unit,
          delta: added,
          reason: 'restock',
          costImpact: 0,
          createdAt: new Date().toISOString(),
        };
        const next: KhataSnapshot = {
          ...snapshot,
          products,
          stockLogs: [log, ...(snapshot.stockLogs ?? [])],
        };
        await repo.save(next);
        return next;
      });
    },

    adjustStock(input: AdjustStockInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const delta = roundQty(input.delta);
        if (!Number.isFinite(delta) || delta === 0) {
          throw new Error('Adjustment quantity cannot be zero.');
        }

        const snapshot = await loadSnapshot();
        const target = snapshot.products.find((p) => p.id === input.productId);
        if (!target) throw new Error('Product not found.');

        const nextStock = roundQty(target.stock + delta);
        if (nextStock < 0) {
          throw new Error(`Cannot reduce below 0 (current stock: ${target.stock}).`);
        }

        const products = snapshot.products.map((p) =>
          p.id === target.id ? { ...p, stock: nextStock } : p
        );
        const costImpact =
          delta < 0 && (input.reason === 'damage' || input.reason === 'expired' || input.reason === 'lost')
            ? roundMoney(delta * target.costPrice)
            : 0;
        const log: StockLog = {
          id: makeId('sl'),
          productId: target.id,
          productName: target.name,
          unit: target.unit,
          delta,
          reason: input.reason,
          note: cleanOptionalText(input.note),
          costImpact,
          createdAt: new Date().toISOString(),
        };
        const next: KhataSnapshot = {
          ...snapshot,
          products,
          stockLogs: [log, ...(snapshot.stockLogs ?? [])],
        };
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
              phone: target.phone || findPhone(snapshot, target.partyName, target.type) || undefined,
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
        const amount = roundMoney(input.amount);
        if (!isPos(amount)) throw new Error('Expense amount must be positive.');

        const snapshot = await loadSnapshot();
        const expense: Expense = {
          id: makeId('exp'),
          title,
          category: input.category,
          amount,
          paymentMethod: cleanMethod(input.paymentMethod),
          createdAt: new Date().toISOString(),
        };
        const next: KhataSnapshot = { ...snapshot, expenses: [expense, ...snapshot.expenses] };
        await repo.save(next);
        return next;
      });
    },

    updateExpense(input: UpdateExpenseInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const title = input.title.trim();
        if (!title) throw new Error('Expense title is required.');
        const amount = roundMoney(input.amount);
        if (!isPos(amount)) throw new Error('Expense amount must be positive.');

        const snapshot = await loadSnapshot();
        if (!snapshot.expenses.some((e) => e.id === input.id)) {
          throw new Error('Expense not found.');
        }
        const expenses = snapshot.expenses.map((e) =>
          e.id === input.id
            ? {
                ...e,
                title,
                category: input.category,
                amount,
                paymentMethod: cleanMethod(input.paymentMethod ?? e.paymentMethod),
              }
            : e
        );
        const next: KhataSnapshot = { ...snapshot, expenses };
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
        let next: KhataSnapshot;
        if (entry.kind === 'product') {
          const rawProduct = entry.payload as Product;
          const barcodeConflict =
            rawProduct.barcode &&
            snapshot.products.some(
              (p) => p.id !== rawProduct.id && p.barcode && sameName(p.barcode, rawProduct.barcode!)
            );
          const restoredProduct: Product = barcodeConflict
            ? { ...rawProduct, barcode: undefined }
            : rawProduct;
          next = {
            ...snapshot,
            products: [
              restoredProduct,
              ...snapshot.products.filter((p) => p.id !== restoredProduct.id),
            ],
            trash: remainingTrash,
          };
        } else {
          next = {
            ...snapshot,
            expenses: [
              entry.payload as Expense,
              ...snapshot.expenses.filter((e) => e.id !== (entry.payload as Expense).id),
            ],
            trash: remainingTrash,
          };
        }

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
        const clean = roundMoney(amount);
        if (!isNonNeg(amount) || !isNonNeg(clean)) {
          throw new Error('Opening cash cannot be negative.');
        }
        const snapshot = await loadSnapshot();
        const next: KhataSnapshot = { ...snapshot, openingCash: clean };
        await repo.save(next);
        return next;
      });
    },

    addCashAdjustment(input: CashAdjustmentInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const amount = roundMoney(input.amount);
        if (!isPos(amount)) throw new Error('Amount must be greater than zero.');
        const snapshot = await loadSnapshot();
        const adj: CashAdjustment = {
          id: makeId('adj'),
          direction: input.direction,
          amount,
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

    transferWallet(input: TransferWalletInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const fromMethod = cleanMethod(input.fromMethod);
        const toMethod = cleanMethod(input.toMethod);
        if (fromMethod === toMethod) {
          throw new Error('Pick two different wallets to transfer between.');
        }
        const amount = roundMoney(input.amount);
        if (!isPos(amount)) throw new Error('Transfer amount must be greater than zero.');

        const snapshot = await loadSnapshot();
        const transfer: WalletTransfer = {
          id: makeId('trf'),
          fromMethod,
          toMethod,
          amount,
          note: cleanOptionalText(input.note),
          createdAt: new Date().toISOString(),
        };
        const next: KhataSnapshot = {
          ...snapshot,
          walletTransfers: [transfer, ...(snapshot.walletTransfers ?? [])],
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

        const totalAmount = roundMoney(input.totalAmount);
        const downPayment = roundMoney(input.downPayment);
        if (!isPos(totalAmount)) throw new Error('Total amount must be positive.');
        if (!isNonNeg(downPayment) || downPayment >= totalAmount) {
          throw new Error('Down payment must be less than total amount.');
        }
        const financed = roundMoney(totalAmount - downPayment);
        const installmentCount = Math.floor(input.installmentCount);
        const installmentAmount = Math.ceil(financed / installmentCount);

        const snapshot = await loadSnapshot();
        const plan: EmiPlan = {
          id: makeId('emi'),
          customerName,
          phone: input.phone.trim() || findPhone(snapshot, customerName, 'customer'),
          itemName,
          totalAmount,
          downPayment,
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

    payEmiInstallment(
      planId: string,
      paymentMethod?: PaymentMethod,
      customAmount?: number
    ): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const plan = snapshot.emiPlans.find((p) => p.id === planId);
        if (!plan) throw new Error('EMI plan not found.');

        const paidSoFar = plan.payments.reduce((sum, p) => sum + p.amount, 0);
        const remaining = Math.max(0, roundMoney(plan.totalAmount - plan.downPayment - paidSoFar));
        if (remaining <= 0) throw new Error('This EMI plan is already settled.');

        let amount: number;
        if (customAmount !== undefined) {
          const rounded = roundMoney(customAmount);
          if (!isPos(rounded)) throw new Error('Payment amount must be greater than zero.');
          if (rounded > remaining) {
            throw new Error(`Cannot exceed remaining balance (${remaining}).`);
          }
          amount = rounded;
        } else {
          amount = roundMoney(Math.min(plan.installmentAmount, remaining));
        }

        const payment = {
          id: makeId('ep'),
          amount,
          paymentMethod: cleanMethod(paymentMethod),
          paidAt: new Date().toISOString(),
        };
        const nextRemaining = Math.max(0, roundMoney(remaining - amount));
        const totalPaidAfter = roundMoney(paidSoFar + amount);
        const nextPaidCount =
          nextRemaining <= 0
            ? plan.installmentCount
            : Math.min(
                Math.max(0, plan.installmentCount - 1),
                Math.floor(totalPaidAfter / Math.max(1, plan.installmentAmount))
              );

        const emiPlans = snapshot.emiPlans.map((p) =>
          p.id === planId
            ? {
                ...p,
                paidCount: nextPaidCount,
                payments: [...p.payments, payment],
              }
            : p
        );
        const next: KhataSnapshot = { ...snapshot, emiPlans };
        await repo.save(next);
        return next;
      });
    },

    holdCart(input: HoldCartInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        const cleanItems: HeldCartItem[] = [];
        for (const item of input.items) {
          const q = roundQty(item.quantity);
          if (!isPos(q)) continue;
          if (item.unitPrice !== undefined) {
            const p = roundMoney(item.unitPrice);
            if (!isPos(p)) throw new Error('Item selling price must be greater than zero.');
            cleanItems.push({ productId: item.productId, quantity: q, unitPrice: p });
          } else {
            cleanItems.push({ productId: item.productId, quantity: q });
          }
        }
        if (cleanItems.length === 0) throw new Error('Add at least one item before holding a bill.');
        const discount = roundMoney(input.discount ?? 0);
        if (!isNonNeg(discount)) throw new Error('Discount must be a valid non-negative number.');
        const taxPercent = input.taxPercent ?? 0;
        if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
          throw new Error('VAT/Tax percentage must be between 0 and 100.');
        }

        const snapshot = await loadSnapshot();
        const customerName = cleanOptionalText(input.customerName);
        const label =
          cleanOptionalText(input.label) ??
          customerName ??
          `Bill #${(snapshot.heldCarts?.length ?? 0) + 1}`;
        const held: HeldCart = {
          id: makeId('hold'),
          label,
          items: cleanItems,
          discount,
          taxPercent: taxPercent > 0 ? taxPercent : undefined,
          customerName,
          customerPhone: cleanOptionalText(input.customerPhone),
          createdAt: new Date().toISOString(),
        };
        const next: KhataSnapshot = {
          ...snapshot,
          heldCarts: [held, ...(snapshot.heldCarts ?? [])].slice(0, 15),
        };
        await repo.save(next);
        return next;
      });
    },

    deleteHeldCart(cartId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const next: KhataSnapshot = {
          ...snapshot,
          heldCarts: (snapshot.heldCarts ?? []).filter((c) => c.id !== cartId),
        };
        await repo.save(next);
        return next;
      });
    },

    createQuotation(input: CreateQuotationInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (input.items.length === 0) throw new Error('Add at least one item to quote.');
        if (!isNonNeg(input.discount)) throw new Error('Discount must be a valid non-negative number.');
        const rawTax = input.taxPercent ?? 0;
        if (!Number.isFinite(rawTax) || rawTax < 0 || rawTax > 100) {
          throw new Error('VAT/Tax percentage must be between 0 and 100.');
        }
        const validUntil = cleanOptionalDate(input.validUntil, 'Valid until date');

        const qtyByProduct = new Map<string, number>();
        const customPriceByProduct = new Map<string, number>();
        for (const line of input.items) {
          const q = roundQty(line.quantity);
          if (!isPos(q)) throw new Error('Quantity must be greater than zero.');
          if (line.unitPrice !== undefined) {
            const p = roundMoney(line.unitPrice);
            if (!isPos(p)) throw new Error('Item selling price must be greater than zero.');
            customPriceByProduct.set(line.productId, p);
          }
          qtyByProduct.set(line.productId, roundQty((qtyByProduct.get(line.productId) ?? 0) + q));
        }

        const snapshot = await loadSnapshot();
        const items: SaleItem[] = [];
        for (const [productId, quantity] of qtyByProduct) {
          const product = snapshot.products.find((p) => p.id === productId);
          if (!product) throw new Error('Product not found.');
          items.push({
            productId,
            productName: product.name,
            unit: product.unit,
            quantity,
            unitPrice: customPriceByProduct.get(productId) ?? product.sellPrice,
            unitCost: product.costPrice,
          });
        }

        const subtotal = roundMoney(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));
        const discount = roundMoney(input.discount);
        if (discount > subtotal) throw new Error('Discount cannot exceed the subtotal.');

        const afterDiscount = roundMoney(subtotal - discount);
        const taxAmount = roundMoney((afterDiscount * rawTax) / 100);
        const totalAmount = roundMoney(afterDiscount + taxAmount);
        const customerName = cleanOptionalText(input.customerName);
        const customerPhone =
          cleanOptionalText(input.customerPhone) ||
          (customerName ? findPhone(snapshot, customerName, 'customer') : '') ||
          undefined;

        const quote: Quotation = {
          id: makeId('qte'),
          items,
          subtotal,
          discount,
          taxPercent: rawTax > 0 ? rawTax : undefined,
          taxAmount: taxAmount > 0 ? taxAmount : undefined,
          totalAmount,
          customerName,
          customerPhone,
          validUntil,
          note: cleanOptionalText(input.note),
          status: 'open',
          createdAt: new Date().toISOString(),
        };
        const next: KhataSnapshot = {
          ...snapshot,
          quotations: [quote, ...(snapshot.quotations ?? [])],
        };
        await repo.save(next);
        return next;
      });
    },

    convertQuotationToSale(input: ConvertQuotationInput): Promise<KhataSnapshot> {
      return mutate(async () => {
        if (!Number.isFinite(input.paidAmount)) {
          throw new Error('Paid amount must be a valid number.');
        }
        const snapshot = await loadSnapshot();
        const quote = (snapshot.quotations ?? []).find((q) => q.id === input.quotationId);
        if (!quote) throw new Error('Quotation not found.');
        if (quote.status === 'converted') throw new Error('Quotation is already converted.');
        if (quote.status === 'cancelled') throw new Error('Cannot convert a cancelled quotation.');

        const qtyByProduct = new Map<string, number>();
        for (const item of quote.items) {
          qtyByProduct.set(item.productId, roundQty((qtyByProduct.get(item.productId) ?? 0) + item.quantity));
        }

        const saleItems: SaleItem[] = [];
        for (const [productId, quantity] of qtyByProduct) {
          const product = snapshot.products.find((p) => p.id === productId);
          if (!product) throw new Error('One or more quoted products no longer exist.');
          if (product.stock < quantity) {
            throw new Error(`Insufficient stock for ${product.name} (left: ${product.stock}).`);
          }
          const quotedLine = quote.items.find((i) => i.productId === productId)!;
          saleItems.push({
            productId,
            productName: product.name,
            unit: product.unit ?? quotedLine.unit,
            quantity,
            unitPrice: quotedLine.unitPrice,
            unitCost: product.costPrice,
          });
        }

        let paidAmount: number;
        let paymentMethod: PaymentMethod;
        let paymentSplits: PaymentSplit[] | undefined;
        if (input.paymentSplits && input.paymentSplits.length > 0) {
          const norm = normalizePaymentSplits(input.paymentSplits, quote.totalAmount);
          paidAmount = norm.paidAmount;
          paymentMethod = norm.primaryMethod;
          paymentSplits = norm.splits.length > 1 ? norm.splits : undefined;
        } else {
          paidAmount = roundMoney(input.paidAmount);
          if (paidAmount < 0 || paidAmount > quote.totalAmount) {
            throw new Error('Paid amount must be between 0 and the total.');
          }
          paymentMethod = cleanMethod(input.paymentMethod);
        }

        const dueAmount = roundMoney(quote.totalAmount - paidAmount);
        const customerName = input.customerName?.trim() || quote.customerName?.trim() || undefined;
        if (dueAmount > 0 && !customerName) {
          throw new Error('Customer name is required when an amount is due.');
        }

        const now = new Date().toISOString();
        const customerPhone =
          input.customerPhone?.trim() ||
          quote.customerPhone?.trim() ||
          (customerName ? findPhone(snapshot, customerName, 'customer') : '') ||
          undefined;

        const sale: Sale = {
          id: makeId('sale'),
          items: saleItems,
          subtotal: quote.subtotal,
          discount: quote.discount,
          taxPercent: quote.taxPercent,
          taxAmount: quote.taxAmount,
          totalAmount: quote.totalAmount,
          paidAmount,
          dueAmount,
          paymentMethod,
          paymentSplits,
          customerName,
          customerPhone,
          voided: false,
          createdAt: now,
        };

        const products = snapshot.products.map((p) => {
          const sold = qtyByProduct.get(p.id);
          return sold ? { ...p, stock: Math.max(0, roundQty(p.stock - sold)) } : p;
        });
        const dues =
          dueAmount > 0 && customerName
            ? addToDue(snapshot.dues, customerName, customerPhone ?? '', 'customer', dueAmount, now)
            : snapshot.dues;
        const quotations = (snapshot.quotations ?? []).map((q) =>
          q.id === quote.id ? { ...q, status: 'converted' as const, convertedSaleId: sale.id } : q
        );

        const next: KhataSnapshot = {
          ...snapshot,
          products,
          dues,
          quotations,
          sales: [sale, ...snapshot.sales],
        };
        await repo.save(next);
        return next;
      });
    },

    cancelQuotation(quotationId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const quote = (snapshot.quotations ?? []).find((q) => q.id === quotationId);
        if (!quote) throw new Error('Quotation not found.');
        if (quote.status === 'converted') {
          throw new Error('Cannot cancel an already converted quotation.');
        }
        const quotations = (snapshot.quotations ?? []).map((q) =>
          q.id === quotationId ? { ...q, status: 'cancelled' as const } : q
        );
        const next: KhataSnapshot = { ...snapshot, quotations };
        await repo.save(next);
        return next;
      });
    },

    deleteQuotation(quotationId: string): Promise<KhataSnapshot> {
      return mutate(async () => {
        const snapshot = await loadSnapshot();
        const next: KhataSnapshot = {
          ...snapshot,
          quotations: (snapshot.quotations ?? []).filter((q) => q.id !== quotationId),
        };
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
          monthlySalary: roundMoney(input.monthlySalary),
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
        const existing = snapshot.staff.find((m) => m.id === input.id);
        if (!existing) {
          throw new Error('Staff member not found.');
        }
        const staff = snapshot.staff.map((m) =>
          m.id === input.id
            ? {
                ...m,
                name,
                phone: input.phone.trim(),
                role: input.role,
                monthlySalary: roundMoney(input.monthlySalary),
              }
            : m
        );
        const oldSalaryTitle = `Salary: ${existing.name}`;
        const expenses = !sameName(existing.name, name)
          ? snapshot.expenses.map((e) =>
              e.category === 'salary' && sameName(e.title, oldSalaryTitle)
                ? { ...e, title: `Salary: ${name}` }
                : e
            )
          : snapshot.expenses;
        const next: KhataSnapshot = { ...snapshot, staff, expenses };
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
        if (input.creditLimit !== undefined && !isNonNeg(input.creditLimit)) {
          throw new Error('Credit limit cannot be negative.');
        }
        const creditLimit =
          input.creditLimit !== undefined && input.creditLimit > 0
            ? roundMoney(input.creditLimit)
            : undefined;
        const contact: Contact = {
          id: makeId('cnt'),
          name,
          phone,
          type: input.type,
          address: input.address?.trim() || undefined,
          creditLimit,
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

        if (input.creditLimit !== undefined && !isNonNeg(input.creditLimit)) {
          throw new Error('Credit limit cannot be negative.');
        }
        const nextLimit =
          input.creditLimit !== undefined
            ? input.creditLimit > 0
              ? roundMoney(input.creditLimit)
              : undefined
            : existing.creditLimit;
        const oldName = existing.name;
        const contacts = snapshot.contacts.map((c) =>
          c.id === existing.id
            ? { ...c, name, phone, address: input.address?.trim() || undefined, creditLimit: nextLimit }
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
            dup.amount = roundMoney(dup.amount + d.amount);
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
        const saleReturns =
          existing.type === 'customer'
            ? (snapshot.saleReturns ?? []).map((r) =>
                r.customerName && sameName(r.customerName, oldName)
                  ? { ...r, customerName: name }
                  : r
              )
            : snapshot.saleReturns;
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
        const quotations =
          existing.type === 'customer'
            ? (snapshot.quotations ?? []).map((q) =>
                q.customerName && sameName(q.customerName, oldName)
                  ? { ...q, customerName: name, customerPhone: phone }
                  : q
              )
            : snapshot.quotations;
        const heldCarts =
          existing.type === 'customer'
            ? (snapshot.heldCarts ?? []).map((h) => {
                const matchCustomer = h.customerName && sameName(h.customerName, oldName);
                const matchLabel = sameName(h.label, oldName);
                if (!matchCustomer && !matchLabel) return h;
                return {
                  ...h,
                  label: matchLabel ? name : h.label,
                  customerName: matchCustomer ? name : h.customerName,
                  customerPhone: matchCustomer ? phone : h.customerPhone,
                };
              })
            : snapshot.heldCarts;

        const next: KhataSnapshot = {
          ...snapshot,
          contacts,
          dues,
          manualDues,
          duePayments,
          sales,
          saleReturns,
          purchases,
          emiPlans,
          quotations,
          heldCarts,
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
                ? roundMoney(input.dailySalesTarget)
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

        const now = new Date().toISOString();
        const logs: StockLog[] = [];
        const products = snapshot.products.map((p) => {
          if (!lowIds.has(p.id)) return p;
          const added = roundQty(Math.max(5, p.lowStockThreshold * 3 - p.stock));
          logs.push({
            id: makeId('sl'),
            productId: p.id,
            productName: p.name,
            unit: p.unit,
            delta: added,
            reason: 'restock',
            note: 'Restock all low',
            costImpact: 0,
            createdAt: now,
          });
          return { ...p, stock: roundQty(p.stock + added) };
        });
        const next: KhataSnapshot = {
          ...snapshot,
          products,
          stockLogs: [...logs, ...(snapshot.stockLogs ?? [])],
        };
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

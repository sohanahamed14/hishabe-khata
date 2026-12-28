// LAYER 1: DOMAIN — Pure business entities and value types.
// Rule: ZERO imports from React, Expo, or storage libraries.

export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'card';
export type ContactType = 'customer' | 'supplier';
export type ExpenseCategory = 'rent' | 'utility' | 'transport' | 'salary' | 'other';
export type Period = 'today' | 'week' | 'month' | 'all';
export type StaffRole = 'owner' | 'manager' | 'sales';
export type WalletBalances = Record<PaymentMethod, number>;
export type StockAdjustReason = 'damage' | 'expired' | 'lost' | 'recount' | 'found' | 'restock' | 'return';
export type QuotationStatus = 'open' | 'converted' | 'cancelled';
export type HealthGrade = 'excellent' | 'good' | 'attention' | 'critical';

export interface HealthTip {
  id: string;
  text: string;
  tone: 'danger' | 'warning' | 'info' | 'success';
  targetScreen: 'due' | 'stock' | 'emi' | 'expense' | 'report';
}

export interface BusinessHealth {
  score: number;
  grade: HealthGrade;
  pillars: {
    profitability: number;
    creditControl: number;
    stockHygiene: number;
    cashCushion: number;
  };
  tips: HealthTip[];
}

export interface PaymentSplit {
  method: PaymentMethod;
  amount: number;
}

export interface ShopProfile {
  shopName: string;
  ownerName: string;
  phone: string;
  businessType?: string;
  dailySalesTarget?: number;
  ownerPin?: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit?: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  lowStockThreshold: number;
  barcode?: string;
  expiryDate?: string;
  warrantyMonths?: number;
}

export interface SaleItem {
  productId: string;
  productName: string;
  unit?: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
}

// One invoice: many items, optional discount, partial payment (remainder becomes customer due).
export interface Sale {
  id: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  taxPercent?: number;
  taxAmount?: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: PaymentMethod;
  paymentSplits?: PaymentSplit[];
  customerName?: string;
  customerPhone?: string;
  voided: boolean;
  createdAt: string;
}

export interface Quotation {
  id: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  taxPercent?: number;
  taxAmount?: number;
  totalAmount: number;
  customerName?: string;
  customerPhone?: string;
  validUntil?: string;
  note?: string;
  status: QuotationStatus;
  convertedSaleId?: string;
  createdAt: string;
}

export interface Purchase {
  id: string;
  productId: string;
  productName: string;
  supplierName: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  paidAmount: number;
  paymentMethod?: PaymentMethod;
  createdAt: string;
}

// Running balance with one party. customer = they owe us, supplier = we owe them.
export interface Due {
  id: string;
  partyName: string;
  phone: string;
  type: ContactType;
  amount: number;
  updatedAt: string;
}

export interface ManualDue {
  id: string;
  partyName: string;
  phone: string;
  type: ContactType;
  amount: number;
  note?: string;
  createdAt: string;
}

export interface DuePayment {
  id: string;
  dueId: string;
  partyName: string;
  phone?: string;
  type: ContactType;
  amount: number;
  paymentMethod?: PaymentMethod;
  createdAt: string;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod?: PaymentMethod;
  createdAt: string;
}

export interface Contact {
  id: string;
  name: string;
  phone: string;
  type: ContactType;
  address?: string;
  creditLimit?: number;
}

export interface CashAdjustment {
  id: string;
  direction: 'in' | 'out';
  amount: number;
  paymentMethod?: PaymentMethod;
  note: string;
  createdAt: string;
}

export interface EmiPayment {
  id: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  paidAt: string;
}

export interface EmiPlan {
  id: string;
  customerName: string;
  phone: string;
  itemName: string;
  totalAmount: number;
  downPayment: number;
  downPaymentMethod?: PaymentMethod;
  installmentCount: number;
  paidCount: number;
  installmentAmount: number;
  startDate: string;
  payments: EmiPayment[];
}

export interface StaffMember {
  id: string;
  name: string;
  phone: string;
  role: StaffRole;
  monthlySalary: number;
  pin?: string;
  attendanceDates: string[];
}

export interface TrashItem {
  id: string;
  kind: 'product' | 'expense';
  label: string;
  deletedAt: string;
  payload: Product | Expense;
}

export interface ShopNote {
  id: string;
  text: string;
  dueDate?: string;
  urgent: boolean;
  done: boolean;
  createdAt: string;
}

export interface PartyLedgerEntry {
  id: string;
  date: string;
  label: string;
  debit: number;
  credit: number;
}

export interface ReorderItem {
  productId: string;
  productName: string;
  currentStock: number;
  suggestedQty: number;
  estimatedCost: number;
  reason: 'low-stock' | 'expiring';
}

export interface SaleReturnItem {
  productId: string;
  productName: string;
  unit?: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
}

export interface SaleReturn {
  id: string;
  saleId: string;
  customerName?: string;
  items: SaleReturnItem[];
  returnSubtotal: number;
  taxAmount?: number;
  dueReduced: number;
  refundAmount: number;
  paymentMethod: PaymentMethod;
  reason?: string;
  createdAt: string;
}

export interface StockLog {
  id: string;
  productId: string;
  productName: string;
  unit?: string;
  delta: number;
  reason: StockAdjustReason;
  note?: string;
  costImpact: number;
  createdAt: string;
}

export interface WalletTransfer {
  id: string;
  fromMethod: PaymentMethod;
  toMethod: PaymentMethod;
  amount: number;
  note?: string;
  createdAt: string;
}

export interface HeldCartItem {
  productId: string;
  quantity: number;
  unitPrice?: number;
}

export interface HeldCart {
  id: string;
  label: string;
  items: HeldCartItem[];
  discount: number;
  taxPercent?: number;
  customerName?: string;
  customerPhone?: string;
  createdAt: string;
}

export interface KhataSnapshot {
  shop: ShopProfile;
  products: Product[];
  sales: Sale[];
  saleReturns?: SaleReturn[];
  purchases: Purchase[];
  dues: Due[];
  manualDues?: ManualDue[];
  duePayments: DuePayment[];
  expenses: Expense[];
  contacts: Contact[];
  openingCash: number;
  cashAdjustments: CashAdjustment[];
  walletTransfers?: WalletTransfer[];
  stockLogs?: StockLog[];
  heldCarts?: HeldCart[];
  quotations?: Quotation[];
  emiPlans: EmiPlan[];
  staff: StaffMember[];
  trash: TrashItem[];
  notes: ShopNote[];
}

export interface CashEntry {
  id: string;
  label: string;
  direction: 'in' | 'out';
  amount: number;
  paymentMethod: PaymentMethod;
  createdAt: string;
}

export interface TopProduct {
  productName: string;
  quantity: number;
  revenue: number;
}

export interface MethodBreakdownItem {
  method: PaymentMethod;
  amount: number;
  count: number;
}

export interface ExpenseBreakdownItem {
  category: ExpenseCategory;
  amount: number;
  count: number;
}

export interface DailyTrendPoint {
  dateKey: string;
  label: string;
  sales: number;
  expenses: number;
  profit: number;
}

export interface DeadStockItem {
  productId: string;
  productName: string;
  stock: number;
  unit: string;
  tiedUpCapital: number;
}

export interface TopCustomer {
  customerName: string;
  ordersCount: number;
  totalSpent: number;
}

export interface GrowthComparison {
  todaySales: number;
  yesterdaySales: number;
  salesDeltaPct: number | null;
  thisWeekSales: number;
  prevWeekSales: number;
  weekDeltaPct: number | null;
}

export interface GlobalSearchResults {
  products: Product[];
  contacts: Contact[];
  dues: Due[];
  sales: Sale[];
  quotations: Quotation[];
}

export interface DashboardSummary {
  // Period-based
  totalSales: number;
  totalReturns: number;
  salesCount: number;
  totalPurchases: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
  stockLoss: number;
  cashIn: number;
  cashOut: number;
  cashBalance: number;
  // Current state (not period-based)
  customerDue: number;
  supplierDue: number;
  lowStockCount: number;
  stockValue: number;
  expiringSoonCount: number;
  expiredCount: number;
  activeEmiRemaining: number;
  drawerCash: number;
  walletBalances: WalletBalances;
  totalLiquidBalance: number;
  pendingNotesCount: number;
  urgentNotesCount: number;
}

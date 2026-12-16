// LAYER 1: DOMAIN — Pure business entities and value types.
// Rule: ZERO imports from React, Expo, or storage libraries.

export type PaymentMethod = 'cash' | 'bkash' | 'nagad';
export type ContactType = 'customer' | 'supplier';
export type ExpenseCategory = 'rent' | 'utility' | 'transport' | 'salary' | 'other';
export type Period = 'today' | 'week' | 'month' | 'all';

export interface ShopProfile {
  shopName: string;
  ownerName: string;
  phone: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  lowStockThreshold: number;
}

export interface SaleItem {
  productId: string;
  productName: string;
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
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: PaymentMethod;
  customerName?: string;
  customerPhone?: string;
  voided: boolean;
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

export interface DuePayment {
  id: string;
  dueId: string;
  partyName: string;
  type: ContactType;
  amount: number;
  createdAt: string;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  createdAt: string;
}

export interface Contact {
  id: string;
  name: string;
  phone: string;
  type: ContactType;
  address?: string;
}

export interface KhataSnapshot {
  shop: ShopProfile;
  products: Product[];
  sales: Sale[];
  purchases: Purchase[];
  dues: Due[];
  duePayments: DuePayment[];
  expenses: Expense[];
  contacts: Contact[];
}

export interface CashEntry {
  id: string;
  label: string;
  direction: 'in' | 'out';
  amount: number;
  createdAt: string;
}

export interface TopProduct {
  productName: string;
  quantity: number;
  revenue: number;
}

export interface DashboardSummary {
  // Period-based
  totalSales: number;
  salesCount: number;
  totalPurchases: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
  cashIn: number;
  cashOut: number;
  cashBalance: number;
  // Current state (not period-based)
  customerDue: number;
  supplierDue: number;
  lowStockCount: number;
  stockValue: number;
}

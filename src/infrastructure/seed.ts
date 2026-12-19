// LAYER 3: INFRASTRUCTURE — Starter data for the demo shop (first launch only).

import type { KhataSnapshot } from '../domain/types';

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dateDaysFromNow(days: number): string {
  return localDateKey(new Date(Date.now() + days * 86_400_000));
}

export function createEmptySnapshot(ownerEmail?: string | null): KhataSnapshot {
  const ownerName = ownerEmail?.split('@')[0]?.trim() || 'Owner';
  return {
    shop: {
      shopName: 'Hishabe Khata',
      ownerName,
      phone: '',
      businessType: '',
      dailySalesTarget: 0,
    },
    products: [],
    sales: [],
    saleReturns: [],
    purchases: [],
    dues: [],
    manualDues: [],
    duePayments: [],
    expenses: [],
    contacts: [],
    openingCash: 0,
    cashAdjustments: [],
    walletTransfers: [],
    stockLogs: [],
    heldCarts: [],
    quotations: [],
    emiPlans: [],
    staff: [],
    trash: [],
    notes: [],
  };
}

export function createSeedSnapshot(): KhataSnapshot {
  const todayKey = localDateKey(new Date());
  return {
    shop: {
      shopName: 'Hishabe Khata',
      ownerName: 'Sohan',
      phone: '01711-000111',
      businessType: 'Grocery',
      dailySalesTarget: 5000,
    },
    products: [
      { id: 'p1', name: 'Miniket Rice (5kg)', sku: 'RICE-5K', barcode: '8901001', category: 'Grocery', unit: 'bag', costPrice: 340, sellPrice: 380, stock: 14, lowStockThreshold: 5 },
      { id: 'p2', name: 'Rupchanda Oil (1L)', sku: 'OIL-1L', barcode: '8901002', category: 'Grocery', unit: 'L', costPrice: 155, sellPrice: 175, stock: 4, lowStockThreshold: 5, expiryDate: dateDaysFromNow(12) },
      { id: 'p3', name: 'Fresh Sugar (1kg)', sku: 'SGR-1K', barcode: '8901003', category: 'Grocery', unit: 'kg', costPrice: 118, sellPrice: 135, stock: 22, lowStockThreshold: 6 },
      { id: 'p4', name: 'Ispahani Tea (400g)', sku: 'TEA-400', barcode: '8901004', category: 'Beverage', unit: 'pack', costPrice: 190, sellPrice: 220, stock: 3, lowStockThreshold: 5, warrantyMonths: 12 },
      { id: 'p5', name: 'Lux Soap Pack', sku: 'SOAP-01', barcode: '8901005', category: 'Personal Care', unit: 'pcs', costPrice: 48, sellPrice: 60, stock: 18, lowStockThreshold: 5 },
    ],
    sales: [
      {
        id: 'sale_seed_1',
        items: [{ productId: 'p1', productName: 'Miniket Rice (5kg)', quantity: 3, unitPrice: 380, unitCost: 340 }],
        subtotal: 1140, discount: 0, totalAmount: 1140, paidAmount: 1140, dueAmount: 0,
        paymentMethod: 'cash', voided: false, createdAt: isoDaysAgo(0),
      },
      {
        id: 'sale_seed_2',
        items: [{ productId: 'p2', productName: 'Rupchanda Oil (1L)', quantity: 4, unitPrice: 175, unitCost: 155 }],
        subtotal: 700, discount: 0, totalAmount: 700, paidAmount: 700, dueAmount: 0,
        paymentMethod: 'bkash', voided: false, createdAt: isoDaysAgo(0),
      },
      {
        id: 'sale_seed_3',
        items: [{ productId: 'p5', productName: 'Lux Soap Pack', quantity: 5, unitPrice: 60, unitCost: 48 }],
        subtotal: 300, discount: 0, totalAmount: 300, paidAmount: 0, dueAmount: 300,
        paymentMethod: 'cash', customerName: 'Rahim Store', customerPhone: '01711-223344',
        voided: false, createdAt: isoDaysAgo(3),
      },
    ],
    purchases: [
      {
        id: 'pur_seed_1', productId: 'p1', productName: 'Miniket Rice (5kg)', supplierName: 'Dhaka Rice Mill',
        quantity: 10, unitCost: 340, totalCost: 3400, paidAmount: 2900, createdAt: isoDaysAgo(7),
      },
    ],
    dues: [
      { id: 'due_1', partyName: 'Rahim Store', phone: '01711-223344', type: 'customer', amount: 850, updatedAt: isoDaysAgo(3) },
      { id: 'due_2', partyName: 'Karim Mia', phone: '01819-556677', type: 'customer', amount: 320, updatedAt: isoDaysAgo(1) },
      { id: 'due_3', partyName: 'Dhaka Rice Mill', phone: '01911-887766', type: 'supplier', amount: 500, updatedAt: isoDaysAgo(7) },
    ],
    manualDues: [],
    duePayments: [
      { id: 'dp_seed_1', dueId: 'due_2', partyName: 'Karim Mia', type: 'customer', amount: 200, createdAt: isoDaysAgo(1) },
    ],
    expenses: [
      { id: 'exp_1', title: 'Shop Electricity Bill', category: 'utility', amount: 180, createdAt: isoDaysAgo(0) },
    ],
    contacts: [
      { id: 'c1', name: 'Rahim Store', phone: '01711-223344', type: 'customer', address: 'Mirpur 10, Dhaka' },
      { id: 'c2', name: 'Karim Mia', phone: '01819-556677', type: 'customer', address: 'Dhanmondi, Dhaka' },
      { id: 'c3', name: 'Dhaka Rice Mill', phone: '01911-887766', type: 'supplier', address: 'Babubazar, Dhaka' },
      { id: 'c4', name: 'City Wholesale', phone: '01612-334455', type: 'supplier', address: 'Chawkbazar, Dhaka' },
    ],
    openingCash: 5000,
    cashAdjustments: [
      { id: 'adj_1', direction: 'in', amount: 1000, note: 'Change float', createdAt: isoDaysAgo(0) },
    ],
    saleReturns: [],
    walletTransfers: [],
    stockLogs: [],
    heldCarts: [],
    quotations: [],
    emiPlans: [
      {
        id: 'emi_1',
        customerName: 'Salam Electronics',
        phone: '01755-112233',
        itemName: 'Rice Cooker',
        totalAmount: 3600,
        downPayment: 600,
        installmentCount: 6,
        paidCount: 1,
        installmentAmount: 500,
        startDate: isoDaysAgo(30),
        payments: [{ id: 'ep_seed_1', amount: 500, paidAt: isoDaysAgo(1) }],
      },
    ],
    staff: [
      { id: 'stf_1', name: 'Sohan', phone: '01711-000111', role: 'owner', monthlySalary: 0, pin: '1234', attendanceDates: [todayKey] },
      { id: 'stf_2', name: 'Rafi', phone: '01822-334455', role: 'sales', monthlySalary: 12000, pin: '1111', attendanceDates: [todayKey] },
    ],
    trash: [],
    notes: [
      {
        id: 'note_1',
        text: 'Order 10L Soybean Oil before Friday',
        dueDate: dateDaysFromNow(2),
        urgent: true,
        done: false,
        createdAt: isoDaysAgo(0),
      },
      {
        id: 'note_2',
        text: 'Collect ৳850 Baki from Rahim Store',
        urgent: false,
        done: false,
        createdAt: isoDaysAgo(1),
      },
    ],
  };
}

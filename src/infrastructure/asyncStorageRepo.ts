// LAYER 3: INFRASTRUCTURE (ADAPTER) — Persists data on the device per account (works fully offline).
// Swapped in by App.tsx; Domain and Application layers did not change at all.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { KhataRepository } from '../domain/repositories';
import type { KhataSnapshot } from '../domain/types';

export class AsyncStorageKhataRepository implements KhataRepository {
  private readonly createInitial: () => KhataSnapshot;
  private readonly storageKey: string;

  constructor(createInitial: () => KhataSnapshot, storageKey = 'hishabe_khata_guest_v1') {
    this.createInitial = createInitial;
    this.storageKey = storageKey;
  }

  async load(): Promise<KhataSnapshot> {
    const raw = await AsyncStorage.getItem(this.storageKey);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Corrupt snapshot root');
        }
        const p = parsed as Partial<KhataSnapshot>;
        const defaults = this.createInitial();
        const rawShop: Partial<KhataSnapshot['shop']> =
          p.shop && typeof p.shop === 'object' && !Array.isArray(p.shop) ? p.shop : {};
        return {
          shop: {
            ...defaults.shop,
            shopName:
              typeof rawShop.shopName === 'string' && rawShop.shopName.trim()
                ? rawShop.shopName
                : defaults.shop.shopName,
            ownerName:
              typeof rawShop.ownerName === 'string' ? rawShop.ownerName : defaults.shop.ownerName,
            phone: typeof rawShop.phone === 'string' ? rawShop.phone : defaults.shop.phone,
            businessType:
              typeof rawShop.businessType === 'string'
                ? rawShop.businessType
                : defaults.shop.businessType,
            dailySalesTarget:
              typeof rawShop.dailySalesTarget === 'number' &&
              Number.isFinite(rawShop.dailySalesTarget) &&
              rawShop.dailySalesTarget >= 0
                ? rawShop.dailySalesTarget
                : defaults.shop.dailySalesTarget,
            ownerPin: typeof rawShop.ownerPin === 'string' ? rawShop.ownerPin : undefined,
          },
          products: Array.isArray(p.products) ? p.products : defaults.products,
          sales: Array.isArray(p.sales) ? p.sales : defaults.sales,
          saleReturns: Array.isArray(p.saleReturns) ? p.saleReturns : defaults.saleReturns ?? [],
          purchases: Array.isArray(p.purchases) ? p.purchases : defaults.purchases,
          dues: Array.isArray(p.dues) ? p.dues : defaults.dues,
          manualDues: Array.isArray(p.manualDues) ? p.manualDues : defaults.manualDues ?? [],
          duePayments: Array.isArray(p.duePayments) ? p.duePayments : defaults.duePayments,
          expenses: Array.isArray(p.expenses) ? p.expenses : defaults.expenses,
          contacts: Array.isArray(p.contacts) ? p.contacts : defaults.contacts,
          openingCash:
            typeof p.openingCash === 'number' &&
            Number.isFinite(p.openingCash) &&
            p.openingCash >= 0
              ? p.openingCash
              : defaults.openingCash,
          cashAdjustments: Array.isArray(p.cashAdjustments)
            ? p.cashAdjustments
            : defaults.cashAdjustments,
          walletTransfers: Array.isArray(p.walletTransfers)
            ? p.walletTransfers
            : defaults.walletTransfers ?? [],
          stockLogs: Array.isArray(p.stockLogs) ? p.stockLogs : defaults.stockLogs ?? [],
          heldCarts: Array.isArray(p.heldCarts) ? p.heldCarts : defaults.heldCarts ?? [],
          quotations: Array.isArray(p.quotations) ? p.quotations : defaults.quotations ?? [],
          emiPlans: Array.isArray(p.emiPlans) ? p.emiPlans : defaults.emiPlans,
          staff: Array.isArray(p.staff) ? p.staff : defaults.staff,
          trash: Array.isArray(p.trash) ? p.trash : [],
          notes: Array.isArray(p.notes) ? p.notes : defaults.notes,
        };
      } catch {
        // Keep the unreadable bytes instead of silently destroying them.
        await AsyncStorage.setItem(`${this.storageKey}_corrupt`, raw);
      }
    }
    const initial = this.createInitial();
    await this.save(initial);
    return initial;
  }

  async save(snapshot: KhataSnapshot): Promise<void> {
    await AsyncStorage.setItem(this.storageKey, JSON.stringify(snapshot));
  }
}

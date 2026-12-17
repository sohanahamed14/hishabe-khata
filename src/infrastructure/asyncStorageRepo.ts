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
        const parsed = JSON.parse(raw) as Partial<KhataSnapshot>;
        const defaults = this.createInitial();
        return {
          ...defaults,
          ...parsed,
          shop: { ...defaults.shop, ...(parsed.shop ?? {}) },
          openingCash: typeof parsed.openingCash === 'number' ? parsed.openingCash : defaults.openingCash,
          cashAdjustments: Array.isArray(parsed.cashAdjustments) ? parsed.cashAdjustments : defaults.cashAdjustments,
          emiPlans: Array.isArray(parsed.emiPlans) ? parsed.emiPlans : defaults.emiPlans,
          staff: Array.isArray(parsed.staff) ? parsed.staff : defaults.staff,
          trash: Array.isArray(parsed.trash) ? parsed.trash : [],
          notes: Array.isArray(parsed.notes) ? parsed.notes : defaults.notes,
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

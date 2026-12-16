// LAYER 3: INFRASTRUCTURE (ADAPTER) — Persists data on the device (works fully offline).
// Swapped in by App.tsx; Domain and Application layers did not change at all.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { KhataRepository } from '../domain/repositories';
import type { KhataSnapshot } from '../domain/types';

const STORAGE_KEY = 'hishabe_khata_snapshot_v2';

export class AsyncStorageKhataRepository implements KhataRepository {
  private readonly createInitial: () => KhataSnapshot;

  constructor(createInitial: () => KhataSnapshot) {
    this.createInitial = createInitial;
  }

  async load(): Promise<KhataSnapshot> {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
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
        await AsyncStorage.setItem(`${STORAGE_KEY}_corrupt`, raw);
      }
    }
    const initial = this.createInitial();
    await this.save(initial);
    return initial;
  }

  async save(snapshot: KhataSnapshot): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }
}

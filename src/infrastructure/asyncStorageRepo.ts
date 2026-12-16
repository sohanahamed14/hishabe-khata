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
        return JSON.parse(raw) as KhataSnapshot;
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

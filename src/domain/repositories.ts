// LAYER 1: DOMAIN (PORT) — Storage contract.
// Dependency Inversion Principle (DIP):
// Application use cases depend on THIS interface, never on SQLite/AsyncStorage/API directly.

import type { KhataSnapshot } from './types';

export interface KhataRepository {
  load(): Promise<KhataSnapshot>;
  save(snapshot: KhataSnapshot): Promise<void>;
}

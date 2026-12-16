// LAYER 3: INFRASTRUCTURE (ADAPTER) — Volatile repository. Used by unit tests (no device needed).

import type { KhataRepository } from '../domain/repositories';
import type { KhataSnapshot } from '../domain/types';

export class InMemoryKhataRepository implements KhataRepository {
  private data: KhataSnapshot;

  constructor(initialData: KhataSnapshot) {
    this.data = structuredClone(initialData);
  }

  async load(): Promise<KhataSnapshot> {
    return structuredClone(this.data);
  }

  async save(snapshot: KhataSnapshot): Promise<void> {
    this.data = structuredClone(snapshot);
  }
}

// LAYER 3: INFRASTRUCTURE — Persists pending email for passwordless link completion across app restarts.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PendingEmailStore } from '../../domain/auth';

const PENDING_EMAIL_KEY = 'hishabe_khata_pending_email_v1';

export class AsyncPendingEmailStore implements PendingEmailStore {
  async get(): Promise<string | null> {
    return AsyncStorage.getItem(PENDING_EMAIL_KEY);
  }

  async set(email: string): Promise<void> {
    await AsyncStorage.setItem(PENDING_EMAIL_KEY, email);
  }

  async clear(): Promise<void> {
    await AsyncStorage.removeItem(PENDING_EMAIL_KEY);
  }
}

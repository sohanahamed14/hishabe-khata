// LAYER 3: INFRASTRUCTURE — Offline Demo Auth adapter persisted in AsyncStorage.
// Active when Firebase .env keys are not yet configured, so emulator testing works immediately.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AuthGateway, AuthUser, SendEmailLinkResult } from '../../domain/auth';

const DEMO_AUTH_KEY = 'hishabe_khata_demo_auth_v1';

interface StoredAccount {
  uid: string;
  password?: string;
}

interface DemoAuthState {
  accounts: Record<string, StoredAccount>;
  linkCodes: Record<string, string>;
  currentUser: AuthUser | null;
}

export class LocalDemoAuthGateway implements AuthGateway {
  readonly mode = 'local-demo' as const;
  private listeners = new Set<(user: AuthUser | null) => void>();
  private state: DemoAuthState | null = null;
  private loadPromise: Promise<DemoAuthState> | null = null;

  onAuthStateChanged(listener: (user: AuthUser | null) => void): () => void {
    this.listeners.add(listener);
    void this.ensureLoaded().then((state) => {
      if (this.listeners.has(listener)) {
        listener(state.currentUser);
      }
    });
    return () => {
      this.listeners.delete(listener);
    };
  }

  async signUpWithPassword(email: string, password: string): Promise<AuthUser> {
    const state = await this.ensureLoaded();
    if (state.accounts[email]) {
      throw new Error('An account with this email already exists.');
    }
    const uid = `demo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    state.accounts[email] = { uid, password };
    return this.setSession(state, { uid, email });
  }

  async signInWithPassword(email: string, password: string): Promise<AuthUser> {
    const state = await this.ensureLoaded();
    const account = state.accounts[email];
    if (!account || account.password !== password) {
      throw new Error('Incorrect email or password.');
    }
    return this.setSession(state, { uid: account.uid, email });
  }

  async sendPasswordReset(email: string): Promise<void> {
    const state = await this.ensureLoaded();
    if (!state.accounts[email]) {
      throw new Error('No account found for that email.');
    }
  }

  async sendEmailSignInLink(
    email: string,
    _continueUrl: string
  ): Promise<SendEmailLinkResult> {
    const state = await this.ensureLoaded();
    const code = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const entries = Object.entries(state.linkCodes);
    if (entries.length >= 25) {
      state.linkCodes = Object.fromEntries(entries.slice(-24));
    }
    state.linkCodes[code] = email;
    await this.persist(state);
    return {
      demoLink: `hishabekhata://auth/email-link?mode=signIn&oobCode=${code}`,
    };
  }

  isSignInEmailLink(url: string): boolean {
    return (
      url.startsWith('hishabekhata://auth/email-link') &&
      url.includes('mode=signIn') &&
      url.includes('oobCode=')
    );
  }

  async completeEmailSignInLink(email: string, linkUrl: string): Promise<AuthUser> {
    const state = await this.ensureLoaded();
    const match = linkUrl.match(/[?&]oobCode=([^&]+)/);
    const code = match?.[1] ? decodeURIComponent(match[1]) : '';
    const expectedEmail = state.linkCodes[code];
    if (!expectedEmail || expectedEmail !== email) {
      throw new Error('Invalid or expired sign-in link.');
    }
    delete state.linkCodes[code];

    const existing = state.accounts[email];
    const uid = existing?.uid ?? `demo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    if (!existing) {
      state.accounts[email] = { uid };
    }
    return this.setSession(state, { uid, email });
  }

  async signOut(): Promise<void> {
    const state = await this.ensureLoaded();
    state.currentUser = null;
    await this.persist(state);
    this.notify(null);
  }

  private async setSession(state: DemoAuthState, user: AuthUser): Promise<AuthUser> {
    state.currentUser = user;
    await this.persist(state);
    this.notify(user);
    return user;
  }

  private notify(user: AuthUser | null) {
    for (const listener of this.listeners) {
      listener(user);
    }
  }

  private async ensureLoaded(): Promise<DemoAuthState> {
    if (this.state) return this.state;
    if (this.loadPromise) return this.loadPromise;
    this.loadPromise = (async () => {
      const raw = await AsyncStorage.getItem(DEMO_AUTH_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Partial<DemoAuthState> | null;
          if (parsed && typeof parsed === 'object') {
            this.state = {
              accounts:
                parsed.accounts && typeof parsed.accounts === 'object' ? parsed.accounts : {},
              linkCodes:
                parsed.linkCodes && typeof parsed.linkCodes === 'object' ? parsed.linkCodes : {},
              currentUser:
                parsed.currentUser && typeof parsed.currentUser.uid === 'string'
                  ? parsed.currentUser
                  : null,
            };
            return this.state;
          }
        } catch {
          // Ignore corrupt demo state and reset cleanly.
        }
      }
      this.state = { accounts: {}, linkCodes: {}, currentUser: null };
      return this.state;
    })();
    try {
      return await this.loadPromise;
    } finally {
      this.loadPromise = null;
    }
  }

  private async persist(state: DemoAuthState): Promise<void> {
    await AsyncStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(state));
  }
}

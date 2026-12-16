// LAYER 3: INFRASTRUCTURE (ADAPTER) — Pure in-memory auth adapter for Node.js unit tests.

import type {
  AuthGateway,
  AuthUser,
  PendingEmailStore,
  SendEmailLinkResult,
} from '../../domain/auth';

export class InMemoryPendingEmailStore implements PendingEmailStore {
  private email: string | null = null;

  async get(): Promise<string | null> {
    return this.email;
  }

  async set(email: string): Promise<void> {
    this.email = email;
  }

  async clear(): Promise<void> {
    this.email = null;
  }
}

export class InMemoryAuthGateway implements AuthGateway {
  readonly mode = 'local-demo' as const;
  private accounts = new Map<string, { uid: string; password?: string }>();
  private linkCodes = new Map<string, string>();
  private currentUser: AuthUser | null = null;
  private listeners = new Set<(user: AuthUser | null) => void>();
  private seq = 1;

  onAuthStateChanged(listener: (user: AuthUser | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.currentUser);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async signUpWithPassword(email: string, password: string): Promise<AuthUser> {
    if (this.accounts.has(email)) {
      throw new Error('An account with this email already exists.');
    }
    const uid = `demo_${this.seq++}`;
    this.accounts.set(email, { uid, password });
    return this.setSession({ uid, email });
  }

  async signInWithPassword(email: string, password: string): Promise<AuthUser> {
    const account = this.accounts.get(email);
    if (!account || account.password !== password) {
      throw new Error('Incorrect email or password.');
    }
    return this.setSession({ uid: account.uid, email });
  }

  async sendPasswordReset(email: string): Promise<void> {
    if (!this.accounts.has(email)) {
      throw new Error('No account found for that email.');
    }
  }

  async sendEmailSignInLink(
    email: string,
    _continueUrl: string
  ): Promise<SendEmailLinkResult> {
    const code = `code_${this.seq++}_${Math.random().toString(36).slice(2, 8)}`;
    this.linkCodes.set(code, email);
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
    const match = linkUrl.match(/[?&]oobCode=([^&]+)/);
    const code = match?.[1] ? decodeURIComponent(match[1]) : '';
    const expectedEmail = this.linkCodes.get(code);
    if (!expectedEmail || expectedEmail !== email) {
      throw new Error('Invalid or expired sign-in link.');
    }
    this.linkCodes.delete(code);

    const existing = this.accounts.get(email);
    const uid = existing?.uid ?? `demo_${this.seq++}`;
    if (!existing) {
      this.accounts.set(email, { uid });
    }
    return this.setSession({ uid, email });
  }

  async signOut(): Promise<void> {
    this.setSession(null);
  }

  private setSession(user: AuthUser | null): AuthUser {
    this.currentUser = user;
    for (const listener of this.listeners) {
      listener(user);
    }
    return user as AuthUser;
  }
}

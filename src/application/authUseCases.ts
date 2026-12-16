// LAYER 2: APPLICATION — Authentication Use Cases.
// Depends ONLY on Domain ports (AuthGateway, PendingEmailStore). Zero Firebase/React imports.

import type {
  AuthGateway,
  AuthUser,
  PendingEmailStore,
  SendEmailLinkResult,
} from '../domain/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw: string): string {
  const email = raw.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    throw new Error('Enter a valid email address.');
  }
  return email;
}

export function createAuthUseCases(
  gateway: AuthGateway,
  pendingEmailStore: PendingEmailStore
) {
  return {
    mode: gateway.mode,

    subscribe(listener: (user: AuthUser | null) => void): () => void {
      return gateway.onAuthStateChanged(listener);
    },

    async signIn(email: string, password: string): Promise<AuthUser> {
      const cleanEmail = normalizeEmail(email);
      if (!password) {
        throw new Error('Password is required.');
      }
      return gateway.signInWithPassword(cleanEmail, password);
    },

    async signUp(
      email: string,
      password: string,
      confirmPassword: string
    ): Promise<AuthUser> {
      const cleanEmail = normalizeEmail(email);
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }
      if (password !== confirmPassword) {
        throw new Error('Passwords do not match.');
      }
      return gateway.signUpWithPassword(cleanEmail, password);
    },

    async resetPassword(email: string): Promise<void> {
      const cleanEmail = normalizeEmail(email);
      return gateway.sendPasswordReset(cleanEmail);
    },

    async sendEmailLink(
      email: string,
      continueUrl: string
    ): Promise<SendEmailLinkResult> {
      const cleanEmail = normalizeEmail(email);
      const result = await gateway.sendEmailSignInLink(cleanEmail, continueUrl);
      await pendingEmailStore.set(cleanEmail);
      return result;
    },

    isEmailSignInLink(url: string): boolean {
      return gateway.isSignInEmailLink(url);
    },

    async completeEmailLink(
      linkUrl: string,
      emailOverride?: string
    ): Promise<AuthUser> {
      const cleanLink = linkUrl.trim();
      if (!cleanLink || !gateway.isSignInEmailLink(cleanLink)) {
        throw new Error('Paste a valid sign-in link.');
      }

      const rawEmail = emailOverride?.trim()
        ? emailOverride
        : await pendingEmailStore.get();
      if (!rawEmail) {
        throw new Error(
          'Enter the email address you used to request the sign-in link.'
        );
      }
      const cleanEmail = normalizeEmail(rawEmail);

      const user = await gateway.completeEmailSignInLink(cleanEmail, cleanLink);
      await pendingEmailStore.clear();
      return user;
    },

    async getPendingEmail(): Promise<string | null> {
      return pendingEmailStore.get();
    },

    async signOut(): Promise<void> {
      await gateway.signOut();
      await pendingEmailStore.clear();
    },
  };
}

export type AuthUseCases = ReturnType<typeof createAuthUseCases>;

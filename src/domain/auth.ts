// LAYER 1: DOMAIN (PORT) — Authentication contract & entities.
// Rule: ZERO imports from React, Expo, AsyncStorage, or Firebase.

export type AuthMode = 'firebase' | 'local-demo';

export interface AuthUser {
  uid: string;
  email: string | null;
}

export interface SendEmailLinkResult {
  demoLink?: string;
}

export interface PendingEmailStore {
  get(): Promise<string | null>;
  set(email: string): Promise<void>;
  clear(): Promise<void>;
}

export interface AuthGateway {
  readonly mode: AuthMode;
  onAuthStateChanged(listener: (user: AuthUser | null) => void): () => void;
  signInWithPassword(email: string, password: string): Promise<AuthUser>;
  signUpWithPassword(email: string, password: string): Promise<AuthUser>;
  sendPasswordReset(email: string): Promise<void>;
  sendEmailSignInLink(email: string, continueUrl: string): Promise<SendEmailLinkResult>;
  isSignInEmailLink(url: string): boolean;
  completeEmailSignInLink(email: string, linkUrl: string): Promise<AuthUser>;
  signOut(): Promise<void>;
}

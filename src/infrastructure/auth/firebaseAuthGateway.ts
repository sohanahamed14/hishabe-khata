// LAYER 3: INFRASTRUCTURE (ADAPTER) — Firebase Authentication implementation of AuthGateway.

import {
  createUserWithEmailAndPassword,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signOut,
  type User,
} from 'firebase/auth';
import type { AuthGateway, AuthUser, SendEmailLinkResult } from '../../domain/auth';
import { getFirebaseAuth } from './firebaseConfig';

function mapUser(user: User | null): AuthUser | null {
  return user ? { uid: user.uid, email: user.email } : null;
}

function mapFirebaseError(err: unknown): Error {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Incorrect email or password.');
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists.');
    case 'auth/weak-password':
      return new Error('Password must be at least 6 characters.');
    case 'auth/invalid-email':
      return new Error('Enter a valid email address.');
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return new Error('Sign-in link is invalid or expired.');
    case 'auth/operation-not-allowed':
      return new Error('Enable Email/Password & Email link in Firebase Console first.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please wait a few minutes and try again.');
    case 'auth/user-disabled':
      return new Error('This account has been disabled.');
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
      return new Error('Email sign-in link domain is not authorized in Firebase Console.');
    case 'auth/network-request-failed':
      return new Error('Network error. Check your internet connection.');
    default:
      return err instanceof Error ? err : new Error('Authentication failed.');
  }
}

export class FirebaseAuthGateway implements AuthGateway {
  readonly mode = 'firebase' as const;

  onAuthStateChanged(listener: (user: AuthUser | null) => void): () => void {
    const auth = getFirebaseAuth();
    return onAuthStateChanged(auth, (user) => listener(mapUser(user)));
  }

  async signInWithPassword(email: string, password: string): Promise<AuthUser> {
    try {
      const cred = await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
      return { uid: cred.user.uid, email: cred.user.email };
    } catch (err) {
      throw mapFirebaseError(err);
    }
  }

  async signUpWithPassword(email: string, password: string): Promise<AuthUser> {
    try {
      const cred = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
      return { uid: cred.user.uid, email: cred.user.email };
    } catch (err) {
      throw mapFirebaseError(err);
    }
  }

  async sendPasswordReset(email: string): Promise<void> {
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email);
    } catch (err) {
      throw mapFirebaseError(err);
    }
  }

  async sendEmailSignInLink(
    email: string,
    continueUrl: string
  ): Promise<SendEmailLinkResult> {
    try {
      await sendSignInLinkToEmail(getFirebaseAuth(), email, {
        url: continueUrl,
        handleCodeInApp: true,
        android: {
          packageName: 'com.sohan.hishabekhata',
          installApp: true,
        },
      });
      return {};
    } catch (err) {
      throw mapFirebaseError(err);
    }
  }

  isSignInEmailLink(url: string): boolean {
    return isSignInWithEmailLink(getFirebaseAuth(), url);
  }

  async completeEmailSignInLink(email: string, linkUrl: string): Promise<AuthUser> {
    try {
      const cred = await signInWithEmailLink(getFirebaseAuth(), email, linkUrl);
      return { uid: cred.user.uid, email: cred.user.email };
    } catch (err) {
      throw mapFirebaseError(err);
    }
  }

  async signOut(): Promise<void> {
    try {
      await signOut(getFirebaseAuth());
    } catch (err) {
      throw mapFirebaseError(err);
    }
  }
}

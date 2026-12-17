// LAYER 4: PRESENTATION (STATE ADAPTER) — Connects Auth UI & Deep Links to AuthUseCases.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import type { AuthUseCases } from '../../application/authUseCases';
import type { AuthUser } from '../../domain/auth';
import { getDefaultEmailLinkUrl } from '../../infrastructure/auth/firebaseConfig';

export function useAuth(authUseCases: AuthUseCases) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState('');
  const [demoLink, setDemoLink] = useState<string | null>(null);
  const userRef = useRef<AuthUser | null>(null);
  userRef.current = user;

  const completeEmailLink = useCallback(
    async (linkUrl: string, emailOverride?: string) => {
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        await authUseCases.completeEmailLink(linkUrl, emailOverride);
        setPendingEmail('');
        setDemoLink(null);
        setNotice('Signed in with email link.');
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Email link sign-in failed.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [authUseCases]
  );

  useEffect(() => {
    let unsubscribe = () => {};
    try {
      unsubscribe = authUseCases.subscribe((nextUser) => {
        setUser(nextUser);
        setLoading(false);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Authentication initialization failed.');
      setLoading(false);
    }
    authUseCases
      .getPendingEmail()
      .then((email) => {
        if (email) setPendingEmail(email);
      })
      .catch(() => {});
    return unsubscribe;
  }, [authUseCases]);

  useEffect(() => {
    const handleIncomingUrl = (url: string | null | undefined) => {
      if (url && !userRef.current && authUseCases.isEmailSignInLink(url)) {
        void completeEmailLink(url);
      }
    };

    Linking.getInitialURL()
      .then(handleIncomingUrl)
      .catch(() => {});

    const sub = Linking.addEventListener('url', ({ url }) => handleIncomingUrl(url));
    return () => sub.remove();
  }, [authUseCases, completeEmailLink]);

  const run = useCallback(async (action: () => Promise<void>, successMessage?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      if (successMessage) setNotice(successMessage);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Authentication failed.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return {
    mode: authUseCases.mode,
    user,
    loading,
    busy,
    error,
    notice,
    pendingEmail,
    demoLink,
    clearError: () => setError(null),
    clearNotice: () => setNotice(null),
    signIn: (email: string, password: string) =>
      run(async () => {
        await authUseCases.signIn(email, password);
      }),
    signUp: (email: string, password: string, confirm: string) =>
      run(async () => {
        await authUseCases.signUp(email, password, confirm);
      }, 'Account created.'),
    resetPassword: (email: string) =>
      run(
        () => authUseCases.resetPassword(email),
        authUseCases.mode === 'firebase'
          ? 'Password reset email sent. Check your inbox.'
          : 'Demo mode: account verified (live Firebase sends a reset email).'
      ),
    sendEmailLink: (email: string) =>
      run(async () => {
        const res = await authUseCases.sendEmailLink(email, getDefaultEmailLinkUrl());
        setPendingEmail(email.trim().toLowerCase());
        setDemoLink(res.demoLink ?? null);
      }, authUseCases.mode === 'firebase' ? 'Sign-in link sent. Check your email inbox.' : 'Demo sign-in link ready below.'),
    completeEmailLink,
    signOut: () =>
      run(async () => {
        await authUseCases.signOut();
        setPendingEmail('');
        setDemoLink(null);
      }),
  };
}

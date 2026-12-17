// LAYER 3: INFRASTRUCTURE — Firebase App & Auth initialization (Expo Go compatible for Android/iOS/Web).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import type { Auth, Persistence } from 'firebase/auth';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim() ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim() ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim() ?? '',
};

type RnAuthExports = typeof FirebaseAuth & {
  getReactNativePersistence?: (storage: typeof AsyncStorage) => Persistence;
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

export function getDefaultEmailLinkUrl(): string {
  const custom = process.env.EXPO_PUBLIC_FIREBASE_EMAIL_LINK_URL?.trim();
  if (custom) return custom;
  if (firebaseConfig.authDomain) {
    return `https://${firebaseConfig.authDomain}/__/auth/action`;
  }
  return 'hishabekhata://auth/email-link';
}

let cachedAuth: Auth | null = null;

export function getFirebaseAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  if (Platform.OS === 'web') {
    cachedAuth = FirebaseAuth.getAuth(app);
    return cachedAuth;
  }

  const rnAuth = FirebaseAuth as RnAuthExports;
  if (typeof rnAuth.getReactNativePersistence === 'function') {
    try {
      cachedAuth = FirebaseAuth.initializeAuth(app, {
        persistence: rnAuth.getReactNativePersistence(AsyncStorage),
      });
      return cachedAuth;
    } catch {
      cachedAuth = FirebaseAuth.getAuth(app);
      return cachedAuth;
    }
  }

  cachedAuth = FirebaseAuth.getAuth(app);
  return cachedAuth;
}

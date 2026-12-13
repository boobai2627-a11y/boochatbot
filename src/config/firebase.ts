import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { ENV_CONFIG } from './env';

const fb = ENV_CONFIG.firebase;

export function getMissingFirebaseEnvKeys(): string[] {
  const missing: string[] = [];
  if (!fb.apiKey) missing.push('VITE_FIREBASE_API_KEY');
  if (!fb.authDomain) missing.push('VITE_FIREBASE_AUTH_DOMAIN');
  if (!fb.projectId) missing.push('VITE_FIREBASE_PROJECT_ID');
  if (!fb.appId) missing.push('VITE_FIREBASE_APP_ID');
  return missing;
}

export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseEnvKeys().length === 0;
}

export function getFirebaseConfigError(): string | null {
  const missing = getMissingFirebaseEnvKeys();
  if (missing.length === 0) return null;
  return `Missing required Firebase environment variable(s) in .env.local: ${missing.join(', ')}`;
}

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let firestoreDb: Firestore | null = null;
let analyticsPromise: Promise<Analytics | null> | null = null;

if (isFirebaseConfigured()) {
  firebaseApp =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          apiKey: fb.apiKey,
          authDomain: fb.authDomain,
          projectId: fb.projectId,
          storageBucket: fb.storageBucket || undefined,
          messagingSenderId: fb.messagingSenderId || undefined,
          appId: fb.appId,
          measurementId: fb.measurementId || undefined,
        });

  firebaseAuth = getAuth(firebaseApp);
  firestoreDb = getFirestore(firebaseApp);

  if (typeof window !== 'undefined' && fb.measurementId) {
    analyticsPromise = isSupported()
      .then((supported) =>
        supported && firebaseApp ? getAnalytics(firebaseApp) : null,
      )
      .catch(() => null);
  }
}

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export { analyticsPromise, firebaseApp, firebaseAuth, firestoreDb };

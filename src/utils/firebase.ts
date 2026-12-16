import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GithubAuthProvider,
  OAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AuthActionResult } from '../components/AuthRequiredModal';
import {
  AUTH_COMING_SOON_MESSAGE,
  deriveAuthAvailabilityState,
  mapFirebaseAuthErrorToSpanish,
  validateDisplayNameDraft,
  type FirebaseProviderAvailability,
} from './authValidation';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

void setPersistence(auth, browserLocalPersistence).catch(() => {});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let cachedAvailability: {
  timestampMs: number;
  value: FirebaseProviderAvailability;
} | null = null;
const CLIENT_AVAILABILITY_TTL_MS = 45_000;

export async function checkFirebaseAuthAvailability(
  forceRefresh = false,
): Promise<FirebaseProviderAvailability> {
  const now = Date.now();
  if (
    !forceRefresh &&
    cachedAvailability &&
    now - cachedAvailability.timestampMs < CLIENT_AVAILABILITY_TTL_MS
  ) {
    return cachedAvailability.value;
  }

  const hostname =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'localhost';

  try {
    let rawProbe: {
      checkedAt?: string;
      authorizedDomains?: string[];
      emailEnabled?: boolean;
      microsoftEnabled?: boolean;
      githubEnabled?: boolean;
    } | null = null;

    if (typeof window !== 'undefined' && window.shieldGuardElectron?.getAuthStatus) {
      rawProbe = await window.shieldGuardElectron.getAuthStatus();
    } else if (typeof fetch !== 'undefined') {
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch('/api/auth-status', { signal: controller.signal });
        if (res.ok) {
          rawProbe = (await res.json()) as typeof rawProbe;
        }
      } finally {
        clearTimeout(tid);
      }
    }

    if (rawProbe) {
      const derived = deriveAuthAvailabilityState({
        checkedAt: rawProbe.checkedAt || new Date(now).toISOString(),
        hostname,
        authorizedDomains: Array.isArray(rawProbe.authorizedDomains)
          ? rawProbe.authorizedDomains
          : [],
        emailEnabled: Boolean(rawProbe.emailEnabled),
        microsoftEnabled: Boolean(rawProbe.microsoftEnabled),
        githubEnabled: Boolean(rawProbe.githubEnabled),
      });
      cachedAvailability = { timestampMs: now, value: derived };
      return derived;
    }
  } catch {
    // Fallback to safe pending state if probe fails
  }

  const fallback = deriveAuthAvailabilityState({
    checkedAt: new Date(now).toISOString(),
    hostname,
    authorizedDomains: [],
    emailEnabled: false,
    microsoftEnabled: false,
    githubEnabled: false,
  });
  cachedAvailability = { timestampMs: now, value: fallback };
  return fallback;
}

export function isFirebaseUserVerifiedForAccess(user: User | null): boolean {
  if (!user) return false;
  if (user.emailVerified) return true;
  // External OAuth providers (Microsoft, GitHub) represent provider-authenticated accounts
  return user.providerData.some((p) => p.providerId !== 'password');
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  providerId: string;
  role: 'user';
}

export async function syncUserProfileDocument(user: User): Promise<void> {
  if (!user.uid || !isFirebaseUserVerifiedForAccess(user)) return;
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const email = (user.email || `${user.uid}@users.shieldguard.local`).slice(0, 254);
  const displayName = (user.displayName || email.split('@')[0] || 'Usuario').slice(0, 120);
  const providerId = (user.providerData[0]?.providerId || 'password').slice(0, 64);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email,
        displayName,
        providerId,
        role: 'user',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email,
        displayName,
        providerId,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function fetchUserProfileDocument(user: User): Promise<UserProfileRecord | null> {
  if (!user.uid || !isFirebaseUserVerifiedForAccess(user)) return null;
  const userPath = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) {
      await syncUserProfileDocument(user);
      const createdSnap = await getDoc(doc(db, 'users', user.uid));
      return createdSnap.exists() ? (createdSnap.data() as UserProfileRecord) : null;
    }
    return snap.data() as UserProfileRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function updateUserProfileDisplayName(
  user: User,
  rawDisplayName: string,
): Promise<{ ok: boolean; displayName?: string; message?: string }> {
  if (!user.uid || !isFirebaseUserVerifiedForAccess(user)) {
    return {
      ok: false,
      message: 'Inicia sesión con una cuenta verificada para personalizar tu perfil.',
    };
  }
  const validation = validateDisplayNameDraft(rawDisplayName);
  if (!validation.valid) {
    return { ok: false, message: validation.error };
  }

  const userPath = `users/${user.uid}`;
  const email = (user.email || `${user.uid}@users.shieldguard.local`).slice(0, 254);
  const providerId = (user.providerData[0]?.providerId || 'password').slice(0, 64);

  try {
    await updateProfile(user, { displayName: validation.value }).catch(() => {});
    const ref = doc(db, 'users', user.uid);
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email,
        displayName: validation.value,
        providerId,
        role: 'user',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email,
        displayName: validation.value,
        providerId,
        updatedAt: serverTimestamp(),
      });
    }
    return { ok: true, displayName: validation.value };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export function subscribeToFirebaseAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function completeFirebaseRedirectIfPresent(): Promise<void> {
  try {
    const result = await getRedirectResult(auth);
    if (result?.user) {
      await syncUserProfileDocument(result.user).catch(() => {});
    }
  } catch {
    // Redirect errors surface on explicit user interaction
  }
}

function formatFirebaseAuthError(err: unknown, providerLabel?: string): string {
  const code =
    typeof (err as { code?: unknown })?.code === 'string'
      ? (err as { code: string }).code
      : '';
  const msg = err instanceof Error ? err.message : String(err);
  return mapFirebaseAuthErrorToSpanish(`${code} ${msg}`, providerLabel);
}

export async function signInWithFirebaseEmail(
  email: string,
  password: string,
): Promise<AuthActionResult> {
  const availability = await checkFirebaseAuthAvailability();
  if (!availability.providers.email) {
    return {
      ok: false,
      message: availability.reason || AUTH_COMING_SOON_MESSAGE,
    };
  }
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (!cred.user.emailVerified) {
      return {
        ok: false,
        requiresEmailVerification: true,
        message:
          'Tu correo electrónico aún no ha sido verificado. Revisa tu bandeja o reenvía el enlace de verificación.',
      };
    }
    await syncUserProfileDocument(cred.user).catch(() => {});
    return { ok: true };
  } catch (err) {
    return { ok: false, message: formatFirebaseAuthError(err) };
  }
}

export async function signUpWithFirebaseEmail(
  email: string,
  password: string,
): Promise<AuthActionResult> {
  const availability = await checkFirebaseAuthAvailability();
  if (!availability.providers.email) {
    return {
      ok: false,
      message: availability.reason || AUTH_COMING_SOON_MESSAGE,
    };
  }
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await sendEmailVerification(cred.user);
    return {
      ok: false,
      requiresEmailVerification: true,
      message:
        'Cuenta creada correctamente. Te enviamos un correo de verificación; confírmalo para desbloquear las funciones de IA.',
    };
  } catch (err) {
    return { ok: false, message: formatFirebaseAuthError(err) };
  }
}

export async function sendFirebasePasswordReset(email: string): Promise<AuthActionResult> {
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return {
      ok: true,
      message:
        'Enlace de recuperación enviado. Revisa tu correo electrónico (y la carpeta de spam).',
    };
  } catch (err) {
    return { ok: false, message: formatFirebaseAuthError(err) };
  }
}

export async function resendFirebaseVerificationEmail(): Promise<AuthActionResult> {
  const current = auth.currentUser;
  if (!current) {
    return {
      ok: false,
      message: 'Inicia sesión primero con tu correo y contraseña para reenviar la verificación.',
    };
  }
  try {
    await sendEmailVerification(current);
    return {
      ok: true,
      message: 'Correo de verificación reenviado correctamente. Revisa tu bandeja de entrada.',
    };
  } catch (err) {
    return { ok: false, message: formatFirebaseAuthError(err) };
  }
}

export function createMicrosoftAuthProvider(): OAuthProvider {
  const provider = new OAuthProvider('microsoft.com');
  // Strictly minimal identity scopes (never request mail, files, or contacts)
  provider.addScope('openid');
  provider.addScope('profile');
  provider.addScope('email');
  // 'common' supports both personal Microsoft (Outlook/Hotmail/Live) and work/school Entra accounts
  provider.setCustomParameters({
    prompt: 'select_account',
    tenant: 'common',
  });
  return provider;
}

export async function signInWithFirebaseMicrosoft(): Promise<AuthActionResult> {
  const availability = await checkFirebaseAuthAvailability();
  if (!availability.providers.microsoft) {
    return {
      ok: false,
      message: availability.reason || AUTH_COMING_SOON_MESSAGE,
    };
  }
  try {
    const provider = createMicrosoftAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    await syncUserProfileDocument(cred.user).catch(() => {});
    return { ok: true };
  } catch (err) {
    return { ok: false, message: formatFirebaseAuthError(err, 'Microsoft') };
  }
}

export async function signInWithFirebaseGithub(): Promise<AuthActionResult> {
  const availability = await checkFirebaseAuthAvailability();
  if (!availability.providers.github) {
    return {
      ok: false,
      message: availability.reason || AUTH_COMING_SOON_MESSAGE,
    };
  }
  try {
    const provider = new GithubAuthProvider();
    provider.addScope('user:email');
    const cred = await signInWithPopup(auth, provider);
    await syncUserProfileDocument(cred.user).catch(() => {});
    return { ok: true };
  } catch (err) {
    return { ok: false, message: formatFirebaseAuthError(err, 'GitHub') };
  }
}

export async function signOutFromFirebase(): Promise<void> {
  await signOut(auth);
}

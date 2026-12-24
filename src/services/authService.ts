import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import type { AuthUser } from '../types';
import { auth, isFirebaseConfigured } from './firebase';

const LOCAL_OWNER_KEY = 'vec_local_owner_credentials';
const LOCAL_SESSION_KEY = 'vec_local_session';

interface LocalCredentials {
  email: string;
  passwordHash: string;
  salt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}`);
  if (window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(digest));
  }
  // Fallback non-empty deterministic hash only when SubtleCrypto unavailable (insecure HTTP)
  let h = 2166136261;
  const text = `${salt}:${password}`;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function randomSalt(): string {
  if (window.crypto?.getRandomValues) {
    const buf = new Uint8Array(16);
    window.crypto.getRandomValues(buf);
    return bytesToHex(buf);
  }
  return String(Date.now()) + Math.random().toString(16).slice(2);
}

export function hasLocalOwnerSetup(): boolean {
  try {
    return Boolean(localStorage.getItem(LOCAL_OWNER_KEY));
  } catch {
    return false;
  }
}

export function getLocalOwnerEmailHint(): string {
  try {
    const raw = localStorage.getItem(LOCAL_OWNER_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as LocalCredentials;
    return parsed.email || '';
  } catch {
    return '';
  }
}

export async function setupLocalOwner(email: string, password: string): Promise<AuthUser> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const salt = randomSalt();
  const passwordHash = await hashPassword(password, salt);
  const creds: LocalCredentials = { email: normalizedEmail, passwordHash, salt };
  localStorage.setItem(LOCAL_OWNER_KEY, JSON.stringify(creds));

  const user: AuthUser = {
    uid: 'local-owner',
    email: normalizedEmail,
    displayName: 'Owner',
    isLocalMode: true,
  };
  localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
  return user;
}

export async function signInOwner(email: string, password: string): Promise<AuthUser> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    throw new Error('Please enter both email and password.');
  }

  if (isFirebaseConfigured && auth) {
    try {
      const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      return {
        uid: cred.user.uid,
        email: cred.user.email || normalizedEmail,
        displayName: cred.user.displayName || 'Owner',
        isLocalMode: false,
      };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        throw new Error('Invalid email or password. Only the authorised owner can sign in.');
      }
      if (code === 'auth/too-many-requests') {
        throw new Error('Too many attempts. Please wait a moment and try again.');
      }
      if (code === 'auth/network-request-failed') {
        throw new Error('Network error. Please check your mobile data or Wi-Fi connection.');
      }
      throw new Error('Unable to sign in right now. Please try again.');
    }
  }

  // Local device mode (when Firebase env vars are not configured yet)
  const raw = localStorage.getItem(LOCAL_OWNER_KEY);
  if (!raw) {
    throw new Error('No local owner account set up on this device yet.');
  }
  const creds = JSON.parse(raw) as LocalCredentials;
  const candidateHash = await hashPassword(password, creds.salt);
  if (creds.email !== normalizedEmail || creds.passwordHash !== candidateHash) {
    throw new Error('Incorrect email or password.');
  }
  const user: AuthUser = {
    uid: 'local-owner',
    email: creds.email,
    displayName: 'Owner',
    isLocalMode: true,
  };
  localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
  return user;
}

export async function signOutOwner(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await firebaseSignOut(auth);
  }
  try {
    localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function subscribeAuthState(callback: (user: AuthUser | null) => void): () => void {
  if (isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        callback({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || 'Owner',
          isLocalMode: false,
        });
      } else {
        callback(null);
      }
    });
  }

  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (raw) {
      callback(JSON.parse(raw) as AuthUser);
    } else {
      callback(null);
    }
  } catch {
    callback(null);
  }
  return () => undefined;
}

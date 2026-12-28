import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { AuthSessionUser } from '../types';
import { auth } from './firebase';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const createGoogleProvider = (includeDriveScope: boolean) => {
  const provider = new GoogleAuthProvider();
  if (includeDriveScope) {
    for (const scope of SCOPES) {
      provider.addScope(scope);
    }
  }
  // Prompt account picker so users can switch accounts easily
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
};

let isSigningIn = false;
// Access token is cached strictly in memory (never in localStorage/sessionStorage).
let cachedAccessToken: string | null = null;

const LOCAL_SESSION_KEY = 'rastreapisos_local_test_session';
const LOCAL_ACCOUNTS_KEY = 'rastreapisos_accounts_v1';

interface StoredLocalAccount {
  uid: string;
  email: string;
  displayName: string;
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePasswordHash(
  password: string,
  saltHex: string
): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

function makeLocalUid(email: string): string {
  const clean = email.trim().toLowerCase().replace(/[^a-z0-9@._-]/g, '');
  return `local:${clean}`;
}

function readLocalAccounts(): Record<string, StoredLocalAccount> {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StoredLocalAccount>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalAccounts(
  accounts: Record<string, StoredLocalAccount>
): void {
  localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
}

function saveLocalSession(session: AuthSessionUser): void {
  try {
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalSession(): AuthSessionUser | null {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSessionUser>;
    if (!parsed.uid || !parsed.email) return null;
    return {
      uid: parsed.uid,
      email: parsed.email,
      displayName: parsed.displayName || parsed.email.split('@')[0] || 'Usuario',
      photoURL: null,
      provider: 'local',
    };
  } catch {
    return null;
  }
}

export function clearLocalSession(): void {
  try {
    localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

function isProviderDisabledError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  return (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/configuration-not-found' ||
    code === 'auth/admin-restricted-operation'
  );
}

function mapFirebaseUser(user: User): AuthSessionUser {
  const isGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  return {
    uid: user.uid,
    email: user.email ?? '',
    displayName: user.displayName ?? user.email?.split('@')[0] ?? 'Usuario',
    photoURL: user.photoURL,
    provider: isGoogle ? 'google' : 'firebase-email',
  };
}

export const initAuth = (
  onAuthSuccess: (user: AuthSessionUser, token: string | null) => void,
  onAuthFailure: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      const isGoogle = user.providerData.some(
        (p) => p.providerId === 'google.com'
      );
      if (isGoogle) {
        if (cachedAccessToken) {
          onAuthSuccess(mapFirebaseUser(user), cachedAccessToken);
        } else if (!isSigningIn) {
          onAuthSuccess(mapFirebaseUser(user), null);
        }
      } else {
        onAuthSuccess(mapFirebaseUser(user), null);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure();
    }
  });
};

export const resetGoogleSignInState = () => {
  isSigningIn = false;
};

export const googleSignIn = async (options?: {
  includeDriveScope?: boolean;
}): Promise<{
  user: AuthSessionUser;
  accessToken: string | null;
}> => {
  try {
    isSigningIn = true;
    const provider = createGoogleProvider(Boolean(options?.includeDriveScope));
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential?.accessToken ?? null;
    if (token) {
      cachedAccessToken = token;
    }
    clearLocalSession();
    return {
      user: mapFirebaseUser(result.user),
      accessToken: token,
    };
  } finally {
    isSigningIn = false;
  }
};

export const reconnectGoogleDrive = async (): Promise<string> => {
  const { accessToken } = await googleSignIn({ includeDriveScope: true });
  if (!accessToken) {
    throw new Error(
      'No se otorgó permiso de Google Drive. Marca la casilla de Drive cuando Google lo pida.'
    );
  }
  return accessToken;
};

async function registerLocalAccount(
  displayName: string,
  email: string,
  password: string
): Promise<AuthSessionUser> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Introduce una dirección de correo electrónico válida.');
  }
  if (password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.');
  }
  const accounts = readLocalAccounts();
  if (accounts[normalizedEmail]) {
    throw new Error('Ese correo ya está registrado. Prueba a iniciar sesión.');
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bytesToHex(salt);
  const hashHex = await derivePasswordHash(password, saltHex);
  const uid = makeLocalUid(normalizedEmail);
  const cleanName = displayName.trim() || normalizedEmail.split('@')[0] || 'Usuario';

  accounts[normalizedEmail] = {
    uid,
    email: normalizedEmail,
    displayName: cleanName,
    saltHex,
    hashHex,
    createdAt: new Date().toISOString(),
  };
  writeLocalAccounts(accounts);

  const session: AuthSessionUser = {
    uid,
    email: normalizedEmail,
    displayName: cleanName,
    photoURL: null,
    provider: 'local',
  };
  saveLocalSession(session);
  return session;
}

async function signInLocalAccount(
  email: string,
  password: string
): Promise<AuthSessionUser> {
  const normalizedEmail = email.trim().toLowerCase();
  const accounts = readLocalAccounts();
  const account = accounts[normalizedEmail];
  if (!account) {
    throw new Error(
      'No existe una cuenta registrada con ese correo. Pulsa "Crear cuenta" para registrarte.'
    );
  }
  const computed = await derivePasswordHash(password, account.saltHex);
  if (!constantTimeEqual(computed, account.hashHex)) {
    throw new Error('El correo o la contraseña no coinciden.');
  }

  const session: AuthSessionUser = {
    uid: account.uid,
    email: account.email,
    displayName: account.displayName,
    photoURL: null,
    provider: 'local',
  };
  saveLocalSession(session);
  return session;
}

export const emailSignIn = async (
  email: string,
  password: string
): Promise<AuthSessionUser> => {
  const normalizedEmail = email.trim().toLowerCase();
  // If account was created in local manual registry, verify directly there.
  const localAccounts = readLocalAccounts();
  if (localAccounts[normalizedEmail]) {
    return signInLocalAccount(normalizedEmail, password);
  }

  try {
    const result = await signInWithEmailAndPassword(
      auth,
      normalizedEmail,
      password
    );
    clearLocalSession();
    return mapFirebaseUser(result.user);
  } catch (err) {
    if (isProviderDisabledError(err)) {
      return signInLocalAccount(normalizedEmail, password);
    }
    throw err;
  }
};

export const emailSignUp = async (
  displayName: string,
  email: string,
  password: string
): Promise<AuthSessionUser> => {
  const normalizedEmail = email.trim().toLowerCase();
  const localAccounts = readLocalAccounts();
  if (localAccounts[normalizedEmail]) {
    throw new Error('Ese correo ya está registrado. Prueba a iniciar sesión.');
  }

  try {
    const result = await createUserWithEmailAndPassword(
      auth,
      normalizedEmail,
      password
    );
    if (displayName.trim()) {
      await updateProfile(result.user, { displayName: displayName.trim() });
    }
    clearLocalSession();
    return mapFirebaseUser(result.user);
  } catch (err) {
    if (isProviderDisabledError(err)) {
      return registerLocalAccount(displayName, normalizedEmail, password);
    }
    throw err;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logout = async () => {
  try {
    await auth.signOut();
  } catch {
    // ignore signOut errors if only local session was active
  }
  cachedAccessToken = null;
  clearLocalSession();
};

export function translateAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return `Has cerrado la ventana de Google antes de terminar. Si Google mostró «Error 403: access_denied», añade tu correo en Usuarios de prueba o publica la app en Google Cloud (proyecto ${firebaseConfig.projectId}). Mientras tanto puedes entrar con correo y contraseña.`;
    case 'auth/cancelled-popup-request':
      return 'Ya había una ventana de Google abriéndose. Vuelve a pulsar el botón.';
    case 'auth/popup-blocked':
      return 'El navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes en la barra de direcciones e inténtalo de nuevo.';
    case 'auth/unauthorized-domain': {
      const host =
        typeof window !== 'undefined' ? window.location.hostname : '';
      return host
        ? `El dominio "${host}" aún no está autorizado en Firebase Authentication (proyecto ${firebaseConfig.projectId}). Añádelo en Authentication → Settings → Authorized domains.`
        : 'Este dominio aún no está autorizado en Firebase Authentication para abrir Google.';
    }
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return `El inicio de sesión con Google no está habilitado en Firebase Authentication (proyecto ${firebaseConfig.projectId}).`;
    case 'auth/admin-restricted-operation':
      return 'Esta operación está restringida en la configuración de Firebase Authentication.';
    case 'auth/account-exists-with-different-credential':
      return 'Ese correo ya existe con otro método de acceso. Entra con correo y contraseña.';
    case 'auth/user-disabled':
      return 'Esta cuenta ha sido deshabilitada en Firebase Authentication.';
    case 'auth/web-storage-unsupported':
    case 'auth/internal-error':
      return 'El navegador (por ejemplo en modo Incógnito o bloqueando cookies de terceros) impidió completar el acceso con Google. Prueba abriendo la app en una pestaña nueva o en ventana normal.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Este navegador no permite abrir la ventana de Google aquí. Prueba abriendo la app en una pestaña nueva.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'El correo o la contraseña no coinciden. Revisa tus datos o pulsa "Crear cuenta".';
    case 'auth/email-already-in-use':
      return 'Ese correo ya está registrado. Prueba a iniciar sesión.';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'Introduce una dirección de correo electrónico válida.';
    case 'auth/network-request-failed':
      return 'Sin conexión. Comprueba tu internet e inténtalo de nuevo.';
    default: {
      const base =
        error instanceof Error && error.message
          ? error.message
          : 'No se pudo completar el acceso. Inténtalo de nuevo.';
      return code && !base.includes(code) ? `${base} (${code})` : base;
    }
  }
}

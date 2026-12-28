import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  APP_VERSION,
  AuthSessionUser,
  BillingInvoice,
  FilterState,
  SupportMessage,
  UserAccountData,
  UserPlan,
  UserProfile,
  UserRole,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { DEFAULT_FILTERS, saveUserAccountData } from './storage';

const ADMIN_EMAILS = new Set([
  'telealquiler@gmail.com',
  'asociacioninmobiliaria2012@gmail.com',
]);

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
const VALID_ROLES = new Set<UserRole>([
  'central',
  'distribuidor',
  'house-hunter',
  'afiliado',
  'cliente',
]);
const VALID_PLANS = new Set<UserPlan>(['freemium', 'premium']);

function clip(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (cleaned && VALID_ID_RE.test(cleaned)) return cleaned;
  return `${fallbackPrefix}-${Date.now()}`;
}

function sanitizeStringList(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.length > 0 && item.length <= 200) {
      out.push(item);
      if (out.length >= maxLen) break;
    }
  }
  return out;
}

function sanitizeStringMap(
  raw: unknown,
  maxEntries: number,
  maxValueLen: number
): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string> = {};
  let count = 0;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= maxEntries) break;
    if (typeof val === 'string' && key.length > 0 && key.length <= 128) {
      out[key] = val.slice(0, maxValueLen);
      count += 1;
    }
  }
  return out;
}

function sanitizeFilters(raw: FilterState | undefined): FilterState {
  const f = raw || DEFAULT_FILTERS;
  const type =
    f.type === 'Habitación' ||
    f.type === 'Piso' ||
    f.type === 'Estudio' ||
    f.type === 'Ático'
      ? f.type
      : '';
  const ownerRepeatFilter =
    f.ownerRepeatFilter === 'unique' || f.ownerRepeatFilter === 'repeated'
      ? f.ownerRepeatFilter
      : 'all';
  return {
    type,
    provinces: sanitizeStringList(f.provinces, 100),
    cities: sanitizeStringList(f.cities, 200),
    neighborhoods: sanitizeStringList(f.neighborhoods, 300),
    minPrice: clip(f.minPrice, 20),
    maxPrice: clip(f.maxPrice, 20),
    publicationDateFrom: clip(f.publicationDateFrom, 20),
    publicationDateTo: clip(f.publicationDateTo, 20),
    referenceQuery: clip(f.referenceQuery, 60),
    phoneQuery: clip(f.phoneQuery, 40),
    onlyFavorites: Boolean(f.onlyFavorites),
    hideContacted: Boolean(f.hideContacted),
    hideDiscarded: Boolean(f.hideDiscarded),
    hideUnavailable: Boolean(f.hideUnavailable),
    ownerRepeatFilter,
  };
}

function buildInvoicePayload(
  userId: string,
  inv: BillingInvoice,
  includeCreatedAt: boolean
): Record<string, unknown> {
  const id = sanitizeId(inv.id, 'inv');
  const amount =
    typeof inv.amount === 'number' && Number.isFinite(inv.amount)
      ? Math.max(0, Math.min(100000, inv.amount))
      : 0;
  const payload: Record<string, unknown> = {
    ownerId: userId,
    id,
    number: clip(inv.number || id, 64),
    date: clip(inv.date || '', 20) || '01/01/2026',
    concept: clip(inv.concept || 'Suscripción RastreaPisos', 200),
    amount,
    status: inv.status === 'Pagada' ? 'Pagada' : 'Pendiente',
    updatedAt: serverTimestamp(),
  };
  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  if (typeof inv.dueDate === 'string') payload.dueDate = clip(inv.dueDate, 20);
  if (typeof inv.baseAmount === 'number' && Number.isFinite(inv.baseAmount)) {
    payload.baseAmount = Math.max(0, Math.min(100000, inv.baseAmount));
  }
  if (typeof inv.taxRate === 'number' && Number.isFinite(inv.taxRate)) {
    payload.taxRate = Math.max(0, Math.min(100, inv.taxRate));
  }
  if (typeof inv.taxAmount === 'number' && Number.isFinite(inv.taxAmount)) {
    payload.taxAmount = Math.max(0, Math.min(100000, inv.taxAmount));
  }
  if (typeof inv.paidAt === 'string') payload.paidAt = clip(inv.paidAt, 40);
  if (typeof inv.paymentMethod === 'string') {
    payload.paymentMethod = clip(inv.paymentMethod, 40);
  }
  return payload;
}

function buildListingsStatePayload(data: UserAccountData) {
  return {
    ownerId: data.ownerId,
    favorites: sanitizeStringList(data.favorites, 1000),
    contacted: sanitizeStringList(data.contacted, 1000),
    discarded: sanitizeStringList(data.discarded, 1000),
    unavailable: sanitizeStringList(data.unavailable, 1000),
    rented: sanitizeStringList(data.rented, 1000),
    contactedAt: sanitizeStringMap(data.contactedAt, 1000, 40),
    notes: sanitizeStringMap(data.notes, 1000, 2000),
    whatsappMessages: sanitizeStringMap(data.whatsappMessages, 1000, 2000),
    whatsappSentAt: sanitizeStringMap(data.whatsappSentAt, 1000, 40),
    updatedAt: serverTimestamp(),
  };
}

function canSyncToCloud(user: AuthSessionUser | null | undefined): boolean {
  if (!user || user.provider === 'local') return false;
  const current = auth.currentUser;
  if (!current || current.uid !== user.uid) return false;
  return Boolean(current.emailVerified);
}

function canSyncUidToCloud(userId: string): boolean {
  const current = auth.currentUser;
  if (!current || current.uid !== userId) return false;
  return Boolean(current.emailVerified);
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.toLowerCase().includes('quota exceeded');
}

function isAllowedAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.has(email.trim().toLowerCase());
}

/**
 * Loads the authenticated user's full account state from Firestore.
 * On first login (when users/{uid} does not yet exist), seeds Firestore once
 * from `fallbackLocal` (preserving any locally saved favorites/filters/invoices).
 */
export async function loadUserAccountFromFirestore(
  user: AuthSessionUser,
  fallbackLocal: UserAccountData
): Promise<UserAccountData> {
  if (!canSyncToCloud(user)) {
    return fallbackLocal;
  }

  const userId = user.uid;
  const userPath = `users/${userId}`;
  const statePath = `users/${userId}/state/listings`;
  const invoicesPath = `users/${userId}/invoices`;
  const messagesPath = `users/${userId}/supportMessages`;

  try {
    const userDocRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userDocRef);

    if (!userSnap.exists()) {
      // First-time cloud initialization: seed atomically in one batch.
      const isCloudAdmin = isAllowedAdminEmail(user.email);
      const role: UserRole =
        isCloudAdmin && VALID_ROLES.has(fallbackLocal.profile.role)
          ? fallbackLocal.profile.role
          : 'cliente';
      const plan: UserPlan =
        isCloudAdmin && VALID_PLANS.has(fallbackLocal.profile.plan)
          ? fallbackLocal.profile.plan
          : 'freemium';

      const batch = writeBatch(db);
      batch.set(userDocRef, {
        ownerId: userId,
        ownerEmail: clip(user.email, 200),
        version: APP_VERSION,
        displayName:
          clip(fallbackLocal.profile.displayName, 120) ||
          clip(user.displayName, 120) ||
          'Usuario',
        email: clip(fallbackLocal.profile.email || user.email, 200),
        phone: clip(fallbackLocal.profile.phone, 40),
        preferredProvince: clip(
          fallbackLocal.profile.preferredProvince || 'Valencia',
          80
        ),
        taxId: clip(fallbackLocal.profile.taxId, 40),
        billingAddress: clip(fallbackLocal.profile.billingAddress, 250),
        role,
        plan,
        invitedBy: clip(fallbackLocal.profile.invitedBy, 120),
        lastFilters: sanitizeFilters(fallbackLocal.lastFilters),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const seededData: UserAccountData = {
        ...fallbackLocal,
        ownerId: userId,
        ownerEmail: user.email,
        profile: {
          ...fallbackLocal.profile,
          role,
          plan,
        },
      };

      batch.set(
        doc(db, 'users', userId, 'state', 'listings'),
        buildListingsStatePayload(seededData)
      );

      for (const inv of fallbackLocal.invoices.slice(0, 10)) {
        const cleanId = sanitizeId(inv.id, 'inv');
        batch.set(
          doc(db, 'users', userId, 'invoices', cleanId),
          buildInvoicePayload(userId, { ...inv, id: cleanId }, true)
        );
      }

      for (const msg of fallbackLocal.supportMessages.slice(0, 10)) {
        const cleanId = sanitizeId(msg.id, 'msg');
        batch.set(doc(db, 'users', userId, 'supportMessages', cleanId), {
          ownerId: userId,
          id: cleanId,
          subject: clip(msg.subject || 'Consulta', 160),
          message: clip(msg.message || '', 3000) || '-',
          createdAtText: clip(msg.createdAt || new Date().toISOString(), 40),
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      saveUserAccountData(seededData);
      return seededData;
    }

    const userData = userSnap.data() as Record<string, unknown>;

    const [stateSnap, invoicesSnap, messagesSnap] = await Promise.all([
      getDoc(doc(db, 'users', userId, 'state', 'listings')),
      getDocs(query(collection(db, 'users', userId, 'invoices'), limit(100))),
      getDocs(
        query(collection(db, 'users', userId, 'supportMessages'), limit(100))
      ),
    ]);

    const stateData = stateSnap.exists()
      ? (stateSnap.data() as Record<string, unknown>)
      : {};

    const invoices: BillingInvoice[] = invoicesSnap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: typeof raw.id === 'string' ? raw.id : d.id,
          number: typeof raw.number === 'string' ? raw.number : d.id,
          date: typeof raw.date === 'string' ? raw.date : '',
          dueDate: typeof raw.dueDate === 'string' ? raw.dueDate : undefined,
          concept: typeof raw.concept === 'string' ? raw.concept : '',
          amount: typeof raw.amount === 'number' ? raw.amount : 0,
          baseAmount:
            typeof raw.baseAmount === 'number' ? raw.baseAmount : undefined,
          taxRate: typeof raw.taxRate === 'number' ? raw.taxRate : undefined,
          taxAmount:
            typeof raw.taxAmount === 'number' ? raw.taxAmount : undefined,
          status: raw.status === 'Pagada' ? 'Pagada' : 'Pendiente',
          paidAt: typeof raw.paidAt === 'string' ? raw.paidAt : undefined,
          paymentMethod:
            typeof raw.paymentMethod === 'string'
              ? raw.paymentMethod
              : undefined,
        } as BillingInvoice;
      })
      .sort((a, b) => b.number.localeCompare(a.number));

    const supportMessages: SupportMessage[] = messagesSnap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: typeof raw.id === 'string' ? raw.id : d.id,
          subject: typeof raw.subject === 'string' ? raw.subject : '',
          message: typeof raw.message === 'string' ? raw.message : '',
          createdAt:
            typeof raw.createdAtText === 'string'
              ? raw.createdAtText
              : new Date().toISOString(),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const roleRaw = userData.role;
    const planRaw = userData.plan;

    const merged: UserAccountData = {
      ...fallbackLocal,
      ownerId: userId,
      ownerEmail:
        typeof userData.ownerEmail === 'string'
          ? userData.ownerEmail
          : user.email,
      version:
        typeof userData.version === 'string' ? userData.version : APP_VERSION,
      updatedAt: new Date().toISOString(),
      favorites: sanitizeStringList(stateData.favorites, 1000),
      contacted: sanitizeStringList(stateData.contacted, 1000),
      discarded: sanitizeStringList(stateData.discarded, 1000),
      unavailable: sanitizeStringList(stateData.unavailable, 1000),
      rented: sanitizeStringList(stateData.rented, 1000),
      contactedAt: sanitizeStringMap(stateData.contactedAt, 1000, 40),
      notes: sanitizeStringMap(stateData.notes, 1000, 2000),
      whatsappMessages: sanitizeStringMap(
        stateData.whatsappMessages,
        1000,
        2000
      ),
      whatsappSentAt: sanitizeStringMap(stateData.whatsappSentAt, 1000, 40),
      profile: {
        displayName:
          typeof userData.displayName === 'string'
            ? userData.displayName
            : fallbackLocal.profile.displayName,
        email:
          typeof userData.email === 'string' ? userData.email : user.email,
        phone:
          typeof userData.phone === 'string'
            ? userData.phone
            : fallbackLocal.profile.phone,
        preferredProvince:
          typeof userData.preferredProvince === 'string'
            ? userData.preferredProvince
            : fallbackLocal.profile.preferredProvince,
        taxId:
          typeof userData.taxId === 'string'
            ? userData.taxId
            : fallbackLocal.profile.taxId,
        billingAddress:
          typeof userData.billingAddress === 'string'
            ? userData.billingAddress
            : fallbackLocal.profile.billingAddress,
        role:
          typeof roleRaw === 'string' && VALID_ROLES.has(roleRaw as UserRole)
            ? (roleRaw as UserRole)
            : fallbackLocal.profile.role,
        plan:
          typeof planRaw === 'string' && VALID_PLANS.has(planRaw as UserPlan)
            ? (planRaw as UserPlan)
            : fallbackLocal.profile.plan,
        invitedBy:
          typeof userData.invitedBy === 'string' ? userData.invitedBy : '',
      },
      invoices: invoices.length > 0 ? invoices : fallbackLocal.invoices,
      supportMessages,
      lastFilters: sanitizeFilters(
        (userData.lastFilters as FilterState) || fallbackLocal.lastFilters
      ),
    };

    saveUserAccountData(merged);
    return merged;
  } catch (err) {
    if (isQuotaError(err)) {
      console.warn('Firestore daily quota exceeded; using cached local state.');
      return fallbackLocal;
    }
    const targetPath = err instanceof Error && err.message.includes('state')
      ? statePath
      : err instanceof Error && err.message.includes('invoices')
      ? invoicesPath
      : err instanceof Error && err.message.includes('supportMessages')
      ? messagesPath
      : userPath;
    handleFirestoreError(err, OperationType.GET, targetPath);
  }
}

export async function syncProfileAndFiltersToFirestore(
  data: UserAccountData
): Promise<void> {
  if (!canSyncUidToCloud(data.ownerId)) return;
  const userPath = `users/${data.ownerId}`;
  try {
    await updateDoc(doc(db, 'users', data.ownerId), {
      version: APP_VERSION,
      displayName: clip(data.profile.displayName || 'Usuario', 120),
      email: clip(data.profile.email || data.ownerEmail, 200),
      phone: clip(data.profile.phone, 40),
      preferredProvince: clip(data.profile.preferredProvince, 80),
      taxId: clip(data.profile.taxId, 40),
      billingAddress: clip(data.profile.billingAddress, 250),
      invitedBy: clip(data.profile.invitedBy, 120),
      lastFilters: sanitizeFilters(data.lastFilters),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaError(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
}

export async function syncListingsStateToFirestore(
  data: UserAccountData
): Promise<void> {
  if (!canSyncUidToCloud(data.ownerId)) return;
  const statePath = `users/${data.ownerId}/state/listings`;
  try {
    await setDoc(
      doc(db, 'users', data.ownerId, 'state', 'listings'),
      buildListingsStatePayload(data)
    );
  } catch (err) {
    if (isQuotaError(err)) return;
    handleFirestoreError(err, OperationType.WRITE, statePath);
  }
}

export async function createInvoiceInFirestore(
  userId: string,
  invoice: BillingInvoice
): Promise<void> {
  if (!canSyncUidToCloud(userId)) return;
  const cleanId = sanitizeId(invoice.id, 'inv');
  const path = `users/${userId}/invoices/${cleanId}`;
  try {
    await setDoc(
      doc(db, 'users', userId, 'invoices', cleanId),
      buildInvoicePayload(userId, { ...invoice, id: cleanId }, true)
    );
  } catch (err) {
    if (isQuotaError(err)) return;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function payInvoiceInFirestore(
  userId: string,
  paidInvoice: BillingInvoice,
  nextProfile: UserProfile
): Promise<void> {
  if (!canSyncUidToCloud(userId)) return;
  const cleanId = sanitizeId(paidInvoice.id, 'inv');
  const path = `users/${userId}/invoices/${cleanId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', userId, 'invoices', cleanId), {
      status: 'Pagada',
      paidAt: clip(paidInvoice.paidAt || new Date().toISOString(), 40),
      paymentMethod: clip(paidInvoice.paymentMethod || 'Tarjeta', 40),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', userId), {
      version: APP_VERSION,
      displayName: clip(nextProfile.displayName || 'Usuario', 120),
      phone: clip(nextProfile.phone, 40),
      taxId: clip(nextProfile.taxId, 40),
      billingAddress: clip(nextProfile.billingAddress, 250),
      plan: 'premium',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    if (isQuotaError(err)) return;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createSupportMessageInFirestore(
  userId: string,
  msg: SupportMessage
): Promise<void> {
  if (!canSyncUidToCloud(userId)) return;
  const cleanId = sanitizeId(msg.id, 'msg');
  const path = `users/${userId}/supportMessages/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'supportMessages', cleanId), {
      ownerId: userId,
      id: cleanId,
      subject: clip(msg.subject || 'Consulta', 160),
      message: clip(msg.message || '', 3000) || '-',
      createdAtText: clip(msg.createdAt || new Date().toISOString(), 40),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (isQuotaError(err)) return;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncRestoredBackupToFirestore(
  data: UserAccountData
): Promise<void> {
  if (!canSyncUidToCloud(data.ownerId)) return;
  const path = `users/${data.ownerId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', data.ownerId), {
      version: APP_VERSION,
      displayName: clip(data.profile.displayName || 'Usuario', 120),
      email: clip(data.profile.email || data.ownerEmail, 200),
      phone: clip(data.profile.phone, 40),
      preferredProvince: clip(data.profile.preferredProvince, 80),
      taxId: clip(data.profile.taxId, 40),
      billingAddress: clip(data.profile.billingAddress, 250),
      invitedBy: clip(data.profile.invitedBy, 120),
      lastFilters: sanitizeFilters(data.lastFilters),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'users', data.ownerId, 'state', 'listings'),
      buildListingsStatePayload(data)
    );
    for (const inv of data.invoices.slice(0, 20)) {
      const cleanId = sanitizeId(inv.id, 'inv');
      batch.set(
        doc(db, 'users', data.ownerId, 'invoices', cleanId),
        buildInvoicePayload(data.ownerId, { ...inv, id: cleanId }, true),
        { merge: true }
      );
    }
    await batch.commit();
  } catch (err) {
    if (isQuotaError(err)) return;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

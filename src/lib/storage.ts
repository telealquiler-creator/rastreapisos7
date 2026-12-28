import {
  APP_VERSION,
  AuthSessionUser,
  FilterState,
  UserAccountData,
  UserPlan,
  UserRole,
} from '../types';
import { normalizeSpanishDate } from './dateFilter';
import { normalizeHideStatusFilters } from './listingFilters';
import { createSampleInvoices } from './billing';

export const ADMIN_EMAILS = new Set([
  'telealquiler@gmail.com',
  'asociacioninmobiliaria2012@gmail.com',
]);

function isValidRole(value: unknown): value is UserRole {
  return (
    value === 'central' ||
    value === 'distribuidor' ||
    value === 'house-hunter' ||
    value === 'afiliado' ||
    value === 'cliente'
  );
}

function isValidPlan(value: unknown): value is UserPlan {
  return value === 'freemium' || value === 'premium';
}

function getDefaultRoleForEmail(email: string): UserRole {
  return ADMIN_EMAILS.has(email.trim().toLowerCase()) ? 'central' : 'cliente';
}

function getDefaultPlanForEmail(email: string): UserPlan {
  return ADMIN_EMAILS.has(email.trim().toLowerCase()) ? 'premium' : 'freemium';
}

export const DEFAULT_FILTERS: FilterState = {
  type: '',
  provinces: [],
  cities: [],
  neighborhoods: [],
  minPrice: '',
  maxPrice: '',
  publicationDateFrom: '',
  publicationDateTo: '',
  referenceQuery: '',
  phoneQuery: '',
  onlyFavorites: false,
  hideContacted: false,
  hideDiscarded: true,
  hideUnavailable: true,
  ownerRepeatFilter: 'all',
};

function normalizeFilters(raw: unknown): FilterState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_FILTERS };
  const f = raw as Record<string, unknown>;
  const toArray = (arrVal: unknown, legacyStrVal: unknown): string[] => {
    if (Array.isArray(arrVal)) {
      return arrVal.filter((v): v is string => typeof v === 'string' && v.length > 0);
    }
    if (typeof legacyStrVal === 'string' && legacyStrVal.length > 0) {
      return [legacyStrVal];
    }
    return [];
  };

  return {
    type:
      f.type === 'Habitación' ||
      f.type === 'Piso' ||
      f.type === 'Estudio' ||
      f.type === 'Ático'
        ? f.type
        : '',
    provinces: toArray(f.provinces, f.province),
    cities: toArray(f.cities, f.city),
    neighborhoods: toArray(f.neighborhoods, f.neighborhood),
    minPrice: typeof f.minPrice === 'string' ? f.minPrice : '',
    maxPrice: typeof f.maxPrice === 'string' ? f.maxPrice : '',
    publicationDateFrom:
      typeof f.publicationDateFrom === 'string'
        ? normalizeSpanishDate(f.publicationDateFrom) || ''
        : '',
    publicationDateTo:
      typeof f.publicationDateTo === 'string'
        ? normalizeSpanishDate(f.publicationDateTo) || ''
        : '',
    referenceQuery:
      typeof f.referenceQuery === 'string' ? f.referenceQuery.trim() : '',
    phoneQuery: typeof f.phoneQuery === 'string' ? f.phoneQuery.trim() : '',
    ownerRepeatFilter:
      f.ownerRepeatFilter === 'unique' || f.ownerRepeatFilter === 'repeated'
        ? f.ownerRepeatFilter
        : 'all',
    ...normalizeHideStatusFilters(f),
  };
}

function getStorageKey(userId: string): string {
  return `rastreapisos_user_data_${userId}`;
}

export function createEmptyUserAccountData(
  user: AuthSessionUser
): UserAccountData {
  const isAdmin = ADMIN_EMAILS.has(user.email.trim().toLowerCase());
  const role = getDefaultRoleForEmail(user.email);
  const plan = getDefaultPlanForEmail(user.email);
  const initialInvoices = createSampleInvoices(new Date(), !isAdmin && plan === 'freemium');

  return {
    ownerId: user.uid,
    ownerEmail: user.email,
    version: APP_VERSION,
    updatedAt: new Date().toISOString(),
    favorites: [],
    contacted: [],
    discarded: [],
    unavailable: [],
    rented: [],
    contactedAt: {},
    notes: {},
    whatsappMessages: {},
    whatsappSentAt: {},
    profile: {
      displayName: user.displayName || user.email.split('@')[0] || 'Usuario',
      email: user.email,
      phone: '',
      preferredProvince: 'Valencia',
      taxId: '',
      billingAddress: '',
      role,
      plan,
      invitedBy: '',
    },
    invoices: initialInvoices,
    supportMessages: [],
    lastFilters: { ...DEFAULT_FILTERS },
  };
}

export function loadUserAccountData(user: AuthSessionUser): UserAccountData {
  const base = createEmptyUserAccountData(user);
  try {
    const raw = localStorage.getItem(getStorageKey(user.uid));
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<UserAccountData>;
    const resolvedPlan = isValidPlan(parsed.profile?.plan)
      ? parsed.profile.plan
      : getDefaultPlanForEmail(user.email);
    const isAdmin = ADMIN_EMAILS.has(user.email.trim().toLowerCase());
    const storedInvoices = Array.isArray(parsed.invoices) ? parsed.invoices : [];
    const invoices =
      storedInvoices.length === 0
        ? createSampleInvoices(new Date(), !isAdmin && resolvedPlan === 'freemium')
        : storedInvoices.length === 1 &&
          storedInvoices[0].status === 'Pendiente' &&
          !storedInvoices[0].paidAt &&
          !storedInvoices[0].id.startsWith('sim-')
        ? [
            storedInvoices[0],
            ...createSampleInvoices(new Date(), false),
          ]
        : storedInvoices;

    return {
      ...base,
      ...parsed,
      ownerId: user.uid,
      ownerEmail: user.email,
      version: APP_VERSION,
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      contacted: Array.isArray(parsed.contacted) ? parsed.contacted : [],
      discarded: Array.isArray(parsed.discarded) ? parsed.discarded : [],
      unavailable: Array.isArray(parsed.unavailable) ? parsed.unavailable : [],
      rented: Array.isArray(parsed.rented) ? parsed.rented : [],
      contactedAt:
        parsed.contactedAt && typeof parsed.contactedAt === 'object'
          ? parsed.contactedAt
          : {},
      notes:
        parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      whatsappMessages:
        parsed.whatsappMessages && typeof parsed.whatsappMessages === 'object'
          ? parsed.whatsappMessages
          : {},
      whatsappSentAt:
        parsed.whatsappSentAt && typeof parsed.whatsappSentAt === 'object'
          ? parsed.whatsappSentAt
          : {},
      profile: {
        ...base.profile,
        ...(parsed.profile || {}),
        email: parsed.profile?.email || user.email,
        role: isValidRole(parsed.profile?.role)
          ? parsed.profile.role
          : getDefaultRoleForEmail(user.email),
        plan: resolvedPlan,
        invitedBy:
          typeof parsed.profile?.invitedBy === 'string'
            ? parsed.profile.invitedBy
            : '',
      },
      invoices,
      supportMessages: Array.isArray(parsed.supportMessages)
        ? parsed.supportMessages
        : [],
      lastFilters: normalizeFilters(parsed.lastFilters),
    };
  } catch {
    return base;
  }
}

export function saveUserAccountData(data: UserAccountData): void {
  try {
    const next: UserAccountData = {
      ...data,
      version: APP_VERSION,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(getStorageKey(data.ownerId), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

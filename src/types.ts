export const APP_VERSION = 'appjose22';

export type PropertyType = 'Habitación' | 'Piso' | 'Estudio' | 'Ático';

export type UserListingCategory =
  | 'contacted'
  | 'discarded'
  | 'unavailable'
  | 'rented';

export type AppView =
  | 'buscar'
  | 'perfil'
  | 'facturas'
  | 'favoritos'
  | 'contactados'
  | 'no-contesta'
  | 'descartados'
  | 'no-disponibles'
  | 'me-rechaza'
  | 'alquilados'
  | 'contactar';

export interface PropertyListing {
  id: string;
  reference: number;
  type: PropertyType;
  availabilityLabel: string;
  neighborhood: string;
  price: number;
  previousPrice?: number;
  city: string;
  province: string;
  areaSqm: number;
  rooms: number;
  bathrooms: number;
  hasElevator: boolean;
  isFurnished: boolean;
  hasTerrace?: boolean;
  hasAirConditioning?: boolean;
  hasBalcony?: boolean;
  hasGarden?: boolean;
  hasPool?: boolean;
  hasParking?: boolean;
  hasGarage?: boolean;
  hasStorage?: boolean;
  publishedDate: string; // DD/MM/YYYY
  lastUpdatedDate?: string; // DD/MM/YYYY
  addedAt?: string; // ISO timestamp when inserted as new via sync/import
  updatedAt?: string; // ISO timestamp when last refreshed via sync/import
  daysAgo: number;
  phoneMasked: string;
  phoneFull: string;
  secondaryPhone?: string;
  street: string;
  advertiserName: string;
  description: string;
  listingUrl?: string;
  portal?: string;
  rastreaReference?: string;
  interestedCount?: number;
}

export type OwnerRepeatFilter = 'all' | 'unique' | 'repeated';

export interface FilterState {
  type: '' | PropertyType;
  provinces: string[];
  cities: string[];
  neighborhoods: string[];
  minPrice: string;
  maxPrice: string;
  publicationDateFrom: string; // '' or 'DD/MM/YYYY'
  publicationDateTo: string; // '' or 'DD/MM/YYYY'
  referenceQuery: string;
  phoneQuery: string;
  onlyFavorites: boolean;
  hideContacted: boolean;
  hideDiscarded: boolean;
  hideUnavailable: boolean;
  ownerRepeatFilter: OwnerRepeatFilter;
}

export interface SupportMessage {
  id: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface BillingInvoice {
  id: string;
  number: string;
  date: string;
  dueDate?: string;
  concept: string;
  amount: number;
  baseAmount?: number;
  taxRate?: number;
  taxAmount?: number;
  status: 'Pagada' | 'Pendiente';
  paidAt?: string;
  paymentMethod?: string;
}

export type UserRole =
  | 'central'
  | 'distribuidor'
  | 'house-hunter'
  | 'afiliado'
  | 'cliente';

export type UserPlan = 'freemium' | 'premium';

export const USER_ROLE_HIERARCHY: ReadonlyArray<{
  role: UserRole;
  label: string;
  description: string;
}> = [
  {
    role: 'central',
    label: 'Central',
    description: 'Administrador general del sistema',
  },
  {
    role: 'distribuidor',
    label: 'Distribuidor',
    description: 'Por debajo de Central · gestiona House Hunters y Afiliados',
  },
  {
    role: 'house-hunter',
    label: 'House Hunter',
    description: 'Por debajo del Distribuidor · por encima del Afiliado',
  },
  {
    role: 'afiliado',
    label: 'Afiliado',
    description: 'Por debajo del House Hunter · da de alta a Clientes',
  },
  {
    role: 'cliente',
    label: 'Cliente',
    description: 'Usuario final que busca habitaciones (Freemium o Premium)',
  },
];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  central: 'Central',
  distribuidor: 'Distribuidor',
  'house-hunter': 'House Hunter',
  afiliado: 'Afiliado',
  cliente: 'Cliente',
};

export const USER_PLAN_LABELS: Record<UserPlan, string> = {
  freemium: 'Freemium Gratis',
  premium: 'Premium',
};

export interface UserProfile {
  displayName: string;
  email: string;
  phone: string;
  preferredProvince: string;
  taxId: string;
  billingAddress: string;
  role: UserRole;
  plan: UserPlan;
  invitedBy?: string;
}

export interface UserAccountData {
  ownerId: string;
  ownerEmail: string;
  version: string;
  updatedAt: string;
  favorites: string[];
  contacted: string[];
  discarded: string[];
  unavailable: string[];
  rented: string[];
  contactedAt: Record<string, string>;
  notes: Record<string, string>;
  whatsappMessages?: Record<string, string>;
  whatsappSentAt?: Record<string, string>;
  profile: UserProfile;
  invoices: BillingInvoice[];
  supportMessages: SupportMessage[];
  lastFilters: FilterState;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  createdTime?: string;
  modifiedTime?: string;
  size?: string;
}

export interface AuthSessionUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  provider: 'google' | 'firebase-email' | 'local';
}

export interface SyncConfig {
  sourceUrl: string;
  autoSyncEnabled: boolean;
  intervalMinutes: number;
  lastSyncedAt: string | null;
  lastNewItemsAt: string | null;
  lastStatus: 'idle' | 'syncing' | 'ok' | 'error';
  lastError: string | null;
  lastTotalCount: number;
  lastAddedCount: number;
  lastDuplicatesRemoved: number;
  mode: 'bundled' | 'url' | 'file';
}

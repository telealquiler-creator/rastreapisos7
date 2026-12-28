import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CreditCard,
  Download,
  Eye,
  Printer,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  AppView,
  BillingInvoice,
  PropertyListing,
  SyncConfig,
  USER_PLAN_LABELS,
  USER_ROLE_HIERARCHY,
  USER_ROLE_LABELS,
  UserAccountData,
  UserListingCategory,
  UserPlan,
  UserProfile,
  UserRole,
} from '../types';
import {
  PaymentMethod,
  downloadInvoiceHtml,
  downloadInvoicesCsv,
  formatPremiumDaysLabel,
  getPremiumDaysRemaining,
} from '../lib/billing';
import { calculateCategoryPriceStats } from '../lib/listingFilters';
import { assignListingSketches } from '../lib/listingSketches';
import { ListingCard } from './ListingCard';
import { DriveBackupPanel } from './DriveBackupPanel';
import { SyncSourcePanel } from './SyncSourcePanel';
import { PromoPressurePanel } from './PromoPressurePanel';
import { BillingCheckoutDetails, InvoiceModal } from './InvoiceModal';

interface AccountViewsProps {
  view: Exclude<AppView, 'buscar'>;
  allListings: PropertyListing[];
  accountData: UserAccountData;
  driveToken: string | null;
  onConnectDrive: () => Promise<void>;
  onDriveAuthExpired: () => void;
  onRestoreBackup: (data: UserAccountData, fileName: string) => void;
  onUpdateProfile: (
    profile: UserProfile,
    opts?: { previewMode?: 'admin' | 'client' }
  ) => void;
  onAddSupportMessage: (subject: string, message: string) => void;
  onToggleFavorite: (id: string) => void;
  onToggleCategory: (id: string, category: UserListingCategory) => void;
  onRestoreListing: (id: string, category: UserListingCategory) => void;
  noAnswerIds?: string[];
  onToggleNoAnswer?: (id: string) => void;
  onRestoreNoAnswer?: (id: string) => void;
  rejectedIds?: string[];
  onToggleRejected?: (id: string) => void;
  onRestoreRejected?: (id: string) => void;
  onOpenContact: (listing: PropertyListing) => void;
  onOpenWhatsApp: (listing: PropertyListing) => void;
  onOpenPhotos?: (listing: PropertyListing) => void;
  onOpenDescription?: (listing: PropertyListing) => void;
  onReportRented: (listing: PropertyListing) => void;
  onBackToSearch: () => void;
  onNotify: (message: string) => void;
  syncConfig: SyncConfig;
  bundledCount: number;
  isSyncing: boolean;
  onSyncFromUrl: (
    url: string,
    autoSyncEnabled: boolean,
    intervalMinutes: number
  ) => Promise<void>;
  onUpdateAutoSync: (autoSyncEnabled: boolean, intervalMinutes: number) => void;
  onImportCsvFile: (file: File) => Promise<void>;
  onResetToBundled: () => void;
  onPayInvoice: (
    invoiceId: string,
    method: PaymentMethod,
    billingDetails: BillingCheckoutDetails
  ) => void;
  onOpenFacturas: () => void;
  isAdmin: boolean;
  canEditRoleAndPlan?: boolean;
  requiresUpgrade?: boolean;
  showAddedAtInfo?: boolean;
  promoPressureLevel?: number;
  onChangePromoPressureLevel?: (level: number) => void;
  onSendTestPromoMessage?: () => void;
  onPreviewFreemium?: () => void;
}

const LIST_VIEW_META: Partial<
  Record<
    Exclude<AppView, 'buscar'>,
    {
      title: string;
      emptyText: string;
      category?: UserListingCategory;
      badge?: string;
    }
  >
> = {
  favoritos: {
    title: 'Mis favoritos',
    emptyText:
      'Todavía no has marcado ningún anuncio como favorito. Pulsa el corazón en el listado principal para guardarlo aquí.',
  },
  contactados: {
    title: 'Anuncios contactados',
    emptyText:
      'No tienes anuncios marcados como contactados en tu cuenta personal.',
    category: 'contacted',
    badge: 'Contactado (solo tu cuenta)',
  },
  'no-contesta': {
    title: 'No contesta',
    emptyText:
      'No tienes anuncios marcados como "No contesta" en tu cuenta personal.',
    badge: 'No contesta (solo tu cuenta)',
  },
  descartados: {
    title: 'Anuncios descartados',
    emptyText:
      'No tienes anuncios descartados. Cuando pulses "Descartar" aparecerán solo aquí para tu usuario.',
    category: 'discarded',
    badge: 'Descartado (solo tu cuenta)',
  },
  'no-disponibles': {
    title: 'Anuncios no disponibles',
    emptyText:
      'No has marcado ningún anuncio como no disponible en tu cuenta personal.',
    category: 'unavailable',
    badge: 'No disponible (solo tu cuenta)',
  },
  'me-rechaza': {
    title: 'Me rechaza',
    emptyText:
      'No tienes anuncios marcados como "Me rechaza" en tu cuenta personal.',
    badge: 'Me rechaza (solo tu cuenta)',
  },
  alquilados: {
    title: 'Anuncios alquilados',
    emptyText:
      'No has marcado ningún anuncio como alquilado en tu cuenta personal.',
    category: 'rented',
    badge: 'Alquilado (solo tu cuenta)',
  },
};

export function AccountViews({
  view,
  allListings,
  accountData,
  driveToken,
  onConnectDrive,
  onDriveAuthExpired,
  onRestoreBackup,
  onUpdateProfile,
  onAddSupportMessage,
  onToggleFavorite,
  onToggleCategory,
  onRestoreListing,
  noAnswerIds = [],
  onToggleNoAnswer,
  onRestoreNoAnswer,
  rejectedIds = [],
  onToggleRejected,
  onRestoreRejected,
  onOpenContact,
  onOpenWhatsApp,
  onOpenPhotos,
  onOpenDescription,
  onReportRented,
  onBackToSearch,
  onNotify,
  syncConfig,
  bundledCount,
  isSyncing,
  onSyncFromUrl,
  onUpdateAutoSync,
  onImportCsvFile,
  onResetToBundled,
  onPayInvoice,
  onOpenFacturas,
  isAdmin,
  canEditRoleAndPlan = false,
  requiresUpgrade = false,
  showAddedAtInfo = false,
  promoPressureLevel = 5,
  onChangePromoPressureLevel,
  onSendTestPromoMessage,
  onPreviewFreemium,
}: AccountViewsProps) {
  const [profileDraft, setProfileDraft] = useState<UserProfile>(
    accountData.profile
  );
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [activeInvoiceId, setActiveInvoiceId] = useState<string | null>(null);
  const [invoiceModalMode, setInvoiceModalMode] = useState<'view' | 'pay'>(
    'view'
  );
  const [invoiceAutoPrint, setInvoiceAutoPrint] = useState(false);
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<
    'all' | 'pending' | 'paid'
  >('all');

  useEffect(() => {
    setProfileDraft(accountData.profile);
  }, [accountData.profile]);

  const activeInvoice: BillingInvoice | null = activeInvoiceId
    ? accountData.invoices.find((inv) => inv.id === activeInvoiceId) || null
    : null;

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    onUpdateProfile(profileDraft);
    onNotify('Datos de tu perfil actualizados.');
  };

  const handleSendSupport = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    onAddSupportMessage(subject.trim(), message.trim());
    setSubject('');
    setMessage('');
    onNotify('Consulta guardada en tu historial de soporte.');
  };

  // Render list views (Favoritos, Contactados, Descartados, No disponibles, Alquilados)
  const listMeta = LIST_VIEW_META[view];
  if (listMeta) {
    const ids =
      view === 'favoritos'
        ? accountData.favorites
        : view === 'contactados'
        ? accountData.contacted
        : view === 'no-contesta'
        ? noAnswerIds
        : view === 'descartados'
        ? accountData.discarded
        : view === 'no-disponibles'
        ? accountData.unavailable
        : view === 'me-rechaza'
        ? rejectedIds
        : accountData.rented;

    const filteredListings = allListings.filter((l) => ids.includes(l.id));
    const listPriceStats = calculateCategoryPriceStats(filteredListings);
    const listSketchMap = assignListingSketches(filteredListings);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={onBackToSearch}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5c6f84] hover:text-[#0f2342]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al listado
            </button>
            <h1 className="font-display text-2xl font-extrabold text-[#0f2342]">
              {listMeta.title}{' '}
              <span className="font-mono text-lg font-semibold text-[#64748b] tabular-nums">
                ({filteredListings.length})
              </span>
            </h1>
            <p className="mt-1 text-xs text-[#5c6f84]">
              Esta lista es privada y solo afecta a tu usuario ({accountData.ownerEmail}).
            </p>
            {(listPriceStats.roomsCount > 0 || listPriceStats.rentalsCount > 0) && (
              <div className="mt-1.5 space-y-0.5 text-xs text-[#5c6f84] tabular-nums">
                {listPriceStats.roomsCount > 0 && (
                  <p>
                    <strong className="font-bold text-[#0f2342]">
                      {listPriceStats.roomsCount}
                    </strong>{' '}
                    {listPriceStats.roomsCount === 1
                      ? 'anuncio de habitación'
                      : 'anuncios de habitaciones'}
                    {listPriceStats.roomAveragePrice !== null && (
                      <span>
                        {' '}
                        · Precio medio de habitaciones:{' '}
                        <strong className="font-bold text-[#0f2342]">
                          {Math.round(listPriceStats.roomAveragePrice)} €
                        </strong>
                      </span>
                    )}
                  </p>
                )}
                {listPriceStats.rentalsCount > 0 && (
                  <p>
                    <strong className="font-bold text-[#0f2342]">
                      {listPriceStats.rentalsCount}
                    </strong>{' '}
                    {listPriceStats.rentalsCount === 1
                      ? 'anuncio de inmueble en alquiler'
                      : 'anuncios de inmuebles en alquiler'}{' '}
                    (pisos, áticos, dúplex, etc.)
                    {listPriceStats.rentalAveragePrice !== null && (
                      <span>
                        {' '}
                        · Precio medio:{' '}
                        <strong className="font-bold text-[#0f2342]">
                          {Math.round(listPriceStats.rentalAveragePrice)} €
                        </strong>
                      </span>
                    )}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {filteredListings.length === 0 ? (
          <div className="rounded-xl border border-[#dce3ec] bg-white p-10 text-center">
            <p className="mx-auto max-w-md text-sm text-[#5c6f84]">
              {listMeta.emptyText}
            </p>
            <button
              type="button"
              onClick={onBackToSearch}
              className="mt-5 h-10 rounded-lg bg-[#ff4d36] px-5 text-sm font-bold text-white hover:bg-[#e63e28]"
            >
              Ir al listado
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredListings.map((listing, index) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                isFavorite={accountData.favorites.includes(listing.id)}
                isContacted={accountData.contacted.includes(listing.id)}
                isNoAnswer={noAnswerIds.includes(listing.id)}
                isDiscarded={accountData.discarded.includes(listing.id)}
                isUnavailable={accountData.unavailable.includes(listing.id)}
                isRejected={rejectedIds.includes(listing.id)}
                isRented={accountData.rented.includes(listing.id)}
                contactedAt={accountData.contactedAt[listing.id]}
                note={accountData.notes[listing.id]}
                onToggleFavorite={onToggleFavorite}
                onToggleCategory={onToggleCategory}
                onToggleNoAnswer={onToggleNoAnswer}
                onToggleRejected={onToggleRejected}
                onOpenContact={onOpenContact}
                onOpenWhatsApp={onOpenWhatsApp}
                onOpenPhotos={onOpenPhotos}
                onOpenDescription={onOpenDescription}
                onReportRented={onReportRented}
                mode="account"
                accountCategoryLabel={listMeta.badge}
                onRestore={
                  view === 'no-contesta' && onRestoreNoAnswer
                    ? onRestoreNoAnswer
                    : view === 'me-rechaza' && onRestoreRejected
                    ? onRestoreRejected
                    : listMeta.category
                    ? (id) => onRestoreListing(id, listMeta.category!)
                    : undefined
                }
                averagePrice={
                  listing.type === 'Habitación'
                    ? listPriceStats.roomAveragePrice
                    : listPriceStats.rentalAveragePrice
                }
                sketchImageUrl={listSketchMap.get(listing.id)?.src}
                sketchFlipped={listSketchMap.get(listing.id)?.flipped}
                photoButtonVariant={index % 2 === 1 ? 'orange' : 'navy'}
                sentWhatsAppMessage={accountData.whatsappMessages?.[listing.id]}
                sentWhatsAppAt={accountData.whatsappSentAt?.[listing.id]}
                requiresUpgrade={requiresUpgrade}
                showAddedAt={showAddedAtInfo}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Perfil + Google Drive backup panel
  if (view === 'perfil') {
    return (
      <div className="space-y-6">
        <div>
          <button
            type="button"
            onClick={onBackToSearch}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5c6f84] hover:text-[#0f2342]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al listado
          </button>
          <h1 className="font-display text-2xl font-extrabold text-[#0f2342]">
            Perfil de usuario
          </h1>
        </div>

        {/* Identity & 5-level hierarchy summary card */}
        {(() => {
          const canViewRoleHierarchy =
            (isAdmin ||
              accountData.profile.role === 'distribuidor' ||
              accountData.profile.role === 'afiliado') &&
            !requiresUpgrade;
          return (
            <section className="rounded-xl border border-[#dce3ec] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#0f2342]">
                    <ShieldCheck className="h-5 w-5 text-[#ff4d36]" />
                    <span>
                      {canViewRoleHierarchy
                        ? 'Estado de la cuenta y jerarquía de usuarios'
                        : 'Estado de la cuenta'}
                    </span>
                  </h3>
                  <p className="mt-1 text-sm text-[#5c6f84]">
                    {canViewRoleHierarchy ? (
                      <>
                        Resumen visible de quién está dentro, su categoría y si está en{' '}
                        <strong>Freemium Gratis</strong> o <strong>Premium</strong>.
                      </>
                    ) : (
                      <>
                        Resumen de tu cuenta y tu plan actual:{' '}
                        <strong>Freemium Gratis</strong> o <strong>Premium</strong>.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-[11px] font-bold tracking-wide text-[#64748b] uppercase">
                    USUARIO
                  </p>
                  <p className="mt-0.5 truncate font-bold text-[#06143d]">
                    {accountData.profile.displayName}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold tracking-wide text-[#64748b] uppercase">
                    MAIL
                  </p>
                  <p className="mt-0.5 break-all text-xs font-semibold text-[#0f2342] sm:text-sm">
                    {accountData.profile.email}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold tracking-wide text-[#64748b] uppercase">
                    ROL
                  </p>
                  <p className="mt-0.5 font-bold text-[#06143d]">
                    {USER_ROLE_LABELS[accountData.profile.role]}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold tracking-wide text-[#64748b] uppercase">
                    ESTADO
                  </p>
                  <p
                    className={`mt-0.5 font-bold ${
                      accountData.profile.plan === 'premium'
                        ? 'text-[#0f7a3d]'
                        : 'text-[#b45309]'
                    }`}
                  >
                    {USER_PLAN_LABELS[accountData.profile.plan]}
                  </p>
                </div>
              </div>

              {accountData.profile.invitedBy && (
                <p className="mt-3 text-xs text-[#4f6278]">
                  Alta gestionada por:{' '}
                  <strong className="text-[#06143d]">
                    {accountData.profile.invitedBy}
                  </strong>
                </p>
              )}

              {/* Vertical hierarchy: only visible to Admin, Distribuidor and Afiliado */}
              {canViewRoleHierarchy && (
                <div className="mt-5">
                  <p className="mb-2.5 text-xs font-bold tracking-wide text-[#5c6f84] uppercase">
                    Categorías de usuario (de arriba abajo)
                  </p>
                  <div className="space-y-1.5">
                    {USER_ROLE_HIERARCHY.map((item, idx) => {
                      const isCurrent = accountData.profile.role === item.role;
                      return (
                        <div
                          key={item.role}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                            isCurrent
                              ? 'border-[#ff4d36] bg-[#fff4f2]'
                              : 'border-[#e6ecf2] bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-5 font-mono text-xs font-bold text-[#64748b] tabular-nums">
                              {idx + 1}.
                            </span>
                            <span className="font-bold text-[#06143d]">
                              {item.label}
                            </span>
                            {isCurrent && (
                              <span className="rounded bg-[#ff4d36] px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                                Tu rol actual
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-[#5c6f84]">
                            {item.description}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          );
        })()}

        {isAdmin && (
          <SyncSourcePanel
            syncConfig={syncConfig}
            activeListingsCount={allListings.length}
            bundledCount={bundledCount}
            isSyncing={isSyncing}
            onSyncFromUrl={onSyncFromUrl}
            onUpdateAutoSync={onUpdateAutoSync}
            onImportCsvFile={onImportCsvFile}
            onResetToBundled={onResetToBundled}
          />
        )}

        {isAdmin && onChangePromoPressureLevel && (
          <PromoPressurePanel
            level={promoPressureLevel}
            onChangeLevel={onChangePromoPressureLevel}
            onSendTestMessage={onSendTestPromoMessage}
            onPreviewFreemium={onPreviewFreemium}
          />
        )}

        {isAdmin && (
          <DriveBackupPanel
            accountData={accountData}
            driveToken={driveToken}
            onConnectDrive={onConnectDrive}
            onDriveAuthExpired={onDriveAuthExpired}
            onRestoreBackup={onRestoreBackup}
            onNotify={onNotify}
          />
        )}

        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-[#dce3ec] bg-white p-5 sm:p-6"
        >
          <h3 className="font-display text-lg font-extrabold text-[#0f2342]">
            Datos personales y de facturación
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
              >
                Nombre completo
              </label>
              <input
                id="profile-name"
                type="text"
                value={profileDraft.displayName}
                onChange={(e) =>
                  setProfileDraft({ ...profileDraft, displayName: e.target.value })
                }
                className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-3 text-sm text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
              >
                Correo electrónico
              </label>
              <input
                id="profile-email"
                type="email"
                readOnly
                value={profileDraft.email}
                className="h-10 w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 text-sm text-[#5c6f84]"
              />
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
              >
                Teléfono
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={profileDraft.phone}
                onChange={(e) =>
                  setProfileDraft({ ...profileDraft, phone: e.target.value })
                }
                placeholder="+34 600 000 000"
                className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-3 text-sm text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-province"
                className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
              >
                Provincia habitual
              </label>
              <input
                id="profile-province"
                type="text"
                value={profileDraft.preferredProvince}
                onChange={(e) =>
                  setProfileDraft({
                    ...profileDraft,
                    preferredProvince: e.target.value,
                  })
                }
                className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-3 text-sm text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-taxid"
                className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
              >
                NIF / CIF
              </label>
              <input
                id="profile-taxid"
                type="text"
                value={profileDraft.taxId}
                onChange={(e) =>
                  setProfileDraft({ ...profileDraft, taxId: e.target.value })
                }
                placeholder="Opcional para facturas"
                className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-3 text-sm text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-address"
                className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
              >
                Dirección fiscal
              </label>
              <input
                id="profile-address"
                type="text"
                value={profileDraft.billingAddress}
                onChange={(e) =>
                  setProfileDraft({
                    ...profileDraft,
                    billingAddress: e.target.value,
                  })
                }
                placeholder="Calle, número, localidad"
                className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-3 text-sm text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-role"
                className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
              >
                Categoría / Rol de usuario
              </label>
              {canEditRoleAndPlan || isAdmin ? (
                <select
                  id="profile-role"
                  value={profileDraft.role}
                  onChange={(e) => {
                    const nextRole = e.target.value as UserRole;
                    const nextProfile: UserProfile = {
                      ...profileDraft,
                      role: nextRole,
                    };
                    setProfileDraft(nextProfile);
                    onUpdateProfile(nextProfile, {
                      previewMode: nextRole === 'central' ? 'admin' : 'client',
                    });
                    onNotify(
                      `Categoría cambiada a ${USER_ROLE_LABELS[nextRole]}.`
                    );
                  }}
                  className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-3 text-sm font-medium text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
                >
                  {USER_ROLE_HIERARCHY.map((item) => (
                    <option key={item.role} value={item.role}>
                      {item.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="profile-role"
                  type="text"
                  readOnly
                  value={USER_ROLE_LABELS[accountData.profile.role]}
                  className="h-10 w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 text-sm font-semibold text-[#5c6f84]"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="profile-plan"
                className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
              >
                Estado de la cuenta
              </label>
              {canEditRoleAndPlan || isAdmin ? (
                (() => {
                  const accountStateKey = `${profileDraft.role}:${profileDraft.plan}`;
                  const presetKeys = new Set([
                    'cliente:freemium',
                    'cliente:premium',
                    'central:premium',
                    'distribuidor:premium',
                    'house-hunter:premium',
                    'afiliado:premium',
                  ]);
                  const hasCustomCombo = !presetKeys.has(accountStateKey);
                  return (
                    <select
                      id="profile-plan"
                      value={accountStateKey}
                      onChange={(e) => {
                        const [rawRole, rawPlan] = e.target.value.split(':');
                        const nextRole = (rawRole as UserRole) || profileDraft.role;
                        const nextPlan = (rawPlan as UserPlan) || profileDraft.plan;
                        const nextProfile: UserProfile = {
                          ...profileDraft,
                          role: nextRole,
                          plan: nextPlan,
                        };
                        setProfileDraft(nextProfile);
                        onUpdateProfile(nextProfile, {
                          previewMode:
                            nextRole === 'central' && nextPlan === 'premium'
                              ? 'admin'
                              : 'client',
                        });
                        onNotify(
                          `Estado de la cuenta cambiado a ${USER_ROLE_LABELS[nextRole]} · ${USER_PLAN_LABELS[nextPlan]}.`
                        );
                      }}
                      className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-3 text-sm font-medium text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
                    >
                      <option value="central:premium">Central (Admin)</option>
                      <option value="distribuidor:premium">Distribuidor</option>
                      <option value="house-hunter:premium">House Hunter</option>
                      <option value="afiliado:premium">Afiliado</option>
                      <option value="cliente:freemium">
                        Cliente · Freemium Gratis
                      </option>
                      <option value="cliente:premium">
                        Cliente · Premium (de pago)
                      </option>
                      {hasCustomCombo && (
                        <option value={accountStateKey}>
                          {USER_ROLE_LABELS[profileDraft.role]} ·{' '}
                          {USER_PLAN_LABELS[profileDraft.plan]}
                        </option>
                      )}
                    </select>
                  );
                })()
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    id="profile-plan"
                    type="text"
                    readOnly
                    value={USER_PLAN_LABELS[accountData.profile.plan]}
                    className="h-10 min-w-0 flex-1 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 text-sm font-semibold text-[#0f2342]"
                  />
                  {accountData.profile.plan !== 'premium' && (
                    <button
                      type="button"
                      onClick={onOpenFacturas}
                      className="h-10 shrink-0 rounded-lg bg-[#0f2342] px-3.5 text-xs font-bold text-white hover:bg-[#193561]"
                    >
                      Ir a Facturas
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="profile-invitedby"
                className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
              >
                Usuario superior que le dio de alta (opcional)
              </label>
              <input
                id="profile-invitedby"
                type="text"
                value={profileDraft.invitedBy || ''}
                onChange={(e) =>
                  setProfileDraft({
                    ...profileDraft,
                    invitedBy: e.target.value,
                  })
                }
                placeholder="Ej.: Afiliado / House Hunter / Distribuidor / Central"
                className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-3 text-sm text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              className="h-10 rounded-lg bg-[#ff4d36] px-6 text-sm font-bold text-white transition-colors hover:bg-[#e63e28]"
            >
              Guardar perfil
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Facturas
  if (view === 'facturas') {
    const pendingInvoices = accountData.invoices.filter(
      (inv) => inv.status === 'Pendiente'
    );
    const paidInvoices = accountData.invoices.filter(
      (inv) => inv.status === 'Pagada'
    );
    const pendingTotal = pendingInvoices.reduce((s, i) => s + i.amount, 0);
    const paidTotal = paidInvoices.reduce((s, i) => s + i.amount, 0);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={onBackToSearch}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5c6f84] hover:text-[#0f2342]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al listado
            </button>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="font-display text-2xl font-extrabold text-[#0f2342]">
                Facturas
              </h1>
              {(() => {
                const daysLeft = requiresUpgrade
                  ? null
                  : getPremiumDaysRemaining(
                      accountData.profile.plan,
                      accountData.invoices
                    );
                if (daysLeft === null) return null;
                return (
                  <span className="text-xs font-extrabold tracking-tight text-[#e87a1a] uppercase tabular-nums sm:text-[13px]">
                    {formatPremiumDaysLabel(daysLeft)}
                  </span>
                );
              })()}
            </div>
            <p className="mt-1 text-sm text-[#5c6f84]">
              Consulta, imprime y descarga las facturas de tu cuenta (
              {accountData.ownerEmail}).
            </p>
          </div>
        </div>

        {/* Summary strip */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#dce3ec] bg-white p-4">
            <p className="text-xs font-bold tracking-wide text-[#64748b] uppercase">
              Pendiente de abonar
            </p>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-display text-2xl font-extrabold text-[#b45309] tabular-nums">
                {pendingTotal.toFixed(2)} €
              </span>
              <span className="text-xs font-semibold text-[#5c6f84] tabular-nums">
                {pendingInvoices.length}{' '}
                {pendingInvoices.length === 1 ? 'factura' : 'facturas'}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#dce3ec] bg-white p-4">
            <p className="text-xs font-bold tracking-wide text-[#64748b] uppercase">
              Total abonado
            </p>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-display text-2xl font-extrabold text-[#0b7a4b] tabular-nums">
                {paidTotal.toFixed(2)} €
              </span>
              <span className="text-xs font-semibold text-[#5c6f84] tabular-nums">
                {paidInvoices.length}{' '}
                {paidInvoices.length === 1 ? 'abonada' : 'abonadas'}
              </span>
            </div>
          </div>
        </div>

        {/* Highlighted pending invoices block */}
        {pendingInvoices.length > 0 && (
          <section className="space-y-3">
            {pendingInvoices.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col gap-4 rounded-xl border border-amber-300 bg-amber-50/70 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <p className="font-mono text-xs font-bold text-[#92400e]">
                    PENDIENTE DE PAGO · {inv.number}
                  </p>
                  <h2 className="font-display text-lg font-extrabold text-[#06143d]">
                    {inv.concept}
                  </h2>
                  <p className="text-xs text-[#5c6f84] tabular-nums">
                    Emitida: {inv.date}
                    {inv.dueDate ? ` · Vence: ${inv.dueDate}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-display text-2xl font-extrabold text-[#06143d] tabular-nums">
                    {inv.amount.toFixed(2)} €
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveInvoiceId(inv.id);
                      setInvoiceModalMode('view');
                      setInvoiceAutoPrint(false);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-3.5 text-xs font-bold text-[#0f2342] hover:bg-slate-50"
                  >
                    <Eye className="h-4 w-4" />
                    <span>Ver</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveInvoiceId(inv.id);
                      setInvoiceModalMode('view');
                      setInvoiceAutoPrint(true);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-3.5 text-xs font-bold text-[#0f2342] hover:bg-slate-50"
                  >
                    <Printer className="h-4 w-4" />
                    <span>Imprimir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveInvoiceId(inv.id);
                      setInvoiceModalMode('pay');
                      setInvoiceAutoPrint(false);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#ff4d36] px-4 text-xs font-bold text-white hover:bg-[#e63e28]"
                  >
                    <CreditCard className="h-4 w-4" />
                    <span>Pagar</span>
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Full invoice history list with filter tabs and Ver / Imprimir / Descargar / Pagar actions */}
        <section className="rounded-xl border border-[#dce3ec] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0f2342]">
                Listado de facturas
              </h2>
              <p className="mt-0.5 text-xs text-[#64748b]">
                Facturas simuladas para probar vista previa, impresión y descarga.
              </p>
            </div>

            {accountData.invoices.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-[#dce3ec] bg-[#f8fafc] p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setInvoiceStatusFilter('all')}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      invoiceStatusFilter === 'all'
                        ? 'bg-white text-[#0f2342] shadow-xs'
                        : 'text-[#5c6f84] hover:text-[#0f2342]'
                    }`}
                  >
                    Todas ({accountData.invoices.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvoiceStatusFilter('pending')}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      invoiceStatusFilter === 'pending'
                        ? 'bg-white text-[#92400e] shadow-xs'
                        : 'text-[#5c6f84] hover:text-[#0f2342]'
                    }`}
                  >
                    Pendientes ({pendingInvoices.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvoiceStatusFilter('paid')}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      invoiceStatusFilter === 'paid'
                        ? 'bg-white text-[#0b7a4b] shadow-xs'
                        : 'text-[#5c6f84] hover:text-[#0f2342]'
                    }`}
                  >
                    Abonadas ({paidInvoices.length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    downloadInvoicesCsv(accountData.invoices);
                    onNotify('Listado de facturas exportado en CSV.');
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-3 text-xs font-bold text-[#0f2342] hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Exportar CSV</span>
                </button>
              </div>
            )}
          </div>

          {(() => {
            const filteredInvoices = accountData.invoices.filter((inv) => {
              if (invoiceStatusFilter === 'pending') {
                return inv.status === 'Pendiente';
              }
              if (invoiceStatusFilter === 'paid') {
                return inv.status === 'Pagada';
              }
              return true;
            });

            if (filteredInvoices.length === 0) {
              return (
                <div className="py-6 text-center">
                  <p className="text-sm font-semibold text-[#0f2342]">
                    No hay facturas en esta vista
                  </p>
                  <p className="mt-1 text-xs text-[#5c6f84]">
                    Cambia el filtro superior para consultar el resto de facturas.
                  </p>
                </div>
              );
            }

            return (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#e6ecf2] text-xs font-bold text-[#5c6f84]">
                    <tr>
                      <th className="py-3 pr-4">Número</th>
                      <th className="py-3 pr-4">Fecha</th>
                      <th className="py-3 pr-4">Concepto</th>
                      <th className="py-3 pr-4 text-right">Importe</th>
                      <th className="py-3 pr-4">Estado</th>
                      <th className="py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2f6]">
                    {filteredInvoices.map((inv) => {
                      const isPaid = inv.status === 'Pagada';
                      return (
                        <tr key={inv.id}>
                          <td className="py-3 pr-4 font-mono text-xs font-semibold whitespace-nowrap text-[#06143d]">
                            {inv.number}
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap tabular-nums text-[#4f6278]">
                            {inv.date}
                          </td>
                          <td className="py-3 pr-4 text-[#0f2342]">
                            <span>{inv.concept}</span>
                            {isPaid && inv.paidAt && (
                              <span className="block text-[11px] text-[#64748b] tabular-nums">
                                Abonada el{' '}
                                {new Date(inv.paidAt).toLocaleDateString('es-ES')}
                                {inv.paymentMethod
                                  ? ` · ${inv.paymentMethod}`
                                  : ''}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-4 text-right font-semibold whitespace-nowrap tabular-nums text-[#06143d]">
                            {inv.amount.toFixed(2)} €
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <span
                              className={`inline-block rounded px-2 py-0.5 text-xs font-bold ${
                                isPaid
                                  ? 'bg-[#e6f7ef] text-[#0b7a4b]'
                                  : 'bg-[#fef3c7] text-[#92400e]'
                              }`}
                            >
                              {isPaid ? 'Abonada' : 'Pendiente'}
                            </span>
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveInvoiceId(inv.id);
                                  setInvoiceModalMode('view');
                                  setInvoiceAutoPrint(false);
                                }}
                                title="Ver factura"
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#cfd6df] bg-white px-2.5 text-xs font-bold text-[#0f2342] hover:bg-slate-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Ver</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveInvoiceId(inv.id);
                                  setInvoiceModalMode('view');
                                  setInvoiceAutoPrint(true);
                                }}
                                title="Imprimir o guardar en PDF"
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#cfd6df] bg-white px-2.5 text-xs font-bold text-[#0f2342] hover:bg-slate-50"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Imprimir</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void downloadInvoiceHtml(
                                    inv,
                                    accountData.profile
                                  ).then(() => {
                                    onNotify(
                                      `Factura ${inv.number} descargada.`
                                    );
                                  });
                                }}
                                title="Descargar factura"
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#cfd6df] bg-white px-2.5 text-xs font-bold text-[#0f2342] hover:bg-slate-50"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Descargar</span>
                              </button>
                              {!isPaid && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveInvoiceId(inv.id);
                                    setInvoiceModalMode('pay');
                                    setInvoiceAutoPrint(false);
                                  }}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#ff4d36] px-2.5 text-xs font-bold text-white hover:bg-[#e63e28]"
                                >
                                  <CreditCard className="h-3.5 w-3.5" />
                                  <span>Pagar</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </section>

        <InvoiceModal
          invoice={activeInvoice}
          mode={invoiceModalMode}
          profile={accountData.profile}
          autoPrint={invoiceAutoPrint}
          onAutoPrintHandled={() => setInvoiceAutoPrint(false)}
          onClose={() => {
            setActiveInvoiceId(null);
            setInvoiceAutoPrint(false);
          }}
          onSwitchToPay={() => {
            setInvoiceAutoPrint(false);
            setInvoiceModalMode('pay');
          }}
          onConfirmPay={(invoiceId, method, billingDetails) => {
            onPayInvoice(invoiceId, method, billingDetails);
            setInvoiceAutoPrint(false);
            setInvoiceModalMode('view');
          }}
        />
      </div>
    );
  }

  // Contactar
  return (
    <div className="space-y-6">
      <div>
        <button
          type="button"
          onClick={onBackToSearch}
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#5c6f84] hover:text-[#0f2342]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al listado
        </button>
        <h1 className="font-display text-2xl font-extrabold text-[#0f2342]">
          Contactar
        </h1>
        <p className="mt-1 text-sm text-[#5c6f84]">
          Envía una consulta o aviso relacionado con tu cuenta o con algún anuncio.
        </p>
      </div>

      <form
        onSubmit={handleSendSupport}
        className="rounded-xl border border-[#dce3ec] bg-white p-5 sm:p-6"
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="support-subject"
              className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
            >
              Asunto
            </label>
            <input
              id="support-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ej.: Consulta sobre mi cuenta o anuncio Ref. 16"
              className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-3 text-sm text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="support-message"
              className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
            >
              Mensaje
            </label>
            <textarea
              id="support-message"
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Escribe aquí los detalles de tu consulta..."
              className="w-full rounded-lg border border-[#cfd6df] bg-white px-3 py-2 text-sm text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#ff4d36] px-5 text-sm font-bold text-white hover:bg-[#e63e28]"
            >
              <Send className="h-4 w-4" />
              Enviar consulta
            </button>
          </div>
        </div>
      </form>

      {accountData.supportMessages.length > 0 && (
        <section className="rounded-xl border border-[#dce3ec] bg-white p-5 sm:p-6">
          <h3 className="font-display text-base font-bold text-[#0f2342]">
            Tus mensajes enviados
          </h3>
          <div className="mt-3 divide-y divide-[#eef2f6]">
            {accountData.supportMessages.map((msg) => (
              <div key={msg.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#0f2342]">
                    {msg.subject}
                  </p>
                  <span className="text-xs text-[#64748b] tabular-nums">
                    {new Date(msg.createdAt).toLocaleString('es-ES')}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#5c6f84]">
                  {msg.message}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

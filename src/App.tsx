import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link2, RefreshCw, SlidersHorizontal, X } from 'lucide-react';
import {
  APP_VERSION,
  AppView,
  AuthSessionUser,
  FilterState,
  PropertyListing,
  SyncConfig,
  USER_PLAN_LABELS,
  USER_ROLE_LABELS,
  UserAccountData,
  UserListingCategory,
  UserProfile,
} from './types';
import { PROPERTY_LISTINGS } from './data/listings';
import {
  buildListingFingerprint,
  mergeSyncedListings,
  normalizePhoneDigits,
  parseRastreaPisosCsv,
} from './lib/csvParser';
import {
  DEFAULT_SYNC_CONFIG,
  loadCachedSyncedListings,
  loadSyncConfig,
  saveCachedSyncedListings,
  saveSyncConfig,
  syncListingsFromUrl,
} from './lib/sync';
import {
  PaymentMethod,
  createPendingInvoice,
  getPremiumDaysRemaining,
  markInvoicePaid,
} from './lib/billing';
import {
  clearAccessToken,
  clearLocalSession,
  emailSignIn,
  emailSignUp,
  googleSignIn,
  initAuth,
  loadLocalSession,
  logout,
  reconnectGoogleDrive,
  resetGoogleSignInState,
  translateAuthError,
} from './lib/auth';
import {
  createInvoiceInFirestore,
  createSupportMessageInFirestore,
  loadUserAccountFromFirestore,
  payInvoiceInFirestore,
  syncListingsStateToFirestore,
  syncProfileAndFiltersToFirestore,
  syncRestoredBackupToFirestore,
} from './lib/firestore';
import {
  ADMIN_EMAILS,
  DEFAULT_FILTERS,
  loadUserAccountData,
  saveUserAccountData,
} from './lib/storage';
import {
  getAvailablePublicationDates,
  isPublishedToday,
  matchesPublicationDateRange,
  normalizeSpanishDate,
  parseSpanishDateKey,
} from './lib/dateFilter';
import {
  calculateCategoryPriceStats,
  formatRastreaReference,
  getListingOperationLabel,
  getListingSubTypeLabel,
  matchesPhoneQuery,
  matchesReferenceQuery,
  shouldShowListingByStatus,
} from './lib/listingFilters';
import { assignListingSketches } from './lib/listingSketches';
import { AuthModal, AuthModalMode } from './components/AuthModal';
import { Header } from './components/Header';
import {
  FilterFacetCounts,
  FilterSidebar,
} from './components/FilterSidebar';
import { ListingCard } from './components/ListingCard';
import { ContactModal } from './components/ContactModal';
import { DescriptionModal } from './components/DescriptionModal';
import { WhatsAppModal } from './components/WhatsAppModal';
import { AccountViews } from './components/AccountViews';
import { BillingCheckoutDetails, InvoiceModal } from './components/InvoiceModal';
import { UpgradeModal, UpgradeModalReason } from './components/UpgradeModal';
import { PremiumMotivationBanner } from './components/PremiumMotivationBanner';
import { PromoCountdownBar } from './components/PromoCountdownBar';
import { ConfirmModal } from './components/ConfirmModal';
import {
  getOrInitPromoStartTime,
  getPromoOfferState,
  type PromoOfferStage,
} from './lib/promoOffer';
import {
  loadPromoPressureLevel,
  savePromoPressureLevel,
} from './lib/promoPressure';
import {
  loadHideNoAnswer,
  loadNoAnswerIds,
  saveHideNoAnswer,
  saveNoAnswerIds,
} from './lib/noAnswerState';
import {
  loadHideRejected,
  loadRejectedIds,
  saveHideRejected,
  saveRejectedIds,
} from './lib/rejectedState';

type SortOption = 'recent' | 'price-asc' | 'price-desc';

interface ToastState {
  message: string;
  actionLabel?: string;
  actionView?: AppView;
}

const CATEGORY_TO_META: Record<
  UserListingCategory,
  { view: AppView; label: string; confirmTitle: string; isAlwaysHidden?: boolean }
> = {
  contacted: {
    view: 'contactados',
    label: 'Contactados',
    confirmTitle: '¿Marcar como contactado?',
  },
  discarded: {
    view: 'descartados',
    label: 'Descartados',
    confirmTitle: '¿Descartar este anuncio?',
  },
  unavailable: {
    view: 'no-disponibles',
    label: 'No disponibles',
    confirmTitle: '¿Marcar como no disponible?',
  },
  rented: {
    view: 'alquilados',
    label: 'Alquilados',
    confirmTitle: '¿Marcar como alquilado?',
    isAlwaysHidden: true,
  },
};

const EMPTY_LISTS = {
  favorites: [] as string[],
  contacted: [] as string[],
  discarded: [] as string[],
  unavailable: [] as string[],
  rented: [] as string[],
  contactedAt: {} as Record<string, string>,
  notes: {} as Record<string, string>,
  whatsappMessages: {} as Record<string, string>,
  whatsappSentAt: {} as Record<string, string>,
};

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Auth modal matching the exact "Entra en RASTREA PISOS" & "Crea tu cuenta" screenshots
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');

  const [accountData, setAccountData] = useState<UserAccountData | null>(null);
  const [currentView, setCurrentView] = useState<AppView>('buscar');

  // Filter states: draft updates inside sidebar, applied updates listing on "APLICAR FILTROS"
  const [draftFilters, setDraftFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] =
    useState<FilterState>(DEFAULT_FILTERS);
  const [draftOperations, setDraftOperations] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('rastreapisos_selected_ops_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string')
        : [];
    } catch {
      return [];
    }
  });
  const [appliedOperations, setAppliedOperations] = useState<string[]>(
    draftOperations
  );
  const [draftPropertyTypes, setDraftPropertyTypes] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('rastreapisos_selected_types_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string')
        : [];
    } catch {
      return [];
    }
  });
  const [appliedPropertyTypes, setAppliedPropertyTypes] = useState<string[]>(
    draftPropertyTypes
  );
  const noAnswerUserKey = user ? user.uid || user.email : '';
  const [noAnswerIds, setNoAnswerIds] = useState<string[]>([]);
  const [draftHideNoAnswer, setDraftHideNoAnswer] = useState(false);
  const [appliedHideNoAnswer, setAppliedHideNoAnswer] = useState(false);
  const [rejectedIds, setRejectedIds] = useState<string[]>([]);
  const [draftHideRejected, setDraftHideRejected] = useState(false);
  const [appliedHideRejected, setAppliedHideRejected] = useState(false);

  useEffect(() => {
    if (!noAnswerUserKey) {
      setNoAnswerIds([]);
      setDraftHideNoAnswer(false);
      setAppliedHideNoAnswer(false);
      setRejectedIds([]);
      setDraftHideRejected(false);
      setAppliedHideRejected(false);
      return;
    }
    setNoAnswerIds(loadNoAnswerIds(noAnswerUserKey));
    const savedHide = loadHideNoAnswer(noAnswerUserKey);
    setDraftHideNoAnswer(savedHide);
    setAppliedHideNoAnswer(savedHide);
    setRejectedIds(loadRejectedIds(noAnswerUserKey));
    const savedHideRejected = loadHideRejected(noAnswerUserKey);
    setDraftHideRejected(savedHideRejected);
    setAppliedHideRejected(savedHideRejected);
  }, [noAnswerUserKey]);

  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [visibleCount, setVisibleCount] = useState(30);

  // Dynamic catalog listings & live CSV synchronizer state
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() =>
    loadSyncConfig()
  );
  const [catalogListings, setCatalogListings] = useState<PropertyListing[]>(
    () => {
      const cached = loadCachedSyncedListings();
      if (!cached) return PROPERTY_LISTINGS;
      const bundledUrlById = new Map<string, string>();
      const bundledUrlByFingerprint = new Map<string, string>();
      for (const item of PROPERTY_LISTINGS) {
        if (item.listingUrl) {
          bundledUrlById.set(item.id, item.listingUrl);
          bundledUrlByFingerprint.set(
            buildListingFingerprint(item),
            item.listingUrl
          );
        }
      }
      return cached.map((item) => {
        if (item.listingUrl) return item;
        const matchedUrl =
          bundledUrlById.get(item.id) ||
          bundledUrlByFingerprint.get(buildListingFingerprint(item));
        return matchedUrl ? { ...item, listingUrl: matchedUrl } : item;
      });
    }
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const isSyncingRef = useRef(false);
  const hasSyncedOnMountRef = useRef(false);
  const catalogRef = useRef(catalogListings);
  catalogRef.current = catalogListings;

  // Sidebar visibility
  const [desktopFiltersVisible, setDesktopFiltersVisible] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Modals & toast
  const [contactListing, setContactListing] = useState<PropertyListing | null>(
    null
  );
  const [whatsappListing, setWhatsappListing] =
    useState<PropertyListing | null>(null);
  const [descriptionListing, setDescriptionListing] =
    useState<PropertyListing | null>(null);
  const [pendingCategoryConfirm, setPendingCategoryConfirm] = useState<{
    listing: PropertyListing;
    category: UserListingCategory;
  } | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] =
    useState<UpgradeModalReason>('contact');
  const [promoInvoiceId, setPromoInvoiceId] = useState<string | null>(null);
  const [promoInvoiceMode, setPromoInvoiceMode] = useState<'view' | 'pay'>('pay');
  const [promoAutoPrint, setPromoAutoPrint] = useState(false);

  // Admin preview toggle (starts in Cliente view as requested so admin can verify client UX)
  const [previewAsClient, setPreviewAsClient] = useState(true);
  // Safe downgrade-only preview toggle so Premium users can test Freemium upgrade popups
  const [previewAsFreemium, setPreviewAsFreemium] = useState(false);
  const [promoPressureLevel, setPromoPressureLevel] = useState<number>(() =>
    loadPromoPressureLevel()
  );
  const [testPromoTrigger, setTestPromoTrigger] = useState(0);

  const handleChangePromoPressureLevel = useCallback((nextLevel: number) => {
    const saved = savePromoPressureLevel(nextLevel);
    setPromoPressureLevel(saved);
  }, []);

  // Strict admin check based on signed-in account email (cannot be spoofed from profile dropdown)
  const isAdmin = ADMIN_EMAILS.has((user?.email || '').trim().toLowerCase());
  const isClientPreview = isAdmin && previewAsClient;
  const effectiveIsAdmin = isAdmin && !isClientPreview;
  const showAdminCsvControls =
    effectiveIsAdmin && accountData?.profile.role === 'central';
  const showAddedAtInfo = Boolean(
    !isClientPreview &&
      (effectiveIsAdmin ||
        accountData?.profile.role === 'distribuidor' ||
        accountData?.profile.role === 'afiliado')
  );
  const canToggleFreemiumPreview = Boolean(
    accountData && (accountData.profile.plan === 'premium' || isAdmin)
  );
  const isFreemiumRestricted = Boolean(
    accountData &&
      (accountData.profile.plan === 'freemium' || previewAsFreemium) &&
      !effectiveIsAdmin
  );

  const promoUserKey = user?.uid || user?.email || 'guest';
  const [promoNow, setPromoNow] = useState<number>(() => Date.now());
  const promoStartedAt = useMemo(
    () => (isFreemiumRestricted ? getOrInitPromoStartTime(promoUserKey) : promoNow),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isFreemiumRestricted, promoUserKey]
  );
  const promoOffer = useMemo(
    () => getPromoOfferState(promoNow, promoStartedAt),
    [promoNow, promoStartedAt]
  );
  const prevPromoStageRef = useRef<PromoOfferStage | null>(null);

  useEffect(() => {
    if (!isFreemiumRestricted) {
      prevPromoStageRef.current = null;
      return;
    }
    setPromoNow(Date.now());
    const timer = window.setInterval(() => {
      setPromoNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isFreemiumRestricted, promoUserKey]);

  useEffect(() => {
    if (!isFreemiumRestricted) return;
    const prev = prevPromoStageRef.current;
    if (prev && prev !== promoOffer.stage) {
      if (prev === 'flash_10' && promoOffer.stage === 'promo_25') {
        setToast({
          message:
            'La oferta de 5 min ha finalizado. Ahora tienes una oferta especial del 50 % (25 €) durante 24 horas.',
        });
      } else if (prev === 'promo_25' && promoOffer.stage === 'regular_50') {
        setToast({
          message:
            'La oferta del 50 % ha finalizado. El precio habitual del servicio es de 50 €.',
        });
      }
    }
    prevPromoStageRef.current = promoOffer.stage;
  }, [isFreemiumRestricted, promoOffer.stage]);

  const openAuthModal = (mode: AuthModalMode) => {
    setAuthError(null);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const showToast = (next: ToastState) => {
    setToast(next);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    setVisibleCount(30);
  }, [appliedFilters, sortBy]);

  const performSync = useCallback(
    async (
      url: string,
      opts?: {
        silent?: boolean;
        autoSyncEnabled?: boolean;
        intervalMinutes?: number;
      }
    ) => {
      if (isSyncingRef.current) return;
      isSyncingRef.current = true;
      setIsSyncing(true);

      const nextAuto = opts?.autoSyncEnabled;
      const nextInterval = opts?.intervalMinutes;

      setSyncConfig((prev) => {
        const updated: SyncConfig = {
          ...prev,
          sourceUrl: url.trim(),
          autoSyncEnabled: nextAuto ?? prev.autoSyncEnabled,
          intervalMinutes: nextInterval ?? prev.intervalMinutes,
          lastStatus: 'syncing',
          lastError: null,
        };
        saveSyncConfig(updated);
        return updated;
      });

      try {
        const result = await syncListingsFromUrl(url, catalogRef.current);
        setCatalogListings(result.listings);
        saveCachedSyncedListings(result.listings);
        setSyncConfig((prev) => {
          const updated: SyncConfig = {
            ...prev,
            sourceUrl: url.trim(),
            autoSyncEnabled: nextAuto ?? prev.autoSyncEnabled,
            intervalMinutes: nextInterval ?? prev.intervalMinutes,
            lastSyncedAt: result.fetchedAt,
            lastNewItemsAt:
              result.addedCount > 0 ? result.fetchedAt : prev.lastNewItemsAt,
            lastStatus: 'ok',
            lastError: null,
            lastTotalCount: result.listings.length,
            lastAddedCount: result.addedCount,
            lastDuplicatesRemoved: result.duplicatesRemoved,
            mode: 'url',
          };
          saveSyncConfig(updated);
          return updated;
        });

        if (!opts?.silent || result.addedCount > 0 || result.removedCount > 0) {
          const dupNote =
            result.duplicatesRemoved > 0
              ? `, ${result.duplicatesRemoved} repetidos cribados`
              : '';
          const parts: string[] = [];
          if (result.addedCount > 0) parts.push(`+${result.addedCount} nuevos`);
          if (result.removedCount > 0) parts.push(`-${result.removedCount} eliminados`);
          showToast({
            message:
              parts.length > 0
                ? `Actualizado: ${parts.join(', ')} (${result.listings.length} total${dupNote}).`
                : `Sincronizado (${result.listings.length} anuncios, sin novedades${dupNote}).`,
          });
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudo sincronizar el listado CSV.';
        setSyncConfig((prev) => {
          const updated: SyncConfig = {
            ...prev,
            lastStatus: 'error',
            lastError: message,
          };
          saveSyncConfig(updated);
          return updated;
        });
        if (!opts?.silent) {
          showToast({ message });
        }
      } finally {
        isSyncingRef.current = false;
        setIsSyncing(false);
      }
    },
    []
  );

  // Auto-sync on mount, on interval, and when returning to the tab
  useEffect(() => {
    if (
      syncConfig.mode !== 'url' ||
      !syncConfig.sourceUrl ||
      !syncConfig.autoSyncEnabled
    ) {
      return;
    }

    const intervalMs = Math.max(1, syncConfig.intervalMinutes) * 60 * 1000;

    // Always perform one silent check on mount so refresh immediately reflects live Sheet additions/deletions
    const lastMs = syncConfig.lastSyncedAt
      ? new Date(syncConfig.lastSyncedAt).getTime()
      : 0;
    if (!hasSyncedOnMountRef.current || Date.now() - lastMs >= intervalMs) {
      hasSyncedOnMountRef.current = true;
      void performSync(syncConfig.sourceUrl, { silent: true });
    }

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void performSync(syncConfig.sourceUrl, { silent: true });
      }
    }, intervalMs);

    const handleVisibility = () => {
      if (document.hidden) return;
      const latest = loadSyncConfig();
      const latestMs = latest.lastSyncedAt
        ? new Date(latest.lastSyncedAt).getTime()
        : 0;
      if (
        latest.mode === 'url' &&
        latest.autoSyncEnabled &&
        latest.sourceUrl &&
        Date.now() - latestMs >= intervalMs
      ) {
        void performSync(latest.sourceUrl, { silent: true });
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [
    syncConfig.mode,
    syncConfig.sourceUrl,
    syncConfig.autoSyncEnabled,
    syncConfig.intervalMinutes,
    syncConfig.lastSyncedAt,
    performSync,
  ]);

  const handleUpdateAutoSync = (
    autoSyncEnabled: boolean,
    intervalMinutes: number
  ) => {
    setSyncConfig((prev) => {
      const updated: SyncConfig = {
        ...prev,
        autoSyncEnabled,
        intervalMinutes,
      };
      saveSyncConfig(updated);
      return updated;
    });
  };

  const handleImportCsvFile = async (file: File) => {
    try {
      const text = await file.text();
      const importedAt = new Date().toISOString();
      const parsed = parseRastreaPisosCsv(text, catalogRef.current);
      const merged = mergeSyncedListings(
        catalogRef.current,
        parsed,
        importedAt
      );
      setCatalogListings(merged.listings);
      saveCachedSyncedListings(merged.listings);
      setSyncConfig((prev) => {
        const updated: SyncConfig = {
          ...prev,
          lastSyncedAt: importedAt,
          lastNewItemsAt:
            merged.addedCount > 0 ? importedAt : prev.lastNewItemsAt,
          lastStatus: 'ok',
          lastError: null,
          lastTotalCount: merged.listings.length,
          lastAddedCount: merged.addedCount,
          lastDuplicatesRemoved: merged.duplicatesRemoved,
          mode: 'file',
        };
        saveSyncConfig(updated);
        return updated;
      });
      const dupNote =
        merged.duplicatesRemoved > 0
          ? `, ${merged.duplicatesRemoved} repetidos cribados`
          : '';
      showToast({
        message:
          merged.addedCount > 0
            ? `CSV importado: +${merged.addedCount} nuevos (${merged.listings.length} total${dupNote}).`
            : `CSV importado (${merged.listings.length} anuncios, sin novedades${dupNote}).`,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo leer el archivo CSV.';
      setSyncConfig((prev) => {
        const updated: SyncConfig = {
          ...prev,
          lastStatus: 'error',
          lastError: message,
        };
        saveSyncConfig(updated);
        return updated;
      });
      showToast({ message });
    }
  };

  const handleResetToBundled = () => {
    setCatalogListings(PROPERTY_LISTINGS);
    saveCachedSyncedListings(null);
    const next: SyncConfig = {
      ...DEFAULT_SYNC_CONFIG,
      sourceUrl: '',
      autoSyncEnabled: false,
      mode: 'bundled',
      lastTotalCount: PROPERTY_LISTINGS.length,
    };
    setSyncConfig(next);
    saveSyncConfig(next);
    showToast({
      message: `Listado base restaurado (${PROPERTY_LISTINGS.length} anuncios).`,
    });
  };

  const profileSyncTimerRef = useRef<number | null>(null);
  const listingsSyncTimerRef = useRef<number | null>(null);
  const pendingProfileSyncRef = useRef<UserAccountData | null>(null);
  const pendingListingsSyncRef = useRef<UserAccountData | null>(null);

  const flushCloudTimers = () => {
    if (profileSyncTimerRef.current !== null) {
      window.clearTimeout(profileSyncTimerRef.current);
      profileSyncTimerRef.current = null;
    }
    if (listingsSyncTimerRef.current !== null) {
      window.clearTimeout(listingsSyncTimerRef.current);
      listingsSyncTimerRef.current = null;
    }
    pendingProfileSyncRef.current = null;
    pendingListingsSyncRef.current = null;
  };

  useEffect(() => {
    return () => flushCloudTimers();
  }, []);

  const scheduleProfileSync = (next: UserAccountData) => {
    pendingProfileSyncRef.current = next;
    if (profileSyncTimerRef.current !== null) {
      window.clearTimeout(profileSyncTimerRef.current);
    }
    profileSyncTimerRef.current = window.setTimeout(() => {
      profileSyncTimerRef.current = null;
      const snapshot = pendingProfileSyncRef.current;
      pendingProfileSyncRef.current = null;
      if (snapshot) {
        void syncProfileAndFiltersToFirestore(snapshot).catch(() => {});
      }
    }, 1000);
  };

  const scheduleListingsSync = (next: UserAccountData) => {
    pendingListingsSyncRef.current = next;
    if (listingsSyncTimerRef.current !== null) {
      window.clearTimeout(listingsSyncTimerRef.current);
    }
    listingsSyncTimerRef.current = window.setTimeout(() => {
      listingsSyncTimerRef.current = null;
      const snapshot = pendingListingsSyncRef.current;
      pendingListingsSyncRef.current = null;
      if (snapshot) {
        void syncListingsStateToFirestore(snapshot).catch(() => {});
      }
    }, 1000);
  };

  const hydrateCloudAccount = async (
    signedInUser: AuthSessionUser,
    localFallback: UserAccountData
  ) => {
    if (signedInUser.provider === 'local') return;
    try {
      const cloudData = await loadUserAccountFromFirestore(
        signedInUser,
        localFallback
      );
      setAccountData(cloudData);
      setDraftFilters(cloudData.lastFilters);
      setAppliedFilters(cloudData.lastFilters);
    } catch {
      // Structured error already logged inside handleFirestoreError; keep local cache visible.
    }
  };

  // Listen to Firebase auth state and restore local manual account session if active
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setDriveToken(token);
        const loaded = loadUserAccountData(signedInUser);
        setAccountData(loaded);
        setDraftFilters(loaded.lastFilters);
        setAppliedFilters(loaded.lastFilters);
        setAuthModalOpen(false);
        setIsCheckingAuth(false);
        void hydrateCloudAccount(signedInUser, loaded);
      },
      () => {
        const localUser = loadLocalSession();
        if (localUser) {
          setUser(localUser);
          setDriveToken(null);
          const loaded = loadUserAccountData(localUser);
          setAccountData(loaded);
          setDraftFilters(loaded.lastFilters);
          setAppliedFilters(loaded.lastFilters);
          setAuthModalOpen(false);
          setIsCheckingAuth(false);
          return;
        }
        flushCloudTimers();
        setUser(null);
        setDriveToken(null);
        setAccountData(null);
        setCurrentView('buscar');
        setAuthModalMode('login');
        setAuthModalOpen(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const updateAccountData = (
    updater: (prev: UserAccountData) => UserAccountData,
    options?: { skipCloudSync?: boolean }
  ) => {
    setAccountData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      if (next === prev) return prev;
      saveUserAccountData(next);
      if (!options?.skipCloudSync && user && user.provider !== 'local') {
        const profileOrFiltersChanged =
          next.profile !== prev.profile || next.lastFilters !== prev.lastFilters;
        const listingsChanged =
          next.favorites !== prev.favorites ||
          next.contacted !== prev.contacted ||
          next.discarded !== prev.discarded ||
          next.unavailable !== prev.unavailable ||
          next.rented !== prev.rented ||
          next.contactedAt !== prev.contactedAt ||
          next.notes !== prev.notes ||
          next.whatsappMessages !== prev.whatsappMessages ||
          next.whatsappSentAt !== prev.whatsappSentAt;
        if (profileOrFiltersChanged) {
          scheduleProfileSync(next);
        }
        if (listingsChanged) {
          scheduleListingsSync(next);
        }
      }
      return next;
    });
  };

  const ensureSignedIn = (): boolean => {
    if (!user || !accountData) {
      openAuthModal('login');
      return false;
    }
    return true;
  };

  const googleAttemptRef = useRef(0);

  const handleCancelGoogleSignIn = () => {
    googleAttemptRef.current += 1;
    resetGoogleSignInState();
    setIsAuthBusy(false);
    setAuthError(
      'Se canceló la espera. Vuelve a pulsar el botón de Google y completa los pasos en la ventana emergente (o prueba con correo y contraseña).'
    );
  };

  const handleGoogleSignIn = async () => {
    const attemptId = ++googleAttemptRef.current;
    setIsAuthBusy(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      if (attemptId !== googleAttemptRef.current) return;
      clearLocalSession();
      setUser(result.user);
      setDriveToken(result.accessToken);
      const loaded = loadUserAccountData(result.user);
      setAccountData(loaded);
      setDraftFilters(loaded.lastFilters);
      setAppliedFilters(loaded.lastFilters);
      setAuthModalOpen(false);
      void hydrateCloudAccount(result.user, loaded);
      showToast({
        message: `Bienvenido, ${result.user.displayName}.`,
      });
    } catch (err) {
      if (attemptId !== googleAttemptRef.current) return;
      setAuthError(translateAuthError(err));
    } finally {
      if (attemptId === googleAttemptRef.current) {
        setIsAuthBusy(false);
      }
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setIsAuthBusy(true);
    setAuthError(null);
    try {
      const signedInUser = await emailSignIn(email, password);
      setUser(signedInUser);
      const loaded = loadUserAccountData(signedInUser);
      setAccountData(loaded);
      setDraftFilters(loaded.lastFilters);
      setAppliedFilters(loaded.lastFilters);
      setAuthModalOpen(false);
      void hydrateCloudAccount(signedInUser, loaded);
      showToast({ message: `Has entrado como ${signedInUser.email}.` });
    } catch (err) {
      setAuthError(translateAuthError(err));
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleEmailSignUp = async (
    displayName: string,
    email: string,
    phone: string,
    password: string
  ) => {
    setIsAuthBusy(true);
    setAuthError(null);
    try {
      const createdUser = await emailSignUp(displayName, email, password);
      setUser(createdUser);
      const loaded = loadUserAccountData(createdUser);
      const withPhone: UserAccountData = {
        ...loaded,
        profile: {
          ...loaded.profile,
          displayName: displayName.trim() || loaded.profile.displayName,
          phone: phone.trim() || loaded.profile.phone,
        },
      };
      saveUserAccountData(withPhone);
      setAccountData(withPhone);
      setDraftFilters(withPhone.lastFilters);
      setAppliedFilters(withPhone.lastFilters);
      setAuthModalOpen(false);
      void hydrateCloudAccount(createdUser, withPhone);
      showToast({
        message: `Cuenta creada para ${createdUser.email}.`,
      });
    } catch (err) {
      setAuthError(translateAuthError(err));
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setDriveToken(null);
    setAccountData(null);
    setCurrentView('buscar');
    setPreviewAsFreemium(false);
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    openAuthModal('login');
  };

  const handleConnectDrive = async () => {
    const token = await reconnectGoogleDrive();
    setDriveToken(token);
    showToast({ message: 'Google Drive conectado correctamente.' });
  };

  const handleDriveAuthExpired = () => {
    clearAccessToken();
    setDriveToken(null);
  };

  // Cascading location filter options from active catalog
  const provinces = useMemo(
    () => Array.from(new Set(catalogListings.map((p) => p.province))).sort(),
    [catalogListings]
  );

  const cities = useMemo(() => {
    const source =
      draftFilters.provinces.length > 0
        ? catalogListings.filter((p) =>
            draftFilters.provinces.includes(p.province)
          )
        : catalogListings;
    return Array.from(new Set(source.map((p) => p.city))).sort();
  }, [catalogListings, draftFilters.provinces]);

  const neighborhoods = useMemo(() => {
    const source = catalogListings.filter((p) => {
      if (
        draftFilters.provinces.length > 0 &&
        !draftFilters.provinces.includes(p.province)
      ) {
        return false;
      }
      if (
        draftFilters.cities.length > 0 &&
        !draftFilters.cities.includes(p.city)
      ) {
        return false;
      }
      return true;
    });
    return Array.from(new Set(source.map((p) => p.neighborhood))).sort();
  }, [catalogListings, draftFilters.provinces, draftFilters.cities]);

  const availableDates = useMemo(
    () => getAvailablePublicationDates(catalogListings),
    [catalogListings]
  );

  const lists = accountData || EMPTY_LISTS;

  // Count how many distinct listings share each normalized 9-digit owner phone
  const { ownerAdCounts, repeatedOwnersCount } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of catalogListings) {
      const ph = normalizePhoneDigits(item.phoneFull);
      if (!ph) continue;
      counts.set(ph, (counts.get(ph) || 0) + 1);
    }
    let repeated = 0;
    for (const c of counts.values()) {
      if (c > 1) repeated += 1;
    }
    return { ownerAdCounts: counts, repeatedOwnersCount: repeated };
  }, [catalogListings]);

  // Shared helper so live facet counts and visibleListings stay strictly in sync
  const matchesFilterItem = useCallback(
    (
      item: PropertyListing,
      filters: FilterState,
      options?: {
        selectedOperations?: string[];
        selectedPropertyTypes?: string[];
        hideNoAnswer?: boolean;
        hideRejected?: boolean;
        ignoreOperations?: boolean;
        ignoreType?: boolean;
        ignoreProvinces?: boolean;
        ignoreCities?: boolean;
        ignoreNeighborhoods?: boolean;
        ignoreDates?: boolean;
        ignoreOwnerRepeat?: boolean;
      }
    ): boolean => {
      const hasPhoneLookup = filters.phoneQuery.replace(/\D/g, '').length > 0;
      const hasRefLookup = filters.referenceQuery.trim().length > 0;
      if (hasPhoneLookup || hasRefLookup) {
        if (hasPhoneLookup && !matchesPhoneQuery(item, filters.phoneQuery)) {
          return false;
        }
        if (hasRefLookup && !matchesReferenceQuery(item, filters.referenceQuery)) {
          return false;
        }
        return true;
      }

      if (
        !shouldShowListingByStatus(
          {
            isFavorite: lists.favorites.includes(item.id),
            isContacted: lists.contacted.includes(item.id),
            hasWhatsAppMessage: Boolean(lists.whatsappMessages?.[item.id]),
            isDiscarded: lists.discarded.includes(item.id),
            isUnavailable: lists.unavailable.includes(item.id),
            isRented: lists.rented.includes(item.id),
          },
          filters
        )
      ) {
        return false;
      }

      if (options?.hideNoAnswer && noAnswerIds.includes(item.id)) {
        return false;
      }

      if (options?.hideRejected && rejectedIds.includes(item.id)) {
        return false;
      }

      const activeOps = options?.selectedOperations ?? [];
      if (!options?.ignoreOperations && activeOps.length > 0) {
        if (!activeOps.includes(getListingOperationLabel())) {
          return false;
        }
      }

      const activeTypes = options?.selectedPropertyTypes ?? [];
      if (!options?.ignoreType) {
        if (activeTypes.length > 0) {
          const itemSubType = getListingSubTypeLabel(item);
          if (!activeTypes.includes(itemSubType)) return false;
        } else if (filters.type) {
          if (item.type !== filters.type) return false;
        }
      }

      if (!options?.ignoreOwnerRepeat && filters.ownerRepeatFilter === 'repeated') {
        const ph = normalizePhoneDigits(item.phoneFull);
        if ((ownerAdCounts.get(ph) || 0) < 2) return false;
      }

      if (
        !options?.ignoreProvinces &&
        filters.provinces.length > 0 &&
        !filters.provinces.includes(item.province)
      ) {
        return false;
      }
      if (
        !options?.ignoreCities &&
        filters.cities.length > 0 &&
        !filters.cities.includes(item.city)
      ) {
        return false;
      }
      if (
        !options?.ignoreNeighborhoods &&
        filters.neighborhoods.length > 0 &&
        !filters.neighborhoods.includes(item.neighborhood)
      ) {
        return false;
      }

      if (filters.minPrice) {
        const min = Number(filters.minPrice);
        if (!Number.isNaN(min) && item.price < min) return false;
      }
      if (filters.maxPrice) {
        const max = Number(filters.maxPrice);
        if (!Number.isNaN(max) && item.price > max) return false;
      }

      if (
        !options?.ignoreDates &&
        !matchesPublicationDateRange(
          item.publishedDate,
          filters.publicationDateFrom,
          filters.publicationDateTo
        )
      ) {
        return false;
      }

      return true;
    },
    [lists, noAnswerIds, rejectedIds, ownerAdCounts]
  );

  const appliedHasDirectLookup =
    appliedFilters.phoneQuery.replace(/\D/g, '').length > 0 ||
    appliedFilters.referenceQuery.trim().length > 0;

  // Live faceted counts for the filter drawer/sidebar based on draftFilters
  const facetCounts = useMemo<FilterFacetCounts>(() => {
    const draftHasDirectLookup =
      draftFilters.phoneQuery.replace(/\D/g, '').length > 0 ||
      draftFilters.referenceQuery.trim().length > 0;
    const dedupeByPhone =
      !draftHasDirectLookup && draftFilters.ownerRepeatFilter === 'unique';
    const countItems = (items: PropertyListing[], forceUnique = false): number => {
      if (!forceUnique && !dedupeByPhone) return items.length;
      const seenPhones = new Set<string>();
      let count = 0;
      for (const item of items) {
        const ph = normalizePhoneDigits(item.phoneFull);
        if (!ph) {
          count += 1;
          continue;
        }
        if (!seenPhones.has(ph)) {
          seenPhones.add(ph);
          count += 1;
        }
      }
      return count;
    };

    const countByKey = (
      items: PropertyListing[],
      getKey: (item: PropertyListing) => string | null
    ): Record<string, number> => {
      const buckets = new Map<string, PropertyListing[]>();
      for (const item of items) {
        const key = getKey(item);
        if (!key) continue;
        const arr = buckets.get(key);
        if (arr) {
          arr.push(item);
        } else {
          buckets.set(key, [item]);
        }
      }
      const result: Record<string, number> = {};
      for (const [key, group] of buckets.entries()) {
        result[key] = countItems(group);
      }
      return result;
    };

    const draftSelectionOpts = {
      selectedOperations: draftOperations,
      selectedPropertyTypes: draftPropertyTypes,
      hideNoAnswer: draftHideNoAnswer,
      hideRejected: draftHideRejected,
    };

    const provinceBase = catalogListings.filter((item) =>
      matchesFilterItem(item, draftFilters, {
        ...draftSelectionOpts,
        ignoreProvinces: true,
        ignoreCities: true,
        ignoreNeighborhoods: true,
      })
    );
    const cityBase = catalogListings.filter((item) =>
      matchesFilterItem(item, draftFilters, {
        ...draftSelectionOpts,
        ignoreCities: true,
        ignoreNeighborhoods: true,
      })
    );
    const neighborhoodBase = catalogListings.filter((item) =>
      matchesFilterItem(item, draftFilters, {
        ...draftSelectionOpts,
        ignoreNeighborhoods: true,
      })
    );
    const dateBase = catalogListings.filter((item) =>
      matchesFilterItem(item, draftFilters, {
        ...draftSelectionOpts,
        ignoreDates: true,
      })
    );
    const ownerBase = catalogListings.filter((item) =>
      matchesFilterItem(item, draftFilters, {
        ...draftSelectionOpts,
        ignoreOwnerRepeat: true,
      })
    );

    const exactMatches = catalogListings.filter((item) =>
      matchesFilterItem(item, draftFilters, draftSelectionOpts)
    );

    const contactedBase = catalogListings.filter(
      (item) =>
        matchesFilterItem(
          item,
          { ...draftFilters, hideContacted: false },
          draftSelectionOpts
        ) &&
        lists.contacted.includes(item.id) &&
        !lists.whatsappMessages?.[item.id]
    );
    const noAnswerBase = catalogListings.filter(
      (item) =>
        matchesFilterItem(item, draftFilters, {
          ...draftSelectionOpts,
          hideNoAnswer: false,
        }) && noAnswerIds.includes(item.id)
    );
    const discardedBase = catalogListings.filter(
      (item) =>
        matchesFilterItem(
          item,
          { ...draftFilters, hideDiscarded: false },
          draftSelectionOpts
        ) && lists.discarded.includes(item.id)
    );
    const unavailableBase = catalogListings.filter(
      (item) =>
        matchesFilterItem(
          item,
          { ...draftFilters, hideUnavailable: false },
          draftSelectionOpts
        ) && lists.unavailable.includes(item.id)
    );
    const rejectedBase = catalogListings.filter(
      (item) =>
        matchesFilterItem(item, draftFilters, {
          ...draftSelectionOpts,
          hideRejected: false,
        }) && rejectedIds.includes(item.id)
    );
    const favoritesBase = catalogListings.filter(
      (item) =>
        matchesFilterItem(
          item,
          { ...draftFilters, onlyFavorites: false },
          draftSelectionOpts
        ) && lists.favorites.includes(item.id)
    );

    const ownerRepeatedItems = ownerBase.filter((item) => {
      const ph = normalizePhoneDigits(item.phoneFull);
      return (ownerAdCounts.get(ph) || 0) >= 2;
    });

    const operationsBase = catalogListings.filter((item) =>
      matchesFilterItem(item, draftFilters, {
        ...draftSelectionOpts,
        ignoreOperations: true,
      })
    );
    const typeBase = catalogListings.filter((item) =>
      matchesFilterItem(item, draftFilters, {
        ...draftSelectionOpts,
        ignoreType: true,
      })
    );

    return {
      total: countItems(exactMatches),
      operations: countByKey(operationsBase, () => getListingOperationLabel()),
      propertyTypes: countByKey(typeBase, (item) =>
        getListingSubTypeLabel(item)
      ),
      provinces: countByKey(provinceBase, (item) => item.province),
      cities: countByKey(cityBase, (item) => item.city),
      neighborhoods: countByKey(neighborhoodBase, (item) => item.neighborhood),
      dates: countByKey(dateBase, (item) =>
        normalizeSpanishDate(item.publishedDate)
      ),
      contacted: countItems(contactedBase),
      noAnswer: countItems(noAnswerBase),
      discarded: countItems(discardedBase),
      unavailable: countItems(unavailableBase),
      rejected: countItems(rejectedBase),
      favorites: countItems(favoritesBase),
      ownerAll: ownerBase.length,
      ownerUnique: countItems(ownerBase, true),
      ownerRepeated: ownerRepeatedItems.length,
    };
  }, [
    catalogListings,
    draftFilters,
    draftOperations,
    draftPropertyTypes,
    draftHideNoAnswer,
    draftHideRejected,
    lists,
    noAnswerIds,
    rejectedIds,
    matchesFilterItem,
    ownerAdCounts,
  ]);

  // Filtered & sorted listings strictly isolated per signed-in user
  const visibleListings = useMemo(() => {
    const filtered = catalogListings.filter((item) =>
      matchesFilterItem(item, appliedFilters, {
        selectedOperations: appliedOperations,
        selectedPropertyTypes: appliedPropertyTypes,
        hideNoAnswer: appliedHideNoAnswer,
        hideRejected: appliedHideRejected,
      })
    );

    const sorted = [...filtered];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price);
    } else {
      sorted.sort((a, b) => {
        const keyA = parseSpanishDateKey(a.publishedDate) ?? -1;
        const keyB = parseSpanishDateKey(b.publishedDate) ?? -1;
        if (keyB !== keyA) return keyB - keyA;
        const addA = a.addedAt ? new Date(a.addedAt).getTime() : 0;
        const addB = b.addedAt ? new Date(b.addedAt).getTime() : 0;
        if (addB !== addA) return addB - addA;
        return a.daysAgo - b.daysAgo;
      });
    }

    if (!appliedHasDirectLookup && appliedFilters.ownerRepeatFilter === 'unique') {
      const seenPhones = new Set<string>();
      return sorted.filter((item) => {
        const ph = normalizePhoneDigits(item.phoneFull);
        if (!ph) return true;
        if (seenPhones.has(ph)) return false;
        seenPhones.add(ph);
        return true;
      });
    }

    return sorted;
  }, [
    catalogListings,
    appliedFilters,
    appliedOperations,
    appliedPropertyTypes,
    appliedHideNoAnswer,
    appliedHideRejected,
    appliedHasDirectLookup,
    matchesFilterItem,
    sortBy,
  ]);

  const priceStats = useMemo(
    () => calculateCategoryPriceStats(visibleListings),
    [visibleListings]
  );

  const sketchMap = useMemo(
    () => assignListingSketches(visibleListings),
    [visibleListings]
  );

  // Per-user list mutations (prompt login modal if signed out)
  const handleToggleFavorite = (id: string) => {
    if (!ensureSignedIn()) return;
    updateAccountData((prev) => {
      const exists = prev.favorites.includes(id);
      const favorites = exists
        ? prev.favorites.filter((x) => x !== id)
        : [id, ...prev.favorites];
      showToast({
        message: exists
          ? 'Quitado de tus favoritos.'
          : 'Guardado en tus favoritos.',
        actionLabel: exists ? undefined : 'Ver',
        actionView: exists ? undefined : 'favoritos',
      });
      return { ...prev, favorites };
    });
  };

  const applyToggleCategory = (id: string, category: UserListingCategory) => {
    updateAccountData((prev) => {
      const currentList = prev[category];
      const alreadyIn = currentList.includes(id);

      const next: UserAccountData = {
        ...prev,
        [category]: alreadyIn
          ? currentList.filter((x) => x !== id)
          : [id, ...currentList],
      };

      if (category === 'contacted' && !alreadyIn) {
        next.contactedAt = {
          ...prev.contactedAt,
          [id]: new Date().toISOString(),
        };
      }

      if (
        !alreadyIn &&
        (category === 'discarded' ||
          category === 'unavailable' ||
          category === 'rented')
      ) {
        if (category !== 'discarded') {
          next.discarded = prev.discarded.filter((x) => x !== id);
        }
        if (category !== 'unavailable') {
          next.unavailable = prev.unavailable.filter((x) => x !== id);
        }
        if (category !== 'rented') {
          next.rented = prev.rented.filter((x) => x !== id);
        }
      }

      const meta = CATEGORY_TO_META[category];
      showToast({
        message: alreadyIn
          ? `Anuncio devuelto desde ${meta.label} a tu listado.`
          : category === 'contacted' && !appliedFilters.hideContacted
          ? 'Anuncio marcado como «Ya he contactado» y resaltado en gris oscuro en tu listado.'
          : `Movido a ${meta.label} (solo para tu cuenta).`,
        actionLabel: alreadyIn ? undefined : 'Ver lista',
        actionView: alreadyIn ? undefined : meta.view,
      });

      return next;
    });
  };

  const handleToggleCategory = (id: string, category: UserListingCategory) => {
    if (!ensureSignedIn()) return;
    const alreadyIn = lists[category].includes(id);
    if (alreadyIn) {
      applyToggleCategory(id, category);
      return;
    }
    const targetListing = catalogListings.find((item) => item.id === id);
    if (!targetListing) return;
    setPendingCategoryConfirm({ listing: targetListing, category });
  };

  const handleRestoreListing = (id: string, category: UserListingCategory) => {
    updateAccountData((prev) => ({
      ...prev,
      [category]: prev[category].filter((x) => x !== id),
    }));
    showToast({ message: 'Anuncio restaurado a tu listado principal.' });
  };

  const handleToggleNoAnswer = (id: string) => {
    if (!ensureSignedIn()) return;
    const alreadyIn = noAnswerIds.includes(id);
    const next = alreadyIn
      ? noAnswerIds.filter((x) => x !== id)
      : [id, ...noAnswerIds];
    setNoAnswerIds(next);
    if (noAnswerUserKey) saveNoAnswerIds(noAnswerUserKey, next);
    showToast({
      message: alreadyIn
        ? 'Anuncio quitado de «No contesta».'
        : appliedHideNoAnswer
        ? 'Movido a «No contesta» y oculto de tu listado (solo para tu cuenta).'
        : 'Anuncio marcado como «No contesta» y añadido a tu lista en Mi cuenta.',
      actionLabel: alreadyIn ? undefined : 'Ver lista',
      actionView: alreadyIn ? undefined : 'no-contesta',
    });
  };

  const handleRestoreNoAnswer = (id: string) => {
    const next = noAnswerIds.filter((x) => x !== id);
    setNoAnswerIds(next);
    if (noAnswerUserKey) saveNoAnswerIds(noAnswerUserKey, next);
    showToast({ message: 'Anuncio quitado de «No contesta».' });
  };

  const handleToggleRejected = (id: string) => {
    if (!ensureSignedIn()) return;
    const alreadyIn = rejectedIds.includes(id);
    const next = alreadyIn
      ? rejectedIds.filter((x) => x !== id)
      : [id, ...rejectedIds];
    setRejectedIds(next);
    if (noAnswerUserKey) saveRejectedIds(noAnswerUserKey, next);
    showToast({
      message: alreadyIn
        ? 'Anuncio quitado de «Me rechaza».'
        : appliedHideRejected
        ? 'Movido a «Me rechaza» y oculto de tu listado (solo para tu cuenta).'
        : 'Anuncio marcado como «Me rechaza» y añadido a tu lista en Mi cuenta.',
      actionLabel: alreadyIn ? undefined : 'Ver lista',
      actionView: alreadyIn ? undefined : 'me-rechaza',
    });
  };

  const handleRestoreRejected = (id: string) => {
    const next = rejectedIds.filter((x) => x !== id);
    setRejectedIds(next);
    if (noAnswerUserKey) saveRejectedIds(noAnswerUserKey, next);
    showToast({ message: 'Anuncio quitado de «Me rechaza».' });
  };

  const handleOpenContact = (listing: PropertyListing) => {
    if (!ensureSignedIn()) return;
    if (isFreemiumRestricted) {
      setUpgradeReason('contact');
      setUpgradeModalOpen(true);
      return;
    }
    setContactListing(listing);
  };

  const handleOpenWhatsApp = (listing: PropertyListing) => {
    if (!ensureSignedIn()) return;
    if (isFreemiumRestricted) {
      setUpgradeReason('whatsapp');
      setUpgradeModalOpen(true);
      return;
    }
    setWhatsappListing(listing);
  };

  const handleOpenPhotos = (listing: PropertyListing) => {
    if (!ensureSignedIn()) return;
    if (isFreemiumRestricted) {
      setUpgradeReason('photos');
      setUpgradeModalOpen(true);
      return;
    }
    setContactListing(listing);
  };

  const handleOpenDescription = (listing: PropertyListing) => {
    if (!ensureSignedIn()) return;
    if (isFreemiumRestricted) {
      setUpgradeReason('description');
      setUpgradeModalOpen(true);
      return;
    }
    setDescriptionListing(listing);
  };

  const handleStartPromoUpgrade = () => {
    if (!ensureSignedIn() || !accountData) return;
    setUpgradeModalOpen(false);
    const activePrice = promoOffer.price;
    const activeConcept = promoOffer.concept;
    const existingPendingPromo = accountData.invoices.find(
      (inv) => inv.status === 'Pendiente' && inv.amount === activePrice
    );
    if (existingPendingPromo) {
      setPromoInvoiceId(existingPendingPromo.id);
      setPromoInvoiceMode('pay');
      setPromoAutoPrint(false);
      return;
    }
    const promoInvoice = createPendingInvoice(
      accountData.invoices,
      activeConcept,
      activePrice
    );
    updateAccountData(
      (prev) => ({
        ...prev,
        invoices: [promoInvoice, ...prev.invoices],
      }),
      { skipCloudSync: true }
    );
    if (user && user.provider !== 'local') {
      void createInvoiceInFirestore(user.uid, promoInvoice).catch(() => {});
    }
    setPromoInvoiceId(promoInvoice.id);
    setPromoInvoiceMode('pay');
    setPromoAutoPrint(false);
  };

  const handleWhatsAppSent = (listingId: string, sentMessage: string) => {
    const nowIso = new Date().toISOString();
    updateAccountData((prev) => ({
      ...prev,
      contacted: prev.contacted.includes(listingId)
        ? prev.contacted
        : [listingId, ...prev.contacted],
      contactedAt: {
        ...prev.contactedAt,
        [listingId]: prev.contactedAt[listingId] || nowIso,
      },
      whatsappMessages: {
        ...(prev.whatsappMessages || {}),
        [listingId]: sentMessage,
      },
      whatsappSentAt: {
        ...(prev.whatsappSentAt || {}),
        [listingId]: nowIso,
      },
    }));
    showToast({
      message:
        'Enviado mensaje por WhatsApp. Anuncio marcado como «Ya he contactado» y resaltado en gris oscuro en tu listado.',
    });
  };

  const handleReportRented = (listing: PropertyListing) => {
    if (!ensureSignedIn()) return;
    setPendingCategoryConfirm({ listing, category: 'rented' });
  };

  const handleSaveContact = (
    listingId: string,
    note: string,
    markContacted: boolean
  ) => {
    updateAccountData((prev) => {
      const nextNotes = { ...prev.notes };
      if (note) {
        nextNotes[listingId] = note;
      } else {
        delete nextNotes[listingId];
      }

      const nextContacted =
        markContacted && !prev.contacted.includes(listingId)
          ? [listingId, ...prev.contacted]
          : prev.contacted;

      const nextContactedAt = markContacted
        ? {
            ...prev.contactedAt,
            [listingId]: prev.contactedAt[listingId] || new Date().toISOString(),
          }
        : prev.contactedAt;

      return {
        ...prev,
        notes: nextNotes,
        contacted: nextContacted,
        contactedAt: nextContactedAt,
      };
    });

    showToast({
      message: markContacted
        ? 'Movido a tu lista de Contactados.'
        : 'Nota privada guardada.',
      actionLabel: markContacted ? 'Ver lista' : undefined,
      actionView: markContacted ? 'contactados' : undefined,
    });
  };

  const handleConfirmPendingCategory = () => {
    if (!pendingCategoryConfirm) return;
    applyToggleCategory(
      pendingCategoryConfirm.listing.id,
      pendingCategoryConfirm.category
    );
    setPendingCategoryConfirm(null);
  };

  const handleApplyFilters = () => {
    const syncedType: FilterState['type'] =
      draftPropertyTypes.length === 1 &&
      (draftPropertyTypes[0] === 'Habitación' ||
        draftPropertyTypes[0] === 'Piso' ||
        draftPropertyTypes[0] === 'Estudio' ||
        draftPropertyTypes[0] === 'Ático')
        ? draftPropertyTypes[0]
        : '';
    const nextFilters: FilterState = { ...draftFilters, type: syncedType };

    setDraftFilters(nextFilters);
    setAppliedFilters(nextFilters);
    setAppliedOperations(draftOperations);
    setAppliedPropertyTypes(draftPropertyTypes);
    setAppliedHideNoAnswer(draftHideNoAnswer);
    setAppliedHideRejected(draftHideRejected);
    if (noAnswerUserKey) {
      saveHideNoAnswer(noAnswerUserKey, draftHideNoAnswer);
      saveHideRejected(noAnswerUserKey, draftHideRejected);
    }
    try {
      localStorage.setItem(
        'rastreapisos_selected_ops_v1',
        JSON.stringify(draftOperations)
      );
      localStorage.setItem(
        'rastreapisos_selected_types_v1',
        JSON.stringify(draftPropertyTypes)
      );
    } catch {
      // ignore storage errors
    }
    if (accountData) {
      updateAccountData((prev) => ({
        ...prev,
        lastFilters: nextFilters,
      }));
    }
    setMobileFiltersOpen(false);
    showToast({ message: 'Filtros aplicados.' });
  };

  const handleResetFilters = () => {
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setDraftOperations([]);
    setAppliedOperations([]);
    setDraftPropertyTypes([]);
    setAppliedPropertyTypes([]);
    setDraftHideNoAnswer(false);
    setAppliedHideNoAnswer(false);
    setDraftHideRejected(false);
    setAppliedHideRejected(false);
    if (noAnswerUserKey) {
      saveHideNoAnswer(noAnswerUserKey, false);
      saveHideRejected(noAnswerUserKey, false);
    }
    try {
      localStorage.removeItem('rastreapisos_selected_ops_v1');
      localStorage.removeItem('rastreapisos_selected_types_v1');
    } catch {
      // ignore storage errors
    }
    if (accountData) {
      updateAccountData((prev) => ({
        ...prev,
        lastFilters: DEFAULT_FILTERS,
      }));
    }
    showToast({ message: 'Filtros restablecidos.' });
  };

  const handleUpdateProfile = (
    profile: UserProfile,
    opts?: { previewMode?: 'admin' | 'client' }
  ) => {
    if (isAdmin) {
      if (opts?.previewMode === 'admin') {
        setPreviewAsClient(false);
        setPreviewAsFreemium(false);
      } else if (opts?.previewMode === 'client') {
        setPreviewAsClient(true);
        setPreviewAsFreemium(false);
      }
    }
    updateAccountData((prev) => ({
      ...prev,
      profile: isAdmin
        ? profile
        : {
            ...profile,
            role: prev.profile.role,
            plan: prev.profile.plan,
          },
    }));
  };

  const handleAddSupportMessage = (subject: string, message: string) => {
    const newMsg = {
      id: `msg-${Date.now()}`,
      subject,
      message,
      createdAt: new Date().toISOString(),
    };
    updateAccountData(
      (prev) => ({
        ...prev,
        supportMessages: [newMsg, ...prev.supportMessages],
      }),
      { skipCloudSync: true }
    );
    if (user && user.provider !== 'local') {
      void createSupportMessageInFirestore(user.uid, newMsg).catch(() => {});
    }
  };

  const handleRestoreBackup = (data: UserAccountData, fileName: string) => {
    if (!user) return;
    const merged: UserAccountData = {
      ...loadUserAccountData(user),
      ...data,
      ownerId: user.uid,
      ownerEmail: user.email,
      version: APP_VERSION,
      updatedAt: new Date().toISOString(),
    };
    saveUserAccountData(merged);
    setAccountData(merged);
    setDraftFilters(merged.lastFilters);
    setAppliedFilters(merged.lastFilters);
    if (user.provider !== 'local') {
      void syncRestoredBackupToFirestore(merged).catch(() => {});
    }
    showToast({
      message: `Copia "${fileName}" restaurada en tu cuenta.`,
    });
  };

  const handlePayInvoice = (
    invoiceId: string,
    method: PaymentMethod,
    billingDetails: BillingCheckoutDetails
  ) => {
    if (!accountData) return;
    const target = accountData.invoices.find((inv) => inv.id === invoiceId);
    if (!target || target.status === 'Pagada') return;
    const paidInvoice = markInvoicePaid(target, method);
    const nextProfile: UserProfile = {
      ...accountData.profile,
      displayName: billingDetails.displayName || accountData.profile.displayName,
      phone: billingDetails.phone || accountData.profile.phone,
      taxId: billingDetails.taxId || accountData.profile.taxId,
      billingAddress:
        billingDetails.billingAddress || accountData.profile.billingAddress,
      plan: 'premium',
    };
    updateAccountData(
      (prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) =>
          inv.id === invoiceId ? paidInvoice : inv
        ),
        profile: nextProfile,
      }),
      { skipCloudSync: true }
    );
    if (user && user.provider !== 'local') {
      void payInvoiceInFirestore(user.uid, paidInvoice, nextProfile).catch(
        () => {}
      );
    }
    setPreviewAsFreemium(false);
    setUpgradeModalOpen(false);
    showToast({
      message:
        'Factura abonada (simulación) y generada con tus datos fiscales. Tu cuenta ya es Premium.',
    });
  };

  const pendingInvoicesCount = accountData
    ? accountData.invoices.filter((inv) => inv.status === 'Pendiente').length
    : 0;

  const activePromoInvoice =
    promoInvoiceId && accountData
      ? accountData.invoices.find((inv) => inv.id === promoInvoiceId) || null
      : null;

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6f9]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#dce3ec] border-t-[#ff4d36]" />
          <p className="text-sm font-medium text-[#5c6f84]">
            Cargando RastreaPisos...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#eceff4] text-[#0f2342]">
      <Header
        isAuthenticated={Boolean(user && accountData)}
        isAdmin={effectiveIsAdmin}
        canToggleClientPreview={isAdmin}
        isClientPreview={isClientPreview}
        onToggleClientPreview={() => {
          setPreviewAsClient((prev) => {
            const next = !prev;
            if (!next) {
              setPreviewAsFreemium(false);
            }
            return next;
          });
        }}
        canToggleFreemiumPreview={canToggleFreemiumPreview}
        isFreemiumPreview={previewAsFreemium}
        onToggleFreemiumPreview={() => {
          setPreviewAsFreemium((prev) => {
            const next = !prev;
            if (next && isAdmin) {
              setPreviewAsClient(true);
            }
            showToast({
              message: next
                ? 'Modo prueba Freemium activado: ya puedes comprobar los mensajes de CONTACTAR, CHATEAR y VER FOTOS.'
                : 'Has vuelto a tu plan Premium.',
            });
            return next;
          });
        }}
        currentView={currentView}
        favoritesCount={lists.favorites.length}
        counts={{
          contacted: lists.contacted.length,
          noAnswer: noAnswerIds.length,
          discarded: lists.discarded.length,
          unavailable: lists.unavailable.length,
          rejected: rejectedIds.length,
          rented: lists.rented.length,
          pendingInvoices: pendingInvoicesCount,
        }}
        onNavigate={(view) => {
          setCurrentView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAuth={openAuthModal}
        onLogout={() => void handleLogout()}
        userEmail={user?.email ?? null}
        lastNewItemsAt={syncConfig.lastNewItemsAt}
        premiumDaysRemaining={
          accountData && !isFreemiumRestricted
            ? getPremiumDaysRemaining(
                accountData.profile.plan,
                accountData.invoices
              )
            : null
        }
        userInfo={
          accountData
            ? {
                displayName: accountData.profile.displayName,
                email: accountData.profile.email,
                roleLabel:
                  isClientPreview && accountData.profile.role === 'central'
                    ? USER_ROLE_LABELS.cliente
                    : USER_ROLE_LABELS[accountData.profile.role],
                planLabel: isFreemiumRestricted
                  ? USER_PLAN_LABELS.freemium
                  : USER_PLAN_LABELS[accountData.profile.plan],
                isPremium: !isFreemiumRestricted && accountData.profile.plan === 'premium',
              }
            : null
        }
      />

      {isFreemiumRestricted && (
        <PromoCountdownBar
          offer={promoOffer}
          onUpgradeClick={() => {
            setUpgradeReason('contact');
            setUpgradeModalOpen(true);
          }}
        />
      )}

      <main className="mx-auto max-w-6xl px-3 py-3 sm:px-5 lg:py-4">
        {currentView === 'buscar' || !accountData ? (
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            {/* Desktop filter sidebar */}
            {desktopFiltersVisible && (
              <div className="hidden lg:block">
                <FilterSidebar
                  draftFilters={draftFilters}
                  onChange={setDraftFilters}
                  selectedOperations={draftOperations}
                  onChangeOperations={setDraftOperations}
                  selectedPropertyTypes={draftPropertyTypes}
                  onChangePropertyTypes={setDraftPropertyTypes}
                  onApply={handleApplyFilters}
                  onHide={() => setDesktopFiltersVisible(false)}
                  onReset={handleResetFilters}
                  provinces={provinces}
                  cities={cities}
                  neighborhoods={neighborhoods}
                  availableDates={availableDates}
                  favoritesCount={lists.favorites.length}
                  repeatedOwnersCount={repeatedOwnersCount}
                  facetCounts={facetCounts}
                  draftHideNoAnswer={draftHideNoAnswer}
                  onDraftHideNoAnswerChange={setDraftHideNoAnswer}
                  draftHideRejected={draftHideRejected}
                  onDraftHideRejectedChange={setDraftHideRejected}
                />
              </div>
            )}

            {/* Mobile filter slide-over drawer */}
            {mobileFiltersOpen && (
              <div
                className="fixed inset-0 z-40 flex bg-[#06143d]/45 lg:hidden"
                role="dialog"
                aria-modal="true"
                aria-label="Filtros"
                onClick={() => setMobileFiltersOpen(false)}
              >
                <div
                  className="h-full w-full max-w-[340px] overflow-y-auto bg-[#f4f6f9] p-3.5 shadow-xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-display text-base font-extrabold text-[#0f2342]">
                      Filtros
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileFiltersOpen(false)}
                      aria-label="Cerrar filtros"
                      className="rounded-lg p-1.5 text-[#5c6f84] hover:bg-white"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <FilterSidebar
                    draftFilters={draftFilters}
                    onChange={setDraftFilters}
                    selectedOperations={draftOperations}
                    onChangeOperations={setDraftOperations}
                    selectedPropertyTypes={draftPropertyTypes}
                    onChangePropertyTypes={setDraftPropertyTypes}
                    onApply={handleApplyFilters}
                    onHide={() => setMobileFiltersOpen(false)}
                    onReset={handleResetFilters}
                    provinces={provinces}
                    cities={cities}
                    neighborhoods={neighborhoods}
                    availableDates={availableDates}
                    favoritesCount={lists.favorites.length}
                    repeatedOwnersCount={repeatedOwnersCount}
                    facetCounts={facetCounts}
                    draftHideNoAnswer={draftHideNoAnswer}
                    onDraftHideNoAnswerChange={setDraftHideNoAnswer}
                    draftHideRejected={draftHideRejected}
                    onDraftHideRejectedChange={setDraftHideRejected}
                    isMobileDrawer
                  />
                </div>
              </div>
            )}

            {/* Listings column */}
            <section className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5 md:flex-nowrap md:gap-2.5">
                {/* Left: Filters toggle */}
                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen((prev) => !prev)}
                    aria-expanded={mobileFiltersOpen}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-2 py-1 text-[#0f2342] transition-colors hover:bg-slate-50 sm:gap-2 sm:px-3 lg:hidden"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#ff4d36]" />
                    <span className="flex flex-col items-center text-center text-[10.5px] font-bold leading-tight whitespace-nowrap sm:text-[11px]">
                      <span>Ver/ocultar</span>
                      <span>Filtros</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDesktopFiltersVisible((prev) => !prev)}
                    aria-expanded={desktopFiltersVisible}
                    className="hidden h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#cfd6df] bg-white px-3 py-1 text-[#0f2342] transition-colors hover:bg-slate-50 lg:inline-flex"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#ff4d36]" />
                    <span className="flex flex-col items-center text-center text-[11px] font-bold leading-tight whitespace-nowrap">
                      <span>Ver/ocultar</span>
                      <span>Filtros</span>
                    </span>
                  </button>
                </div>

                {/* Total listings count: centered between button & sort on mobile, beside button on desktop */}
                <div className="flex min-w-0 flex-1 flex-col items-center justify-center text-center text-[11.5px] font-bold leading-tight text-[#0f2342] tabular-nums whitespace-nowrap sm:text-[13px] md:flex-none md:shrink-0 md:px-1">
                  <span>
                    {catalogListings.length}{' '}
                    {catalogListings.length === 1 ? 'anuncio' : 'anuncios'}
                  </span>
                  <span>en total</span>
                </div>

                {/* Center: Price color explanation */}
                <div className="order-3 mt-3 flex w-full flex-col items-center justify-center gap-1 text-center leading-tight md:order-none md:mt-0 md:w-auto md:flex-1 md:gap-0.5">
                  <p className="text-[11px] font-bold text-[#0f2342]">
                    Los precios están coloreados para ayudarte a elegir mejor
                  </p>
                  <p className="text-[10px] font-semibold">
                    <span className="text-[#16a34a]">Verde: Baratos</span>{' '}
                    <span className="text-[#1d4ed8]">Azul: En la media</span>{' '}
                    <span className="text-[#ea580c]">
                      Naranja: Por encima de la media
                    </span>
                  </p>
                  {syncConfig.lastNewItemsAt && (
                    <p className="text-[11px] font-medium text-[#0b7a4b] tabular-nums md:hidden">
                      ÚLTIMA ACTUALIZACIÓN:{' '}
                      {new Date(syncConfig.lastNewItemsAt).toLocaleDateString(
                        'es-ES'
                      )}
                    </p>
                  )}
                </div>

                {/* Sort select (stays on row 1 on mobile beside count) */}
                <div className="flex shrink-0 items-center justify-end gap-2 md:order-5">
                  <label
                    htmlFor="sort-select"
                    className="hidden text-xs font-semibold text-[#5c6f84] sm:inline"
                  >
                    Ordenar:
                  </label>
                  <select
                    id="sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="h-10 w-[124px] shrink-0 rounded-lg border border-[#cfd6df] bg-white px-2 text-[12px] font-medium text-[#0f2342] focus:border-[#0f2342] focus:outline-none sm:w-[136px] md:h-9 md:w-auto md:px-2.5 md:text-[13px]"
                  >
                    <option value="recent">Más recientes</option>
                    <option value="price-asc">Precio: menor a mayor</option>
                    <option value="price-desc">Precio: mayor a menor</option>
                  </select>
                </div>

                {/* Admin controls: own centered row on mobile so row 1 stays strictly 3 items, inline before sort on desktop */}
                {showAdminCsvControls && (
                  <div className="order-4 flex w-full shrink-0 items-center justify-center gap-2 md:order-4 md:w-auto md:justify-end">
                    {syncConfig.mode === 'url' && syncConfig.sourceUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void performSync(syncConfig.sourceUrl, {
                            silent: false,
                          })
                        }
                        disabled={isSyncing}
                        title="Actualizar anuncios desde la URL de origen"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-3 text-xs font-bold text-[#0f2342] transition-colors hover:bg-slate-50 disabled:opacity-60 md:h-10"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 text-[#ff4d36] ${
                            isSyncing ? 'animate-spin' : ''
                          }`}
                        />
                        <span>
                          {isSyncing ? 'Actualizando...' : 'Actualizar'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (!ensureSignedIn()) return;
                        setCurrentView('perfil');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-3 text-xs font-bold text-[#0f2342] transition-colors hover:border-[#ff4d36] hover:text-[#ff4d36] md:h-10"
                    >
                      <Link2 className="h-3.5 w-3.5 text-[#ff4d36]" />
                      <span>Origen CSV</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-2 text-center leading-snug md:pt-0.5">
                <p className="text-[13px] font-bold text-[#5c6f84] tabular-nums">
                  {visibleListings.length}{' '}
                  {visibleListings.length === 1 ? 'resultado' : 'resultados'}
                  {priceStats.roomsCount > 0 &&
                    priceStats.rentalsCount === 0 &&
                    priceStats.roomAveragePrice !== null && (
                      <span className="font-semibold">
                        {' '}
                        · Precio medio de habitaciones:{' '}
                        <strong className="font-bold text-[#0f2342]">
                          {Math.round(priceStats.roomAveragePrice)} €
                        </strong>
                      </span>
                    )}
                  {priceStats.rentalsCount > 0 &&
                    priceStats.roomsCount === 0 &&
                    priceStats.rentalAveragePrice !== null && (
                      <span className="font-semibold">
                        {' '}
                        · Precio medio:{' '}
                        <strong className="font-bold text-[#0f2342]">
                          {Math.round(priceStats.rentalAveragePrice)} €
                        </strong>
                      </span>
                    )}
                </p>
                {priceStats.roomsCount > 0 && priceStats.rentalsCount > 0 && (
                  <div className="mt-0.5 space-y-0.5 text-[12px] text-[#5c6f84] tabular-nums">
                    <p>
                      <strong className="font-bold text-[#0f2342]">
                        {priceStats.roomsCount}
                      </strong>{' '}
                      {priceStats.roomsCount === 1
                        ? 'anuncio de habitación'
                        : 'anuncios de habitaciones'}
                      {priceStats.roomAveragePrice !== null && (
                        <>
                          {' '}
                          · Precio medio de habitaciones:{' '}
                          <strong className="font-bold text-[#0f2342]">
                            {Math.round(priceStats.roomAveragePrice)} €
                          </strong>
                        </>
                      )}
                    </p>
                    <p>
                      <strong className="font-bold text-[#0f2342]">
                        {priceStats.rentalsCount}
                      </strong>{' '}
                      {priceStats.rentalsCount === 1
                        ? 'anuncio de inmueble en alquiler'
                        : 'anuncios de inmuebles en alquiler'}{' '}
                      (pisos, áticos, dúplex, etc.)
                      {priceStats.rentalAveragePrice !== null && (
                        <>
                          {' '}
                          · Precio medio:{' '}
                          <strong className="font-bold text-[#0f2342]">
                            {Math.round(priceStats.rentalAveragePrice)} €
                          </strong>
                        </>
                      )}
                    </p>
                  </div>
                )}
                {appliedHasDirectLookup ? (
                  <p className="text-[12px] font-semibold text-[#0073b7]">
                    (Se omitieron los filtros para encontrar directamente el anuncio)
                    {' · '}
                    <button
                      type="button"
                      onClick={() => {
                        const cleared: FilterState = {
                          ...appliedFilters,
                          phoneQuery: '',
                          referenceQuery: '',
                        };
                        setDraftFilters((prev) => ({
                          ...prev,
                          phoneQuery: '',
                          referenceQuery: '',
                        }));
                        setAppliedFilters(cleared);
                        if (accountData) {
                          updateAccountData((prev) => ({
                            ...prev,
                            lastFilters: cleared,
                          }));
                        }
                      }}
                      className="font-bold text-[#ff4d36] underline-offset-2 hover:underline"
                    >
                      Quitar búsqueda
                    </button>
                  </p>
                ) : (
                  <p className="text-[12px] font-semibold text-[#64748b]">
                    (Tras aplicar tus filtros preferidos)
                  </p>
                )}
              </div>

              {visibleListings.length === 0 ? (
                <div className="rounded-xl border border-[#dce3ec] bg-white p-10 text-center">
                  <h2 className="font-display text-lg font-extrabold text-[#0f2342]">
                    {isPublishedToday(appliedFilters.publicationDateFrom) &&
                    isPublishedToday(appliedFilters.publicationDateTo)
                      ? 'Todavía no hay anuncios nuevos de hoy'
                      : 'No hay anuncios con estos filtros'}
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-[#5c6f84]">
                    {isPublishedToday(appliedFilters.publicationDateFrom) &&
                    isPublishedToday(appliedFilters.publicationDateTo)
                      ? 'Cuando entren anuncios con la fecha de hoy aparecerán aquí marcados como NUEVO. Puedes ampliar el rango de fechas o limpiar filtros.'
                      : 'Prueba a ampliar el rango de fechas, el precio o cambiar de zona. Recuerda que los anuncios descartados, no disponibles, alquilados o contactados se guardan en Mi cuenta.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-5 h-10 rounded-lg bg-[#ff4d36] px-5 text-sm font-bold text-white hover:bg-[#e63e28]"
                  >
                    Limpiar filtros
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleListings.slice(0, visibleCount).map((listing, index) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      isFavorite={lists.favorites.includes(listing.id)}
                      isContacted={lists.contacted.includes(listing.id)}
                      isNoAnswer={noAnswerIds.includes(listing.id)}
                      isDiscarded={lists.discarded.includes(listing.id)}
                      isUnavailable={lists.unavailable.includes(listing.id)}
                      isRejected={rejectedIds.includes(listing.id)}
                      isRented={lists.rented.includes(listing.id)}
                      note={lists.notes[listing.id]}
                      onToggleFavorite={handleToggleFavorite}
                      onToggleCategory={handleToggleCategory}
                      onToggleNoAnswer={handleToggleNoAnswer}
                      onToggleRejected={handleToggleRejected}
                      onOpenContact={handleOpenContact}
                      onOpenWhatsApp={handleOpenWhatsApp}
                      onOpenPhotos={handleOpenPhotos}
                      onOpenDescription={handleOpenDescription}
                      onReportRented={handleReportRented}
                      ownerAdsCount={
                        ownerAdCounts.get(normalizePhoneDigits(listing.phoneFull)) || 1
                      }
                      averagePrice={
                        listing.type === 'Habitación'
                          ? priceStats.roomAveragePrice
                          : priceStats.rentalAveragePrice
                      }
                      sketchImageUrl={sketchMap.get(listing.id)?.src}
                      sketchFlipped={sketchMap.get(listing.id)?.flipped}
                      photoButtonVariant={index % 2 === 1 ? 'orange' : 'navy'}
                      sentWhatsAppMessage={lists.whatsappMessages?.[listing.id]}
                      sentWhatsAppAt={lists.whatsappSentAt?.[listing.id]}
                      requiresUpgrade={isFreemiumRestricted}
                      showAddedAt={showAddedAtInfo}
                    />
                  ))}
                  {visibleListings.length > visibleCount && (
                    <div className="flex justify-center pt-2">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((prev) => prev + 30)}
                        className="h-11 rounded-lg border border-[#cfd6df] bg-white px-6 text-sm font-bold text-[#0f2342] transition-colors hover:bg-slate-50"
                      >
                        Cargar más anuncios (quedan{' '}
                        {visibleListings.length - visibleCount})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl">
            <AccountViews
              view={currentView}
              allListings={catalogListings}
              accountData={accountData}
              driveToken={driveToken}
              onConnectDrive={handleConnectDrive}
              onDriveAuthExpired={handleDriveAuthExpired}
              onRestoreBackup={handleRestoreBackup}
              onUpdateProfile={handleUpdateProfile}
              onAddSupportMessage={handleAddSupportMessage}
              onToggleFavorite={handleToggleFavorite}
              onToggleCategory={handleToggleCategory}
              onRestoreListing={handleRestoreListing}
              noAnswerIds={noAnswerIds}
              onToggleNoAnswer={handleToggleNoAnswer}
              onRestoreNoAnswer={handleRestoreNoAnswer}
              rejectedIds={rejectedIds}
              onToggleRejected={handleToggleRejected}
              onRestoreRejected={handleRestoreRejected}
              onOpenContact={handleOpenContact}
              onOpenWhatsApp={handleOpenWhatsApp}
              onOpenPhotos={handleOpenPhotos}
              onOpenDescription={handleOpenDescription}
              onReportRented={handleReportRented}
              onBackToSearch={() => setCurrentView('buscar')}
              onNotify={(msg) => showToast({ message: msg })}
              syncConfig={syncConfig}
              bundledCount={PROPERTY_LISTINGS.length}
              isSyncing={isSyncing}
              onSyncFromUrl={(url, autoSyncEnabled, intervalMinutes) =>
                performSync(url, {
                  silent: false,
                  autoSyncEnabled,
                  intervalMinutes,
                })
              }
              onUpdateAutoSync={handleUpdateAutoSync}
              onImportCsvFile={handleImportCsvFile}
              onResetToBundled={handleResetToBundled}
              onPayInvoice={handlePayInvoice}
              onOpenFacturas={() => {
                setCurrentView('facturas');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              isAdmin={effectiveIsAdmin}
              canEditRoleAndPlan={isAdmin}
              requiresUpgrade={isFreemiumRestricted}
              showAddedAtInfo={showAddedAtInfo}
              promoPressureLevel={promoPressureLevel}
              onChangePromoPressureLevel={handleChangePromoPressureLevel}
              onSendTestPromoMessage={() => setTestPromoTrigger((n) => n + 1)}
              onPreviewFreemium={() => {
                setPreviewAsClient(true);
                setPreviewAsFreemium(true);
                setCurrentView('buscar');
                window.scrollTo({ top: 0, behavior: 'smooth' });
                showToast({
                  message:
                    'Modo prueba Freemium activado: ya puedes comprobar la frecuencia de los mensajes.',
                });
              }}
            />
          </div>
        )}
      </main>

      {/* Entra en RASTREA PISOS / Crea tu cuenta Modal matching both screenshots */}
      <AuthModal
        open={authModalOpen}
        mode={authModalMode}
        onModeChange={setAuthModalMode}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
        onCancelGoogleSignIn={handleCancelGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        isBusy={isAuthBusy}
        errorMessage={authError}
        onClearError={() => setAuthError(null)}
      />

      {/* Contact Modal */}
      <ContactModal
        listing={contactListing}
        initialNote={
          contactListing ? lists.notes[contactListing.id] || '' : ''
        }
        isAlreadyContacted={
          contactListing ? lists.contacted.includes(contactListing.id) : false
        }
        onClose={() => setContactListing(null)}
        onSaveContact={handleSaveContact}
      />

      {/* WhatsApp Chat Modal */}
      <WhatsAppModal
        listing={whatsappListing}
        userDisplayName={
          accountData?.profile.displayName || user?.displayName || ''
        }
        onClose={() => setWhatsappListing(null)}
        onMarkContacted={handleWhatsAppSent}
      />

      {/* Description Modal */}
      <DescriptionModal
        listing={descriptionListing}
        onClose={() => setDescriptionListing(null)}
        onOpenWhatsApp={handleOpenWhatsApp}
      />

      {/* Freemium Upgrade Modal */}
      <UpgradeModal
        open={upgradeModalOpen}
        reason={upgradeReason}
        promoOffer={promoOffer}
        onClose={() => setUpgradeModalOpen(false)}
        onUpgrade={handleStartPromoUpgrade}
      />

      {/* Promotional 10€ Checkout Invoice Modal */}
      {accountData && (
        <InvoiceModal
          invoice={activePromoInvoice}
          mode={promoInvoiceMode}
          profile={accountData.profile}
          autoPrint={promoAutoPrint}
          onAutoPrintHandled={() => setPromoAutoPrint(false)}
          onClose={() => {
            setPromoInvoiceId(null);
            setPromoAutoPrint(false);
          }}
          onSwitchToPay={() => {
            setPromoAutoPrint(false);
            setPromoInvoiceMode('pay');
          }}
          onConfirmPay={(invoiceId, method, billingDetails) => {
            handlePayInvoice(invoiceId, method, billingDetails);
            setPromoAutoPrint(false);
            setPromoInvoiceMode('view');
          }}
        />
      )}

      {/* Confirmation dialog for Ya he contactado / Descartar / No disponible / Alquilado */}
      <ConfirmModal
        open={Boolean(pendingCategoryConfirm)}
        title={
          pendingCategoryConfirm
            ? `${CATEGORY_TO_META[pendingCategoryConfirm.category].confirmTitle} (${formatRastreaReference(pendingCategoryConfirm.listing)})`
            : ''
        }
        description={
          pendingCategoryConfirm?.category === 'contacted' &&
          !appliedFilters.hideContacted
            ? 'Al aceptar se marcará como contactado y se mostrará con fondo gris oscuro para distinguirlo de los anuncios sin gestionar.'
            : 'Al aceptar confirmas que se ocultará de tu listado personalizado y no se mostrará por defecto.'
        }
        helperText={
          pendingCategoryConfirm &&
          CATEGORY_TO_META[pendingCategoryConfirm.category].isAlwaysHidden
            ? '(Los anuncios alquilados siempre se ocultan del listado. Puedes revisarlos o restaurarlos en Mi cuenta → Alquilados.)'
            : pendingCategoryConfirm?.category === 'contacted' &&
              !appliedFilters.hideContacted
            ? '(Si quieres ocultarlo más adelante, abre filtros y marca «OCULTAR CONTACTADOS».)'
            : '(Si quieres volverlo a ver abre filtros y pulsa los checks correspondientes a tu elección: Mostrar o NO mostrar.)'
        }
        confirmLabel="SÍ"
        cancelLabel="NO"
        onConfirm={handleConfirmPendingCategory}
        onCancel={() => setPendingCategoryConfirm(null)}
      />

      {/* Honest motivational conversion banner for Freemium users */}
      <PremiumMotivationBanner
        visible={
          Boolean(isFreemiumRestricted) &&
          currentView === 'buscar' &&
          !upgradeModalOpen &&
          !authModalOpen &&
          !contactListing &&
          !whatsappListing &&
          !promoInvoiceId &&
          !pendingCategoryConfirm
        }
        hasToast={Boolean(toast)}
        pressureLevel={promoPressureLevel}
        resetKey={`${previewAsFreemium ? 'preview' : 'real'}:${promoUserKey}`}
        testTrigger={testPromoTrigger}
        listings={catalogListings}
        promoOffer={promoOffer}
        onUpgradeClick={() => {
          setUpgradeReason('contact');
          setUpgradeModalOpen(true);
        }}
      />

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          className="fixed right-4 bottom-4 left-4 z-50 mx-auto flex max-w-md items-center justify-between gap-4 rounded-xl bg-[#06143d] px-4 py-3 text-sm text-white shadow-xl sm:left-auto"
        >
          <span>{toast.message}</span>
          {toast.actionLabel && toast.actionView && (
            <button
              type="button"
              onClick={() => {
                setCurrentView(toast.actionView!);
                setToast(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="shrink-0 text-xs font-bold text-[#ff7b6b] hover:underline"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

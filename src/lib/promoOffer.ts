export const REGULAR_PREMIUM_PRICE = 50;
export const FLASH_PROMO_PRICE = 10;
export const HALF_PROMO_PRICE = 25;

export const FLASH_DURATION_MS = 5 * 60 * 1000; // 5 minutos
export const HALF_DURATION_MS = 24 * 60 * 60 * 1000; // 24 horas

export type PromoOfferStage = 'flash_10' | 'promo_25' | 'regular_50';

export interface PromoOfferState {
  stage: PromoOfferStage;
  price: number;
  regularPrice: number;
  savings: number;
  discountPercent: number;
  remainingMs: number;
  startedAt: number;
  hasDiscount: boolean;
  concept: string;
}

const STORAGE_PREFIX = 'rastreapisos_promo_start_v1_';

function safeStorageKey(userKey: string): string {
  const cleaned = (userKey || 'guest')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  return `${STORAGE_PREFIX}${cleaned || 'guest'}`;
}

export function getOrInitPromoStartTime(userKey: string): number {
  const key = safeStorageKey(userKey);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
    const now = Date.now();
    localStorage.setItem(key, String(now));
    return now;
  } catch {
    return Date.now();
  }
}

export function getPromoOfferState(
  nowMs: number,
  startedAt: number
): PromoOfferState {
  const elapsed = Math.max(0, nowMs - startedAt);

  if (elapsed < FLASH_DURATION_MS) {
    return {
      stage: 'flash_10',
      price: FLASH_PROMO_PRICE,
      regularPrice: REGULAR_PREMIUM_PRICE,
      savings: REGULAR_PREMIUM_PRICE - FLASH_PROMO_PRICE,
      discountPercent: 80,
      remainingMs: FLASH_DURATION_MS - elapsed,
      startedAt,
      hasDiscount: true,
      concept: 'Upgrade Premium (Oferta especial 30 días)',
    };
  }

  const halfEndsAt = FLASH_DURATION_MS + HALF_DURATION_MS;
  if (elapsed < halfEndsAt) {
    return {
      stage: 'promo_25',
      price: HALF_PROMO_PRICE,
      regularPrice: REGULAR_PREMIUM_PRICE,
      savings: REGULAR_PREMIUM_PRICE - HALF_PROMO_PRICE,
      discountPercent: 50,
      remainingMs: halfEndsAt - elapsed,
      startedAt,
      hasDiscount: true,
      concept: 'Upgrade Premium (Oferta 50 % · 30 días)',
    };
  }

  return {
    stage: 'regular_50',
    price: REGULAR_PREMIUM_PRICE,
    regularPrice: REGULAR_PREMIUM_PRICE,
    savings: 0,
    discountPercent: 0,
    remainingMs: 0,
    startedAt,
    hasDiscount: false,
    concept: 'Acceso Premium (30 días naturales)',
  };
}

export function formatCountdown(
  remainingMs: number,
  includeHours: boolean
): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (includeHours) {
    const hh = String(hours).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

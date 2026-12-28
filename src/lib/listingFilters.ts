export interface ListingStatusFlags {
  isFavorite?: boolean;
  isContacted: boolean;
  hasWhatsAppMessage?: boolean;
  isDiscarded: boolean;
  isUnavailable: boolean;
  isRented: boolean;
}

export interface HideStatusFilters {
  onlyFavorites: boolean;
  hideContacted: boolean;
  hideDiscarded: boolean;
  hideUnavailable: boolean;
}

export function shouldShowListingByStatus(
  status: ListingStatusFlags,
  filters: HideStatusFilters
): boolean {
  if (status.isRented) return false;
  if (filters.onlyFavorites && !status.isFavorite) return false;
  if (filters.hideContacted && status.isContacted && !status.hasWhatsAppMessage) {
    return false;
  }
  if (filters.hideDiscarded && status.isDiscarded) return false;
  if (filters.hideUnavailable && status.isUnavailable) return false;
  return true;
}

export function normalizeHideStatusFilters(
  raw: Record<string, unknown>
): HideStatusFilters {
  const legacyShow = raw.showContacted;
  const hideContacted =
    typeof raw.hideContacted === 'boolean'
      ? raw.hideContacted
      : legacyShow === 'no'
      ? true
      : false;

  return {
    onlyFavorites:
      typeof raw.onlyFavorites === 'boolean' ? raw.onlyFavorites : false,
    hideContacted,
    hideDiscarded:
      typeof raw.hideDiscarded === 'boolean' ? raw.hideDiscarded : true,
    hideUnavailable:
      typeof raw.hideUnavailable === 'boolean' ? raw.hideUnavailable : true,
  };
}

export function getOwnerDisplayName(name?: string): string {
  const trimmed = (name || '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'particular') {
    return 'Propietario';
  }
  return trimmed;
}

export function formatRastreaReference(listing: {
  reference: number;
  rastreaReference?: string;
}): string {
  const custom = (listing.rastreaReference || '').trim();
  if (custom) return custom;
  return `RP-${String(listing.reference).padStart(4, '0')}`;
}

export function matchesReferenceQuery(
  listing: { reference: number; rastreaReference?: string },
  rawQuery: string
): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  const compact = (v: string) => v.toLowerCase().replace(/[\s\-_#]/g, '');
  const qCompact = compact(trimmed);
  const fullRef = formatRastreaReference(listing);
  const refNumStr = String(listing.reference);

  if (compact(fullRef).includes(qCompact)) return true;
  if (refNumStr === trimmed.replace(/\D/g, '') && /^\D*\d+\D*$/.test(trimmed)) {
    return true;
  }
  // Match stripped leading zeros on RP codes like "rp12" vs "RP-0012"
  const qDigits = trimmed.replace(/\D/g, '').replace(/^0+/, '');
  if (qDigits && qDigits === refNumStr && /^rp[\s\-_#]*\d+$/i.test(trimmed)) {
    return true;
  }
  if (refNumStr.includes(qCompact)) return true;

  return false;
}

export function matchesPhoneQuery(
  listing: { phoneFull: string; secondaryPhone?: string },
  rawQuery: string
): boolean {
  const qDigits = rawQuery.replace(/\D/g, '');
  if (!qDigits) return true;

  const normalizedQuery = qDigits.length > 9 ? qDigits.slice(-9) : qDigits;
  const primaryDigits = (listing.phoneFull || '').replace(/\D/g, '').slice(-9);
  const secondaryDigits = (listing.secondaryPhone || '')
    .replace(/\D/g, '')
    .slice(-9);

  if (primaryDigits && primaryDigits.includes(normalizedQuery)) return true;
  if (secondaryDigits && secondaryDigits.includes(normalizedQuery)) return true;

  return false;
}

export function normalizeSafeListingUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  // Support Excel/Sheets HYPERLINK("https://...", "label") formula
  const hyperlinkMatch = trimmed.match(/HYPERLINK\(\s*["'](https?:\/\/[^"']+)["']/i);
  const candidate = hyperlinkMatch
    ? hyperlinkMatch[1]
    : (trimmed.match(/https?:\/\/[^\s"'<>]+/i)?.[0] ?? trimmed);

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export type PriceTone = 'green' | 'blue' | 'orange';

export function calculateAveragePrice(
  items: ReadonlyArray<{ price: number }>
): number | null {
  const valid = items
    .map((item) => item.price)
    .filter((price) => Number.isFinite(price) && price > 0);
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, price) => acc + price, 0);
  return sum / valid.length;
}

export interface CategoryPriceStats {
  roomsCount: number;
  roomAveragePrice: number | null;
  rentalsCount: number;
  rentalAveragePrice: number | null;
}

export function calculateCategoryPriceStats(
  items: ReadonlyArray<{ type: string; price: number }>
): CategoryPriceStats {
  const rooms = items.filter((item) => item.type === 'Habitación');
  const rentals = items.filter((item) => item.type !== 'Habitación');
  return {
    roomsCount: rooms.length,
    roomAveragePrice: calculateAveragePrice(rooms),
    rentalsCount: rentals.length,
    rentalAveragePrice: calculateAveragePrice(rentals),
  };
}

export function getPriceTone(
  price: number,
  averagePrice: number | null
): PriceTone {
  if (averagePrice === null || !Number.isFinite(averagePrice)) {
    return 'blue';
  }
  if (price >= averagePrice + 100) {
    return 'orange';
  }
  if (price < averagePrice) {
    return 'green';
  }
  return 'blue';
}

export const PROPERTY_TYPE_FILTER_OPTIONS: ReadonlyArray<string> = [
  'Habitación',
  'Piso',
  'Apartamento',
  'Estudio',
  'Ático',
  'Dúplex',
  'Casa / Chalet',
];

export const OPERATION_TYPE_FILTER_OPTIONS: ReadonlyArray<string> = ['Alquiler'];

export function getListingSubTypeLabel(listing: {
  type: string;
  description?: string;
}): string {
  if (listing.type === 'Habitación') return 'Habitación';
  if (listing.type === 'Estudio') return 'Estudio';
  if (listing.type === 'Ático') return 'Ático';

  const desc = (listing.description || '').toLowerCase();
  if (/\bapartamento\b/.test(desc)) return 'Apartamento';
  if (/\bd[uú]plex\b/.test(desc)) return 'Dúplex';
  if (/\b(casa|chalet|adosado|pareado)\b/.test(desc)) return 'Casa / Chalet';
  if (/\b(estudio|loft)\b/.test(desc)) return 'Estudio';
  if (/\b[aá]tico\b/.test(desc)) return 'Ático';
  return 'Piso';
}

export function getListingOperationLabel(): string {
  return 'Alquiler';
}

/**
 * Removes Spanish and international phone numbers (and any directly attached
 * contact prefix like "WhatsApp al", "Wpp", "Tel:") from free-text descriptions
 * while preserving prices, square meters, room counts, and 5-digit postal codes.
 */
export function stripPhonesFromDescription(raw?: string): string {
  if (!raw) return '';

  const phoneCore =
    '(?:(?:\\+|00)\\d{1,3}[\\s.\\-\\/]*)?(?:\\(\\d{2,4}\\)[\\s.\\-\\/]*)?(?:\\d[\\s.\\-\\/]*){8,12}\\d';
  const esPhoneCore =
    '(?:(?:\\+?34|0034)[\\s.\\-\\/]*)?[6789](?:[\\s.\\-\\/]*\\d){8}';

  let cleaned = raw;

  // Remove full phrases like "escríbenos por WhatsApp al 612288364." or "Llamar o escribir al Wpp 658-521-227."
  const phraseRe = new RegExp(
    `(?:para\\s+m[aá]s\\s+informaci[oó]n[,\\s]*)?(?:llamar\\s+o\\s+escribir|escribir\\s+o\\s+llamar|escr[ií]be(?:me|nos)?|escribir|ll[aá]ma(?:me|nos)?|llamar|contacta(?:r|me|nos)?|info(?:rmaci[oó]n)?|contacto|por\\s+favor)?[\\s,]*(?:en|al|por|a\\s+tr[aá]ves\\s+de)?[\\s,]*(?:what+s?app?|wpp|wsap|wsp|tlf|tlfn|tfno|telf|tel[eé]f(?:ono)?|tel|m[oó]vil|cel(?:ular)?|n[uú]mero)?[\\s.:\\-]*(?:${esPhoneCore}|${phoneCore})\\b[\\s.]*`,
    'gi'
  );

  cleaned = cleaned.replace(phraseRe, (match) => {
    // Only strip if the matched segment truly contains a phone number pattern
    if (!new RegExp(`(?:${esPhoneCore}|${phoneCore})`).test(match)) {
      return match;
    }
    return ' ';
  });

  // Second pass: catch any standalone phone numbers left over (including +XX formats)
  cleaned = cleaned.replace(
    new RegExp(`(?:\\+|00)\\d{1,3}[\\s.\\-\\/]*\\d(?:[\\s.\\-\\/]*\\d){6,12}`, 'g'),
    ' '
  );
  cleaned = cleaned.replace(new RegExp(`\\b${esPhoneCore}\\b`, 'g'), ' ');

  // Remove empty parentheses or leftover dangling labels/punctuation
  cleaned = cleaned
    .replace(/\(\s*[,.:;\-]*\s*\)/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:.\-]\s*){2,}/g, '. ')
    .replace(/^[\s.,;:\-]+|[\s,;:\-]+$/g, '')
    .trim();

  return cleaned;
}

function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Separates glued zone text produced by scraped tables, such as:
 * - "BenimacletValencia" -> { neighborhood: "Benimaclet", city: "València" }
 * - "Mareny BlauSueca" -> { neighborhood: "Mareny Blau", city: "Sueca" }
 * - "SerraSerra" -> { neighborhood: "Serra", city: "Serra" }
 * - "Chiva CentroÁrea de Chiva" -> { neighborhood: "Chiva Centro", city: "Área de Chiva" }
 * Preserves legitimate apostrophes/hyphens like "d'En", "L'Olleria", and "Riba-Roja".
 */
export function splitGluedZoneParts(
  rawNeighborhood: string,
  rawCity?: string
): { neighborhood: string; city: string } {
  let nb = (rawNeighborhood || '').replace(/\s+/g, ' ').trim();
  let city = (rawCity || '').replace(/\s+/g, ' ').trim();

  if (!nb) {
    return { neighborhood: 'Zona sin especificar', city: city || 'València' };
  }

  // 1. Exact doubled string (e.g., "SerraSerra", "Área de Canet d'En BerenguerÁrea de Canet d'En Berenguer")
  if (nb.length >= 4 && nb.length % 2 === 0) {
    const half = nb.length / 2;
    const left = nb.slice(0, half).trim();
    const right = nb.slice(half).trim();
    if (
      left &&
      stripDiacritics(left).toLowerCase() === stripDiacritics(right).toLowerCase()
    ) {
      return {
        neighborhood: left,
        city: left === 'València Ciudad' ? 'València' : left,
      };
    }
  }

  // 2. Glued "Área de ..." suffix (e.g., "Chiva CentroÁrea de Chiva")
  const areaSplit = nb.match(/^(.+?)([ÁA]rea\s+de\s+.+)$/);
  if (areaSplit && areaSplit[1].trim() && areaSplit[2].trim()) {
    const left = areaSplit[1].replace(/,\s*$/, '').trim();
    const right = areaSplit[2].trim();
    if (stripDiacritics(left).toLowerCase() === stripDiacritics(right).toLowerCase()) {
      return { neighborhood: left, city: left };
    }
    return { neighborhood: left, city: right };
  }

  // 3. Glued lowercase -> uppercase boundary (e.g., "BenimacletValencia", "Mareny BlauSueca", "Casco UrbanoNáquera")
  const camelMatches = Array.from(
    nb.matchAll(/([a-záéíóúüñç])([A-ZÁÉÍÓÚÜÑÇ])/g)
  );
  if (camelMatches.length > 0) {
    const lastMatch = camelMatches[camelMatches.length - 1];
    const splitIdx = (lastMatch.index ?? -1) + 1;
    const left = nb.slice(0, splitIdx).replace(/,\s*$/, '').trim();
    const right = nb.slice(splitIdx).trim();

    if (left.length >= 2 && right.length >= 3) {
      const rightNorm = stripDiacritics(right).toLowerCase();
      if (rightNorm === 'valencia' || rightNorm === 'valencia ciudad') {
        return { neighborhood: left, city: 'València' };
      }
      if (stripDiacritics(left).toLowerCase() === rightNorm) {
        return { neighborhood: left, city: left };
      }
      // Avoid splitting genuine compound words like "Benimaclet" (already handled) or "PlayaDe"
      const cityNorm = stripDiacritics(city).toLowerCase();
      if (
        !city ||
        cityNorm === 'valencia' ||
        cityNorm === 'valencia ciudad' ||
        cityNorm === rightNorm
      ) {
        return { neighborhood: left, city: right };
      }
      return { neighborhood: `${left} ${right}`, city };
    }
  }

  // 4. Normalize accidental doubled city too
  if (city.length >= 4 && city.length % 2 === 0) {
    const half = city.length / 2;
    const left = city.slice(0, half).trim();
    const right = city.slice(half).trim();
    if (
      left &&
      stripDiacritics(left).toLowerCase() === stripDiacritics(right).toLowerCase()
    ) {
      city = left;
    }
  }

  return { neighborhood: nb, city: city || 'València' };
}

/**
 * Formats a clean neighborhood/city place name for generated listing titles,
 * guaranteeing words are never glued together or duplicated.
 */
export function cleanPlaceForTitle(
  rawNeighborhood?: string,
  rawCity?: string
): string {
  const { neighborhood, city } = splitGluedZoneParts(
    rawNeighborhood || '',
    rawCity || ''
  );
  const candidate =
    neighborhood && neighborhood !== 'Zona sin especificar'
      ? neighborhood
      : city;
  return (candidate || 'tu zona')
    .replace(/([a-záéíóúüñç])([A-ZÁÉÍÓÚÜÑÇ])/g, '$1 $2')
    .replace(/\s{2,}/g, ' ')
    .trim();
}



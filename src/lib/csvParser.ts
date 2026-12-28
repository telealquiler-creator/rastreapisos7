import { PropertyListing, PropertyType } from '../types';
import {
  formatTodaySpanishDate,
  getDaysAgoFromDate,
  normalizeSpanishDate,
  parseSpanishDateKey,
} from './dateFilter';
import {
  normalizeSafeListingUrl,
  splitGluedZoneParts,
  stripPhonesFromDescription,
} from './listingFilters';

const KNOWN_CITIES = [
  'València Ciudad',
  'València',
  'Puerto de Sagunto',
  'Oliva-Playa de Oliva',
  'Villanueva de Castellon',
  'La Pobla de Vallbona',
  'Alfara del Patriarca',
  'Alfara de Algimia',
  'Tavernes Blanques',
  'La Pobla del Duc',
  'Collado Villalba',
  'Área de Quart de Poblet',
  'Área de Rafelbunyol',
  'Área de Montserrat',
  'Área de Catarroja',
  'Área de Picassent',
  'Área de Tavernes',
  'Área de Alfafar',
  'Área de Alaquás',
  'Área de Aldaia',
  'Área de Cheste',
  'Área de Silla',
  'Área de Puig',
  'Benetusser',
  'Carcaixent',
  "L'Olleria",
  'Alboraya',
  'Algemesí',
  'Alginet',
  'Alzira',
  'Barxeta',
  'Benaguasil',
  'Beneixida',
  'Bétera',
  'Buñol',
  'Burjassot',
  'Carlet',
  'Chelva',
  'Cullera',
  'Favara',
  'Foios',
  'Gandia',
  'Gilet',
  'Godella',
  "L'Eliana",
  'Llíria',
  'Macastre',
  'Manises',
  'Massanassa',
  'Mislata',
  'Moncada',
  'Olocau',
  'Ontinyent',
  'Paiporta',
  'Paterna',
  'Pedralba',
  'Puçol',
  'Sagunto',
  'Sedaví',
  'Sollana',
  'Torrent',
  'Vinalesa',
  'Xàtiva',
  'Xirivella',
  'Yátova',
  'Albal',
].sort((a, b) => b.length - a.length);

const PROVINCE_BY_CP_PREFIX: Record<string, string> = {
  '03': 'Alicante',
  '12': 'Castellón',
  '46': 'Valencia',
  '28': 'Madrid',
  '08': 'Barcelona',
  '41': 'Sevilla',
  '29': 'Málaga',
  '30': 'Murcia',
  '50': 'Zaragoza',
};

export function normalizeCsvSourceUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();

  const pubMatch = trimmed.match(
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/([A-Za-z0-9_-]+)\/pub(?:html)?(.*)$/
  );
  if (pubMatch) {
    const id = pubMatch[1];
    const tail = pubMatch[2] || '';
    const gidMatch = tail.match(/[?&#]gid=(\d+)/);
    const gidPart = gidMatch ? `&gid=${gidMatch[1]}` : '';
    return `https://docs.google.com/spreadsheets/d/e/${id}/pub?output=csv${gidPart}`;
  }

  const sheetMatch = trimmed.match(
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/[^?#]*)?(.*)$/
  );
  if (sheetMatch) {
    const id = sheetMatch[1];
    const tail = sheetMatch[2] || '';
    const gidMatch = tail.match(/[?&#]gid=(\d+)/);
    const gidPart = gidMatch ? `&gid=${gidMatch[1]}` : '';
    return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gidPart}`;
  }

  const driveMatch = trimmed.match(
    /^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)(?:\/.*)?$/
  );
  if (driveMatch) {
    return `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
  }

  return trimmed;
}

export function parseCsvRows(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i += 1) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function splitZone(rawZone: string): {
  neighborhood: string;
  city: string;
  province: string;
} {
  const cpMatch = rawZone.match(/(\d{5})\s*$/);
  const cpPrefix = cpMatch ? cpMatch[1].slice(0, 2) : '46';
  const province = PROVINCE_BY_CP_PREFIX[cpPrefix] || 'Valencia';
  const withoutCP = rawZone.replace(/\s*\d{5}\s*$/, '').trim();
  const stripAccents = (s: string) =>
    s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const withoutCPNorm = stripAccents(withoutCP);

  for (const city of KNOWN_CITIES) {
    const cityNorm = stripAccents(city);
    if (withoutCPNorm === cityNorm + cityNorm) {
      const normalizedCity = city === 'València Ciudad' ? 'València' : city;
      return {
        neighborhood: normalizedCity,
        city: normalizedCity,
        province,
      };
    }
    if (withoutCPNorm.endsWith(cityNorm) && withoutCP.length > city.length) {
      const nb = withoutCP
        .slice(0, withoutCP.length - city.length)
        .replace(/,\s*$/, '')
        .trim();
      if (nb) {
        return {
          neighborhood: nb,
          city: city === 'València Ciudad' ? 'València' : city,
          province,
        };
      }
    }
  }

  const fallbackCity = province === 'Valencia' ? 'València' : province;
  const cleaned = splitGluedZoneParts(withoutCP, fallbackCity);
  return {
    neighborhood: cleaned.neighborhood,
    city: cleaned.city,
    province,
  };
}

function estimateArea(
  digitsStr: string,
  price: number,
  pricePerSqmHint: number,
  rooms: number
): number {
  if (digitsStr.length >= 6 && /000$/.test(digitsStr)) return 0;
  const est =
    pricePerSqmHint > 0 ? price / pricePerSqmHint : rooms > 0 ? rooms * 28 : 95;
  const candidates: Array<{ val: number; house: string; diff: number }> = [];

  for (let len = 2; len <= Math.min(3, digitsStr.length); len += 1) {
    const val = parseInt(digitsStr.slice(-len), 10);
    if (val >= 10 && val <= 650) {
      const house = digitsStr.slice(0, digitsStr.length - len);
      if (house.length > 0 && house.startsWith('0')) continue;
      if (val < 28 && pricePerSqmHint > 0 && Math.abs(val - est) > 8) continue;
      if (
        val < 28 &&
        pricePerSqmHint === 0 &&
        !(digitsStr === '410' || digitsStr === '420')
      ) {
        continue;
      }
      candidates.push({ val, house, diff: Math.abs(val - est) });
    }
  }

  if (!candidates.length) {
    const rawNum = parseInt(digitsStr, 10);
    return rawNum >= 15 && rawNum <= 650 ? rawNum : 0;
  }

  candidates.sort((a, b) => {
    const penA =
      (a.house && parseInt(a.house, 10) > 400 ? 15 : 0) +
      (a.val > 250 && rooms <= 4 ? 20 : 0) +
      (a.val < 30 && pricePerSqmHint === 0 ? 40 : 0);
    const penB =
      (b.house && parseInt(b.house, 10) > 400 ? 15 : 0) +
      (b.val > 250 && rooms <= 4 ? 20 : 0) +
      (b.val < 30 && pricePerSqmHint === 0 ? 40 : 0);
    return a.diff + penA - (b.diff + penB);
  });

  return candidates[0].val;
}

function cleanName(rawContact: string): string {
  const firstLine = (rawContact.split('\n')[0] || '').trim();
  const stripped = firstLine.replace(/C\d*$/, '').trim();
  if (!stripped || /^\d+$/.test(stripped) || stripped.toLowerCase() === 'particular') {
    return 'Propietario';
  }
  return stripped;
}

function detectPortal(rawInmueble: string): string | undefined {
  const upper = rawInmueble.toUpperCase();
  const found: string[] = [];
  if (upper.includes('IDEALISTA')) found.push('Idealista');
  if (upper.includes('FOTOCASA')) found.push('Fotocasa');
  if (upper.includes('HABITACLIA')) found.push('Habitaclia');
  if (upper.includes('PISOS.COM')) found.push('Pisos.com');
  if (upper.includes('MILANUNCIOS')) found.push('Milanuncios');
  if (upper.includes('YAENCONTRE')) found.push('Yaencontre');
  return found.length > 0 ? found.join(' · ') : undefined;
}

function formatMasked(digits: string): string {
  if (digits.length >= 6) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} xxx`;
  }
  return digits;
}

function formatFull(digits: string): string {
  if (digits.length >= 9) {
    return `+34 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)}`;
  }
  return digits;
}

function detectType(rawInmueble: string): PropertyType {
  const lower = rawInmueble.toLowerCase();
  if (
    /\bhabitaci[oó]n\b|\bhab\.\s|\bhab\s+en\b|\bcuarto\b/.test(lower)
  ) {
    return 'Habitación';
  }
  if (lower.includes('ático') || lower.includes('atico')) return 'Ático';
  if (lower.includes('estudio') || /\bloft\b/.test(lower)) return 'Estudio';
  if (
    /\b(piso|apartamento|d[uú]plex|casa|chalet|vivienda|adosado|pareado|bajo|entresuelo)\b/.test(
      lower
    )
  ) {
    return 'Piso';
  }
  return 'Habitación';
}

function hashKey(str: string): string {
  let h = 5381;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 33) ^ str.charCodeAt(i);
  }
  return (h >>> 0).toString(36);
}

export function normalizePhoneDigits(phone?: string): string {
  return (phone || '').replace(/\D/g, '').slice(-9);
}

export function buildListingFingerprint(item: {
  phoneFull: string;
  price: number;
  neighborhood: string;
  street: string;
}): string {
  const digits = normalizePhoneDigits(item.phoneFull);
  return `${digits}|${item.price}|${item.neighborhood.trim().toLowerCase()}|${item.street
    .trim()
    .toLowerCase()}`;
}

function isSyntheticDescription(desc: string): boolean {
  const trimmed = desc.trim();
  if (!trimmed) return true;
  if (trimmed.toLowerCase() === 'sin descripción') return true;
  return /^(Habitación|Piso|Estudio|Ático)( amueblada)? en vivienda compartida \(/i.test(
    trimmed
  );
}

function normalizeDescriptionForDedup(desc: string): string {
  return desc
    .toLowerCase()
    .replace(/^\d+/, '')
    .replace(/[^a-záéíóúüñç0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
}

function normalizeStreetForDedup(street: string): string {
  return street
    .toLowerCase()
    .replace(/,\s*\d+.*$/, '')
    .replace(/[^a-záéíóúüñç0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mergeTwoListings(
  primary: PropertyListing,
  secondary: PropertyListing,
  options?: { preferSecondary?: boolean }
): PropertyListing {
  const keyPrimary = parseSpanishDateKey(primary.publishedDate) ?? 0;
  const keySecondary = parseSpanishDateKey(secondary.publishedDate) ?? 0;
  const newest = options?.preferSecondary
    ? secondary
    : keySecondary > keyPrimary
    ? secondary
    : primary;
  const older = newest === primary ? secondary : primary;

  // Always preserve existing rp-* ID/reference when merging so user lists remain intact
  const keepIdentity =
    /^rp-/.test(primary.id) && !/^rp-/.test(secondary.id) ? primary : newest;

  const betterDesc = options?.preferSecondary
    ? !isSyntheticDescription(newest.description) ||
      isSyntheticDescription(older.description)
      ? newest.description
      : older.description
    : !isSyntheticDescription(newest.description) &&
      newest.description.length >= older.description.length
    ? newest.description
    : !isSyntheticDescription(older.description)
    ? older.description
    : newest.description;

  return {
    ...older,
    ...newest,
    id: keepIdentity.id,
    reference: keepIdentity.reference,
    rastreaReference: newest.rastreaReference || older.rastreaReference,
    listingUrl: newest.listingUrl || older.listingUrl,
    portal: newest.portal || older.portal,
    secondaryPhone: newest.secondaryPhone || older.secondaryPhone,
    previousPrice:
      newest.previousPrice ??
      (older.price !== newest.price ? older.price : older.previousPrice),
    addedAt: primary.addedAt || secondary.addedAt,
    updatedAt: newest.updatedAt || older.updatedAt,
    lastUpdatedDate: newest.lastUpdatedDate || older.lastUpdatedDate,
    description: betterDesc,
    areaSqm: newest.areaSqm > 0 ? newest.areaSqm : older.areaSqm,
  };
}

function getDuplicateMatchIndex(
  item: PropertyListing,
  candidates: PropertyListing[],
  excludeIds?: Set<string>
): number {
  const phoneDigits = normalizePhoneDigits(item.phoneFull);
  const nb = item.neighborhood.trim().toLowerCase();
  const streetNorm = normalizeStreetForDedup(item.street);
  const descNorm = isSyntheticDescription(item.description)
    ? ''
    : normalizeDescriptionForDedup(item.description);
  const urlNorm = (item.listingUrl || '').trim().toLowerCase();

  for (let i = 0; i < candidates.length; i += 1) {
    const other = candidates[i];
    if (excludeIds && excludeIds.has(other.id)) continue;

    const otherPhone = normalizePhoneDigits(other.phoneFull);
    if (
      urlNorm &&
      other.listingUrl &&
      other.listingUrl.trim().toLowerCase() === urlNorm &&
      (!phoneDigits || !otherPhone || phoneDigits === otherPhone)
    ) {
      return i;
    }

    if (!phoneDigits || phoneDigits !== otherPhone) continue;
    if (item.price !== other.price) continue;
    if (nb !== other.neighborhood.trim().toLowerCase()) continue;

    const otherStreet = normalizeStreetForDedup(other.street);
    if (streetNorm !== otherStreet) continue;

    const otherDesc = isSyntheticDescription(other.description)
      ? ''
      : normalizeDescriptionForDedup(other.description);

    // 1. Same owner, price, zone, street & identical real description (repost)
    if (descNorm.length >= 20 && descNorm === otherDesc) {
      return i;
    }

    // 2. Exact same day + specs (rooms, bathrooms, area) on same street
    if (
      item.publishedDate === other.publishedDate &&
      item.rooms === other.rooms &&
      item.bathrooms === other.bathrooms &&
      item.areaSqm === other.areaSqm
    ) {
      return i;
    }

    // 3. Same owner, price, zone, street & same non-zero areaSqm where at least one has no description
    if (
      item.areaSqm > 0 &&
      item.areaSqm === other.areaSqm &&
      (!descNorm || !otherDesc)
    ) {
      return i;
    }

    // 4. Same owner, price, zone, street & both have no description
    if (!descNorm && !otherDesc) {
      return i;
    }

    // 5. Same day + same price + same street with very similar short descriptions (e.g. "no fumador ni mascotas")
    if (
      item.publishedDate === other.publishedDate &&
      item.rooms === other.rooms &&
      item.bathrooms === other.bathrooms &&
      descNorm.length > 0 &&
      otherDesc.length > 0 &&
      descNorm.length <= 40 &&
      otherDesc.length <= 40
    ) {
      return i;
    }
  }

  return -1;
}

/**
 * Screens out exact duplicates and near-identical reposts from the same owner
 * while keeping genuinely distinct rooms/ads from the same phone number.
 */
export function deduplicateListings(listings: PropertyListing[]): {
  unique: PropertyListing[];
  duplicatesRemoved: number;
} {
  const result: PropertyListing[] = [];
  let duplicatesRemoved = 0;

  for (const item of listings) {
    const matchIdx = getDuplicateMatchIndex(item, result);
    if (matchIdx !== -1) {
      result[matchIdx] = mergeTwoListings(result[matchIdx], item);
      duplicatesRemoved += 1;
      continue;
    }
    result.push(item);
  }

  return { unique: result, duplicatesRemoved };
}

/**
 * Incrementally merges incoming synced listings into the current catalog:
 * - Inserts genuinely new listings with `addedAt = syncedAt`
 * - Refreshes existing matching listings while preserving IDs/references/original `addedAt`
 * - Screens out repeated listings / reposts automatically
 */
export function mergeSyncedListings(
  existingListings: PropertyListing[],
  incomingListings: PropertyListing[],
  syncedAt: string,
  options?: { removeMissing?: boolean }
): {
  listings: PropertyListing[];
  addedCount: number;
  removedCount: number;
  duplicatesRemoved: number;
} {
  const existingDedup = deduplicateListings(existingListings);
  const incomingDedup = deduplicateListings(incomingListings);
  const duplicatesRemoved =
    existingDedup.duplicatesRemoved + incomingDedup.duplicatesRemoved;

  // Safety guard: never wipe the entire catalog if an empty payload arrives.
  const shouldMirrorDeletions =
    Boolean(options?.removeMissing) && incomingDedup.unique.length > 0;

  let maxRef = 0;
  for (const item of existingDedup.unique) {
    if (item.reference > maxRef) maxRef = item.reference;
  }

  let addedCount = 0;

  if (shouldMirrorDeletions) {
    const nextListings: PropertyListing[] = [];
    const matchedExistingIds = new Set<string>();

    for (const incoming of incomingDedup.unique) {
      const matchIdx = getDuplicateMatchIndex(
        incoming,
        existingDedup.unique,
        matchedExistingIds
      );
      if (matchIdx !== -1) {
        const prev = existingDedup.unique[matchIdx];
        matchedExistingIds.add(prev.id);
        nextListings.push({
          ...mergeTwoListings(prev, incoming, { preferSecondary: true }),
          updatedAt: syncedAt,
        });
        continue;
      }

      maxRef += 1;
      nextListings.push({
        ...incoming,
        reference: maxRef,
        addedAt: syncedAt,
        updatedAt: syncedAt,
      });
      addedCount += 1;
    }

    const removedCount = existingDedup.unique.reduce(
      (count, item) => (matchedExistingIds.has(item.id) ? count : count + 1),
      0
    );

    return {
      listings: nextListings,
      addedCount,
      removedCount,
      duplicatesRemoved,
    };
  }

  const merged = [...existingDedup.unique];

  for (const incoming of incomingDedup.unique) {
    const matchIdx = getDuplicateMatchIndex(incoming, merged);
    if (matchIdx !== -1) {
      const prev = merged[matchIdx];
      merged[matchIdx] = {
        ...mergeTwoListings(prev, incoming),
        updatedAt: syncedAt,
      };
      continue;
    }

    maxRef += 1;
    merged.push({
      ...incoming,
      reference: maxRef,
      addedAt: syncedAt,
      updatedAt: syncedAt,
    });
    addedCount += 1;
  }

  return {
    listings: merged,
    addedCount,
    removedCount: 0,
    duplicatesRemoved,
  };
}

export function parseRastreaPisosCsv(
  csvText: string,
  existingListings: PropertyListing[] = [],
  rowHyperlinks: Record<string, string> = {}
): PropertyListing[] {
  const rows = parseCsvRows(csvText);
  const headerRow = rows.find((r) => {
    const c0 = (r[0] || '').trim().toUpperCase();
    const c1 = (r[1] || '').trim().toUpperCase();
    return c0 === 'FECHA' && c1 === 'CONTACTO';
  });

  const urlColIdx = headerRow
    ? headerRow.findIndex((h) =>
        /\b(URL|ENLACE|LINK|WEB|HREF)\b/i.test((h || '').trim())
      )
    : -1;
  const refColIdx = headerRow
    ? headerRow.findIndex((h) =>
        /\b(REF|REFERENCIA|ID|CODIGO|CÓDIGO|RASTREAPISOS)\b/i.test(
          (h || '').trim()
        )
      )
    : -1;

  const dataRows: Array<{ cells: string[]; rowNum: number }> = [];
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    if (r.length < 6) continue;
    const c0 = (r[0] || '').trim().toUpperCase();
    const c1 = (r[1] || '').trim().toUpperCase();
    if (c0 === 'FECHA' && c1 === 'CONTACTO') continue;
    if (!c0 && !c1) continue;
    dataRows.push({ cells: r, rowNum: i + 1 });
  }

  if (dataRows.length === 0) {
    throw new Error(
      'No se encontraron anuncios con el formato esperado (columnas: FECHA, CONTACTO, INMUEBLE, BARRIO / ZONA, PRECIO, CALLE Y ESPACIOS).'
    );
  }

  // Map existing listings by fingerprint so personal lists (Favoritos, Contactados...) stay linked
  const existingIdByFingerprint = new Map<string, { id: string; ref: number }>();
  let maxRef = 0;
  for (const item of existingListings) {
    const fp = buildListingFingerprint(item);
    if (!existingIdByFingerprint.has(fp)) {
      existingIdByFingerprint.set(fp, { id: item.id, ref: item.reference });
    }
    if (item.reference > maxRef) maxRef = item.reference;
  }

  const usedIds = new Set<string>();
  const parsed: PropertyListing[] = [];

  for (let idx = 0; idx < dataRows.length; idx += 1) {
    const { cells: r, rowNum } = dataRows[idx];
    const fechaCol = r[0] || '';
    const dateMatch = fechaCol.match(/(\d{1,2}\/\d{1,2}\/\d{4})/);
    const publishedDate =
      (dateMatch && normalizeSpanishDate(dateMatch[1])) ||
      formatTodaySpanishDate();
    const lastAdMatch = fechaCol.match(
      /[uú]ltimo\s+anuncio:\s*(\d{1,2}\/\d{1,2}\/\d{4})/i
    );
    const lastUpdatedDate =
      (lastAdMatch && normalizeSpanishDate(lastAdMatch[1])) || undefined;
    const daysMatch = fechaCol.match(/hace\s+(\d+)\s+d[ií]a/i);
    const daysAgo =
      getDaysAgoFromDate(publishedDate) ??
      (daysMatch ? parseInt(daysMatch[1], 10) : 0);

    const contactCol = r[1] || '';
    const phoneMatch = contactCol.match(
      /(?:\+34[\s-]*)?([6789]\d{2}[\s-]?\d{3}[\s-]?\d{3})/
    );
    if (!phoneMatch) continue;
    const phoneDigits = phoneMatch[1].replace(/\D/g, '');
    const secondaryPhoneMatch = contactCol.match(
      /tambi[eé]n\s+(?:\+34[\s-]*)?([6789]\d{2}[\s-]?\d{3}[\s-]?\d{3})/i
    );
    const secondaryPhone = secondaryPhoneMatch
      ? formatFull(secondaryPhoneMatch[1].replace(/\D/g, ''))
      : undefined;
    const advertiserName = cleanName(contactCol);

    const inmuebleCol = r[2] || '';
    const type = detectType(inmuebleCol);
    const { neighborhood, city, province } = splitZone(
      (r[3] || '').replace(/\n/g, ' ').trim()
    );

    const priceCol = r[4] || '';
    const priceMatch = priceCol.match(/(\d[\d.]*)\s*€/);
    const price = priceMatch ? parseInt(priceMatch[1].replace(/\./g, ''), 10) : 0;
    if (price <= 0) continue;
    const prevPriceMatch = priceCol.match(/antes\s+(\d[\d.]*)\s*€/i);
    const previousPrice = prevPriceMatch
      ? parseInt(prevPriceMatch[1].replace(/\./g, ''), 10)
      : undefined;
    const ppsMatch = priceCol.match(/(\d+(?:[.,]\d+)?)\s*€\/m²/);
    const pps = ppsMatch ? parseFloat(ppsMatch[1].replace(',', '.')) : 0;

    const streetCol = r[5] || '';
    const lines = streetCol.split('\n');
    const line0 = (lines[0] || '').trim();
    const featuresLine = lines.slice(1).join(' ');

    const hasSqm = line0.includes('m²');
    let rooms = 1;
    if (hasSqm) {
      const rm =
        line0.match(/m²\s*(\d+)\s*hab\./i) || line0.match(/(\d+)\s*hab\./i);
      rooms = rm ? parseInt(rm[1], 10) : 1;
    } else {
      const rm =
        line0.match(/,\s*\d*?([1-9])\s*hab\./i) || line0.match(/(\d)\s*hab\./i);
      rooms = rm ? parseInt(rm[1], 10) : 1;
    }

    const bm = line0.match(/(\d+)\s*bañ/i);
    const bathrooms = bm ? parseInt(bm[1], 10) : 1;

    let street = '';
    if (!line0.startsWith('—')) {
      const m = line0.match(/^(.+),\s*\d+/);
      street = m
        ? m[1].trim()
        : line0
            .replace(/\d+\s*m².*$/, '')
            .replace(/\d+\s*hab\..*$/, '')
            .trim();
    }

    let areaSqm = 0;
    const dashSqm = line0.match(/^—\s*(\d+)\s*m²/);
    const commaSqm = line0.match(/,\s*(\d+)\s*m²/);
    if (dashSqm) {
      const val = parseInt(dashSqm[1], 10);
      areaSqm = val >= 10 && val <= 1200 ? val : 0;
    } else if (commaSqm) {
      areaSqm = estimateArea(commaSqm[1], price, pps, rooms);
    }

    const featuresLower = featuresLine.toLowerCase();
    const hasElevator =
      featuresLine.includes('Ascensor') && !featuresLine.includes('Sin ascensor');
    const isFurnished = featuresLine.includes('Amueblado');
    const hasTerrace = featuresLine.includes('Terraza');
    const hasAirConditioning = featuresLower.includes('aire acondicionado');
    const hasBalcony = featuresLower.includes('balcón') || featuresLower.includes('balcon');
    const hasGarden = featuresLower.includes('jardín') || featuresLower.includes('jardin');
    const hasPool = featuresLower.includes('piscina');
    const hasParking = featuresLower.includes('parking');
    const hasGarage = featuresLower.includes('garaje');
    const hasStorage = featuresLower.includes('trastero');

    const gestionCol = r[8] || '';
    const interestedMatch = gestionCol.match(/(\d+)\s*interesad/i);
    const interestedCount = interestedMatch
      ? parseInt(interestedMatch[1], 10)
      : undefined;

    let description = stripPhonesFromDescription(
      (r[6] || '')
        .replace(/\s*VER MÁS\s*$/i, '')
        .replace(/\s+/g, ' ')
        .trim()
    );
    if (!description || description.toLowerCase() === 'sin descripción') {
      const parts: string[] = [];
      if (areaSqm > 0) parts.push(`${areaSqm} m²`);
      parts.push(`${rooms} ${rooms === 1 ? 'habitación' : 'habitaciones'}`);
      parts.push(`${bathrooms} ${bathrooms === 1 ? 'baño' : 'baños'}`);
      description =
        type === 'Habitación'
          ? `${type}${isFurnished ? ' amueblada' : ''} en vivienda compartida (${parts.join(', ')}) en ${neighborhood}${hasElevator ? '. Con ascensor.' : '. Sin ascensor.'}`
          : `${type}${isFurnished ? ' amueblado' : ''} en alquiler (${parts.join(', ')}) en ${neighborhood}${hasElevator ? '. Con ascensor.' : '. Sin ascensor.'}`;
    }

    const phoneFull = formatFull(phoneDigits);
    const fp = buildListingFingerprint({ phoneFull, price, neighborhood, street });
    const match = existingIdByFingerprint.get(fp);

    let id: string;
    let reference: number;
    if (match && !usedIds.has(match.id)) {
      id = match.id;
      reference = match.ref;
    } else {
      const candidateId = `csv-${hashKey(`${fp}|${rooms}|${bathrooms}|${idx}`)}`;
      id = usedIds.has(candidateId) ? `${candidateId}-${idx}` : candidateId;
      maxRef += 1;
      reference = existingListings.length > 0 ? maxRef : idx + 1;
    }
    usedIds.add(id);

    const portal = detectPortal(inmuebleCol);
    let listingUrl =
      urlColIdx >= 0 ? normalizeSafeListingUrl(r[urlColIdx]) : undefined;
    if (!listingUrl && rowHyperlinks[String(rowNum)]) {
      listingUrl = normalizeSafeListingUrl(rowHyperlinks[String(rowNum)]);
    }
    if (!listingUrl) {
      for (const cell of r) {
        const candidate = normalizeSafeListingUrl(cell);
        if (candidate) {
          listingUrl = candidate;
          break;
        }
      }
    }
    const rastreaReference =
      refColIdx >= 0 && (r[refColIdx] || '').trim()
        ? (r[refColIdx] || '').trim()
        : undefined;

    parsed.push({
      id,
      reference,
      type,
      availabilityLabel: 'Disponibilidad sin confirmar',
      neighborhood,
      price,
      ...(previousPrice && previousPrice !== price ? { previousPrice } : {}),
      city,
      province,
      areaSqm,
      rooms,
      bathrooms,
      hasElevator,
      isFurnished,
      hasTerrace,
      ...(hasAirConditioning ? { hasAirConditioning } : {}),
      ...(hasBalcony ? { hasBalcony } : {}),
      ...(hasGarden ? { hasGarden } : {}),
      ...(hasPool ? { hasPool } : {}),
      ...(hasParking ? { hasParking } : {}),
      ...(hasGarage ? { hasGarage } : {}),
      ...(hasStorage ? { hasStorage } : {}),
      publishedDate,
      ...(lastUpdatedDate ? { lastUpdatedDate } : {}),
      daysAgo,
      phoneMasked: formatMasked(phoneDigits),
      phoneFull,
      ...(secondaryPhone ? { secondaryPhone } : {}),
      street,
      advertiserName,
      description,
      ...(listingUrl ? { listingUrl } : {}),
      ...(portal ? { portal } : {}),
      ...(rastreaReference ? { rastreaReference } : {}),
      ...(interestedCount ? { interestedCount } : {}),
    });
  }

  if (parsed.length === 0) {
    throw new Error(
      'El archivo CSV se descargó correctamente, pero no contenía anuncios válidos con teléfono y precio.'
    );
  }

  return parsed;
}

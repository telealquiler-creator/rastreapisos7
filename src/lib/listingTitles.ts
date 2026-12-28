import { PropertyListing } from '../types';
import { cleanPlaceForTitle } from './listingFilters';

function hashListingKey(
  listing: Pick<PropertyListing, 'id' | 'reference' | 'neighborhood'>
): number {
  const raw = `${listing.id}|${listing.reference}|${listing.neighborhood}`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(items: ReadonlyArray<T>, seed: number, salt = 0): T {
  const idx = Math.abs((seed + salt * 2654435761) >>> 0) % items.length;
  return items[idx];
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function capitalize(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

interface ListingHighlights {
  badges: string[]; // natural post-noun phrases, e.g. "con terraza", "con cama doble"
  profileTag: string | null; // e.g. "solo para chicas", "ideal para estudiantes"
  preAdjectives: string[]; // sound natural BEFORE noun: "Amplia", "Luminosa", "Acogedora"
  postAdjectives: string[]; // sound natural AFTER noun: "amueblada", "reformada", "a estrenar"
}

function extractHighlights(
  listing: PropertyListing,
  isFeminine: boolean
): ListingHighlights {
  const desc = normalizeText(listing.description || '');
  const badges: string[] = [];
  const preAdjectives: string[] = [];
  const postAdjectives: string[] = [];
  let profileTag: string | null = null;

  // Profile tags strictly backed by listing description
  if (
    /solo\s+(?:para\s+|a\s+)?chicas?/.test(desc) ||
    /chica\s+sola/.test(desc)
  ) {
    profileTag = 'solo para chicas';
  } else if (
    /solo\s+(?:para\s+|a\s+)?chicos?/.test(desc) ||
    /chico\s+solo/.test(desc)
  ) {
    profileTag = 'solo para chicos';
  } else if (
    /erasmus|estudiantes?/.test(desc) &&
    !/no\s+estudiantes/.test(desc)
  ) {
    profileTag = 'ideal para estudiantes';
  } else if (
    /\bparejas?\b/.test(desc) &&
    !/no\s+(?:se\s+aceptan\s+)?parejas/.test(desc)
  ) {
    profileTag = 'apta para parejas';
  }

  // Truthful description cues
  if (/bano\s+privado|bano\s+propio|en\s+suite|suite/.test(desc)) {
    badges.push('con baño privado');
  }
  if (/cama\s+doble|cama\s+de\s+matrimonio/.test(desc)) {
    badges.push('con cama doble');
  }
  if (/gastos\s+incluidos/.test(desc)) {
    badges.push('con gastos incluidos');
  }
  if (/escritorio|teletrabaj/.test(desc)) {
    badges.push('con zona de escritorio');
  }

  if (/a\s+estrenar/.test(desc)) {
    postAdjectives.push('a estrenar');
  } else if (/recien\s+reformad|reformad[oa]/.test(desc)) {
    postAdjectives.push(isFeminine ? 'reformada' : 'reformado');
  }
  if (/muy\s+amplia|muy\s+amplio|espacios[oa]|amplia|amplio/.test(desc)) {
    preAdjectives.push(isFeminine ? 'amplia' : 'amplio');
  }
  if (/luminos[oa]/.test(desc)) {
    preAdjectives.push(isFeminine ? 'luminosa' : 'luminoso');
  }
  if (/\bexterior\b/.test(desc)) {
    postAdjectives.push('exterior');
  }

  // Structured boolean & numeric features (always 100% factual)
  if (listing.hasTerrace) badges.push('con terraza');
  if (listing.hasPool) badges.push('con piscina');
  if (listing.hasGarden) badges.push('con jardín');
  if (listing.hasBalcony) badges.push('con balcón');
  if (listing.hasAirConditioning) badges.push('con aire acondicionado');
  if (listing.hasParking || listing.hasGarage) badges.push('con garaje');
  if (listing.hasStorage) badges.push('con trastero');
  if (listing.hasElevator) badges.push('con ascensor');

  if (listing.bathrooms >= 2) {
    badges.push(`con ${listing.bathrooms} baños`);
  }

  if (listing.areaSqm >= 100) {
    preAdjectives.push(isFeminine ? 'espaciosa' : 'espacioso');
  }
  if (listing.isFurnished) {
    postAdjectives.push(isFeminine ? 'amueblada' : 'amueblado');
  }

  if (preAdjectives.length === 0) {
    preAdjectives.push(
      isFeminine ? 'acogedora' : 'acogedor',
      isFeminine ? 'práctica' : 'práctico'
    );
  }
  if (postAdjectives.length === 0) {
    postAdjectives.push(isFeminine ? 'lista para entrar' : 'listo para entrar');
  }

  return {
    badges: Array.from(new Set(badges)),
    profileTag,
    preAdjectives: Array.from(new Set(preAdjectives)),
    postAdjectives: Array.from(new Set(postAdjectives)),
  };
}

export function generateListingTitle(listing: PropertyListing): string {
  const seed = hashListingKey(listing);
  const type = listing.type || 'Habitación';
  const isFeminine = type === 'Habitación';
  const place = cleanPlaceForTitle(listing.neighborhood, listing.city);

  const { badges, profileTag, preAdjectives, postAdjectives } =
    extractHighlights(listing, isFeminine);

  const hasPriceDrop =
    typeof listing.previousPrice === 'number' &&
    listing.previousPrice > listing.price &&
    listing.price > 0;
  const priceDropDiff = hasPriceDrop
    ? Math.round((listing.previousPrice as number) - listing.price)
    : 0;

  const mainBadge = badges[0];
  const secondaryBadge = badges.find((b) => b !== mainBadge);
  const preAdj = pick(preAdjectives, seed, 3);
  const postAdj = pick(postAdjectives, seed, 5);
  const nounLower = type.toLowerCase();

  // Prefer richer, specific Spanish templates when real highlights exist
  const richTemplates: string[] = [];

  if (hasPriceDrop && priceDropDiff > 0) {
    richTemplates.push(
      `Baja ${priceDropDiff} €: ${nounLower} ${postAdj} en ${place}${mainBadge ? ` ${mainBadge}` : ''}`
    );
  }

  if (profileTag) {
    richTemplates.push(
      `${capitalize(profileTag)}: ${nounLower} ${postAdj} ${mainBadge ? `${mainBadge} ` : ''}en ${place}`,
      `${type} ${mainBadge ? `${mainBadge} ` : ''}en ${place} — ${profileTag}`
    );
  }

  if (mainBadge && secondaryBadge) {
    const combinedBadges = `${mainBadge} ${secondaryBadge.replace(/^con\s+/, 'y ')}`;
    richTemplates.push(
      `${type} ${combinedBadges} en ${place}`,
      `Vive en ${place}: ${nounLower} ${combinedBadges}`,
      `${capitalize(preAdj)} ${nounLower} ${combinedBadges} en ${place}`
    );
  } else if (mainBadge) {
    richTemplates.push(
      `${capitalize(preAdj)} ${nounLower} ${mainBadge} en ${place}`,
      `${type} ${postAdj} ${mainBadge} en ${place}`,
      `Tu próximo hogar en ${place}: ${nounLower} ${mainBadge}`
    );
  }

  if (listing.areaSqm >= 70 && listing.type === 'Habitación') {
    richTemplates.push(
      `Vive en ${place}: habitación ${postAdj} en piso de ${listing.areaSqm} m²`,
      `Habitación en vivienda de ${listing.areaSqm} m² en ${place}${mainBadge ? ` ${mainBadge}` : ''}`
    );
  }

  if (listing.rooms >= 2 && listing.type !== 'Habitación') {
    richTemplates.push(
      `${capitalize(preAdj)} ${nounLower} de ${listing.rooms} hab. en ${place}`,
      `${type} ${postAdj} de ${listing.rooms} habitaciones en ${place}`
    );
  }

  if (richTemplates.length > 0) {
    return pick(richTemplates, seed, 11).replace(/\s{2,}/g, ' ').trim();
  }

  const fallbackTemplates = [
    `${capitalize(preAdj)} ${nounLower} ${postAdj} en ${place}`,
    `Oportunidad en ${place}: ${nounLower} ${postAdj}`,
    `${type} ${postAdj} lista para entrar en ${place}`.replace(
      'lista para entrar lista para entrar',
      'lista para entrar'
    ).replace(
      'listo para entrar listo para entrar',
      'listo para entrar'
    ),
    `Estrena tu espacio en ${place}: ${nounLower} ${preAdj}`,
  ];

  return pick(fallbackTemplates, seed, 11).replace(/\s{2,}/g, ' ').trim();
}

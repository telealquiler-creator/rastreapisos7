import { PropertyListing } from '../types';
import {
  cleanPlaceForTitle,
  getOwnerDisplayName,
} from './listingFilters';

export interface DescriptionHighlight {
  emoji: string;
  label: string;
}

export interface DescriptionSection {
  emoji: string;
  title: string;
  text: string;
}

export interface ProcessedListingDescription {
  headline: string;
  sections: DescriptionSection[];
  highlights: DescriptionHighlight[];
  closingCta: string;
}

function hashKey(raw: string): number {
  let h = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(items: ReadonlyArray<T>, seed: number, salt = 0): T {
  const idx = Math.abs((seed + salt * 2654435761) >>> 0) % items.length;
  return items[idx];
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function joinNaturalList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} y ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

/**
 * Generates an engaging, clean, emoji-enhanced Spanish description strictly
 * from the listing's structured specs and verified cues in its source text,
 * always including the owner's direct phone number for paid users.
 */
export function buildProcessedListingDescription(
  listing: PropertyListing
): ProcessedListingDescription {
  const seed = hashKey(`${listing.id}|${listing.reference}|${listing.neighborhood}`);
  const desc = normalize(listing.description || '');
  const isRoom = listing.type === 'Habitación';
  const typeLower = listing.type.toLowerCase();
  const place = cleanPlaceForTitle(listing.neighborhood, listing.city);
  const cityLabel =
    listing.city && listing.city.toLowerCase() !== place.toLowerCase()
      ? ` (${listing.city})`
      : '';
  const streetPart = listing.street ? ` en la zona de ${listing.street}` : '';
  const ownerName = getOwnerDisplayName(listing.advertiserName);
  const hasRealOwnerName = ownerName !== 'Propietario';

  // Factual specs
  const specs: string[] = [];
  if (listing.areaSqm > 0) specs.push(`${listing.areaSqm} m²`);
  if (listing.rooms > 0) {
    specs.push(
      isRoom
        ? `vivienda de ${listing.rooms} ${listing.rooms === 1 ? 'habitación' : 'habitaciones'}`
        : `${listing.rooms} ${listing.rooms === 1 ? 'habitación' : 'habitaciones'}`
    );
  }
  if (listing.bathrooms > 0) {
    specs.push(
      `${listing.bathrooms} ${listing.bathrooms === 1 ? 'baño' : 'baños'}`
    );
  }

  const extras: string[] = [];
  if (listing.isFurnished) {
    extras.push(isRoom ? 'su mobiliario completo' : 'estar totalmente amueblado');
  }
  if (listing.hasElevator) extras.push('ascensor');
  if (listing.hasTerrace) extras.push('terraza');
  if (listing.hasBalcony) extras.push('balcón');
  if (listing.hasAirConditioning) extras.push('aire acondicionado');
  if (listing.hasPool) extras.push('piscina');
  if (listing.hasGarden) extras.push('jardín');
  if (listing.hasParking || listing.hasGarage) extras.push('garaje');
  if (listing.hasStorage) extras.push('trastero');

  // Verified highlights with matching emojis
  const highlights: DescriptionHighlight[] = [];
  const seenLabels = new Set<string>();
  const addHighlight = (emoji: string, label: string) => {
    if (seenLabels.has(label)) return;
    seenLabels.add(label);
    highlights.push({ emoji, label });
  };
  const lifestyleNotes: string[] = [];

  if (/a\s+estrenar/.test(desc)) {
    addHighlight('✨', 'A estrenar');
    lifestyleNotes.push('estreno reciente y acabados impecables');
  } else if (/recien\s+reformad|reformad[oa]/.test(desc)) {
    addHighlight('🛠️', isRoom ? 'Reformada' : 'Reformado');
    lifestyleNotes.push('reforma actual y muy cuidada');
  }
  if (/muy\s+luminos[oa]|luminos[oa]/.test(desc)) {
    addHighlight('☀️', isRoom ? 'Luminosa' : 'Luminoso');
    lifestyleNotes.push('mucha luz natural');
  }
  if (/\bexterior\b/.test(desc)) {
    addHighlight('🪟', 'Exterior');
    lifestyleNotes.push('buena ventilación exterior');
  }
  if (/bano\s+privado|bano\s+propio|en\s+suite|suite/.test(desc)) {
    addHighlight('🛁', 'Baño privado');
    lifestyleNotes.push('privacidad con baño propio');
  }
  if (/cama\s+doble|cama\s+de\s+matrimonio/.test(desc)) {
    addHighlight('🛏️', 'Cama doble');
  }
  if (/escritorio|teletrabaj/.test(desc)) {
    addHighlight('💻', 'Zona de escritorio');
  }
  if (/gastos\s+incluidos|todo\s+incluido/.test(desc)) {
    addHighlight('💡', 'Gastos incluidos');
  }
  if (listing.isFurnished) {
    addHighlight('🛋️', isRoom ? 'Amueblada' : 'Amueblado');
  }
  if (listing.hasElevator) addHighlight('🛗', 'Ascensor');
  if (listing.hasTerrace) addHighlight('🌿', 'Terraza');
  if (listing.hasBalcony) addHighlight('🌅', 'Balcón');
  if (listing.hasAirConditioning) addHighlight('❄️', 'Aire acondicionado');
  if (listing.hasPool) addHighlight('🏊', 'Piscina');
  if (listing.hasGarage || listing.hasParking) addHighlight('🚗', 'Garaje / Parking');
  if (listing.hasGarden) addHighlight('🌳', 'Jardín');
  if (listing.hasStorage) addHighlight('📦', 'Trastero');

  const profileCues: string[] = [];
  if (/solo\s+(?:para\s+|a\s+)?chicas?|chica\s+sola|solo\s+mujeres/.test(desc)) {
    profileCues.push('orientado solo a chicas');
  } else if (/solo\s+(?:para\s+|a\s+)?chicos?|chico\s+solo/.test(desc)) {
    profileCues.push('orientado solo a chicos');
  }
  if (/erasmus|estudiantes?/.test(desc) && !/no\s+estudiantes/.test(desc)) {
    profileCues.push('muy recomendable para estudiantes');
  }
  if (/trabajador|solvenc|n[oó]mina|contrato/.test(desc)) {
    profileCues.push('ideal para perfil trabajador con estabilidad');
  }
  if (/\bparejas?\b/.test(desc) && !/no\s+(?:se\s+aceptan\s+)?parejas/.test(desc)) {
    profileCues.push('se aceptan parejas');
  }

  const ruleCues: string[] = [];
  if (/no\s+fumad|sin\s+fumar|prohibido\s+fumar/.test(desc)) {
    ruleCues.push('ambiente sin humo');
  }
  if (/no\s+(?:se\s+aceptan\s+|admiten\s+)?mascotas|sin\s+mascotas/.test(desc)) {
    ruleCues.push('sin mascotas');
  } else if (/acepta[n]?\s+mascotas|admite[n]?\s+mascotas|mascotas\s+ok/.test(desc)) {
    ruleCues.push('admite mascotas');
  }
  if (/tranquil[oa]/.test(desc)) {
    ruleCues.push('convivencia tranquila');
  }
  if (/larga\s+estancia|larga\s+duraci[oó]n/.test(desc)) {
    ruleCues.push('enfocado a larga estancia');
  }

  const locationCues: string[] = [];
  if (/\bmetro\b/.test(desc)) locationCues.push('cerca del metro');
  if (/\b(?:bus|autob[uú]s|tranv[ií]a)\b/.test(desc)) {
    locationCues.push('bien comunicado con transporte público');
  }
  if (/\b(?:tren|estaci[oó]n|ave)\b/.test(desc)) {
    locationCues.push('próximo a estación de tren');
  }
  if (/\b(?:universidad|campus|upv|uv)\b/.test(desc)) {
    locationCues.push('muy cómodo para acceder a la universidad');
  }
  if (/\bplaya\b/.test(desc)) {
    locationCues.push('a un paso de la playa');
  }
  if (/\bcentro\b/.test(desc)) {
    locationCues.push('con fácil acceso al centro');
  }
  if (/supermercad|tiendas|comercios|servicios/.test(desc)) {
    locationCues.push('rodeado de comercios y servicios');
  }

  // Opening headlines (varied deterministically with tasteful emojis)
  const headlines = [
    `🏡 Una oportunidad muy interesante en ${place}${cityLabel}: ${typeLower} por ${listing.price} €/mes ${isRoom ? 'lista para que vengas a verla' : 'listo para que vengas a verlo'}.`,
    `🔑 ¿Buscas ${typeLower} en ${place}${cityLabel}? Esta opción de ${listing.price} €/mes merece mucho una llamada antes de que vuele.`,
    `✨ Directo de particular en ${place}${cityLabel}: ${typeLower} por ${listing.price} €/mes con todo lo necesario para entrar a gusto.`,
    `🌟 En pleno ${place}${cityLabel}, tienes disponible este anuncio de ${typeLower} por ${listing.price} €/mes sin comisiones de agencia.`,
  ];

  // Section 1: Espacio y ubicación
  const locatedWord = isRoom ? 'Ubicada' : 'Ubicado';
  const specSentence =
    specs.length > 0
      ? `cuenta con ${joinNaturalList(specs)}`
      : 'es una vivienda práctica y bien ubicada';
  const extraParts = [...lifestyleNotes.slice(0, 2), ...extras.slice(0, 4)];
  const extraSentence =
    extraParts.length > 0
      ? `, destacando por ${joinNaturalList(extraParts)}.`
      : '.';

  const sections: DescriptionSection[] = [
    {
      emoji: '📍',
      title: 'Espacio y distribución',
      text: `${locatedWord}${streetPart}, ${specSentence}${extraSentence}`,
    },
  ];

  // Section 2: Entorno y conexión (when present)
  if (locationCues.length > 0) {
    sections.push({
      emoji: '🚇',
      title: 'Ubicación y entorno',
      text: `Excelente zona para el día a día: ${joinNaturalList(locationCues.slice(0, 3))}.`,
    });
  }

  // Section 3: Condiciones / perfil / extras del anuncio
  const extraNotes: string[] = [];
  if (/gastos\s+incluidos|todo\s+incluido/.test(desc)) {
    extraNotes.push('gastos incluidos en el precio mensual');
  }
  if (/disponib(?:le|ilidad)\s+inmediat|entrar\s+ya/.test(desc)) {
    extraNotes.push('disponibilidad inmediata para entrar sin esperar');
  }
  if (profileCues.length > 0 || ruleCues.length > 0) {
    extraNotes.push(...profileCues.slice(0, 2), ...ruleCues.slice(0, 2));
  }
  if (extraNotes.length > 0) {
    sections.push({
      emoji: '✅',
      title: 'Condiciones y perfil',
      text: `${joinNaturalList(extraNotes).replace(/^./, (c) => c.toUpperCase())}.`,
    });
  } else {
    sections.push({
      emoji: '🤝',
      title: 'Trato directo',
      text: 'Una opción muy equilibrada en relación calidad-precio para hablar directamente con la propiedad, sin comisiones ni intermediarios.',
    });
  }

  // Closing CTA with owner's direct phone number
  const contactTarget = hasRealOwnerName
    ? `${ownerName} (${listing.phoneFull})`
    : `la propiedad al ${listing.phoneFull}`;
  const secondaryPart = listing.secondaryPhone
    ? ` (también en el ${listing.secondaryPhone})`
    : '';
  const ctas = [
    `📞 Los anuncios de particulares se cierran rápido. Llama o escribe hoy mismo a ${contactTarget}${secondaryPart} y adelántate para concertar una visita.`,
    `💬 ¿Te encaja? Habla directamente con ${contactTarget}${secondaryPart} por llamada o WhatsApp para confirmar disponibilidad y reservar visita.`,
    `🚀 Trato 100 % directo y sin comisiones: contacta ahora con ${contactTarget}${secondaryPart} y resuelve cualquier duda al instante.`,
  ];

  return {
    headline: pick(headlines, seed, 3),
    sections,
    highlights: highlights.slice(0, 8),
    closingCta: pick(ctas, seed, 7),
  };
}

import { PropertyListing } from '../types';

export interface SketchEntry {
  key: string;
  src: string;
}

export interface ListingSketchAssignment {
  src: string;
  flipped: boolean;
}

/**
 * Only bedroom illustrations (no bathrooms, no shower screens, no sofas,
 * no air conditioning units).
 */
export const LISTING_SKETCHES: ReadonlyArray<SketchEntry> = [
  {
    key: 'bedroom-single-nordic',
    src: '/src/assets/images/bedroom_single_nordic_1798385721674.jpg',
  },
  {
    key: 'bedroom-double-med',
    src: '/src/assets/images/bedroom_double_med_1798385722931.jpg',
  },
  {
    key: 'bedroom-single-classic',
    src: '/src/assets/images/bedroom_single_classic_1798385724152.jpg',
  },
  {
    key: 'bedroom-double-modern',
    src: '/src/assets/images/bedroom_double_modern_1798385724357.jpg',
  },
  {
    key: 'bedroom-single-boho',
    src: '/src/assets/images/bedroom_single_boho_1798385724657.jpg',
  },
];

function hashId(id: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Alternates horizontal mirroring on every listing (starting from the first)
 * so consecutive cards face opposite sides. Because there are 5 sketches
 * (an odd count), every illustration also appears facing the opposite
 * direction on its next cycle.
 */
export function shouldFlipSketch(index: number): boolean {
  return index % 2 === 1;
}

/**
 * Cycles cleanly through the 5 bedroom-only illustrations in order per block
 * of 5 listings, mirroring horizontally every 5 listings starting from index 20.
 */
export function assignListingSketches(
  listings: ReadonlyArray<PropertyListing>
): Map<string, ListingSketchAssignment> {
  const result = new Map<string, ListingSketchAssignment>();
  const total = LISTING_SKETCHES.length;
  if (total === 0) return result;

  listings.forEach((listing, index) => {
    const sketch = LISTING_SKETCHES[index % total];
    result.set(listing.id, {
      src: sketch.src,
      flipped: shouldFlipSketch(index),
    });
  });

  return result;
}

export function getFallbackSketch(listingId: string): string {
  return LISTING_SKETCHES[hashId(listingId) % LISTING_SKETCHES.length].src;
}

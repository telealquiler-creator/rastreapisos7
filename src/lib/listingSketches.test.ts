import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LISTING_SKETCHES,
  assignListingSketches,
  shouldFlipSketch,
} from './listingSketches';
import { PropertyListing } from '../types';

function makeListing(idx: number): PropertyListing {
  return {
    id: `rp-sim-${idx}`,
    reference: idx,
    type: 'Habitación',
    availabilityLabel: 'Disponibilidad sin confirmar',
    neighborhood: 'Benimaclet',
    price: 350,
    city: 'València',
    province: 'Valencia',
    areaSqm: 70,
    rooms: 3,
    bathrooms: 1,
    hasElevator: false,
    isFurnished: true,
    hasTerrace: false,
    publishedDate: '24/12/2026',
    daysAgo: 3,
    phoneMasked: '600 000 xxx',
    phoneFull: '+34 600 000 001',
    street: 'calle Prueba',
    advertiserName: 'Ana',
    description: 'Habitación en Benimaclet.',
  };
}

test('LISTING_SKETCHES contains exactly 5 bedroom-only illustrations', () => {
  assert.equal(LISTING_SKETCHES.length, 5);
});

test('assignListingSketches cycles through all 5 sketches without repeating within any block of 5', () => {
  const items = Array.from({ length: 40 }, (_, i) => makeListing(i + 1));
  const map = assignListingSketches(items);

  for (let start = 0; start < items.length; start += 5) {
    const group = items.slice(start, start + 5).map((item) => map.get(item.id)?.src);
    assert.equal(new Set(group).size, 5);
  }
});

test('shouldFlipSketch alternates left and right from the first listing', () => {
  for (let i = 0; i < 20; i++) {
    assert.equal(shouldFlipSketch(i), i % 2 === 1, `unexpected flip at index ${i}`);
  }
  // Same illustration in the next block of 5 faces the opposite side
  for (let i = 0; i < 5; i++) {
    assert.notEqual(shouldFlipSketch(i), shouldFlipSketch(i + 5));
  }
});

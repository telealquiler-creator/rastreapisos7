import test from 'node:test';
import assert from 'node:assert/strict';
import { generateListingTitle } from './listingTitles';
import { PropertyListing } from '../types';

function makeListing(overrides: Partial<PropertyListing> = {}): PropertyListing {
  return {
    id: 'rp-test-1',
    reference: 1,
    type: 'Habitación',
    availabilityLabel: 'Disponibilidad sin confirmar',
    neighborhood: 'Benimaclet',
    price: 340,
    city: 'València',
    province: 'Valencia',
    areaSqm: 65,
    rooms: 3,
    bathrooms: 1,
    hasElevator: false,
    isFurnished: true,
    hasTerrace: false,
    publishedDate: '24/12/2026',
    daysAgo: 3,
    phoneMasked: '600 000 xxx',
    phoneFull: '+34 600 000 001',
    street: 'calle Ejemplo',
    advertiserName: 'Ana',
    description: 'Habitación cómoda en vivienda compartida.',
    ...overrides,
  };
}

test('generates an engaging non-empty title containing the neighborhood', () => {
  const title = generateListingTitle(makeListing({ hasTerrace: true }));
  assert.ok(title.length > 18);
  assert.ok(title.includes('Benimaclet'));
  assert.notEqual(title, 'Benimaclet');
});

test('never invents absent features like terrace, elevator, or pool', () => {
  const listing = makeListing({
    hasTerrace: false,
    hasElevator: false,
    hasPool: false,
    hasAirConditioning: false,
    description: 'Habitación sencilla cerca del metro.',
  });
  const title = generateListingTitle(listing).toLowerCase();
  assert.equal(title.includes('terraza'), false);
  assert.equal(title.includes('ascensor'), false);
  assert.equal(title.includes('piscina'), false);
  assert.equal(title.includes('aire acondicionado'), false);
});

test('produces varied titles across different listings in the same neighborhood', () => {
  const titles = new Set(
    Array.from({ length: 10 }, (_, idx) =>
      generateListingTitle(
        makeListing({
          id: `rp-${idx + 1}`,
          reference: idx + 1,
          hasTerrace: idx % 2 === 0,
          hasElevator: idx % 3 === 0,
          hasAirConditioning: idx % 4 === 0,
          description:
            idx % 5 === 0
              ? 'Solo para chicas, muy luminosa con cama doble.'
              : 'Habitación acogedora y tranquila.',
        })
      )
    )
  );
  assert.ok(titles.size >= 6, `Expected varied titles, got ${titles.size}`);
});

test('respects masculine agreement for Piso and feminine for Habitación', () => {
  const piso = makeListing({
    id: 'rp-piso-99',
    reference: 99,
    type: 'Piso',
    neighborhood: 'Ruzafa',
    isFurnished: true,
    hasElevator: true,
    description: 'Piso luminoso recién reformado.',
  });
  const title = generateListingTitle(piso).toLowerCase();
  assert.equal(title.includes('amueblada'), false);
  assert.equal(title.includes('reformada'), false);
  assert.equal(title.includes('luminosa'), false);
});

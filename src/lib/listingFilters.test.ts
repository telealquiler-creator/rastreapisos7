import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAveragePrice,
  formatRastreaReference,
  getOwnerDisplayName,
  getPriceTone,
  matchesReferenceQuery,
  normalizeHideStatusFilters,
  normalizeSafeListingUrl,
  shouldShowListingByStatus,
} from './listingFilters';

const DEFAULT_STATUS_FILTERS = {
  onlyFavorites: false,
  hideContacted: false,
  hideDiscarded: true,
  hideUnavailable: true,
};

test('defaults hide discarded and unavailable to true, contacted and onlyFavorites to false', () => {
  assert.deepEqual(normalizeHideStatusFilters({}), DEFAULT_STATUS_FILTERS);
  assert.deepEqual(normalizeHideStatusFilters({ showContacted: 'no' }), {
    ...DEFAULT_STATUS_FILTERS,
    hideContacted: true,
  });
});

test('migrates legacy showContacted=yes to hideContacted=false while keeping others hidden', () => {
  assert.deepEqual(normalizeHideStatusFilters({ showContacted: 'yes' }), {
    onlyFavorites: false,
    hideContacted: false,
    hideDiscarded: true,
    hideUnavailable: true,
  });
});

test('preserves explicit boolean preferences including onlyFavorites', () => {
  assert.deepEqual(
    normalizeHideStatusFilters({
      onlyFavorites: true,
      hideContacted: false,
      hideDiscarded: false,
      hideUnavailable: true,
    }),
    {
      onlyFavorites: true,
      hideContacted: false,
      hideDiscarded: false,
      hideUnavailable: true,
    }
  );
});

test('shouldShowListingByStatus hides each category when its checkbox is checked except WhatsApp-messaged listings', () => {
  assert.equal(
    shouldShowListingByStatus(
      { isFavorite: false, isContacted: true, isDiscarded: false, isUnavailable: false, isRented: false },
      { ...DEFAULT_STATUS_FILTERS, hideContacted: true }
    ),
    false
  );
  assert.equal(
    shouldShowListingByStatus(
      { isFavorite: false, isContacted: true, hasWhatsAppMessage: true, isDiscarded: false, isUnavailable: false, isRented: false },
      { ...DEFAULT_STATUS_FILTERS, hideContacted: true }
    ),
    true
  );
  assert.equal(
    shouldShowListingByStatus(
      { isFavorite: false, isContacted: false, isDiscarded: true, isUnavailable: false, isRented: false },
      DEFAULT_STATUS_FILTERS
    ),
    false
  );
  assert.equal(
    shouldShowListingByStatus(
      { isFavorite: false, isContacted: false, isDiscarded: false, isUnavailable: true, isRented: false },
      DEFAULT_STATUS_FILTERS
    ),
    false
  );
  assert.equal(
    shouldShowListingByStatus(
      { isFavorite: false, isContacted: false, isDiscarded: false, isUnavailable: false, isRented: false },
      DEFAULT_STATUS_FILTERS
    ),
    true
  );
});

test('shouldShowListingByStatus reveals each category when its checkbox is unchecked', () => {
  assert.equal(
    shouldShowListingByStatus(
      { isContacted: true, isDiscarded: false, isUnavailable: false, isRented: false },
      { ...DEFAULT_STATUS_FILTERS, hideContacted: false }
    ),
    true
  );
  assert.equal(
    shouldShowListingByStatus(
      { isContacted: false, isDiscarded: true, isUnavailable: false, isRented: false },
      { ...DEFAULT_STATUS_FILTERS, hideDiscarded: false }
    ),
    true
  );
  assert.equal(
    shouldShowListingByStatus(
      { isContacted: false, isDiscarded: false, isUnavailable: true, isRented: false },
      { ...DEFAULT_STATUS_FILTERS, hideUnavailable: false }
    ),
    true
  );
});

test('shouldShowListingByStatus filters to favorites when onlyFavorites is enabled', () => {
  const favOnly = { ...DEFAULT_STATUS_FILTERS, onlyFavorites: true };
  assert.equal(
    shouldShowListingByStatus(
      { isFavorite: true, isContacted: false, isDiscarded: false, isUnavailable: false, isRented: false },
      favOnly
    ),
    true
  );
  assert.equal(
    shouldShowListingByStatus(
      { isFavorite: false, isContacted: false, isDiscarded: false, isUnavailable: false, isRented: false },
      favOnly
    ),
    false
  );
});

test('shouldShowListingByStatus always hides rented listings', () => {
  assert.equal(
    shouldShowListingByStatus(
      { isFavorite: true, isContacted: false, isDiscarded: false, isUnavailable: false, isRented: true },
      { onlyFavorites: true, hideContacted: false, hideDiscarded: false, hideUnavailable: false }
    ),
    false
  );
});

test('getOwnerDisplayName falls back to Propietario when missing or generic Particular', () => {
  assert.equal(getOwnerDisplayName(''), 'Propietario');
  assert.equal(getOwnerDisplayName('   '), 'Propietario');
  assert.equal(getOwnerDisplayName('Particular'), 'Propietario');
  assert.equal(getOwnerDisplayName('Belen'), 'Belen');
  assert.equal(getOwnerDisplayName('  Marcos Ortega  '), 'Marcos Ortega');
});

test('formatRastreaReference and matchesReferenceQuery handle numeric, RP-0001, and custom refs', () => {
  const item = { reference: 12 };
  assert.equal(formatRastreaReference(item), 'RP-0012');
  assert.equal(matchesReferenceQuery(item, ''), true);
  assert.equal(matchesReferenceQuery(item, '12'), true);
  assert.equal(matchesReferenceQuery(item, 'RP-0012'), true);
  assert.equal(matchesReferenceQuery(item, 'rp12'), true);
  assert.equal(matchesReferenceQuery(item, '0012'), true);
  assert.equal(matchesReferenceQuery(item, '99'), false);

  const customItem = { reference: 5, rastreaReference: 'RP-VAL-88' };
  assert.equal(formatRastreaReference(customItem), 'RP-VAL-88');
  assert.equal(matchesReferenceQuery(customItem, 'rpval88'), true);
  assert.equal(matchesReferenceQuery(customItem, 'RP-VAL-88'), true);
});

test('normalizeSafeListingUrl accepts http/https and HYPERLINK formulas, rejecting unsafe schemes', () => {
  assert.equal(
    normalizeSafeListingUrl('https://www.idealista.com/inmueble/123456/'),
    'https://www.idealista.com/inmueble/123456/'
  );
  assert.equal(
    normalizeSafeListingUrl('=HYPERLINK("https://www.fotocasa.es/es/alquiler/1", "FOTOCASA")'),
    'https://www.fotocasa.es/es/alquiler/1'
  );
  assert.equal(normalizeSafeListingUrl('javascript:alert(1)'), undefined);
  assert.equal(normalizeSafeListingUrl('IDEALISTA ↗'), undefined);
  assert.equal(normalizeSafeListingUrl(''), undefined);
});

test('calculateAveragePrice ignores invalid or zero prices and returns null when empty', () => {
  assert.equal(calculateAveragePrice([]), null);
  assert.equal(calculateAveragePrice([{ price: 0 }, { price: Number.NaN }]), null);
  assert.equal(
    calculateAveragePrice([{ price: 300 }, { price: 400 }, { price: 500 }, { price: 0 }]),
    400
  );
});

test('getPriceTone colors below average green, +100 or more orange, and the rest blue', () => {
  assert.equal(getPriceTone(350, null), 'blue');
  assert.equal(getPriceTone(399, 400), 'green');
  assert.equal(getPriceTone(400, 400), 'blue');
  assert.equal(getPriceTone(499, 400), 'blue');
  assert.equal(getPriceTone(500, 400), 'orange');
  assert.equal(getPriceTone(650, 400), 'orange');
});


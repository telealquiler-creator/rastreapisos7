import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDateOptionLabel,
  formatSelectedDateLabel,
  formatTodaySpanishDate,
  getAvailablePublicationDates,
  getDaysAgoFromDate,
  isPublishedToday,
  matchesPublicationDateRange,
  nextDateRange,
  normalizeSpanishDate,
  parseSpanishDateKey,
} from './dateFilter';

const FIXED_TODAY = new Date(2026, 11, 27, 10, 0, 0); // 27/12/2026

test('formatTodaySpanishDate formats local DD/MM/YYYY with leading zeros', () => {
  assert.equal(formatTodaySpanishDate(FIXED_TODAY), '27/12/2026');
  assert.equal(formatTodaySpanishDate(new Date(2026, 0, 5)), '05/01/2026');
});

test('normalizeSpanishDate validates calendar dates and pads digits', () => {
  assert.equal(normalizeSpanishDate('5/1/2026'), '05/01/2026');
  assert.equal(normalizeSpanishDate('24/12/2026'), '24/12/2026');
  assert.equal(normalizeSpanishDate('31/02/2026'), null);
  assert.equal(normalizeSpanishDate('32/12/2026'), null);
  assert.equal(normalizeSpanishDate('invalid'), null);
});

test('parseSpanishDateKey returns sortable YYYYMMDD integers', () => {
  assert.equal(parseSpanishDateKey('27/12/2026'), 20261227);
  assert.equal(parseSpanishDateKey('24/12/2026'), 20261224);
  assert.equal(parseSpanishDateKey(''), null);
});

test('getAvailablePublicationDates includes today and sorts newest first without duplicates', () => {
  const dates = getAvailablePublicationDates(
    [
      { publishedDate: '21/12/2026' },
      { publishedDate: '24/12/2026' },
      { publishedDate: '27/12/2026' },
      { publishedDate: '24/12/2026' },
      { publishedDate: 'bad-date' },
      { publishedDate: '29/11/2026' },
    ],
    FIXED_TODAY
  );
  assert.deepEqual(dates, ['27/12/2026', '24/12/2026', '21/12/2026', '29/11/2026']);
});

test('getAvailablePublicationDates injects today when absent from catalog', () => {
  const dates = getAvailablePublicationDates(
    [{ publishedDate: '24/12/2026' }, { publishedDate: '23/12/2026' }],
    FIXED_TODAY
  );
  assert.deepEqual(dates, ['27/12/2026', '24/12/2026', '23/12/2026']);
});

test('matchesPublicationDateRange filters inclusively for exact day, bounds, and empty range', () => {
  assert.equal(matchesPublicationDateRange('24/12/2026', '', ''), true);
  assert.equal(
    matchesPublicationDateRange('27/12/2026', '27/12/2026', '27/12/2026'),
    true
  );
  assert.equal(
    matchesPublicationDateRange('24/12/2026', '27/12/2026', '27/12/2026'),
    false
  );
  assert.equal(
    matchesPublicationDateRange('23/12/2026', '22/12/2026', '24/12/2026'),
    true
  );
  assert.equal(
    matchesPublicationDateRange('22/12/2026', '22/12/2026', ''),
    true
  );
  assert.equal(
    matchesPublicationDateRange('21/12/2026', '22/12/2026', ''),
    false
  );
  assert.equal(
    matchesPublicationDateRange('21/12/2026', '', '22/12/2026'),
    true
  );
  assert.equal(
    matchesPublicationDateRange('23/12/2026', '', '22/12/2026'),
    false
  );
});

test('nextDateRange clears conflicting end when selection would invert range', () => {
  assert.deepEqual(nextDateRange('from', '27/12/2026', '21/12/2026', '23/12/2026'), {
    publicationDateFrom: '27/12/2026',
    publicationDateTo: '',
  });
  assert.deepEqual(nextDateRange('to', '20/12/2026', '22/12/2026', '24/12/2026'), {
    publicationDateFrom: '',
    publicationDateTo: '20/12/2026',
  });
  assert.deepEqual(nextDateRange('to', '27/12/2026', '27/12/2026', ''), {
    publicationDateFrom: '27/12/2026',
    publicationDateTo: '27/12/2026',
  });
});

test('isPublishedToday and getDaysAgoFromDate use local calendar days', () => {
  assert.equal(isPublishedToday('27/12/2026', FIXED_TODAY), true);
  assert.equal(isPublishedToday('24/12/2026', FIXED_TODAY), false);
  assert.equal(getDaysAgoFromDate('27/12/2026', FIXED_TODAY), 0);
  assert.equal(getDaysAgoFromDate('24/12/2026', FIXED_TODAY), 3);
  assert.equal(getDaysAgoFromDate('28/12/2026', FIXED_TODAY), 0);
});

test('date labels clearly indicate today while keeping closed display compact', () => {
  assert.equal(formatDateOptionLabel('27/12/2026', FIXED_TODAY), '27/12/2026 (Hoy)');
  assert.equal(formatDateOptionLabel('24/12/2026', FIXED_TODAY), '24/12/2026');
  assert.equal(formatSelectedDateLabel('', 'Desde', FIXED_TODAY), 'Desde');
  assert.equal(formatSelectedDateLabel('27/12/2026', 'Desde', FIXED_TODAY), 'Hoy 27/12');
  assert.equal(formatSelectedDateLabel('24/12/2026', 'Hasta', FIXED_TODAY), '24/12/2026');
});

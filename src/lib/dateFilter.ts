/**
 * Helpers for parsing, sorting, labeling, and filtering Spanish publication dates (DD/MM/YYYY).
 * All calendar comparisons use local numeric YYYYMMDD keys to avoid timezone drift.
 */

export function formatTodaySpanishDate(now: Date = new Date()): string {
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();
  return `${day}/${month}/${year}`;
}

export function normalizeSpanishDate(dateStr: string): string | null {
  const match = dateStr.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }

  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function parseSpanishDateKey(dateStr: string): number | null {
  const normalized = normalizeSpanishDate(dateStr);
  if (!normalized) return null;
  const [dayStr, monthStr, yearStr] = normalized.split('/');
  return Number(yearStr) * 10000 + Number(monthStr) * 100 + Number(dayStr);
}

export function getDaysAgoFromDate(
  dateStr: string,
  now: Date = new Date()
): number | null {
  const normalized = normalizeSpanishDate(dateStr);
  if (!normalized) return null;

  const [day, month, year] = normalized.split('/').map(Number);
  const listingUtc = Date.UTC(year, month - 1, day);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.floor((todayUtc - listingUtc) / 86_400_000);
  return diffDays < 0 ? 0 : diffDays;
}

export function isPublishedToday(
  dateStr: string,
  now: Date = new Date()
): boolean {
  const key = parseSpanishDateKey(dateStr);
  const todayKey = parseSpanishDateKey(formatTodaySpanishDate(now));
  return key !== null && todayKey !== null && key === todayKey;
}

export function getAvailablePublicationDates(
  listings: ReadonlyArray<{ publishedDate: string }>,
  now: Date = new Date()
): string[] {
  const uniqueByKey = new Map<number, string>();

  const todayStr = formatTodaySpanishDate(now);
  const todayKey = parseSpanishDateKey(todayStr);
  if (todayKey !== null) {
    uniqueByKey.set(todayKey, todayStr);
  }

  for (const item of listings) {
    const normalized = normalizeSpanishDate(item.publishedDate);
    if (!normalized) continue;
    const key = parseSpanishDateKey(normalized);
    if (key !== null && !uniqueByKey.has(key)) {
      uniqueByKey.set(key, normalized);
    }
  }

  return Array.from(uniqueByKey.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([, date]) => date);
}

export function matchesPublicationDateRange(
  publishedDate: string,
  fromDate: string,
  toDate: string
): boolean {
  const fromKey = fromDate ? parseSpanishDateKey(fromDate) : null;
  const toKey = toDate ? parseSpanishDateKey(toDate) : null;

  if (fromKey === null && toKey === null) return true;

  const itemKey = parseSpanishDateKey(publishedDate);
  if (itemKey === null) return false;

  if (fromKey !== null && itemKey < fromKey) return false;
  if (toKey !== null && itemKey > toKey) return false;
  return true;
}

export function nextDateRange(
  field: 'from' | 'to',
  value: string,
  currentFrom: string,
  currentTo: string
): { publicationDateFrom: string; publicationDateTo: string } {
  const nextFrom = field === 'from' ? value : currentFrom;
  const nextTo = field === 'to' ? value : currentTo;

  const fromKey = nextFrom ? parseSpanishDateKey(nextFrom) : null;
  const toKey = nextTo ? parseSpanishDateKey(nextTo) : null;

  if (fromKey !== null && toKey !== null && fromKey > toKey) {
    return field === 'from'
      ? { publicationDateFrom: nextFrom, publicationDateTo: '' }
      : { publicationDateFrom: '', publicationDateTo: nextTo };
  }

  return {
    publicationDateFrom: nextFrom,
    publicationDateTo: nextTo,
  };
}

export function formatDateOptionLabel(
  dateStr: string,
  now: Date = new Date()
): string {
  return isPublishedToday(dateStr, now) ? `${dateStr} (Hoy)` : dateStr;
}

export function formatSelectedDateLabel(
  dateStr: string,
  placeholder: string,
  now: Date = new Date()
): string {
  if (!dateStr) return placeholder;
  if (isPublishedToday(dateStr, now)) {
    const [day, month] = dateStr.split('/');
    return `Hoy ${day}/${month}`;
  }
  return dateStr;
}

export function spanishDateToIso(dateStr: string): string {
  const normalized = normalizeSpanishDate(dateStr);
  if (!normalized) return '';
  const [day, month, year] = normalized.split('/');
  return `${year}-${month}-${day}`;
}

export function isoDateToSpanish(isoStr: string): string {
  const match = isoStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const [, year, month, day] = match;
  return normalizeSpanishDate(`${day}/${month}/${year}`) || '';
}

const REJECTED_IDS_PREFIX = 'rastreapisos_rejected_ids_v1:';
const HIDE_REJECTED_PREFIX = 'rastreapisos_hide_rejected_v1:';

function getIdsKey(userKey: string): string {
  return `${REJECTED_IDS_PREFIX}${userKey}`;
}

function getHideKey(userKey: string): string {
  return `${HIDE_REJECTED_PREFIX}${userKey}`;
}

export function loadRejectedIds(userKey: string): string[] {
  if (typeof window === 'undefined' || !userKey) return [];
  try {
    const raw = window.localStorage.getItem(getIdsKey(userKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed.filter(
          (item): item is string => typeof item === 'string' && item.trim().length > 0
        )
      )
    );
  } catch {
    return [];
  }
}

export function saveRejectedIds(userKey: string, ids: string[]): void {
  if (typeof window === 'undefined' || !userKey) return;
  try {
    const cleanIds = Array.from(
      new Set(
        ids.filter((item) => typeof item === 'string' && item.trim().length > 0)
      )
    );
    window.localStorage.setItem(getIdsKey(userKey), JSON.stringify(cleanIds));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function loadHideRejected(userKey: string): boolean {
  if (typeof window === 'undefined' || !userKey) return false;
  try {
    return window.localStorage.getItem(getHideKey(userKey)) === '1';
  } catch {
    return false;
  }
}

export function saveHideRejected(userKey: string, hide: boolean): void {
  if (typeof window === 'undefined' || !userKey) return;
  try {
    window.localStorage.setItem(getHideKey(userKey), hide ? '1' : '0');
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

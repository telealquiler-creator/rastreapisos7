const NO_ANSWER_IDS_PREFIX = 'rastreapisos_no_answer_ids_v1:';
const HIDE_NO_ANSWER_PREFIX = 'rastreapisos_hide_no_answer_v1:';

function getIdsKey(userKey: string): string {
  return `${NO_ANSWER_IDS_PREFIX}${userKey}`;
}

function getHideKey(userKey: string): string {
  return `${HIDE_NO_ANSWER_PREFIX}${userKey}`;
}

export function loadNoAnswerIds(userKey: string): string[] {
  if (typeof window === 'undefined' || !userKey) return [];
  try {
    const raw = window.localStorage.getItem(getIdsKey(userKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)));
  } catch {
    return [];
  }
}

export function saveNoAnswerIds(userKey: string, ids: string[]): void {
  if (typeof window === 'undefined' || !userKey) return;
  try {
    const cleanIds = Array.from(new Set(ids.filter((item) => typeof item === 'string' && item.trim().length > 0)));
    window.localStorage.setItem(getIdsKey(userKey), JSON.stringify(cleanIds));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function loadHideNoAnswer(userKey: string): boolean {
  if (typeof window === 'undefined' || !userKey) return false;
  try {
    return window.localStorage.getItem(getHideKey(userKey)) === '1';
  } catch {
    return false;
  }
}

export function saveHideNoAnswer(userKey: string, hide: boolean): void {
  if (typeof window === 'undefined' || !userKey) return;
  try {
    window.localStorage.setItem(getHideKey(userKey), hide ? '1' : '0');
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

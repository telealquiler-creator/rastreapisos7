export const DEFAULT_PROMO_PRESSURE_LEVEL = 5;
export const MIN_PROMO_PRESSURE_LEVEL = 0;
export const MAX_PROMO_PRESSURE_LEVEL = 10;

const STORAGE_KEY_V2 = 'rastreapisos_promo_pressure_v2';
const LEGACY_STORAGE_KEY_V1 = 'rastreapisos_promo_pressure_v1';

export type PromoPressureTier =
  | 'off'
  | 'very_low'
  | 'low'
  | 'medium'
  | 'high'
  | 'max';

export interface PromoPressurePreset {
  level: number;
  maxMessages: number;
  tier: PromoPressureTier;
  label: string;
  messagesLabel: string;
  description: string;
  enabled: boolean;
  initialDelayMs: number;
  displayMs: number;
  gapMs: number;
}

const LEVEL_CONFIGS: ReadonlyArray<Omit<PromoPressurePreset, 'messagesLabel' | 'enabled'>> = [
  {
    level: 0,
    maxMessages: 0,
    tier: 'off',
    label: 'Apagado',
    description: 'No se mostrará ningún mensaje motivador de compra.',
    initialDelayMs: 0,
    displayMs: 0,
    gapMs: 0,
  },
  {
    level: 1,
    maxMessages: 1,
    tier: 'very_low',
    label: 'Mínima',
    description: 'Solo 1 mensaje por sesión para un recordatorio muy discreto.',
    initialDelayMs: 10_000,
    displayMs: 8_000,
    gapMs: 0,
  },
  {
    level: 2,
    maxMessages: 2,
    tier: 'very_low',
    label: 'Muy baja',
    description: 'Muestra hasta 2 mensajes por sesión con pausas amplias.',
    initialDelayMs: 8_000,
    displayMs: 8_500,
    gapMs: 35_000,
  },
  {
    level: 3,
    maxMessages: 3,
    tier: 'low',
    label: 'Baja',
    description: 'Muestra hasta 3 mensajes por sesión sin resultar insistente.',
    initialDelayMs: 6_500,
    displayMs: 9_000,
    gapMs: 26_000,
  },
  {
    level: 4,
    maxMessages: 4,
    tier: 'low',
    label: 'Suave',
    description: 'Muestra hasta 4 mensajes por sesión con ritmo tranquilo.',
    initialDelayMs: 5_000,
    displayMs: 9_500,
    gapMs: 20_000,
  },
  {
    level: 5,
    maxMessages: 5,
    tier: 'medium',
    label: 'Equilibrada',
    description: 'Nivel recomendado: muestra hasta 5 mensajes por sesión.',
    initialDelayMs: 3_500,
    displayMs: 10_000,
    gapMs: 15_000,
  },
  {
    level: 6,
    maxMessages: 6,
    tier: 'medium',
    label: 'Moderada',
    description: 'Muestra hasta 6 mensajes por sesión con intervalos medios.',
    initialDelayMs: 3_000,
    displayMs: 10_500,
    gapMs: 12_000,
  },
  {
    level: 7,
    maxMessages: 7,
    tier: 'high',
    label: 'Activa',
    description: 'Muestra hasta 7 mensajes por sesión con pausas más cortas.',
    initialDelayMs: 2_500,
    displayMs: 11_000,
    gapMs: 9_500,
  },
  {
    level: 8,
    maxMessages: 8,
    tier: 'high',
    label: 'Alta',
    description: 'Muestra hasta 8 mensajes por sesión para impulsar la conversión.',
    initialDelayMs: 2_000,
    displayMs: 11_500,
    gapMs: 7_500,
  },
  {
    level: 9,
    maxMessages: 9,
    tier: 'max',
    label: 'Muy alta',
    description: 'Muestra hasta 9 mensajes por sesión con ritmo rápido.',
    initialDelayMs: 1_500,
    displayMs: 12_000,
    gapMs: 5_500,
  },
  {
    level: 10,
    maxMessages: 10,
    tier: 'max',
    label: 'Máxima',
    description: 'Muestra los 10 mensajes por sesión con la máxima frecuencia.',
    initialDelayMs: 1_000,
    displayMs: 12_500,
    gapMs: 4_000,
  },
];

export const PROMO_PRESSURE_LEVELS: ReadonlyArray<number> = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
];

export function clampPromoPressureLevel(value: unknown): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return DEFAULT_PROMO_PRESSURE_LEVEL;
  return Math.max(
    MIN_PROMO_PRESSURE_LEVEL,
    Math.min(MAX_PROMO_PRESSURE_LEVEL, Math.round(numeric))
  );
}

export function loadPromoPressureLevel(): number {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2 !== null) {
      return clampPromoPressureLevel(rawV2);
    }
    // Migrate legacy 0-100 percentage value cleanly to 0-10 scale
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (rawV1 !== null) {
      const numeric = Number(rawV1);
      if (Number.isFinite(numeric)) {
        const migrated = clampPromoPressureLevel(
          numeric > 10 ? numeric / 10 : numeric
        );
        localStorage.setItem(STORAGE_KEY_V2, String(migrated));
        return migrated;
      }
    }
    return DEFAULT_PROMO_PRESSURE_LEVEL;
  } catch {
    return DEFAULT_PROMO_PRESSURE_LEVEL;
  }
}

export function savePromoPressureLevel(level: number): number {
  const clamped = clampPromoPressureLevel(level);
  try {
    localStorage.setItem(STORAGE_KEY_V2, String(clamped));
  } catch {
    // ignore storage errors
  }
  return clamped;
}

export function formatMessagesCountLabel(count: number): string {
  if (count === 0) return '0 mensajes';
  if (count === 1) return '1 mensaje';
  return `${count} mensajes`;
}

export function getPromoPressurePreset(level: number): PromoPressurePreset {
  const clamped = clampPromoPressureLevel(level);
  const cfg = LEVEL_CONFIGS[clamped] || LEVEL_CONFIGS[DEFAULT_PROMO_PRESSURE_LEVEL];
  return {
    ...cfg,
    messagesLabel: formatMessagesCountLabel(cfg.maxMessages),
    enabled: cfg.maxMessages > 0,
  };
}

export function formatSecondsLabel(ms: number): string {
  if (ms <= 0) return '—';
  const sec = ms / 1000;
  if (sec < 10) {
    return `${sec.toLocaleString('es-ES', {
      minimumFractionDigits: sec % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    })} s`;
  }
  return `${Math.round(sec)} s`;
}

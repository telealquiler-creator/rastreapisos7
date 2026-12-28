import { Eye, Gauge, Play } from 'lucide-react';
import {
  MAX_PROMO_PRESSURE_LEVEL,
  MIN_PROMO_PRESSURE_LEVEL,
  PROMO_PRESSURE_LEVELS,
  formatSecondsLabel,
  getPromoPressurePreset,
  type PromoPressureTier,
} from '../lib/promoPressure';

interface PromoPressurePanelProps {
  level: number;
  onChangeLevel: (level: number) => void;
  onSendTestMessage?: () => void;
  onPreviewFreemium?: () => void;
}

const TIER_STYLES: Record<
  PromoPressureTier,
  { badge: string; accentText: string; activeButton: string }
> = {
  off: {
    badge: 'bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]',
    accentText: 'text-[#475569]',
    activeButton: 'border-[#475569] bg-[#475569] text-white',
  },
  very_low: {
    badge: 'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]',
    accentText: 'text-[#1d4ed8]',
    activeButton: 'border-[#1d4ed8] bg-[#1d4ed8] text-white',
  },
  low: {
    badge: 'bg-[#ecfeff] text-[#0e7490] border-[#a5f3fc]',
    accentText: 'text-[#0e7490]',
    activeButton: 'border-[#0e7490] bg-[#0e7490] text-white',
  },
  medium: {
    badge: 'bg-[#ecfdf5] text-[#15803d] border-[#bbf7d0]',
    accentText: 'text-[#15803d]',
    activeButton: 'border-[#15803d] bg-[#15803d] text-white',
  },
  high: {
    badge: 'bg-[#fffbeb] text-[#b45309] border-[#fde68a]',
    accentText: 'text-[#b45309]',
    activeButton: 'border-[#d97706] bg-[#d97706] text-white',
  },
  max: {
    badge: 'bg-[#fff4f2] text-[#c83220] border-[#fecaca]',
    accentText: 'text-[#c83220]',
    activeButton: 'border-[#ff4d36] bg-[#ff4d36] text-white',
  },
};

export function PromoPressurePanel({
  level,
  onChangeLevel,
  onSendTestMessage,
  onPreviewFreemium,
}: PromoPressurePanelProps) {
  const preset = getPromoPressurePreset(level);
  const style = TIER_STYLES[preset.tier];

  return (
    <section
      aria-labelledby="promo-pressure-title"
      className="rounded-xl border border-[#dce3ec] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fff4f2] text-[#c83220]">
            <Gauge className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3
              id="promo-pressure-title"
              className="font-display text-lg font-extrabold text-[#0f2342]"
            >
              Medidor de presión de mensajes (0 a 10)
            </h3>
            <p className="mt-0.5 text-sm text-[#4f6278]">
              Elige exactamente cuántos mensajes motivadores de compra se mostrarán por sesión a cada usuario Freemium.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-extrabold tabular-nums ${style.badge}`}
        >
          <span>Nivel {preset.level}</span>
          <span>·</span>
          <span>{preset.messagesLabel}</span>
        </span>
      </div>

      {/* Big live message counter readout + 0-10 visual bar */}
      <div className="mt-5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold tracking-wide text-[#64748b] uppercase">
              Mensajes que se enviarán por sesión
            </p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-[#06143d] tabular-nums">
              {preset.messagesLabel}
              <span className="ml-2 text-sm font-bold text-[#64748b]">
                ({preset.label})
              </span>
            </p>
          </div>
          <span className="text-xs font-semibold text-[#64748b] tabular-nums">
            0 = apagado · 10 = máximo
          </span>
        </div>

        {/* 10 segmented level bars */}
        <div className="mt-3 grid grid-cols-10 gap-1.5" aria-hidden="true">
          {Array.from({ length: MAX_PROMO_PRESSURE_LEVEL }).map((_, index) => {
            const filled = index < preset.level;
            const segColor = !filled
              ? 'bg-[#e2e8f0]'
              : index < 2
              ? 'bg-[#3b82f6]'
              : index < 4
              ? 'bg-[#06b6d4]'
              : index < 6
              ? 'bg-[#16a34a]'
              : index < 8
              ? 'bg-[#f59e0b]'
              : 'bg-[#ff4d36]';
            return (
              <div
                key={index}
                className={`h-3 rounded-sm transition-colors duration-200 ${segColor}`}
              />
            );
          })}
        </div>

        {/* 0..10 range slider */}
        <input
          id="promo-pressure-slider"
          type="range"
          min={MIN_PROMO_PRESSURE_LEVEL}
          max={MAX_PROMO_PRESSURE_LEVEL}
          step={1}
          value={preset.level}
          onChange={(e) => onChangeLevel(Number(e.target.value))}
          aria-label="Número de mensajes motivadores de compra (0 a 10)"
          className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#cbd5e1] accent-[#ff4d36]"
        />

        {/* Direct 0..10 selector buttons */}
        <div className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-11">
          {PROMO_PRESSURE_LEVELS.map((num) => {
            const isActive = preset.level === num;
            return (
              <button
                key={num}
                type="button"
                onClick={() => onChangeLevel(num)}
                aria-pressed={isActive}
                title={num === 0 ? '0: no enviar mensajes' : `${num}: enviar ${num === 1 ? '1 mensaje' : `${num} mensajes`}`}
                className={`flex h-9 flex-col items-center justify-center rounded-lg border text-xs font-extrabold tabular-nums transition-colors ${
                  isActive
                    ? style.activeButton
                    : 'border-[#cfd8e3] bg-white text-[#0f2342] hover:bg-[#eef2f6]'
                }`}
              >
                <span>{num}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className={`mt-4 text-sm font-medium ${style.accentText}`}>
        {preset.description}
      </p>

      {/* Live cadence metrics */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
          <p className="text-[11px] font-bold tracking-wide text-[#64748b] uppercase">
            Total a enseñar
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-[#06143d] tabular-nums">
            {preset.messagesLabel}
          </p>
        </div>
        <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
          <p className="text-[11px] font-bold tracking-wide text-[#64748b] uppercase">
            Primer aviso
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-[#06143d] tabular-nums">
            {formatSecondsLabel(preset.initialDelayMs)}
          </p>
        </div>
        <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
          <p className="text-[11px] font-bold tracking-wide text-[#64748b] uppercase">
            Visible
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-[#06143d] tabular-nums">
            {formatSecondsLabel(preset.displayMs)}
          </p>
        </div>
        <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
          <p className="text-[11px] font-bold tracking-wide text-[#64748b] uppercase">
            Pausa
          </p>
          <p className="mt-1 font-display text-lg font-extrabold text-[#06143d] tabular-nums">
            {preset.maxMessages <= 1 ? '—' : formatSecondsLabel(preset.gapMs)}
          </p>
        </div>
      </div>

      {/* Actions: test message + preview as freemium */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#eef2f6] pt-4">
        <p className="text-xs text-[#64748b]">
          Los cambios se aplican y guardan automáticamente.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {onSendTestMessage && (
            <button
              type="button"
              onClick={onSendTestMessage}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ff4d36] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#e63e28]"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Enviar mensaje de prueba</span>
            </button>
          )}
          {onPreviewFreemium && (
            <button
              type="button"
              onClick={onPreviewFreemium}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#cfd8e3] bg-white px-3.5 text-xs font-bold text-[#0f2342] transition-colors hover:bg-[#f4f6f9]"
            >
              <Eye className="h-4 w-4 text-[#0f2342]" aria-hidden="true" />
              <span>Probar secuencia como Freemium</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

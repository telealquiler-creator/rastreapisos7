import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  Link2,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { SyncConfig } from '../types';
import { normalizeCsvSourceUrl } from '../lib/csvParser';

interface SyncSourcePanelProps {
  syncConfig: SyncConfig;
  activeListingsCount: number;
  bundledCount: number;
  isSyncing: boolean;
  onSyncFromUrl: (
    url: string,
    autoSyncEnabled: boolean,
    intervalMinutes: number
  ) => Promise<void>;
  onUpdateAutoSync: (autoSyncEnabled: boolean, intervalMinutes: number) => void;
  onImportCsvFile: (file: File) => Promise<void>;
  onResetToBundled: () => void;
}

const INTERVAL_OPTIONS = [
  { value: 2, label: 'Cada 2 min' },
  { value: 5, label: 'Cada 5 min' },
  { value: 15, label: 'Cada 15 min' },
  { value: 30, label: 'Cada 30 min' },
  { value: 60, label: 'Cada 1 hora' },
  { value: 180, label: 'Cada 3 horas' },
  { value: 360, label: 'Cada 6 horas' },
  { value: 720, label: 'Cada 12 horas' },
  { value: 1440, label: 'Cada 24 horas' },
];

export function SyncSourcePanel({
  syncConfig,
  activeListingsCount,
  bundledCount,
  isSyncing,
  onSyncFromUrl,
  onUpdateAutoSync,
  onImportCsvFile,
  onResetToBundled,
}: SyncSourcePanelProps) {
  const [urlInput, setUrlInput] = useState(syncConfig.sourceUrl);
  const [autoEnabled, setAutoEnabled] = useState(syncConfig.autoSyncEnabled);
  const [intervalMinutes, setIntervalMinutes] = useState(
    syncConfig.intervalMinutes
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const normalizedPreview = urlInput.trim()
    ? normalizeCsvSourceUrl(urlInput.trim())
    : '';
  const showNormalizedHint =
    normalizedPreview &&
    urlInput.trim().startsWith('https://') &&
    normalizedPreview !== urlInput.trim();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned) {
      setLocalError('Pega primero la URL del listado CSV o de Google Sheets.');
      return;
    }
    if (!cleaned.startsWith('https://')) {
      setLocalError('La URL debe empezar por https://');
      return;
    }
    setLocalError(null);
    await onSyncFromUrl(cleaned, autoEnabled, intervalMinutes);
  };

  const handleRefreshNow = async () => {
    const target = (urlInput.trim() || syncConfig.sourceUrl).trim();
    if (!target) {
      setLocalError('No hay ninguna URL configurada todavía.');
      return;
    }
    setLocalError(null);
    await onSyncFromUrl(target, autoEnabled, intervalMinutes);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalError(null);
    try {
      await onImportCsvFile(file);
    } finally {
      e.target.value = '';
    }
  };

  const activeError = localError || syncConfig.lastError;
  const originLabel =
    syncConfig.mode === 'url' && syncConfig.sourceUrl
      ? (() => {
          try {
            return new URL(syncConfig.sourceUrl).hostname;
          } catch {
            return 'URL externa';
          }
        })()
      : syncConfig.mode === 'file'
      ? 'Archivo CSV importado'
      : `Listado base integrado (${bundledCount})`;

  return (
    <section
      id="origen-listado"
      className="rounded-xl border border-[#dce3ec] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#0f2342]">
            <Link2 className="h-5 w-5 text-[#ff4d36]" />
            <span>URL del listado de origen (Sincronizador)</span>
          </h3>
          <p className="mt-1 text-sm text-[#5c6f84]">
            Pega un enlace de Google Sheets compartido, un CSV publicado en la
            web, un archivo de Google Drive público o una URL{' '}
            <span className="font-mono text-xs text-[#0f2342]">.csv</span>{' '}
            directa. Cuando añadas filas nuevas al origen, la app se actualizará
            sola.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSyncing}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#cfd6df] bg-white px-3.5 text-xs font-bold text-[#0f2342] transition-colors hover:bg-[#f4f6f9] disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            <span>Subir CSV</span>
          </button>
        </div>
      </div>

      {/* Compact current origin summary */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-xs text-[#4f6278]">
        <span>
          Origen activo:{' '}
          <strong className="font-semibold text-[#0f2342]">{originLabel}</strong>
        </span>
        <span className="tabular-nums">
          Anuncios cargados:{' '}
          <strong className="font-semibold text-[#0f2342]">
            {activeListingsCount}
          </strong>
        </span>
        {syncConfig.lastSyncedAt && (
          <span className="tabular-nums">
            Última comprobación:{' '}
            <strong className="font-semibold text-[#0f2342]">
              {new Date(syncConfig.lastSyncedAt).toLocaleString('es-ES')}
            </strong>
          </span>
        )}
        {syncConfig.lastNewItemsAt && (
          <span className="tabular-nums">
            Actualización inmuebles nuevos:{' '}
            <strong className="font-semibold text-[#0f7a3d]">
              {new Date(syncConfig.lastNewItemsAt).toLocaleString('es-ES')}
            </strong>
          </span>
        )}
        {syncConfig.lastAddedCount > 0 && syncConfig.lastStatus === 'ok' && (
          <span className="font-semibold text-[#0f7a3d] tabular-nums">
            +{syncConfig.lastAddedCount} nuevos insertados
          </span>
        )}
        {syncConfig.lastDuplicatesRemoved > 0 &&
          syncConfig.lastStatus === 'ok' && (
            <span className="tabular-nums text-[#5c6f84]">
              Repetidos cribados:{' '}
              <strong className="font-semibold text-[#0f2342]">
                {syncConfig.lastDuplicatesRemoved}
              </strong>
            </span>
          )}
      </div>

      {activeError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700"
        >
          {activeError}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="csv-source-url"
            className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
          >
            URL del listado de origen
          </label>
          <input
            id="csv-source-url"
            type="url"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (localError) setLocalError(null);
            }}
            placeholder="https://docs.google.com/spreadsheets/d/... o https://.../listado.csv"
            className="h-11 w-full rounded-lg border border-[#cfd6df] bg-white px-3.5 text-sm text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
          />
          {showNormalizedHint && (
            <p className="mt-1.5 truncate text-[11px] text-[#5c6f84]">
              Se leerá automáticamente como CSV desde:{' '}
              <span className="font-mono text-[#0f2342]">
                {normalizedPreview}
              </span>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#0f2342] select-none">
            <input
              type="checkbox"
              checked={autoEnabled}
              onChange={(e) => {
                const next = e.target.checked;
                setAutoEnabled(next);
                onUpdateAutoSync(next, intervalMinutes);
              }}
              className="h-4 w-4 rounded border-[#b8c4d4] accent-[#ff4d36]"
            />
            <span>Autoactualizar automáticamente</span>
          </label>

          <div className="flex items-center gap-2">
            <label
              htmlFor="sync-interval"
              className="text-xs font-semibold text-[#5c6f84]"
            >
              Frecuencia:
            </label>
            <select
              id="sync-interval"
              value={intervalMinutes}
              disabled={!autoEnabled}
              onChange={(e) => {
                const next = Number(e.target.value);
                setIntervalMinutes(next);
                onUpdateAutoSync(autoEnabled, next);
              }}
              className="h-9 rounded-lg border border-[#cfd6df] bg-white px-2.5 text-xs font-semibold text-[#0f2342] focus:border-[#0f2342] focus:outline-none disabled:opacity-50"
            >
              {INTERVAL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="submit"
            disabled={isSyncing}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#ff4d36] px-5 text-sm font-bold text-white transition-colors hover:bg-[#e63e28] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`}
            />
            <span>
              {isSyncing ? 'Sincronizando...' : 'Guardar y sincronizar ahora'}
            </span>
          </button>

          {syncConfig.mode === 'url' && syncConfig.sourceUrl && (
            <button
              type="button"
              onClick={() => void handleRefreshNow()}
              disabled={isSyncing}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#cfd6df] bg-white px-4 text-xs font-bold text-[#0f2342] transition-colors hover:bg-[#f4f6f9] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span>Comprobar cambios</span>
            </button>
          )}

          {syncConfig.mode !== 'bundled' && (
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                setUrlInput('');
                onResetToBundled();
              }}
              disabled={isSyncing}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#cfd6df] bg-white px-4 text-xs font-semibold text-[#5c6f84] transition-colors hover:bg-[#f4f6f9] hover:text-[#0f2342] disabled:opacity-60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Usar listado base ({bundledCount})</span>
            </button>
          )}
        </div>
      </form>

      <p className="mt-4 text-[11px] leading-relaxed text-[#64748b]">
        Tus listas personales (Favoritos, Contactados, Descartados, No
        disponibles y Alquilados) se conservan aunque añadas filas nuevas o
        cambies el orden en el archivo de origen.
      </p>
    </section>
  );
}

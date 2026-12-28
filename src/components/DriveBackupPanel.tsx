import { useCallback, useEffect, useState } from 'react';
import {
  CloudUpload,
  Download,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { APP_VERSION, DriveBackupFile, UserAccountData } from '../types';
import {
  DriveAuthError,
  deleteBackupFromDrive,
  downloadBackupFromDrive,
  downloadLocalJson,
  getNextAppJoseName,
  listAppJoseBackups,
  normalizeBackupFileName,
  uploadBackupToDrive,
} from '../lib/drive';
import { GoogleIcon } from './GoogleIcon';
import { ConfirmModal } from './ConfirmModal';

interface DriveBackupPanelProps {
  accountData: UserAccountData;
  driveToken: string | null;
  onConnectDrive: () => Promise<void>;
  onDriveAuthExpired: () => void;
  onRestoreBackup: (data: UserAccountData, fileName: string) => void;
  onNotify: (message: string) => void;
}

type PendingAction =
  | {
      type: 'save';
      fileName: string;
      overwriteFileId?: string;
    }
  | {
      type: 'restore';
      file: DriveBackupFile;
    }
  | {
      type: 'delete';
      file: DriveBackupFile;
    }
  | null;

function formatBytes(sizeStr?: string): string {
  const bytes = Number(sizeStr || 0);
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function DriveBackupPanel({
  accountData,
  driveToken,
  onConnectDrive,
  onDriveAuthExpired,
  onRestoreBackup,
  onNotify,
}: DriveBackupPanelProps) {
  const [files, setFiles] = useState<DriveBackupFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [backupName, setBackupName] = useState(`${APP_VERSION}.json`);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const fetchBackups = useCallback(async () => {
    if (!driveToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await listAppJoseBackups(driveToken);
      setFiles(list);
      setBackupName(getNextAppJoseName(list));
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onDriveAuthExpired();
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'No se pudieron consultar las copias en Google Drive.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [driveToken, onDriveAuthExpired]);

  useEffect(() => {
    if (driveToken) {
      void fetchBackups();
    } else {
      setFiles([]);
    }
  }, [driveToken, fetchBackups]);

  const handleConnect = async () => {
    setConnecting(true);
    setErrorMsg(null);
    try {
      await onConnectDrive();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo conectar Google Drive.'
      );
    } finally {
      setConnecting(false);
    }
  };

  const requestSave = () => {
    const normalized = normalizeBackupFileName(backupName);
    const existing = files.find(
      (f) => f.name.toLowerCase() === normalized.toLowerCase()
    );
    setPendingAction({
      type: 'save',
      fileName: normalized,
      overwriteFileId: existing?.id,
    });
  };

  const executePendingAction = async () => {
    if (!pendingAction || !driveToken) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      if (pendingAction.type === 'save') {
        await uploadBackupToDrive(
          driveToken,
          pendingAction.fileName,
          accountData,
          pendingAction.overwriteFileId
        );
        onNotify(`Copia "${pendingAction.fileName}" guardada en tu Google Drive.`);
        await fetchBackups();
      } else if (pendingAction.type === 'restore') {
        const payload = await downloadBackupFromDrive(
          driveToken,
          pendingAction.file.id
        );
        onRestoreBackup(payload, pendingAction.file.name);
      } else if (pendingAction.type === 'delete') {
        await deleteBackupFromDrive(driveToken, pendingAction.file.id);
        onNotify(
          `Copia "${pendingAction.file.name}" eliminada de tu Google Drive.`
        );
        await fetchBackups();
      }
      setPendingAction(null);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onDriveAuthExpired();
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'No se pudo completar la operación en Google Drive.'
        );
      }
      setPendingAction(null);
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <section className="rounded-xl border border-[#dce3ec] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-extrabold text-[#0f2342]">
            Copias en Google Drive
          </h3>
          <p className="mt-1 text-sm text-[#5c6f84]">
            Guarda y restaura tus listas privadas (Favoritos, Contactados,
            Descartados, No disponibles y Alquilados) como archivos{' '}
            <span className="font-mono text-xs text-[#0f2342]">appjose1</span>,{' '}
            <span className="font-mono text-xs text-[#0f2342]">appjose2</span>...
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const safe = normalizeBackupFileName(backupName);
            downloadLocalJson(safe, accountData);
            onNotify(`Descarga iniciada: ${safe}`);
          }}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[#cfd6df] bg-white px-4 text-xs font-bold text-[#0f2342] transition-colors hover:bg-[#f4f6f9]"
        >
          <Download className="h-4 w-4" />
          <span>Descargar copia local</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          {errorMsg}
        </div>
      )}

      {!driveToken ? (
        <div className="mt-5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
          <p className="text-sm font-semibold text-[#0f2342]">
            Conecta Google Drive para guardar copias automáticas
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#5c6f84]">
            Solo se crean y leen los archivos de copia de seguridad generados
            por RastreaPisos en tu propia cuenta de Google Drive.
          </p>
          <div className="mt-4 max-w-xs">
            <button
              type="button"
              onClick={handleConnect}
              disabled={connecting}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <GoogleIcon />
                </div>
                <span className="gsi-material-button-contents">
                  {connecting ? 'Conectando...' : 'Conectar Google Drive'}
                </span>
              </div>
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* Save new version row */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="drive-backup-name"
                className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
              >
                Nombre del archivo en Drive
              </label>
              <input
                id="drive-backup-name"
                type="text"
                value={backupName}
                onChange={(e) => setBackupName(e.target.value)}
                placeholder="appjose1.json"
                className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-3 font-mono text-sm text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={requestSave}
              disabled={loading || busyAction}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#ff4d36] px-5 text-sm font-bold text-white transition-colors hover:bg-[#e63e28] disabled:opacity-60"
            >
              <CloudUpload className="h-4 w-4" />
              <span>Guardar en Drive</span>
            </button>

            <button
              type="button"
              onClick={() => void fetchBackups()}
              disabled={loading}
              aria-label="Actualizar lista de copias"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#cfd6df] bg-white px-3.5 text-xs font-semibold text-[#0f2342] hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              <span className="sm:hidden">Actualizar</span>
            </button>
          </div>

          {/* Real files list from Google Drive */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-bold tracking-wide text-[#5c6f84] uppercase">
                Copias guardadas ({files.length})
              </h4>
            </div>

            {loading ? (
              <div className="space-y-2">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-14 animate-pulse rounded-lg border border-[#e2e8f0] bg-[#f8fafc]"
                  />
                ))}
              </div>
            ) : files.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#cfd6df] p-6 text-center text-sm text-[#5c6f84]">
                Todavía no hay copias{' '}
                <span className="font-mono text-xs text-[#0f2342]">
                  appjose
                </span>{' '}
                en tu Google Drive. Pulsa{' '}
                <strong className="text-[#0f2342]">Guardar en Drive</strong>{' '}
                para crear{' '}
                <span className="font-mono text-xs text-[#0f2342]">
                  appjose1.json
                </span>
                .
              </div>
            ) : (
              <div className="divide-y divide-[#e6ecf2] rounded-lg border border-[#dce3ec]">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-sm font-semibold text-[#0f2342]">
                        {file.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748b] tabular-nums">
                        {file.modifiedTime
                          ? new Date(file.modifiedTime).toLocaleString('es-ES')
                          : 'Fecha desconocida'}{' '}
                        · {formatBytes(file.size)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAction({ type: 'restore', file })
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-3 text-xs font-semibold text-[#0f2342] hover:bg-[#f4f6f9]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restaurar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAction({ type: 'delete', file })
                        }
                        aria-label={`Eliminar ${file.name}`}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mandatory user confirmation before any Drive write/overwrite/delete */}
      <ConfirmModal
        open={Boolean(pendingAction)}
        busy={busyAction}
        tone={pendingAction?.type === 'delete' ? 'danger' : 'primary'}
        title={
          pendingAction?.type === 'save'
            ? pendingAction.overwriteFileId
              ? `¿Sobrescribir "${pendingAction.fileName}"?`
              : `¿Guardar "${pendingAction.fileName}" en Google Drive?`
            : pendingAction?.type === 'restore'
            ? `¿Restaurar "${pendingAction.file.name}"?`
            : pendingAction?.type === 'delete'
            ? `¿Eliminar "${pendingAction.file.name}"?`
            : ''
        }
        description={
          pendingAction?.type === 'save'
            ? pendingAction.overwriteFileId
              ? `Ya existe un archivo llamado "${pendingAction.fileName}" en tu Google Drive. Si confirmas, su contenido se sustituirá por el estado actual de tu cuenta.`
              : `Se creará el archivo "${pendingAction.fileName}" en tu Google Drive con tus favoritos, contactados, descartados, no disponibles, alquilados, notas y datos de perfil.`
            : pendingAction?.type === 'restore'
            ? `Los datos de tu cuenta actual se reemplazarán con los guardados en "${pendingAction.file.name}".`
            : pendingAction?.type === 'delete'
            ? `Se eliminará permanentemente "${pendingAction.file.name}" de tu Google Drive. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel={
          pendingAction?.type === 'delete'
            ? 'Eliminar'
            : pendingAction?.type === 'restore'
            ? 'Restaurar'
            : 'Guardar copia'
        }
        onConfirm={() => void executePendingAction()}
        onCancel={() => {
          if (!busyAction) setPendingAction(null);
        }}
      />
    </section>
  );
}

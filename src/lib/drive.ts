import { DriveBackupFile, UserAccountData } from '../types';

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';

export class DriveAuthError extends Error {
  constructor(message = 'Tu sesión de Google Drive ha caducado.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function handleResponse(res: Response) {
  if (res.status === 401) {
    throw new DriveAuthError(
      'El permiso temporal de Google Drive ha caducado. Reconecta con Google para continuar.'
    );
  }
  if (!res.ok) {
    let detail = '';
    try {
      const data = await res.json();
      detail = data?.error?.message || '';
    } catch {
      // ignore json parse failure
    }
    throw new Error(
      detail || `Error al comunicarse con Google Drive (${res.status}).`
    );
  }
  return res;
}

export async function listAppJoseBackups(
  accessToken: string
): Promise<DriveBackupFile[]> {
  const query = encodeURIComponent("name contains 'appjose' and trashed = false");
  const fields = encodeURIComponent(
    'files(id,name,createdTime,modifiedTime,size)'
  );
  const url = `${DRIVE_FILES_URL}?q=${query}&orderBy=modifiedTime%20desc&pageSize=50&fields=${fields}`;

  const res = await handleResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
  const data = (await res.json()) as { files?: DriveBackupFile[] };
  return data.files ?? [];
}

export function getNextAppJoseName(existingFiles: DriveBackupFile[]): string {
  let maxNumber = 0;
  for (const file of existingFiles) {
    const match = /^appjose(\d+)/i.exec(file.name.trim());
    if (match) {
      const num = parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > maxNumber) {
        maxNumber = num;
      }
    }
  }
  return `appjose${maxNumber + 1}.json`;
}

export function normalizeBackupFileName(rawName: string): string {
  const cleaned = rawName.trim().replace(/[\\/:*?"<>|]/g, '');
  if (!cleaned) return 'appjose1.json';
  return cleaned.toLowerCase().endsWith('.json') ? cleaned : `${cleaned}.json`;
}

export async function uploadBackupToDrive(
  accessToken: string,
  fileName: string,
  payload: UserAccountData,
  existingFileId?: string
): Promise<DriveBackupFile> {
  const safeName = normalizeBackupFileName(fileName);
  const metadata = {
    name: safeName,
    mimeType: 'application/json',
    description: 'Copia de seguridad de RastreaPisos por usuario',
  };

  const boundary = `rastreapisos_${Date.now().toString(36)}`;
  const body =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${JSON.stringify(payload, null, 2)}\r\n` +
    `--${boundary}--`;

  const url = existingFileId
    ? `${DRIVE_UPLOAD_URL}/${existingFileId}?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size`
    : `${DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id,name,createdTime,modifiedTime,size`;

  const method = existingFileId ? 'PATCH' : 'POST';

  const res = await handleResponse(
    await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    })
  );

  return (await res.json()) as DriveBackupFile;
}

export async function downloadBackupFromDrive(
  accessToken: string,
  fileId: string
): Promise<UserAccountData> {
  const url = `${DRIVE_FILES_URL}/${fileId}?alt=media`;
  const res = await handleResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
  const data = (await res.json()) as UserAccountData;
  return data;
}

export async function deleteBackupFromDrive(
  accessToken: string,
  fileId: string
): Promise<void> {
  const url = `${DRIVE_FILES_URL}/${fileId}`;
  await handleResponse(
    await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
}

export function downloadLocalJson(fileName: string, payload: UserAccountData) {
  const safeName = normalizeBackupFileName(fileName);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

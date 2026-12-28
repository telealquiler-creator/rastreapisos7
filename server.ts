import express, { type Request, type Response } from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_REDIRECTS = 5;
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const FETCH_TIMEOUT_MS = 12_000;

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
  if (
    normalized.startsWith('fe8') ||
    normalized.startsWith('fe9') ||
    normalized.startsWith('fea') ||
    normalized.startsWith('feb')
  ) {
    return true; // link-local
  }
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice(7);
    if (net.isIPv4(v4)) return isPrivateOrReservedIpv4(v4);
  }
  return false;
}

function isBlockedIp(ip: string): boolean {
  const ipVersion = net.isIP(ip);
  if (ipVersion === 4) return isPrivateOrReservedIpv4(ip);
  if (ipVersion === 6) return isPrivateOrReservedIpv6(ip);
  return true;
}

async function assertSafePublicHttpsUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('La URL no tiene un formato válido.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Por seguridad, solo se permiten enlaces HTTPS.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('No se permiten credenciales incrustadas en la URL.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('El destino indicado no está permitido.');
  }

  // Literal IP check
  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      throw new Error('No se permiten direcciones IP privadas o locales.');
    }
    return parsed;
  }

  // Resolve DNS records and reject if any resolved IP is private/reserved
  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (!records.length) {
    throw new Error('No se pudo resolver el dominio indicado.');
  }
  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new Error('El dominio apunta a una dirección no permitida.');
    }
  }

  return parsed;
}

function normalizeGoogleCsvUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();

  // Google Sheets published link -> /pub?output=csv
  const pubMatch = trimmed.match(
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/([A-Za-z0-9_-]+)\/pub(?:html)?(.*)$/
  );
  if (pubMatch) {
    const id = pubMatch[1];
    const tail = pubMatch[2] || '';
    const gidMatch = tail.match(/[?&#]gid=(\d+)/);
    const gidPart = gidMatch ? `&gid=${gidMatch[1]}` : '';
    return `https://docs.google.com/spreadsheets/d/e/${id}/pub?output=csv${gidPart}`;
  }

  // Google Sheets edit/view link -> /export?format=csv
  const sheetMatch = trimmed.match(
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/[^?#]*)?(.*)$/
  );
  if (sheetMatch) {
    const id = sheetMatch[1];
    const tail = sheetMatch[2] || '';
    const gidMatch = tail.match(/[?&#]gid=(\d+)/);
    const gidPart = gidMatch ? `&gid=${gidMatch[1]}` : '';
    return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gidPart}`;
  }

  // Google Drive shared file link -> uc?export=download
  const driveMatch = trimmed.match(
    /^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)(?:\/.*)?$/
  );
  if (driveMatch) {
    return `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
  }

  return trimmed;
}

function getGoogleSheetXlsxUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  const sheetMatch = trimmed.match(
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/[^?#]*)?(.*)$/
  );
  if (!sheetMatch) return null;
  if (trimmed.includes('/d/e/')) return null;
  return `https://docs.google.com/spreadsheets/d/${sheetMatch[1]}/export?format=xlsx`;
}

function unescapeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function readZipTextEntries(
  zipBuf: Buffer,
  wantedNames: Set<string>
): Map<string, string> {
  const out = new Map<string, string>();
  // Locate End of Central Directory (EOCD)
  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBuf.length - 65558);
  for (let i = zipBuf.length - 22; i >= minOffset; i -= 1) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return out;

  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  const cdEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  let pos = cdOffset;

  for (let i = 0; i < cdEntries && pos + 46 <= zipBuf.length; i += 1) {
    if (zipBuf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = zipBuf.readUInt16LE(pos + 10);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(pos + 42);
    const entryName = zipBuf
      .subarray(pos + 46, pos + 46 + nameLen)
      .toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    if (!wantedNames.has(entryName)) continue;
    if (localHeaderOffset + 30 > zipBuf.length) continue;
    if (zipBuf.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;

    const localNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compressed = zipBuf.subarray(dataStart, dataStart + compSize);

    let uncompressed: Buffer;
    if (method === 0) {
      uncompressed = compressed;
    } else if (method === 8) {
      uncompressed = zlib.inflateRawSync(compressed);
    } else {
      continue;
    }
    out.set(entryName, uncompressed.toString('utf8'));
  }

  return out;
}

async function fetchGoogleSheetRowHyperlinks(
  xlsxUrl: string
): Promise<Record<string, string>> {
  let currentUrl = await assertSafePublicHttpsUrl(xlsxUrl);
  let buf: Buffer | null = null;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let upstream: globalThis.Response;
    try {
      upstream = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'RastreaPisos-CSV-Sync/1.0',
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (upstream.status >= 300 && upstream.status < 400) {
      const location = upstream.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) return {};
      currentUrl = await assertSafePublicHttpsUrl(
        new URL(location, currentUrl).toString()
      );
      continue;
    }

    if (!upstream.ok) return {};
    const arrayBuf = await upstream.arrayBuffer();
    if (arrayBuf.byteLength > MAX_BYTES) return {};
    buf = Buffer.from(arrayBuf);
    break;
  }

  if (!buf) return {};

  const entries = readZipTextEntries(
    buf,
    new Set(['xl/worksheets/sheet1.xml', 'xl/worksheets/_rels/sheet1.xml.rels'])
  );
  const relsXml = entries.get('xl/worksheets/_rels/sheet1.xml.rels');
  const sheetXml = entries.get('xl/worksheets/sheet1.xml');
  if (!relsXml || !sheetXml) return {};

  const relMap = new Map<string, string>();
  const relRegex = /<Relationship\b([^>]+)>/g;
  let relMatch: RegExpExecArray | null;
  while ((relMatch = relRegex.exec(relsXml)) !== null) {
    const attrs = relMatch[1];
    const idMatch = attrs.match(/\bId="([^"]+)"/);
    const targetMatch = attrs.match(/\bTarget="([^"]+)"/);
    if (idMatch && targetMatch) {
      const target = unescapeXmlEntities(targetMatch[1]).trim();
      if (/^https?:\/\//i.test(target)) {
        relMap.set(idMatch[1], target);
      }
    }
  }

  const rowHyperlinks: Record<string, string> = {};
  const fallbackHyperlinks: Record<string, string> = {};
  const linkRegex = /<hyperlink\b([^>]+)>/g;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkRegex.exec(sheetXml)) !== null) {
    const attrs = linkMatch[1];
    const refMatch = attrs.match(/\bref="([A-Z]+)(\d+)"/);
    const ridMatch = attrs.match(/\br:id="([^"]+)"/);
    if (!refMatch || !ridMatch) continue;
    const url = relMap.get(ridMatch[1]);
    if (!url) continue;
    const col = refMatch[1];
    const rowNum = refMatch[2];
    if (col === 'C') {
      rowHyperlinks[rowNum] = url;
    } else if (!/wa\.me|whatsapp\.com/i.test(url) && !fallbackHyperlinks[rowNum]) {
      fallbackHyperlinks[rowNum] = url;
    }
  }

  for (const [rowNum, url] of Object.entries(fallbackHyperlinks)) {
    if (!rowHyperlinks[rowNum]) {
      rowHyperlinks[rowNum] = url;
    }
  }

  return rowHyperlinks;
}

async function fetchCsvWithSafeRedirects(startUrl: string): Promise<{
  csv: string;
  resolvedUrl: string;
  bytes: number;
}> {
  let currentUrl = await assertSafePublicHttpsUrl(startUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    let upstream: globalThis.Response;
    try {
      upstream = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'text/csv, text/plain, */*;q=0.5',
          'User-Agent': 'RastreaPisos-CSV-Sync/1.0',
          'Cache-Control': 'no-cache',
        },
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('Tiempo de espera agotado al leer la URL de origen.');
      }
      throw new Error('No se pudo conectar con la URL del listado.');
    } finally {
      clearTimeout(timer);
    }

    if (upstream.status >= 300 && upstream.status < 400) {
      const location = upstream.headers.get('location');
      if (!location) {
        throw new Error('La URL redirigió sin indicar destino.');
      }
      if (hop === MAX_REDIRECTS) {
        throw new Error('Demasiadas redirecciones al leer el archivo CSV.');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = await assertSafePublicHttpsUrl(nextUrl);
      continue;
    }

    if (!upstream.ok) {
      if (upstream.status === 401 || upstream.status === 403) {
        throw new Error(
          'No hay permiso para leer esa URL. Si es una hoja de Google Sheets, compártela como «Cualquier persona con el enlace» (lector) o usa «Publicar en la web → CSV».'
        );
      }
      throw new Error(`La URL devolvió un error HTTP ${upstream.status}.`);
    }

    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > MAX_BYTES) {
      throw new Error('El archivo CSV supera el límite máximo permitido (5 MB).');
    }

    // Stream response safely with byte cap
    const reader = upstream.body?.getReader();
    if (!reader) {
      throw new Error('La respuesta del servidor remoto llegó vacía.');
    }
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BYTES) {
        await reader.cancel();
        throw new Error('El archivo CSV supera el límite máximo permitido (5 MB).');
      }
      chunks.push(value);
    }

    const merged = Buffer.concat(chunks);
    const csvText = merged.toString('utf8');
    const trimmedStart = csvText.trimStart().slice(0, 300).toLowerCase();
    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();

    if (
      contentType.includes('text/html') ||
      trimmedStart.startsWith('<!doctype html') ||
      trimmedStart.startsWith('<html')
    ) {
      throw new Error(
        'La URL devolvió una página HTML en vez de un CSV. Si es Google Sheets o Drive, asegúrate de que sea público («Cualquier persona con el enlace») o usa el enlace de «Publicar en la web → CSV».'
      );
    }

    return {
      csv: csvText,
      resolvedUrl: currentUrl.toString(),
      bytes: totalBytes,
    };
  }

  throw new Error('No se pudo leer el archivo CSV.');
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/sync-csv', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({
        ok: false,
        error: 'Introduce una URL HTTPS válida para el listado CSV.',
      });
      return;
    }

    try {
      const normalizedUrl = normalizeGoogleCsvUrl(rawUrl);
      const xlsxUrl = getGoogleSheetXlsxUrl(rawUrl);
      const [result, rowHyperlinks] = await Promise.all([
        fetchCsvWithSafeRedirects(normalizedUrl),
        xlsxUrl
          ? fetchGoogleSheetRowHyperlinks(xlsxUrl).catch(() => ({}))
          : Promise.resolve({}),
      ]);
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        csv: result.csv,
        rowHyperlinks,
        resolvedUrl: result.resolvedUrl,
        bytes: result.bytes,
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo descargar el listado desde la URL indicada.';
      res.status(400).json({ ok: false, error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RastreaPisos server listening on http://localhost:${PORT}`);
  });
}

void startServer();

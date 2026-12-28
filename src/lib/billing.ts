import { BillingInvoice, UserPlan, UserProfile } from '../types';
import { formatTodaySpanishDate } from './dateFilter';
import { COMPANY_LEGAL_INFO } from './legal';

export const PREMIUM_MONTHLY_PRICE = 29;
export const PREMIUM_CYCLE_DAYS = 30;
export const DEFAULT_TAX_RATE = 21;
export const PAYMENT_METHODS = ['Tarjeta', 'Bizum', 'Transferencia'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseInvoicePaymentDateMs(invoice: BillingInvoice): number | null {
  if (invoice.paidAt) {
    const ms = Date.parse(invoice.paidAt);
    if (!Number.isNaN(ms)) return ms;
  }
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(invoice.date.trim());
  if (match) {
    const [, dd, mm, yyyy] = match;
    const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd), 12, 0, 0);
    if (!Number.isNaN(d.getTime())) return d.getTime();
  }
  return null;
}

/**
 * Returns remaining days of Premium service for an active Premium user,
 * or null when the user is not on an active Premium plan.
 */
export function getPremiumDaysRemaining(
  plan: UserPlan,
  invoices: BillingInvoice[],
  now = new Date()
): number | null {
  if (plan !== 'premium') return null;

  const nowMs = now.getTime();
  const paidTimestamps = invoices
    .filter((inv) => inv.status === 'Pagada')
    .map(parseInvoicePaymentDateMs)
    .filter((ms): ms is number => ms !== null)
    .sort((a, b) => b - a);

  if (paidTimestamps.length > 0) {
    const latestPaidMs = paidTimestamps[0];
    const expiresMs = latestPaidMs + PREMIUM_CYCLE_DAYS * MS_PER_DAY;
    const diffDays = Math.ceil((expiresMs - nowMs) / MS_PER_DAY);
    if (diffDays > 0) {
      return Math.min(PREMIUM_CYCLE_DAYS, diffDays);
    }
  }

  // Fallback for active Premium accounts whose sample/historical paid invoice is from a previous month:
  // show remaining days in the current monthly billing cycle (until the 1st of next month).
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const nextCycleStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  return Math.max(1, Math.ceil((nextCycleStart - startOfToday) / MS_PER_DAY));
}

export function formatPremiumDaysLabel(daysRemaining: number): string {
  const safeDays = Math.max(0, Math.floor(daysRemaining));
  return safeDays === 1
    ? '¡TE QUEDA 1 DÍA DE SERVICIO PREMIUM!'
    : `¡TE QUEDAN ${safeDays} DÍAS DE SERVICIO PREMIUM!`;
}

export function formatDueDateSpanish(daysFromNow = 15, baseDate = new Date()): string {
  const due = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + daysFromNow
  );
  return formatTodaySpanishDate(due);
}

export function getNextInvoiceNumber(
  existing: BillingInvoice[],
  year = new Date().getFullYear()
): string {
  const prefix = `RP-${year}-`;
  let maxSeq = 0;
  for (const inv of existing) {
    if (inv.number.startsWith(prefix)) {
      const seq = parseInt(inv.number.slice(prefix.length), 10);
      if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function computeTaxBreakdown(
  totalAmount: number,
  taxRate = DEFAULT_TAX_RATE
): { baseAmount: number; taxRate: number; taxAmount: number } {
  const baseAmount = Number((totalAmount / (1 + taxRate / 100)).toFixed(2));
  const taxAmount = Number((totalAmount - baseAmount).toFixed(2));
  return { baseAmount, taxRate, taxAmount };
}

export function createPendingInvoice(
  existing: BillingInvoice[],
  concept = 'Suscripción Plan Premium RastreaPisos (mensual)',
  amount = PREMIUM_MONTHLY_PRICE,
  baseDate = new Date()
): BillingInvoice {
  const { baseAmount, taxRate, taxAmount } = computeTaxBreakdown(amount);
  const number = getNextInvoiceNumber(existing, baseDate.getFullYear());
  return {
    id: `inv-${Date.now()}-${existing.length + 1}`,
    number,
    date: formatTodaySpanishDate(baseDate),
    dueDate: formatDueDateSpanish(15, baseDate),
    concept,
    amount,
    baseAmount,
    taxRate,
    taxAmount,
    status: 'Pendiente',
  };
}

export function markInvoicePaid(
  invoice: BillingInvoice,
  paymentMethod: PaymentMethod,
  paidAt = new Date().toISOString()
): BillingInvoice {
  if (invoice.status === 'Pagada') return invoice;
  return {
    ...invoice,
    status: 'Pagada',
    paidAt,
    paymentMethod,
  };
}

export function shouldSeedPendingInvoice(
  isAdmin: boolean,
  plan: UserPlan,
  invoices: BillingInvoice[]
): boolean {
  return !isAdmin && plan === 'freemium' && invoices.length === 0;
}

const MONTH_NAMES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function createSampleInvoices(
  baseDate = new Date(),
  includePending = true
): BillingInvoice[] {
  const breakdown = computeTaxBreakdown(PREMIUM_MONTHLY_PRICE);
  const methods: PaymentMethod[] = ['Tarjeta', 'Bizum', 'Transferencia', 'Tarjeta', 'Tarjeta'];
  const paidInvoices: BillingInvoice[] = [];

  for (let monthsAgo = 1; monthsAgo <= 5; monthsAgo += 1) {
    const issueDate = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth() - monthsAgo,
      1
    );
    const paidDate = new Date(
      issueDate.getFullYear(),
      issueDate.getMonth(),
      2,
      10,
      15 + monthsAgo * 7,
      0
    );
    const seq = 6 - monthsAgo;
    const monthLabel = MONTH_NAMES_ES[issueDate.getMonth()];
    const year = issueDate.getFullYear();

    paidInvoices.push({
      id: `sim-inv-${year}-${String(issueDate.getMonth() + 1).padStart(2, '0')}`,
      number: `RP-${year}-${String(seq).padStart(4, '0')}`,
      date: formatTodaySpanishDate(issueDate),
      dueDate: formatDueDateSpanish(15, issueDate),
      concept: `Suscripción Plan Premium RastreaPisos (${monthLabel} ${year})`,
      amount: PREMIUM_MONTHLY_PRICE,
      baseAmount: breakdown.baseAmount,
      taxRate: breakdown.taxRate,
      taxAmount: breakdown.taxAmount,
      status: 'Pagada',
      paidAt: paidDate.toISOString(),
      paymentMethod: methods[(monthsAgo - 1) % methods.length],
    });
  }

  if (!includePending) {
    return paidInvoices;
  }

  const currentIssue = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
  const currentMonthLabel = MONTH_NAMES_ES[currentIssue.getMonth()];
  const currentYear = currentIssue.getFullYear();
  const pendingInvoice: BillingInvoice = {
    id: `sim-inv-${currentYear}-${String(currentIssue.getMonth() + 1).padStart(2, '0')}`,
    number: `RP-${currentYear}-${String(6).padStart(4, '0')}`,
    date: formatTodaySpanishDate(currentIssue),
    dueDate: formatDueDateSpanish(15, currentIssue),
    concept: `Suscripción Plan Premium RastreaPisos (${currentMonthLabel} ${currentYear})`,
    amount: PREMIUM_MONTHLY_PRICE,
    baseAmount: breakdown.baseAmount,
    taxRate: breakdown.taxRate,
    taxAmount: breakdown.taxAmount,
    status: 'Pendiente',
  };

  return [pendingInvoice, ...paidInvoices];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[;"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const RASTREAPISOS_LOGO_PATH = '/assets/aistudio/image_99db041c.png';

async function loadLogoAsDataUrl(): Promise<string> {
  try {
    const res = await fetch(RASTREAPISOS_LOGO_PATH);
    if (!res.ok) return new URL(RASTREAPISOS_LOGO_PATH, window.location.origin).href;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(
          typeof reader.result === 'string'
            ? reader.result
            : new URL(RASTREAPISOS_LOGO_PATH, window.location.origin).href
        );
      };
      reader.onerror = () =>
        resolve(new URL(RASTREAPISOS_LOGO_PATH, window.location.origin).href);
      reader.readAsDataURL(blob);
    });
  } catch {
    return new URL(RASTREAPISOS_LOGO_PATH, window.location.origin).href;
  }
}

export async function downloadInvoiceHtml(
  invoice: BillingInvoice,
  profile: UserProfile
): Promise<void> {
  const logoSrc = await loadLogoAsDataUrl();
  const breakdown =
    typeof invoice.baseAmount === 'number' &&
    typeof invoice.taxAmount === 'number'
      ? {
          baseAmount: invoice.baseAmount,
          taxRate: invoice.taxRate ?? DEFAULT_TAX_RATE,
          taxAmount: invoice.taxAmount,
        }
      : computeTaxBreakdown(invoice.amount);

  const isPaid = invoice.status === 'Pagada';
  const statusBg = isPaid ? '#e6f7ef' : '#fef3c7';
  const statusColor = isPaid ? '#0b7a4b' : '#92400e';
  const statusText = isPaid ? 'Abonada' : 'Pendiente de pago';
  const paidInfo =
    isPaid && invoice.paidAt
      ? `<p>Abonada el: <strong>${escapeHtml(new Date(invoice.paidAt).toLocaleString('es-ES'))}${invoice.paymentMethod ? ` · ${escapeHtml(invoice.paymentMethod)}` : ''}</strong></p>`
      : '';
  const dueInfo =
    !isPaid && invoice.dueDate
      ? `<p>Vencimiento: <strong>${escapeHtml(invoice.dueDate)}</strong></p>`
      : '';

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Factura ${escapeHtml(invoice.number)} — RastreaPisos</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f2342; background: #ffffff; margin: 0; padding: 32px; }
    .sheet { max-width: 720px; margin: 0 auto; border: 1px solid #dce3ec; border-radius: 10px; padding: 28px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 1px solid #e6ecf2; padding-bottom: 16px; }
    .logo { height: 34px; width: auto; object-fit: contain; display: block; margin-bottom: 8px; }
    .num { color: #ff4d36; font-family: monospace; font-weight: 700; font-size: 12px; margin: 0; }
    h1 { font-size: 20px; margin: 4px 0 0; color: #06143d; }
    .badge { background: ${statusBg}; color: ${statusColor}; padding: 6px 10px; border-radius: 6px; font-weight: 700; font-size: 12px; white-space: nowrap; }
    .meta { background: #f8fafc; border: 1px solid #e6ecf2; border-radius: 8px; padding: 12px 16px; margin-top: 20px; font-size: 13px; }
    .meta p { margin: 4px 0; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 20px; font-size: 13px; }
    .box { border: 1px solid #e6ecf2; border-radius: 8px; padding: 14px; }
    .box-label { text-transform: uppercase; font-size: 11px; color: #64748b; font-weight: 700; margin: 0 0 6px; }
    .box p { margin: 3px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 14px; }
    th, td { padding: 12px; border: 1px solid #dce3ec; text-align: left; }
    th { background: #f8fafc; font-size: 12px; color: #5c6f84; }
    .right { text-align: right; }
    .totals { margin-top: 14px; margin-left: auto; max-width: 260px; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
    .totals .grand { border-top: 1px solid #dce3ec; margin-top: 6px; padding-top: 8px; font-weight: 700; font-size: 16px; color: #06143d; }
    .footer { margin-top: 28px; font-size: 11px; color: #64748b; text-align: center; }
    @media print { body { padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <img class="logo" src="${escapeHtml(logoSrc)}" alt="RastreaPisos" />
        <p class="num">FACTURA ${escapeHtml(invoice.number)}</p>
        <h1>Detalle de factura</h1>
      </div>
      <span class="badge">${escapeHtml(statusText)}</span>
    </div>
    <div class="meta">
      <p>Fecha de emisión: <strong>${escapeHtml(invoice.date)}</strong></p>
      ${dueInfo}
      ${paidInfo}
    </div>
    <div class="grid">
      <div class="box">
        <p class="box-label">Emisor</p>
        <p><strong>${escapeHtml(COMPANY_LEGAL_INFO.legalName)} (${escapeHtml(COMPANY_LEGAL_INFO.brand)})</strong></p>
        <p>CIF: ${escapeHtml(COMPANY_LEGAL_INFO.cif)}</p>
        <p>${escapeHtml(COMPANY_LEGAL_INFO.address)}</p>
        <p>${escapeHtml(COMPANY_LEGAL_INFO.contactEmail)} · ${escapeHtml(COMPANY_LEGAL_INFO.phone)}</p>
      </div>
      <div class="box">
        <p class="box-label">Cliente</p>
        <p><strong>${escapeHtml(profile.displayName)}</strong></p>
        <p>${escapeHtml(profile.email)}</p>
        ${profile.phone ? `<p>Tel.: ${escapeHtml(profile.phone)}</p>` : ''}
        ${profile.taxId ? `<p>DNI / NIF / Pasaporte: ${escapeHtml(profile.taxId)}</p>` : ''}
        ${profile.billingAddress ? `<p>Dirección: ${escapeHtml(profile.billingAddress)}</p>` : ''}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Concepto</th>
          <th class="right">Base imponible</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${escapeHtml(invoice.concept)}</td>
          <td class="right">${breakdown.baseAmount.toFixed(2)} €</td>
        </tr>
      </tbody>
    </table>
    <div class="totals">
      <div><span>Base imponible</span><span>${breakdown.baseAmount.toFixed(2)} €</span></div>
      <div><span>IVA (${breakdown.taxRate}%)</span><span>${breakdown.taxAmount.toFixed(2)} €</span></div>
      <div class="grand"><span>Total</span><span>${invoice.amount.toFixed(2)} €</span></div>
    </div>
    <p class="footer">Documento de factura generado por RastreaPisos · Incluye aceptación de condiciones legales, privacidad, cookies y devoluciones.</p>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `factura-${invoice.number.toLowerCase()}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadInvoicesCsv(invoices: BillingInvoice[]): void {
  const headers = [
    'Número',
    'Fecha',
    'Vencimiento',
    'Concepto',
    'Base imponible (€)',
    'IVA (%)',
    'IVA (€)',
    'Total (€)',
    'Estado',
    'Método de pago',
  ];
  const rows = invoices.map((inv) => {
    const breakdown =
      typeof inv.baseAmount === 'number' && typeof inv.taxAmount === 'number'
        ? {
            baseAmount: inv.baseAmount,
            taxRate: inv.taxRate ?? DEFAULT_TAX_RATE,
            taxAmount: inv.taxAmount,
          }
        : computeTaxBreakdown(inv.amount);
    return [
      inv.number,
      inv.date,
      inv.dueDate || '',
      inv.concept,
      breakdown.baseAmount.toFixed(2).replace('.', ','),
      breakdown.taxRate,
      breakdown.taxAmount.toFixed(2).replace('.', ','),
      inv.amount.toFixed(2).replace('.', ','),
      inv.status === 'Pagada' ? 'Abonada' : 'Pendiente',
      inv.paymentMethod || '',
    ]
      .map(escapeCsvCell)
      .join(';');
  });

  const csv = `\uFEFF${[headers.join(';'), ...rows].join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `facturas-rastreapisos.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}


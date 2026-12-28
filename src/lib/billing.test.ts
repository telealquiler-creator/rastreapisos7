import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTaxBreakdown,
  createPendingInvoice,
  getNextInvoiceNumber,
  markInvoicePaid,
  shouldSeedPendingInvoice,
} from './billing';

test('computeTaxBreakdown splits 21% VAT accurately for 29 EUR', () => {
  const breakdown = computeTaxBreakdown(29, 21);
  assert.equal(breakdown.baseAmount, 23.97);
  assert.equal(breakdown.taxAmount, 5.03);
  assert.equal(breakdown.taxRate, 21);
  assert.equal(
    Number((breakdown.baseAmount + breakdown.taxAmount).toFixed(2)),
    29
  );
});

test('getNextInvoiceNumber increments sequentially per year', () => {
  assert.equal(getNextInvoiceNumber([], 2026), 'RP-2026-0001');
  const first = createPendingInvoice([], 'Test', 29, new Date(2026, 11, 27));
  assert.equal(first.number, 'RP-2026-0001');
  assert.equal(first.status, 'Pendiente');
  assert.equal(getNextInvoiceNumber([first], 2026), 'RP-2026-0002');
});

test('markInvoicePaid transitions pending invoice to Pagada without mutating already paid invoice', () => {
  const pending = createPendingInvoice([], 'Plan Premium', 29, new Date(2026, 11, 27));
  const paid = markInvoicePaid(pending, 'Bizum', '2026-12-27T12:00:00.000Z');
  assert.equal(paid.status, 'Pagada');
  assert.equal(paid.paymentMethod, 'Bizum');
  assert.equal(paid.paidAt, '2026-12-27T12:00:00.000Z');

  const secondPay = markInvoicePaid(paid, 'Tarjeta', '2026-12-28T12:00:00.000Z');
  assert.equal(secondPay.paymentMethod, 'Bizum');
  assert.equal(secondPay.paidAt, '2026-12-27T12:00:00.000Z');
});

test('shouldSeedPendingInvoice seeds only for non-admin freemium accounts with no invoices', () => {
  assert.equal(shouldSeedPendingInvoice(false, 'freemium', []), true);
  assert.equal(shouldSeedPendingInvoice(true, 'freemium', []), false);
  assert.equal(shouldSeedPendingInvoice(false, 'premium', []), false);
  const existing = createPendingInvoice([], 'Test', 29, new Date(2026, 11, 27));
  assert.equal(shouldSeedPendingInvoice(false, 'freemium', [existing]), false);
});

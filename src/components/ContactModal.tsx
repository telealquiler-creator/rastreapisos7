import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MapPin, Phone, X } from 'lucide-react';
import { PropertyListing } from '../types';
import {
  formatRastreaReference,
  getOwnerDisplayName,
  normalizeSafeListingUrl,
  stripPhonesFromDescription,
} from '../lib/listingFilters';

interface ContactModalProps {
  listing: PropertyListing | null;
  initialNote: string;
  isAlreadyContacted: boolean;
  onClose: () => void;
  onSaveContact: (listingId: string, note: string, markContacted: boolean) => void;
}

export function ContactModal({
  listing,
  initialNote,
  isAlreadyContacted,
  onClose,
  onSaveContact,
}: ContactModalProps) {
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState(initialNote);

  useEffect(() => {
    setPhoneRevealed(isAlreadyContacted);
    setCopied(false);
    setNote(initialNote);
  }, [listing, initialNote, isAlreadyContacted]);

  if (!listing) return null;

  const ownerName = getOwnerDisplayName(listing.advertiserName);
  const rastreaRef = formatRastreaReference(listing);
  const safeListingUrl = normalizeSafeListingUrl(listing.listingUrl);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(listing.phoneFull);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06143d]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-[#dce3ec] bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-[#ff4d36]">
              {listing.type} · Ref. RastreaPisos{' '}
              <span className="font-mono">{rastreaRef}</span>
            </p>
            <h3
              id="contact-modal-title"
              className="mt-1 font-display text-xl font-extrabold text-[#0f2342]"
            >
              {listing.neighborhood} — {listing.price} €/mes
            </h3>
            <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#5c6f84]">
              <MapPin className="h-3.5 w-3.5 text-[#ff4d36]" />
              {listing.street}, {listing.city} ({listing.province})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0f2342]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#4f6278]">
          {stripPhonesFromDescription(listing.description)}
        </p>

        {/* Protected phone block */}
        <div className="mt-5 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1c7ed6] text-white">
                <Phone className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-[#5c6f84]">
                  Propietario:{' '}
                  <strong className="text-[#0f2342]">{ownerName}</strong>
                </p>
                <p className="font-mono text-sm font-semibold text-[#06143d] tabular-nums">
                  {phoneRevealed ? listing.phoneFull : listing.phoneMasked}
                </p>
                {phoneRevealed && listing.secondaryPhone && (
                  <p className="mt-0.5 text-xs text-[#5c6f84]">
                    Tel. alternativo:{' '}
                    <a
                      href={`tel:${listing.secondaryPhone.replace(/\s+/g, '')}`}
                      className="font-mono font-semibold text-[#1c7ed6] hover:underline"
                    >
                      {listing.secondaryPhone}
                    </a>
                  </p>
                )}
              </div>
            </div>

            {!phoneRevealed ? (
              <button
                type="button"
                onClick={() => setPhoneRevealed(true)}
                className="h-9 rounded-lg bg-[#0f2342] px-4 text-xs font-bold text-white transition-colors hover:bg-[#193561]"
              >
                Ver teléfono
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-3 text-xs font-semibold text-[#0f2342] hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar
                    </>
                  )}
                </button>
                <a
                  href={`tel:${listing.phoneFull.replace(/\s+/g, '')}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1c7ed6] px-3 text-xs font-bold text-white hover:bg-[#1864ab]"
                >
                  Llamar
                </a>
              </div>
            )}
          </div>
          {safeListingUrl ? (
            <div className="mt-3 border-t border-[#e2e8f0] pt-3">
              <a
                href={safeListingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-3.5 text-xs font-bold text-[#0f2342] transition-colors hover:border-[#ff4d36] hover:text-[#ff4d36]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Abrir enlace del anuncio</span>
              </a>
            </div>
          ) : (
            <p className="mt-3 border-t border-[#e2e8f0] pt-2.5 text-[11px] leading-relaxed text-[#64748b]">
              Este anuncio no incluye enlace web en el listado CSV actual. Cuando
              el CSV incluya una columna URL o ENLACE, el botón Contactar abrirá
              el anuncio directamente.
            </p>
          )}
        </div>

        {/* Private note */}
        <div className="mt-5">
          <label
            htmlFor="contact-private-note"
            className="mb-1.5 block text-xs font-semibold text-[#0f2342]"
          >
            Tu nota privada (solo visible para tu cuenta)
          </label>
          <textarea
            id="contact-private-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ejemplo: Llamado por la tarde, me confirma visita el martes..."
            className="w-full rounded-lg border border-[#cfd6df] bg-white px-3 py-2 text-sm text-[#0f2342] placeholder:text-slate-400 focus:border-[#0f2342] focus:outline-none focus:ring-2 focus:ring-[#0f2342]/15"
          />
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => {
              onSaveContact(listing.id, note.trim(), false);
              onClose();
            }}
            className="h-10 rounded-lg border border-[#cfd6df] bg-white px-4 text-sm font-semibold text-[#0f2342] hover:bg-slate-50"
          >
            Guardar solo nota
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveContact(listing.id, note.trim(), true);
              onClose();
            }}
            className="h-10 rounded-lg bg-[#ff4d36] px-5 text-sm font-bold text-white hover:bg-[#e63e28]"
          >
            {isAlreadyContacted
              ? 'Actualizar en Contactados'
              : 'Marcar como contactado'}
          </button>
        </div>
      </div>
    </div>
  );
}

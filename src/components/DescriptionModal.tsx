import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Home,
  MapPin,
  Phone,
  Sparkles,
  X,
} from 'lucide-react';
import { PropertyListing } from '../types';
import {
  formatRastreaReference,
  getOwnerDisplayName,
  normalizeSafeListingUrl,
  stripPhonesFromDescription,
} from '../lib/listingFilters';
import { buildProcessedListingDescription } from '../lib/listingDescription';
import { WhatsAppIcon } from './WhatsAppIcon';

interface DescriptionModalProps {
  listing: PropertyListing | null;
  onClose: () => void;
  onOpenWhatsApp?: (listing: PropertyListing) => void;
}

export function DescriptionModal({
  listing,
  onClose,
  onOpenWhatsApp,
}: DescriptionModalProps) {
  const [showOriginal, setShowOriginal] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  useEffect(() => {
    setShowOriginal(false);
    setCopiedPhone(false);
  }, [listing]);

  useEffect(() => {
    if (!listing) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [listing, onClose]);

  if (!listing) return null;

  const rastreaRef = formatRastreaReference(listing);
  const safeListingUrl = normalizeSafeListingUrl(listing.listingUrl);
  const ownerName = getOwnerDisplayName(listing.advertiserName);
  const processed = buildProcessedListingDescription(listing);
  const originalDescription = stripPhonesFromDescription(listing.description);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(listing.phoneFull);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06143d]/55 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="description-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#dce3ec] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top navy accent header */}
        <div className="bg-gradient-to-r from-[#06143d] via-[#0f2342] to-[#163a6b] px-5 py-4 text-white sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#93c5fd] uppercase">
                <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {listing.type} · Ref. RastreaPisos{' '}
                  <span className="font-mono text-white">{rastreaRef}</span>
                </span>
              </p>
              <h3
                id="description-modal-title"
                className="mt-1 font-display text-xl font-extrabold tracking-tight text-white"
              >
                {listing.neighborhood} —{' '}
                <span className="text-[#4ade80] tabular-nums">
                  {listing.price} €/mes
                </span>
              </h3>
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-white/80">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#ff6b57]" />
                <span>
                  {listing.street ? `${listing.street}, ` : ''}
                  {listing.city} ({listing.province})
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="rounded-lg bg-white/10 p-1.5 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* Emoji highlight badges */}
          {processed.highlights.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {processed.highlights.map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dbeafe] bg-[#eff6ff] px-2.5 py-1 text-[11px] font-bold text-[#0f2342]"
                >
                  <span aria-hidden="true">{item.emoji}</span>
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          )}

          {/* Processed description vs Owner original text */}
          {!showOriginal ? (
            <div className="mt-4 space-y-3 rounded-xl border border-[#dbeafe] bg-gradient-to-br from-[#f8fbff] to-[#f0f7ff] p-4">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#0073b7]" aria-hidden="true" />
                <p className="text-[11px] font-extrabold tracking-wide text-[#0073b7] uppercase">
                  Resumen destacado · RastreaPisos
                </p>
              </div>

              <p className="text-[15px] leading-snug font-extrabold text-[#0f2342]">
                {processed.headline}
              </p>

              <div className="space-y-2.5">
                {processed.sections.map((section) => (
                  <div
                    key={section.title}
                    className="rounded-lg border border-white/90 bg-white/90 px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,35,66,0.04)]"
                  >
                    <p className="text-xs font-extrabold text-[#0f2342]">
                      <span className="mr-1.5" aria-hidden="true">
                        {section.emoji}
                      </span>
                      {section.title}
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[#334155]">
                      {section.text}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-[#86efac] bg-[#f0fdf4] px-3.5 py-2.5">
                <p className="text-[13px] leading-snug font-bold text-[#14532d]">
                  {processed.closingCta}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-[#dce3ec] bg-[#f8fafc] p-4">
              <div className="mb-2 flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#5c6f84]" aria-hidden="true" />
                <p className="text-[11px] font-extrabold tracking-wide text-[#5c6f84] uppercase">
                  Descripción original del propietario
                </p>
              </div>
              <p className="text-sm leading-relaxed whitespace-pre-line text-[#334155]">
                {originalDescription ||
                  'Este anuncio no incluye texto original detallado.'}
              </p>
            </div>
          )}

          {/* Direct phone contact box */}
          <div className="mt-4 rounded-xl border border-[#dce3ec] bg-white p-4 shadow-[0_1px_3px_rgba(15,35,66,0.05)]">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:gap-2.5 sm:text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0073b7] text-white shadow-sm">
                  <Phone className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-[#5c6f84]">
                    Contacto directo ·{' '}
                    <strong className="text-[#0f2342]">{ownerName}</strong>
                  </p>
                  <p className="font-mono text-base font-extrabold text-[#06143d] tabular-nums">
                    {listing.phoneFull}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-3 text-xs font-semibold text-[#0f2342] hover:bg-slate-50"
                >
                  {copiedPhone ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
                <a
                  href={`tel:${listing.phoneFull.replace(/\s+/g, '')}`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0073b7] px-3 text-xs font-bold text-white hover:bg-[#005e96]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Llamar</span>
                </a>
                {onOpenWhatsApp && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenWhatsApp(listing);
                    }}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-xs font-bold text-white hover:bg-[#1fb858]"
                  >
                    <WhatsAppIcon className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Toggle original description + link to owner's ad */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowOriginal((prev) => !prev)}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#cfd6df] bg-white px-3.5 text-xs font-bold text-[#0f2342] transition-colors hover:border-[#0073b7] hover:text-[#0073b7]"
            >
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {showOriginal
                  ? 'Volver a nuestra descripción'
                  : 'Ver descripción original'}
              </span>
            </button>

            {safeListingUrl && (
              <a
                href={safeListingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-[#ff4d36] px-4 py-1.5 text-center text-xs font-bold text-white transition-colors hover:bg-[#e63e28]"
              >
                <span>Ver descripción original del propietario en su anuncio</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            )}
          </div>

          {!safeListingUrl && (
            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-[#64748b]">
              Este anuncio no incluye enlace web en el listado CSV actual.
            </p>
          )}

          <div className="mt-5 flex justify-center border-t border-[#e6ecf2] pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-[#cfd6df] bg-white px-6 text-xs font-semibold text-[#0f2342] hover:bg-slate-50"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

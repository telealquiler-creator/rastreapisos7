import { useEffect, useState } from 'react';
import { Check, Clock, FileText, Images, Lock, X } from 'lucide-react';
import { WhatsAppIcon } from './WhatsAppIcon';
import {
  formatCountdown,
  type PromoOfferState,
} from '../lib/promoOffer';

export type UpgradeModalReason = 'contact' | 'whatsapp' | 'photos' | 'description';

interface UpgradeModalProps {
  open: boolean;
  reason?: UpgradeModalReason;
  promoOffer: PromoOfferState;
  onClose: () => void;
  onUpgrade: () => void;
}

const MODAL_CONTENT: Record<
  UpgradeModalReason,
  {
    imageSrc: string;
    imageAlt: string;
    badgeLabel: string;
    bodyText: string;
    iconBgClass: string;
    kind: UpgradeModalReason;
  }
> = {
  contact: {
    imageSrc: '/src/assets/images/premium_room_promo_1798392768406.jpg',
    imageAlt: 'Habitación luminosa en Valencia lista para entrar a vivir',
    badgeLabel: 'Acceso Premium · Oferta especial',
    bodyText:
      'Para acceder al anuncio y ver el teléfono de contacto y/o escribirle al propietario tienes que hacer',
    iconBgClass: 'bg-[#ff4d36]',
    kind: 'contact',
  },
  whatsapp: {
    imageSrc: '/src/assets/images/premium_whatsapp_chat_1798392832855.jpg',
    imageAlt:
      'Teléfono con chat directo y llaves de apartamento en una mesa soleada en Valencia',
    badgeLabel: 'Chat directo WhatsApp · Oferta especial',
    bodyText:
      'Para abrir el chat directo mediante WhatsApp directo con el propietario y/o ver el teléfono de contacto, tienes que hacer',
    iconBgClass: 'bg-[#25D366]',
    kind: 'whatsapp',
  },
  photos: {
    imageSrc: '/src/assets/images/premium_photos_promo_1798392912137.jpg',
    imageAlt:
      'Salón luminoso y dormitorio en piso mediterráneo reformado en Valencia',
    badgeLabel: 'Fotos reales del anuncio · Oferta especial',
    bodyText:
      'Para acceder al anuncio y ver las fotografías reales publicadas por el propietario y/o escribirle mediante el formulario de contacto desde la propia página donde publicó particularmente el anuncio de su habitación, tienes que hacer',
    iconBgClass: 'bg-[#06143d]',
    kind: 'photos',
  },
  description: {
    imageSrc: '/src/assets/images/premium_photos_promo_1798392912137.jpg',
    imageAlt:
      'Interior luminoso de vivienda en alquiler en Valencia con toda la información del anuncio',
    badgeLabel: 'Descripción completa · Oferta especial',
    bodyText:
      'Para leer la descripción completa del anuncio publicada por el propietario y abrir directamente el anuncio original, tienes que hacer',
    iconBgClass: 'bg-[#0073b7]',
    kind: 'description',
  },
};

const BENEFITS = [
  'Acceso directo al anuncio original y fotos reales',
  'Teléfono completo del propietario sin ocultaciones',
  'Contacto y chat directo por WhatsApp',
];

export function UpgradeModal({
  open,
  reason = 'contact',
  promoOffer,
  onClose,
  onUpgrade,
}: UpgradeModalProps) {
  const [imageError, setImageError] = useState(false);
  const content = MODAL_CONTENT[reason];
  const isDiscounted = promoOffer.hasDiscount;
  const countdownText = isDiscounted
    ? formatCountdown(promoOffer.remainingMs, promoOffer.stage === 'promo_25')
    : '';
  const badgeText =
    promoOffer.stage === 'flash_10'
      ? content.badgeLabel
      : promoOffer.stage === 'promo_25'
      ? content.badgeLabel.replace('Oferta especial', '50 % de descuento · 24 h')
      : content.badgeLabel.replace(' · Oferta especial', '');

  useEffect(() => {
    setImageError(false);
  }, [reason]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06143d]/55 p-3 backdrop-blur-[1px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#dce3ec] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Persuasive photo header */}
        <div className="relative h-48 w-full overflow-hidden bg-gradient-to-br from-[#06143d] via-[#0f2342] to-[#1e3a5f] sm:h-52">
          {!imageError && (
            <img
              src={content.imageSrc}
              alt={content.imageAlt}
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="h-full w-full object-cover object-center"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06143d]/70 via-[#06143d]/15 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-lg bg-[#06143d]/65 text-white transition-colors hover:bg-[#06143d]/90"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="absolute right-4 bottom-3 left-4 flex items-center gap-2 text-white">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${content.iconBgClass}`}
            >
              {content.kind === 'whatsapp' ? (
                <WhatsAppIcon className="h-4 w-4" />
              ) : content.kind === 'photos' ? (
                <Images className="h-3.5 w-3.5" aria-hidden="true" />
              ) : content.kind === 'description' ? (
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </span>
            <p className="text-xs font-bold tracking-wide uppercase drop-shadow-sm">
              {badgeText}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6">
          <h2
            id="upgrade-modal-title"
            className="font-display text-xl font-extrabold tracking-tight text-[#06143d] sm:text-2xl"
          >
            Haz upgrade a Premium
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-[#4f6278]">
            {content.bodyText}{' '}
            <strong className="font-bold text-[#06143d]">
              upgrade a Premium
            </strong>
            .
          </p>

          {/* Compact benefit list */}
          <ul className="mt-3.5 space-y-1.5 text-[13px] text-[#0f2342]">
            {BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2">
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0b7a4b]"
                  aria-hidden="true"
                />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          {/* Pricing box */}
          {isDiscounted ? (
            <div className="mt-4 rounded-lg border border-[#dce3ec] bg-[#f8fafc] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-[14px] leading-snug font-extrabold text-[#06143d] sm:text-[15px]">
                  <p>
                    Precio normal del servicio{' '}
                    <span className="tabular-nums">
                      {promoOffer.regularPrice} €
                    </span>
                  </p>
                  <p>
                    Si contratas ahora ahorras{' '}
                    <span className="font-extrabold text-[#1d4ed8] tabular-nums">
                      {promoOffer.savings} €
                    </span>
                  </p>
                </div>
                <div className="text-left leading-tight text-[#16a34a] sm:text-right">
                  <p className="text-[12px] font-extrabold tracking-wide uppercase">
                    ¡CONTRATA POR
                  </p>
                  <p className="flex items-baseline gap-1 font-display sm:justify-end">
                    <span className="text-[13px] font-extrabold uppercase">
                      SOLO
                    </span>
                    <span className="text-3xl font-extrabold tracking-tight tabular-nums">
                      {promoOffer.price} €!
                    </span>
                  </p>
                </div>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#e2e8f0] pt-2.5 text-xs leading-relaxed text-[#4f6278]">
                <p>
                  <strong className="font-bold text-[#06143d]">
                    Pago único
                  </strong>
                  , servicio que dura{' '}
                  <strong className="font-bold text-[#06143d]">
                    30 días naturales
                  </strong>{' '}
                  a contar desde la fecha de pago, sin renovaciones automáticas.
                </p>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#06143d] px-2 py-0.5 font-mono text-[11px] font-bold text-[#fde047] tabular-nums">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {promoOffer.stage === 'flash_10' ? 'Termina en ' : '24 h: '}
                    {countdownText}
                  </span>
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-[#dce3ec] bg-[#f8fafc] p-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[15px] font-extrabold text-[#06143d]">
                  Precio del servicio
                </p>
                <p className="font-display text-3xl font-extrabold tracking-tight text-[#06143d] tabular-nums">
                  {promoOffer.regularPrice} €
                </p>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#4f6278]">
                <strong className="font-bold text-[#06143d]">Pago único</strong>,
                servicio que dura{' '}
                <strong className="font-bold text-[#06143d]">
                  30 días naturales
                </strong>{' '}
                a contar desde la fecha de pago, sin renovaciones automáticas.
              </p>
            </div>
          )}

          {/* Promotional callout (only shown while an offer is active) */}
          {isDiscounted && (
            <p className="mt-3.5 rounded-lg border border-[#ffd4ce] bg-[#fff4f2] px-3.5 py-2.5 text-center text-sm leading-snug font-bold text-[#9f2314]">
              {promoOffer.stage === 'flash_10'
                ? `¡Aprovecha la oferta de hoy y ahorra todavía más dinero si cabe! Contrata ahora por solo ${promoOffer.price} € y encuentra YA tu habitación ideal.`
                : `¡Oferta especial del 50 % durante 24 h! Contrata ahora por solo ${promoOffer.price} € y encuentra YA tu habitación ideal.`}
            </p>
          )}

          {/* Actions */}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-lg border border-[#cfd6df] bg-white px-4 text-sm font-semibold text-[#0f2342] transition-colors hover:bg-slate-50"
            >
              Ahora no
            </button>
            <button
              type="button"
              onClick={onUpgrade}
              className="h-11 flex-1 rounded-lg bg-[#ff4d36] px-5 text-sm font-bold text-white transition-colors hover:bg-[#e63e28] sm:flex-initial"
            >
              Contratar ahora por {promoOffer.price} €
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

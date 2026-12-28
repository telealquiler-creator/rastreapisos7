import { Clock, Tag } from 'lucide-react';
import { formatCountdown, type PromoOfferState } from '../lib/promoOffer';

interface PromoCountdownBarProps {
  offer: PromoOfferState;
  onUpgradeClick: () => void;
}

function formatMobileCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}H ${pad(minutes)}M ${pad(seconds)}S`;
}

export function PromoCountdownBar({
  offer,
  onUpgradeClick,
}: PromoCountdownBarProps) {
  if (offer.stage === 'regular_50') return null;

  const isFlash = offer.stage === 'flash_10';
  const countdownText = formatCountdown(offer.remainingMs, !isFlash);
  const mobileCountdownText = formatMobileCountdown(offer.remainingMs);

  return (
    <div
      role="region"
      aria-label="Oferta por tiempo limitado"
      className={`border-b ${
        isFlash
          ? 'border-[#a62617] bg-[#c83220] text-white'
          : 'border-[#162a52] bg-[#06143d] text-white'
      }`}
    >
      {/* Mobile stacked centered layout matching user mockup */}
      <div className="flex flex-col items-center gap-2 px-4 py-3 text-center sm:hidden">
        <p className="text-[13px] font-semibold tracking-wide text-white/95 uppercase">
          {isFlash
            ? `¡OFERTA DE HOY! ¡AHORRA ${offer.savings} €!`
            : '¡OFERTA ESPECIAL! ¡DESCUENTO DEL 50%!'}
        </p>

        <p className="text-sm font-extrabold tracking-wide text-white uppercase tabular-nums">
          ANTES {offer.regularPrice}€.
        </p>

        <div className="flex items-center justify-center gap-2.5 pt-0.5">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              isFlash ? 'bg-white/20 text-white' : 'bg-[#0b2a34] text-[#22c55e]'
            }`}
          >
            {isFlash ? (
              <Clock className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Tag className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <button
            type="button"
            onClick={onUpgradeClick}
            className={`h-10 shrink-0 whitespace-nowrap rounded-xl px-6 text-[15px] font-extrabold transition-colors ${
              isFlash
                ? 'bg-white text-[#c83220] hover:bg-[#fff4f2]'
                : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
            }`}
          >
            Contratar por {offer.price} €
          </button>
        </div>

        <p
          className={`pt-0.5 text-[12px] font-extrabold tracking-wider uppercase tabular-nums ${
            isFlash ? 'text-[#fde047]' : 'text-white'
          }`}
        >
          FINALIZA LA OFERTA EN: {mobileCountdownText}
        </p>
      </div>

      {/* Desktop horizontal layout */}
      <div className="mx-auto hidden max-w-6xl items-center justify-between gap-2.5 px-5 py-2.5 sm:flex">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              isFlash ? 'bg-white/20 text-white' : 'bg-[#16a34a]/20 text-[#4ade80]'
            }`}
          >
            {isFlash ? (
              <Clock className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Tag className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            {isFlash ? (
              <p className="text-[13px] leading-tight font-extrabold">
                ¡Aprovecha la oferta de hoy y ahorra todavía más dinero si cabe!{' '}
                <span className="whitespace-nowrap text-[#fde047]">
                  (50 € → 10 € · ahorras 40 €)
                </span>
              </p>
            ) : (
              <p className="text-[13px] leading-tight font-extrabold">
                Oferta especial 50 % de descuento:{' '}
                <span className="whitespace-nowrap text-[#4ade80]">
                  50 € → 25 € (ahorras 25 €)
                </span>{' '}
                <span className="font-semibold text-white/80">
                  · válida durante 24 h
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-sm font-extrabold tracking-wider tabular-nums ${
              isFlash
                ? 'bg-[#06143d]/85 text-[#fde047]'
                : 'bg-white/10 text-[#4ade80]'
            }`}
          >
            <span className="font-sans text-[10px] font-bold tracking-wide text-white/80 uppercase">
              {isFlash ? 'Termina en' : 'Quedan'}
            </span>
            <span>{countdownText}</span>
          </div>

          <button
            type="button"
            onClick={onUpgradeClick}
            className={`h-8 shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-extrabold transition-colors ${
              isFlash
                ? 'bg-white text-[#c83220] hover:bg-[#fff4f2]'
                : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
            }`}
          >
            Contratar por {offer.price} €
          </button>
        </div>
      </div>
    </div>
  );
}

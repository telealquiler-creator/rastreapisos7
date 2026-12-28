import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BadgePercent,
  Briefcase,
  Clock,
  GraduationCap,
  HeartHandshake,
  Home,
  MapPin,
  MessageCircle,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { PropertyListing } from '../types';
import { parseSpanishDateKey } from '../lib/dateFilter';
import type { PromoOfferState } from '../lib/promoOffer';
import {
  DEFAULT_PROMO_PRESSURE_LEVEL,
  getPromoPressurePreset,
} from '../lib/promoPressure';

const SEEN_KEY = 'rastreapisos_seen_promo_tips_v1';

interface MotivationCard {
  id: string;
  tag: string;
  headline: string;
  body: string;
  accent: 'green' | 'orange' | 'navy' | 'blue';
  icon:
    | 'sparkles'
    | 'phone'
    | 'clock'
    | 'grad'
    | 'briefcase'
    | 'home'
    | 'shield'
    | 'heart'
    | 'chat'
    | 'map'
    | 'percent'
    | 'users';
}

interface PremiumMotivationBannerProps {
  visible: boolean;
  listings: PropertyListing[];
  promoOffer: PromoOfferState;
  pressureLevel?: number;
  hasToast?: boolean;
  resetKey?: string;
  testTrigger?: number;
  onUpgradeClick: () => void;
}

function readSeenIds(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

function writeSeenIds(ids: string[]): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

function renderIcon(icon: MotivationCard['icon']) {
  const cls = 'h-5 w-5';
  switch (icon) {
    case 'phone':
      return <PhoneCall className={cls} />;
    case 'clock':
      return <Clock className={cls} />;
    case 'grad':
      return <GraduationCap className={cls} />;
    case 'briefcase':
      return <Briefcase className={cls} />;
    case 'home':
      return <Home className={cls} />;
    case 'shield':
      return <ShieldCheck className={cls} />;
    case 'heart':
      return <HeartHandshake className={cls} />;
    case 'chat':
      return <MessageCircle className={cls} />;
    case 'map':
      return <MapPin className={cls} />;
    case 'percent':
      return <BadgePercent className={cls} />;
    case 'users':
      return <Users className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

const ACCENT_STYLES: Record<
  MotivationCard['accent'],
  { bar: string; iconBg: string; tag: string }
> = {
  green: {
    bar: 'bg-[#16a34a]',
    iconBg: 'bg-[#ecfdf5] text-[#15803d]',
    tag: 'text-[#15803d]',
  },
  orange: {
    bar: 'bg-[#ff4d36]',
    iconBg: 'bg-[#fff4f2] text-[#c83220]',
    tag: 'text-[#c83220]',
  },
  blue: {
    bar: 'bg-[#1d4ed8]',
    iconBg: 'bg-[#eff6ff] text-[#1d4ed8]',
    tag: 'text-[#1d4ed8]',
  },
  navy: {
    bar: 'bg-[#06143d]',
    iconBg: 'bg-[#f1f5f9] text-[#06143d]',
    tag: 'text-[#06143d]',
  },
};

export function PremiumMotivationBanner({
  visible,
  listings,
  promoOffer,
  pressureLevel = DEFAULT_PROMO_PRESSURE_LEVEL,
  hasToast = false,
  resetKey = 'default',
  testTrigger = 0,
  onUpgradeClick,
}: PremiumMotivationBannerProps) {
  const pressure = useMemo(
    () => getPromoPressurePreset(pressureLevel),
    [pressureLevel]
  );
  const [dismissed, setDismissed] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [isTestMode, setIsTestMode] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [remainingPct, setRemainingPct] = useState(100);
  const hideTimerRef = useRef<number | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const progressTimerRef = useRef<number | null>(null);
  const shownCountRef = useRef(0);
  const lastTestTriggerRef = useRef(testTrigger);
  const hoveredRef = useRef(false);
  hoveredRef.current = hovered;

  useEffect(() => {
    setDismissed(false);
    shownCountRef.current = 0;
  }, [resetKey, pressureLevel]);

  const stats = useMemo(() => {
    const total = listings.length;
    const zones = new Set(
      listings
        .map((l) => l.neighborhood.trim().toLowerCase())
        .filter(Boolean)
    ).size;

    const now = new Date();
    const todayKey =
      now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    let newestKey = 0;
    for (const l of listings) {
      const k = parseSpanishDateKey(l.publishedDate) ?? 0;
      if (k > newestKey) newestKey = k;
    }
    const recentCount = listings.filter((l) => {
      const k = parseSpanishDateKey(l.publishedDate) ?? 0;
      if (!k) return false;
      const refKey = newestKey > 0 ? Math.min(todayKey, newestKey) : todayKey;
      return refKey - k <= 7;
    }).length;

    const avgPrice =
      total > 0
        ? Math.round(
            listings.reduce((sum, l) => sum + (l.price || 0), 0) / total
          )
        : 420;

    return { total, zones, recentCount, avgPrice };
  }, [listings]);

  const cards = useMemo<MotivationCard[]>(() => {
    const totalLabel = stats.total.toLocaleString('es-ES');
    const zonesLabel = stats.zones.toLocaleString('es-ES');
    const recentLabel = stats.recentCount.toLocaleString('es-ES');

    const price = promoOffer.price;
    const regularPrice = promoOffer.regularPrice;
    const savings = promoOffer.savings;
    const hasDiscount = promoOffer.hasDiscount;

    return [
      {
        id: 'savings-promo',
        tag: hasDiscount
          ? `Oferta activa · Ahorras ${savings} €`
          : 'Plan Premium · 30 días',
        headline: hasDiscount
          ? `Contacta directo hoy por solo ${price} €`
          : `Activa tu acceso directo por ${price} €`,
        body: hasDiscount
          ? `Precio habitual ${regularPrice} €. Con un pago único de ${price} € tienes 30 días naturales sin renovaciones ni comisiones de inmobiliaria.`
          : `Con un pago único de ${price} € tienes 30 días naturales sin renovaciones ni comisiones de inmobiliaria.`,
        accent: 'green',
        icon: 'percent',
      },
      {
        id: 'live-catalog',
        tag: 'Listado actualizado en directo',
        headline: `${totalLabel} anuncios activos esperando respuesta`,
        body: `Explora habitaciones en ${zonesLabel} barrios y desbloquea al instante el teléfono completo y el anuncio original de cada propietario.`,
        accent: 'navy',
        icon: 'home',
      },
      {
        id: 'recent-listings',
        tag: 'Las mejores se alquilan rápido',
        headline:
          stats.recentCount > 0
            ? `${recentLabel} anuncios recientes disponibles ahora`
            : 'Sé de las primeras personas en escribir',
        body: 'Cuando buscas habitación, llegar primero marca la diferencia. Con Premium abres WhatsApp directo al propietario en un toque.',
        accent: 'orange',
        icon: 'clock',
      },
      {
        id: 'fresh-start',
        tag: 'Para una nueva etapa',
        headline: '¿Empiezas de cero y necesitas techo rápido?',
        body: 'Ya sea tras una separación, mudanza familiar o cambio de piso, hablar directo con particulares te ahorra semanas y honorarios.',
        accent: 'orange',
        icon: 'heart',
      },
      {
        id: 'students-erasmus',
        tag: 'Estudiantes, máster y becas',
        headline: 'Encuentra tu habitación sin pagar agencia',
        body: `Con un precio medio de ${stats.avgPrice} €/mes en el listado, ahorrar la comisión de agencia te cubre meses de gastos. Premium son solo ${price} €.`,
        accent: 'blue',
        icon: 'grad',
      },
      {
        id: 'work-relocation',
        tag: 'Cambio de trabajo o traslado',
        headline: 'Organiza tus visitas antes de llegar a la ciudad',
        body: 'Escribe por WhatsApp a varios propietarios hoy mismo y agenda visitas en una sola tarde, sin intermediarios ni esperas.',
        accent: 'navy',
        icon: 'briefcase',
      },
      {
        id: 'direct-whatsapp',
        tag: 'Contacto en 1 clic',
        headline: 'De ver un anuncio a chatear por WhatsApp en segundos',
        body: 'En Freemium el teléfono aparece oculto. Con Premium ves el número completo, el enlace real y un mensaje listo para enviar.',
        accent: 'green',
        icon: 'chat',
      },
      {
        id: 'couples-room',
        tag: 'Parejas y compañeros de piso',
        headline: 'Multiplica vuestras opciones filtrando por zona',
        body: 'Guardad favoritos, marcad contactados y descartad los que no encajan para no perder tiempo llamando dos veces al mismo anuncio.',
        accent: 'orange',
        icon: 'users',
      },
      {
        id: 'no-auto-renew',
        tag: 'Sin letra pequeña',
        headline: `Pago único de ${price} €, sin renovaciones automáticas`,
        body: 'Usas el servicio completo durante 30 días naturales desde tu pago y nunca te cobraremos de más automáticamente.',
        accent: 'blue',
        icon: 'shield',
      },
      {
        id: 'full-phone',
        tag: 'Sin ocultaciones',
        headline: 'Desbloquea todos los teléfonos y fotos reales',
        body: 'Deja atrás los números con «xxx» y accede directamente a la publicación original para comprobar las fotos reales antes de llamar.',
        accent: 'green',
        icon: 'phone',
      },
      {
        id: 'local-zones',
        tag: 'Toda Valencia y alrededores',
        headline: `${zonesLabel} barrios y zonas en un solo lugar`,
        body: 'Recibe anuncios sincronizados directamente desde el listado principal para que dediques tu energía solo a los pisos disponibles.',
        accent: 'navy',
        icon: 'map',
      },
      {
        id: 'save-time',
        tag: 'Ahorra tiempo y dinero',
        headline: `${price} € frente a cientos en comisiones de agencia`,
        body: 'Activa Premium ahora mismo, contacta directo con quienes publican su propia habitación y encuentra tu próximo hogar antes.',
        accent: 'orange',
        icon: 'sparkles',
      },
    ];
  }, [stats, promoOffer.price, promoOffer.regularPrice, promoOffer.savings, promoOffer.hasDiscount]);

  const cardsRef = useRef<MotivationCard[]>(cards);
  cardsRef.current = cards;

  const activeCard = useMemo(
    () => (activeCardId ? cards.find((c) => c.id === activeCardId) ?? null : null),
    [activeCardId, cards]
  );

  const pickNextCard = () => {
    const currentCards = cardsRef.current;
    const seen = new Set(readSeenIds());
    let unseen = currentCards.filter((c) => !seen.has(c.id));
    if (unseen.length === 0) {
      seen.clear();
      unseen = [...currentCards];
    }
    const chosen = unseen[Math.floor(Math.random() * unseen.length)];
    seen.add(chosen.id);
    writeSeenIds(Array.from(seen));
    return chosen;
  };

  const clearAllTimers = () => {
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
    hideTimerRef.current = null;
    nextTimerRef.current = null;
    progressTimerRef.current = null;
  };

  // Instant one-shot test preview triggered from Admin Panel
  useEffect(() => {
    if (testTrigger <= 0 || testTrigger === lastTestTriggerRef.current) return;
    lastTestTriggerRef.current = testTrigger;
    if (cardsRef.current.length === 0) return;

    clearAllTimers();
    const card = pickNextCard();
    setDismissed(false);
    setIsTestMode(true);
    setActiveCardId(card.id);
    setRemainingPct(100);
    setOpen(true);

    const previewDisplayMs = pressure.displayMs > 0 ? pressure.displayMs : 9_000;
    let elapsed = 0;
    const tickMs = 200;
    progressTimerRef.current = window.setInterval(() => {
      if (hoveredRef.current) return;
      elapsed += tickMs;
      const pct = Math.max(0, 100 - (elapsed / previewDisplayMs) * 100);
      setRemainingPct(pct);
      if (elapsed >= previewDisplayMs) {
        clearAllTimers();
        setOpen(false);
        setIsTestMode(false);
      }
    }, tickMs);

    return () => {
      if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testTrigger]);

  useEffect(() => {
    if (isTestMode) return;

    if (!visible || dismissed || !pressure.enabled || cardsRef.current.length === 0) {
      clearAllTimers();
      setOpen(false);
      return;
    }

    if (shownCountRef.current >= pressure.maxMessages) {
      clearAllTimers();
      return;
    }

    const { displayMs, gapMs, initialDelayMs, maxMessages } = pressure;

    const showCard = () => {
      if (cardsRef.current.length === 0) return;
      if (shownCountRef.current >= maxMessages) return;

      const card = pickNextCard();
      shownCountRef.current += 1;
      setIsTestMode(false);
      setActiveCardId(card.id);
      setRemainingPct(100);
      setOpen(true);

      let elapsed = 0;
      const tickMs = 200;
      progressTimerRef.current = window.setInterval(() => {
        if (hoveredRef.current) return;
        elapsed += tickMs;
        const pct = Math.max(0, 100 - (elapsed / displayMs) * 100);
        setRemainingPct(pct);
        if (elapsed >= displayMs) {
          if (progressTimerRef.current) {
            window.clearInterval(progressTimerRef.current);
            progressTimerRef.current = null;
          }
          setOpen(false);
          if (shownCountRef.current < maxMessages) {
            nextTimerRef.current = window.setTimeout(showCard, gapMs);
          }
        }
      }, tickMs);
    };

    nextTimerRef.current = window.setTimeout(showCard, initialDelayMs);
    return clearAllTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, dismissed, resetKey, pressure, isTestMode]);

  if ((!isTestMode && (!visible || dismissed || !pressure.enabled)) || !activeCard) {
    return null;
  }

  const style = ACCENT_STYLES[activeCard.accent];

  return (
    <aside
      aria-live="polite"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`fixed right-3 left-3 z-40 transition-all duration-300 ease-out sm:right-auto sm:bottom-5 sm:left-5 sm:w-[372px] ${
        hasToast ? 'bottom-20' : 'bottom-3'
      } ${
        open
          ? 'translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-4 opacity-0'
      }`}
    >
      <div className="overflow-hidden rounded-xl border border-[#cfd8e3] bg-white shadow-[0_14px_38px_rgba(6,20,61,0.18)]">
        {/* Progress bar */}
        <div className="h-1 w-full bg-[#eef2f6]">
          <div
            className={`h-full transition-[width] duration-200 ease-linear ${style.bar}`}
            style={{ width: `${remainingPct}%` }}
          />
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.iconBg}`}
            >
              {renderIcon(activeCard.icon)}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p
                  className={`text-[11px] font-extrabold tracking-wide uppercase ${style.tag}`}
                >
                  {isTestMode ? `PRUEBA · ${activeCard.tag}` : activeCard.tag}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    clearAllTimers();
                    setOpen(false);
                    if (isTestMode) {
                      setIsTestMode(false);
                    } else {
                      setDismissed(true);
                    }
                  }}
                  aria-label="Cerrar aviso"
                  className="-mt-1 -mr-1 rounded-lg p-1 text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#06143d]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <h3 className="mt-0.5 font-display text-[15px] leading-snug font-extrabold text-[#06143d]">
                {activeCard.headline}
              </h3>

              <p className="mt-1 text-xs leading-relaxed text-[#4f6278]">
                {activeCard.body}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-1.5 tabular-nums">
                  {promoOffer.hasDiscount && (
                    <span className="text-xs font-semibold text-[#64748b] line-through">
                      {promoOffer.regularPrice} €
                    </span>
                  )}
                  <span
                    className={`font-display text-lg font-extrabold ${
                      promoOffer.hasDiscount ? 'text-[#16a34a]' : 'text-[#06143d]'
                    }`}
                  >
                    {promoOffer.price} €
                  </span>
                  <span className="text-[11px] font-bold text-[#0f2342]">
                    pago único
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onUpgradeClick();
                  }}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#ff4d36] px-3 text-xs font-bold text-white transition-colors hover:bg-[#e63e28]"
                >
                  <span>Pasar a Premium</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

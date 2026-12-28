import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { LEGAL_DOCUMENTS, LegalDocumentId } from '../lib/legal';

const COOKIE_PREFS_STORAGE_KEY = 'rastreapisos_cookie_preferences';

interface CookiePreferences {
  necessary: true;
  analytics: boolean;
  performance: boolean;
  ads: boolean;
  uncategorized: boolean;
}

const DEFAULT_COOKIE_PREFS: CookiePreferences = {
  necessary: true,
  analytics: false,
  performance: false,
  ads: false,
  uncategorized: false,
};

function loadCookiePreferences(): CookiePreferences {
  try {
    const raw = localStorage.getItem(COOKIE_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_COOKIE_PREFS;
    const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
    return {
      necessary: true,
      analytics: Boolean(parsed.analytics),
      performance: Boolean(parsed.performance),
      ads: Boolean(parsed.ads),
      uncategorized: Boolean(parsed.uncategorized),
    };
  } catch {
    return DEFAULT_COOKIE_PREFS;
  }
}

function saveCookiePreferences(prefs: CookiePreferences): void {
  try {
    localStorage.setItem(COOKIE_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors gracefully
  }
}

interface LegalDialogProps {
  documentId: LegalDocumentId | null;
  onClose: () => void;
}

export function LegalDialog({ documentId, onClose }: LegalDialogProps) {
  const [cookiePrefs, setCookiePrefs] = useState<CookiePreferences>(() =>
    loadCookiePreferences()
  );
  const [prefsSaved, setPrefsSaved] = useState(false);

  useEffect(() => {
    if (documentId === 'cookies') {
      setCookiePrefs(loadCookiePreferences());
      setPrefsSaved(false);
    }
  }, [documentId]);

  if (!documentId) return null;
  const doc = LEGAL_DOCUMENTS[documentId];
  const isCookies = documentId === 'cookies';

  const applyCookiePrefs = (next: CookiePreferences) => {
    setCookiePrefs(next);
    saveCookiePreferences(next);
    setPrefsSaved(true);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#06143d]/50 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-dialog-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-lg flex-col rounded-xl border border-[#dce3ec] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#e6ecf2] px-6 py-4">
          <div>
            <h3
              id="legal-dialog-title"
              className="font-display text-lg font-extrabold text-[#06143d]"
            >
              {doc.title}
            </h3>
            {doc.updatedAt && (
              <p className="mt-0.5 text-[11px] font-medium text-[#64748b]">
                {doc.updatedAt}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0f2342]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-6 py-4 text-sm leading-relaxed text-[#4f6278]">
          {doc.sections.map((section, idx) => (
            <div key={idx} className="space-y-2">
              {section.heading && (
                <h4 className="font-display text-sm font-bold text-[#0f2342]">
                  {section.heading}
                </h4>
              )}
              {section.body.map((paragraph, pIdx) => (
                <p key={pIdx}>{paragraph}</p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-[13px]">
                  {section.bullets.map((item, bIdx) => (
                    <li key={bIdx}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          {isCookies && (
            <div className="space-y-2.5 rounded-lg border border-[#dce3ec] bg-[#f8fafc] p-4">
              <p className="font-display text-xs font-extrabold tracking-wide text-[#0f2342] uppercase">
                Personalizar preferencias de consentimiento
              </p>

              <div className="flex items-center justify-between border-b border-[#e6ecf2] pb-2 text-xs">
                <span className="font-bold text-[#0f2342]">Necesarias</span>
                <span className="font-semibold text-[#0b7a4b]">
                  Siempre activas
                </span>
              </div>

              {(
                [
                  ['analytics', 'Funcionales / Analíticas (_ga)'],
                  ['performance', 'Rendimiento'],
                  ['ads', 'Anuncio (YSC)'],
                  ['uncategorized', 'Otras no categorizadas (alerta, m)'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between gap-3 text-xs text-[#0f2342]"
                >
                  <span className="font-semibold">{label}</span>
                  <input
                    type="checkbox"
                    checked={cookiePrefs[key]}
                    onChange={(e) => {
                      setPrefsSaved(false);
                      setCookiePrefs((prev) => ({
                        ...prev,
                        [key]: e.target.checked,
                      }));
                    }}
                    className="h-4 w-4 shrink-0 rounded border-[#9aa9bc] accent-[#06143d]"
                  />
                </label>
              ))}

              {prefsSaved && (
                <p className="text-[11px] font-semibold text-[#0b7a4b]">
                  Preferencias de cookies guardadas.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#e6ecf2] px-6 py-3.5">
          {isCookies ? (
            <>
              <button
                type="button"
                onClick={() =>
                  applyCookiePrefs({
                    necessary: true,
                    analytics: false,
                    performance: false,
                    ads: false,
                    uncategorized: false,
                  })
                }
                className="h-9 rounded-lg border border-[#cfd6df] bg-white px-3 text-xs font-bold text-[#0f2342] hover:bg-slate-50"
              >
                Rechazar todo
              </button>
              <button
                type="button"
                onClick={() => applyCookiePrefs(cookiePrefs)}
                className="h-9 rounded-lg border border-[#06143d] bg-white px-3 text-xs font-bold text-[#06143d] hover:bg-slate-50"
              >
                Guardar preferencias
              </button>
              <button
                type="button"
                onClick={() =>
                  applyCookiePrefs({
                    necessary: true,
                    analytics: true,
                    performance: true,
                    ads: true,
                    uncategorized: true,
                  })
                }
                className="h-9 rounded-lg bg-[#06143d] px-3 text-xs font-bold text-white hover:bg-[#0f2342]"
              >
                Aceptar todo
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg bg-[#06143d] px-4 text-xs font-bold text-white hover:bg-[#0f2342]"
            >
              Entendido
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface LegalConsentLabelProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  onOpenDocument: (id: LegalDocumentId) => void;
  prefix?: string;
}

export function LegalConsentCheckbox({
  checked,
  onChange,
  onOpenDocument,
  prefix = 'Acepto las',
}: LegalConsentLabelProps) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[#4f6278]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#9aa9bc] accent-[#06143d]"
      />
      <span>
        {prefix}{' '}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            onOpenDocument('condiciones');
          }}
          className="font-semibold text-[#1c7ed6] underline underline-offset-2 hover:text-[#0f2342]"
        >
          condiciones legales (aviso legal)
        </button>
        , la{' '}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            onOpenDocument('privacidad');
          }}
          className="font-semibold text-[#1c7ed6] underline underline-offset-2 hover:text-[#0f2342]"
        >
          política de privacidad
        </button>
        , la{' '}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            onOpenDocument('cookies');
          }}
          className="font-semibold text-[#1c7ed6] underline underline-offset-2 hover:text-[#0f2342]"
        >
          política de cookies
        </button>{' '}
        y la{' '}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            onOpenDocument('devoluciones');
          }}
          className="font-semibold text-[#1c7ed6] underline underline-offset-2 hover:text-[#0f2342]"
        >
          política de devoluciones
        </button>
        .
      </span>
    </label>
  );
}

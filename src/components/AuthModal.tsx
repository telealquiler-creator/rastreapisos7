import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, Loader2, X } from 'lucide-react';
import { GoogleIcon } from './GoogleIcon';
import { LegalDocumentId } from '../lib/legal';
import { LegalDialog } from './LegalDialog';

export type AuthModalMode = 'login' | 'register';

interface AuthModalProps {
  open: boolean;
  mode: AuthModalMode;
  onModeChange: (mode: AuthModalMode) => void;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onCancelGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (
    displayName: string,
    email: string,
    phone: string,
    password: string
  ) => Promise<void>;
  isBusy: boolean;
  errorMessage: string | null;
  onClearError: () => void;
}

export function AuthModal({
  open,
  mode,
  onModeChange,
  onClose,
  onGoogleSignIn,
  onCancelGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  isBusy,
  errorMessage,
  onClearError,
}: AuthModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedGoogleTerms, setAcceptedGoogleTerms] = useState(false);
  const [acceptedRegisterTerms, setAcceptedRegisterTerms] = useState(false);
  const [termsHighlight, setTermsHighlight] = useState(false);
  const [createHighlight, setCreateHighlight] = useState(false);
  const [localValidation, setLocalValidation] = useState<string | null>(null);
  const [openingGoogle, setOpeningGoogle] = useState(false);
  const [legalDialog, setLegalDialog] = useState<LegalDocumentId | null>(null);

  const errorRef = useRef<HTMLDivElement>(null);
  const termsRef = useRef<HTMLLabelElement>(null);
  const modalCardRef = useRef<HTMLDivElement>(null);
  const createSectionRef = useRef<HTMLDivElement>(null);
  const createButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setLocalValidation(null);
    setTermsHighlight(false);
    setCreateHighlight(false);
    setOpeningGoogle(false);
  }, [mode, open]);

  useEffect(() => {
    if (!createHighlight) return;
    const t = window.setTimeout(() => setCreateHighlight(false), 1800);
    return () => window.clearTimeout(t);
  }, [createHighlight]);

  const shownError = localValidation || errorMessage;

  useEffect(() => {
    if (shownError && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [shownError]);

  if (!open) return null;

  const handleAnchorToCreate = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const container = modalCardRef.current;
    const target = createSectionRef.current;
    if (container && target) {
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const nextTop =
        container.scrollTop + (targetRect.top - containerRect.top) - 16;
      container.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
    } else {
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setCreateHighlight(true);
    window.setTimeout(() => createButtonRef.current?.focus({ preventScroll: true }), 260);
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalValidation(null);
    setTermsHighlight(false);
    await onEmailSignIn(email, password);
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalValidation(null);
    if (!acceptedRegisterTerms) {
      setTermsHighlight(true);
      setLocalValidation(
        'Primero marca la casilla "Acepto la privacidad y las condiciones" para crear tu cuenta.'
      );
      termsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setTermsHighlight(false);
    await onEmailSignUp(name, email, phone, password);
  };

  const handleGoogleClick = async (requireRegisterTerms: boolean) => {
    setLocalValidation(null);
    onClearError();
    const accepted = requireRegisterTerms
      ? acceptedRegisterTerms
      : acceptedGoogleTerms;

    if (!accepted) {
      setTermsHighlight(true);
      setLocalValidation(
        'Primero marca la casilla de privacidad y condiciones para abrir la ventana de Google.'
      );
      termsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setTermsHighlight(false);
    setOpeningGoogle(true);
    try {
      await onGoogleSignIn();
    } finally {
      setOpeningGoogle(false);
    }
  };

  const isGoogleBusy = isBusy && openingGoogle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06143d]/45 p-3 backdrop-blur-[1px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
      onClick={onClose}
    >
      <div
        ref={modalCardRef}
        className="relative max-h-[94vh] w-full max-w-[560px] overflow-y-auto scroll-smooth rounded-2xl border border-[#dce3ec] bg-white p-5 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top row: Official Logo + Close button */}
        <div className="mb-3 flex items-center justify-between gap-4">
          <img
            src="/assets/aistudio/image_99db041c.png"
            alt="RastreaPisos"
            className="h-8 w-auto object-contain sm:h-9"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#0f2342] transition-colors hover:bg-[#f4f6f9]"
          >
            <X className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>

        {mode === 'login' ? (
          <div className="space-y-4">
            {/* Heading + quick anchor jump to "Crear cuenta" */}
            <div>
              <h2
                id="auth-modal-heading"
                className="font-display text-xl font-extrabold tracking-tight text-[#06143d] sm:text-2xl"
              >
                Entra en RASTREA PISOS
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748b] sm:text-sm">
                <span>Correo y contraseña. Sin registro por WhatsApp.</span>
                <span aria-hidden="true" className="hidden sm:inline">
                  ·
                </span>
                <a
                  href="#crear-cuenta"
                  onClick={handleAnchorToCreate}
                  className="inline-flex items-center gap-1 font-bold text-[#ff4d36] underline-offset-2 hover:underline"
                >
                  <span>¿Primera vez? Ir a crear cuenta</span>
                  <ArrowDown className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Login form */}
            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="rp-login-email"
                    className="mb-1 block text-xs font-semibold text-[#0f2342]"
                  >
                    Tu correo preferido
                  </label>
                  <input
                    id="rp-login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    className="h-10 w-full rounded-lg border border-[#d6dee8] bg-white px-3 text-sm text-[#0f2342] placeholder:text-[#9aa7b6] focus:border-[#06143d] focus:outline-none focus:ring-2 focus:ring-[#06143d]/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rp-login-password"
                    className="mb-1 block text-xs font-semibold text-[#0f2342]"
                  >
                    Contraseña
                  </label>
                  <input
                    id="rp-login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tu contraseña"
                    className="h-10 w-full rounded-lg border border-[#d6dee8] bg-white px-3 text-sm text-[#0f2342] placeholder:text-[#9aa7b6] focus:border-[#06143d] focus:outline-none focus:ring-2 focus:ring-[#06143d]/10"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="h-10 rounded-lg bg-[#ff4d36] px-6 text-sm font-bold text-white transition-colors hover:bg-[#e63e28] disabled:opacity-60"
                >
                  {isBusy && !openingGoogle ? 'Entrando...' : 'Iniciar sesión'}
                </button>
              </div>
            </form>

            {/* Google quick sign-in */}
            <div className="space-y-2 border-t border-[#e6ecf2] pt-3">
              <label
                ref={termsRef}
                className={`-ml-1.5 flex cursor-pointer items-start gap-2 rounded-lg p-1.5 text-xs text-[#0f2342] transition-colors sm:text-[13px] ${
                  termsHighlight
                    ? 'bg-red-50 ring-2 ring-[#ff4d36]'
                    : 'hover:bg-[#f8fafc]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={acceptedGoogleTerms}
                  onChange={(e) => {
                    setAcceptedGoogleTerms(e.target.checked);
                    if (e.target.checked) {
                      setTermsHighlight(false);
                      setLocalValidation(null);
                    }
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#b8c4d4] accent-[#ff4d36]"
                />
                <span>
                  Acepto las{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setLegalDialog('condiciones');
                    }}
                    className="font-semibold text-[#ff4d36] hover:underline"
                  >
                    condiciones legales
                  </button>
                  , la{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setLegalDialog('privacidad');
                    }}
                    className="font-semibold text-[#ff4d36] hover:underline"
                  >
                    política de privacidad
                  </button>
                  , la{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setLegalDialog('cookies');
                    }}
                    className="font-semibold text-[#ff4d36] hover:underline"
                  >
                    política de cookies
                  </button>{' '}
                  y la{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setLegalDialog('devoluciones');
                    }}
                    className="font-semibold text-[#ff4d36] hover:underline"
                  >
                    política de devoluciones
                  </button>{' '}
                  para acceder con Google.
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleGoogleClick(false)}
                  disabled={isBusy}
                  className="inline-flex h-10 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg border border-[#cfd6df] bg-white px-4 text-sm font-semibold text-[#0f2342] shadow-xs transition-colors hover:bg-[#f8fafc] disabled:opacity-60"
                >
                  {isGoogleBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#0f2342]" />
                  ) : (
                    <GoogleIcon />
                  )}
                  <span>
                    {isGoogleBusy
                      ? 'Abriendo Google...'
                      : 'Continuar con Google'}
                  </span>
                </button>
                <span className="text-xs text-[#64748b]">
                  Podrás conectar Google Drive en Mi cuenta.
                </span>
              </div>

              {isGoogleBusy && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
                  <p>
                    Completa el acceso en la ventana de Google. Si aparece{' '}
                    <strong>Error 403: access_denied</strong>, la app sigue en
                    modo Pruebas en Google Cloud: añade tu correo como usuario
                    de prueba o publica la app, o entra ahora con correo y
                    contraseña.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setOpeningGoogle(false);
                      onCancelGoogleSignIn();
                    }}
                    className="mt-1.5 font-bold text-[#b45309] underline underline-offset-2 hover:text-[#78350f]"
                  >
                    Cancelar espera y reintentar
                  </button>
                </div>
              )}
            </div>

            {shownError && (
              <div
                ref={errorRef}
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-red-700"
              >
                {shownError}
              </div>
            )}

            {/* Anchored "#crear-cuenta" block always visible and crystal clear */}
            <div
              id="crear-cuenta"
              ref={createSectionRef}
              className={`scroll-mt-4 rounded-xl border p-4 transition-all duration-200 ${
                createHighlight
                  ? 'border-[#ff4d36] bg-[#fff4f2] ring-2 ring-[#ff4d36]/40'
                  : 'border-[#dce3ec] bg-[#f8fafc]'
              }`}
            >
              <p className="font-display text-xl font-extrabold tracking-tight text-[#06143d] sm:text-2xl">
                ¿No tienes cuenta? ¡Créala y entra!
              </p>
              <p className="mt-1 text-xs text-[#5c6f84]">
                Crea tu usuario en menos de un minuto para guardar tus listas
                privadas sin afectar al resto.
              </p>
              <button
                ref={createButtonRef}
                type="button"
                onClick={() => {
                  onClearError();
                  onModeChange('register');
                }}
                className="mt-3 h-10 rounded-lg border-2 border-[#06143d] bg-white px-5 text-sm font-bold text-[#06143d] transition-colors hover:bg-[#06143d] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff4d36]"
              >
                Crear una cuenta
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => {
                  onClearError();
                  onModeChange('login');
                }}
                className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#5c6f84] hover:text-[#06143d]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>¿Ya tienes cuenta? Volver a entrar</span>
              </button>
              <h2
                id="auth-modal-heading"
                className="font-display text-xl font-extrabold tracking-tight text-[#06143d] sm:text-2xl"
              >
                Crea tu cuenta
              </h2>
              <p className="mt-1 text-xs text-[#64748b] sm:text-sm">
                Correo y contraseña. Sin registro por WhatsApp.
              </p>
            </div>

            <form onSubmit={handleRegisterSubmit} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="rp-reg-name"
                    className="mb-1 block text-xs font-semibold text-[#0f2342]"
                  >
                    Nombre
                  </label>
                  <input
                    id="rp-reg-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Tu nombre"
                    className="h-10 w-full rounded-lg border border-[#d6dee8] bg-white px-3 text-sm text-[#0f2342] placeholder:text-[#9aa7b6] focus:border-[#06143d] focus:outline-none focus:ring-2 focus:ring-[#06143d]/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rp-reg-phone"
                    className="mb-1 block text-xs font-semibold text-[#0f2342]"
                  >
                    Teléfono
                  </label>
                  <input
                    id="rp-reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="600 000 000"
                    className="h-10 w-full rounded-lg border border-[#d6dee8] bg-white px-3 text-sm text-[#0f2342] placeholder:text-[#9aa7b6] focus:border-[#06143d] focus:outline-none focus:ring-2 focus:ring-[#06143d]/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rp-reg-email"
                    className="mb-1 block text-xs font-semibold text-[#0f2342]"
                  >
                    Tu correo preferido
                  </label>
                  <input
                    id="rp-reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    className="h-10 w-full rounded-lg border border-[#d6dee8] bg-white px-3 text-sm text-[#0f2342] placeholder:text-[#9aa7b6] focus:border-[#06143d] focus:outline-none focus:ring-2 focus:ring-[#06143d]/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rp-reg-password"
                    className="mb-1 block text-xs font-semibold text-[#0f2342]"
                  >
                    Contraseña
                  </label>
                  <input
                    id="rp-reg-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="h-10 w-full rounded-lg border border-[#d6dee8] bg-white px-3 text-sm text-[#0f2342] placeholder:text-[#9aa7b6] focus:border-[#06143d] focus:outline-none focus:ring-2 focus:ring-[#06143d]/10"
                  />
                </div>
              </div>

              <label
                ref={termsRef}
                className={`-ml-1.5 flex cursor-pointer items-start gap-2 rounded-lg p-1.5 text-xs text-[#0f2342] transition-colors sm:text-[13px] ${
                  termsHighlight
                    ? 'bg-red-50 ring-2 ring-[#ff4d36]'
                    : 'hover:bg-[#f8fafc]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={acceptedRegisterTerms}
                  onChange={(e) => {
                    setAcceptedRegisterTerms(e.target.checked);
                    if (e.target.checked) {
                      setTermsHighlight(false);
                      setLocalValidation(null);
                    }
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#b8c4d4] accent-[#ff4d36]"
                />
                <span>
                  Acepto las{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setLegalDialog('condiciones');
                    }}
                    className="font-semibold text-[#ff4d36] hover:underline"
                  >
                    condiciones legales
                  </button>
                  , la{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setLegalDialog('privacidad');
                    }}
                    className="font-semibold text-[#ff4d36] hover:underline"
                  >
                    política de privacidad
                  </button>
                  , la{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setLegalDialog('cookies');
                    }}
                    className="font-semibold text-[#ff4d36] hover:underline"
                  >
                    política de cookies
                  </button>{' '}
                  y la{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setLegalDialog('devoluciones');
                    }}
                    className="font-semibold text-[#ff4d36] hover:underline"
                  >
                    política de devoluciones
                  </button>
                  .
                </span>
              </label>

              <div className="space-y-3 pt-1">
                <div>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="h-10 rounded-lg bg-[#ff4d36] px-6 text-sm font-bold text-white transition-colors hover:bg-[#e63e28] disabled:opacity-60"
                  >
                    {isBusy && !openingGoogle
                      ? 'Creando...'
                      : 'Crear cuenta y probar'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-[#e6ecf2] pt-3">
                  <button
                    type="button"
                    onClick={() => void handleGoogleClick(true)}
                    disabled={isBusy}
                    className="inline-flex h-10 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg border border-[#cfd6df] bg-white px-4 text-sm font-semibold text-[#0f2342] shadow-xs transition-colors hover:bg-[#f8fafc] disabled:opacity-60"
                  >
                    {isGoogleBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#0f2342]" />
                    ) : (
                      <GoogleIcon />
                    )}
                    <span>
                      {isGoogleBusy
                        ? 'Abriendo Google...'
                        : 'Crear cuenta con Google'}
                    </span>
                  </button>
                  <span className="text-xs text-[#64748b]">
                    Podrás conectar Google Drive en Mi cuenta.
                  </span>
                </div>

                {isGoogleBusy && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
                    <p>
                      Completa el acceso en la ventana de Google. Si aparece{' '}
                      <strong>Error 403: access_denied</strong>, la app sigue en
                      modo Pruebas en Google Cloud: añade tu correo como usuario
                      de prueba o publica la app, o regístrate ahora con correo
                      y contraseña arriba.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setOpeningGoogle(false);
                        onCancelGoogleSignIn();
                      }}
                      className="mt-1.5 font-bold text-[#b45309] underline underline-offset-2 hover:text-[#78350f]"
                    >
                      Cancelar espera y reintentar
                    </button>
                  </div>
                )}
              </div>

              {shownError && (
                <div
                  ref={errorRef}
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-red-700"
                >
                  {shownError}
                </div>
              )}
            </form>
          </div>
        )}

        <LegalDialog
          documentId={legalDialog}
          onClose={() => setLegalDialog(null)}
        />
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import { AppView } from '../types';
import { formatPremiumDaysLabel } from '../lib/billing';

interface HeaderProps {
  isAuthenticated: boolean;
  isAdmin: boolean;
  currentView: AppView;
  favoritesCount: number;
  counts: {
    contacted: number;
    noAnswer?: number;
    discarded: number;
    unavailable: number;
    rejected?: number;
    rented: number;
    pendingInvoices?: number;
  };
  onNavigate: (view: AppView) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onLogout: () => void;
  userEmail: string | null;
  lastNewItemsAt?: string | null;
  premiumDaysRemaining?: number | null;
  canToggleClientPreview?: boolean;
  isClientPreview?: boolean;
  onToggleClientPreview?: () => void;
  canToggleFreemiumPreview?: boolean;
  isFreemiumPreview?: boolean;
  onToggleFreemiumPreview?: () => void;
  userInfo?: {
    displayName: string;
    email: string;
    roleLabel: string;
    planLabel: string;
    isPremium: boolean;
  } | null;
}

const VIEW_TITLES: Record<AppView, string> = {
  buscar: '¡¡¡Aquí solo verás particulares!!!',
  perfil: 'Perfil y copias de seguridad en Google Drive',
  facturas: 'Facturas',
  favoritos: 'Mis favoritos',
  contactados: 'Anuncios contactados',
  'no-contesta': 'Anuncios sin respuesta (No contesta)',
  descartados: 'Anuncios descartados',
  'no-disponibles': 'Anuncios no disponibles',
  'me-rechaza': 'Anuncios donde me rechazan',
  alquilados: 'Anuncios alquilados',
  contactar: 'Contactar con RastreaPisos',
};

export function Header({
  isAuthenticated,
  isAdmin,
  currentView,
  favoritesCount,
  counts,
  onNavigate,
  onOpenAuth,
  onLogout,
  lastNewItemsAt,
  premiumDaysRemaining = null,
  canToggleClientPreview = false,
  isClientPreview = false,
  onToggleClientPreview,
  canToggleFreemiumPreview = false,
  isFreemiumPreview = false,
  onToggleFreemiumPreview,
  userInfo,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelect = (view: AppView) => {
    if (!isAuthenticated && view !== 'buscar') {
      setMenuOpen(false);
      onOpenAuth('login');
      return;
    }
    onNavigate(view);
    setMenuOpen(false);
  };

  const menuItems: { label: string; view: AppView; count?: number }[] = [
    { label: 'Perfil', view: 'perfil' },
    {
      label: 'Facturas',
      view: 'facturas',
      count: counts.pendingInvoices,
    },
    { label: 'Favoritos', view: 'favoritos', count: favoritesCount },
    { label: 'Contactados', view: 'contactados', count: counts.contacted },
    { label: 'No contesta', view: 'no-contesta', count: counts.noAnswer ?? 0 },
    { label: 'Descartados', view: 'descartados', count: counts.discarded },
    {
      label: 'No disponibles',
      view: 'no-disponibles',
      count: counts.unavailable,
    },
    { label: 'Me rechaza', view: 'me-rechaza', count: counts.rejected ?? 0 },
    { label: 'Alquilados', view: 'alquilados', count: counts.rented },
    { label: 'Contactar', view: 'contactar' },
  ];

  return (
    <div className="sticky top-0 z-30">
      <header className="border-b border-[#e2e8f0] bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-3 sm:px-5 lg:gap-6">
          {/* Left group: Brand logo + Buscar */}
          <div className="flex shrink-0 items-center gap-5">
            <button
              type="button"
              onClick={() => handleSelect('buscar')}
              aria-label="Ir al inicio de RastreaPisos"
              className="flex shrink-0 items-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f2342]"
            >
              <img
                src="/assets/aistudio/image_99db041c.png"
                alt="RastreaPisos"
                className="h-8 w-auto object-contain sm:h-9"
              />
            </button>

            <nav
              aria-label="Navegación principal"
              className="hidden items-center md:flex"
            >
              <button
                type="button"
                onClick={() => handleSelect('buscar')}
                className={`whitespace-nowrap text-sm font-semibold transition-colors ${
                  currentView === 'buscar'
                    ? 'text-[#ff4d36]'
                    : 'text-[#4f6278] hover:text-[#0f2342]'
                }`}
              >
                Buscar
              </button>
            </nav>
          </div>

          {/* Center: Last update timestamp + Premium days countdown */}
          <div className="hidden min-w-0 items-center justify-center gap-3 md:flex lg:gap-4">
            {lastNewItemsAt && (
              <p className="truncate rounded bg-[#f4f6f9] px-2.5 py-1 text-center text-xs font-medium text-[#0b7a4b] tabular-nums">
                ÚLTIMA ACTUALIZACIÓN:{' '}
                {new Date(lastNewItemsAt).toLocaleDateString('es-ES')}
              </p>
            )}
            {typeof premiumDaysRemaining === 'number' && (
              <p className="shrink-0 whitespace-nowrap text-xs font-extrabold tracking-tight text-[#e87a1a] uppercase tabular-nums">
                {formatPremiumDaysLabel(premiumDaysRemaining)}
              </p>
            )}
          </div>

          {/* Right zone */}
          <div className="flex shrink-0 items-center gap-4 sm:gap-7">

            {isAuthenticated ? (
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-md px-1 py-1 text-sm font-bold text-[#06143d] transition-colors hover:text-[#ff4d36] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f2342]"
                  >
                    <span>Mi cuenta</span>
                    <span
                      aria-hidden="true"
                      className={`inline-block text-[10px] text-[#ff4d36] transition-transform duration-150 ${
                        menuOpen ? 'rotate-180' : ''
                      }`}
                    >
                      ▼
                    </span>
                  </button>

                  {menuOpen && (
                    <div
                      role="menu"
                      aria-label="Opciones de Mi cuenta"
                      className="absolute right-0 mt-2.5 w-64 overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white py-2 shadow-xl"
                    >
                      {userInfo && (
                        <div className="mb-1 border-b border-[#eef2f6] bg-[#f8fafc] px-5 py-3 text-xs text-[#4f6278]">
                          <p className="truncate text-[#06143d]">
                            <span className="font-bold">USUARIO:</span>{' '}
                            {userInfo.displayName}
                          </p>
                          <p className="mt-0.5 truncate">
                            <span className="font-bold text-[#06143d]">
                              MAIL:
                            </span>{' '}
                            {userInfo.email}
                          </p>
                          <p className="mt-0.5">
                            <span className="font-bold text-[#06143d]">
                              ROL:
                            </span>{' '}
                            {userInfo.roleLabel}
                          </p>
                          <p className="mt-0.5">
                            <span className="font-bold text-[#06143d]">
                              ESTADO:
                            </span>{' '}
                            <span
                              className={
                                userInfo.isPremium
                                  ? 'font-bold text-[#0f7a3d]'
                                  : 'font-bold text-[#0f2342]'
                              }
                            >
                              {userInfo.planLabel}
                            </span>
                          </p>
                        </div>
                      )}
                      {menuItems.map((item) => (
                        <button
                          key={item.view}
                          role="menuitem"
                          type="button"
                          onClick={() => handleSelect(item.view)}
                          className={`flex w-full items-center justify-between px-6 py-3 text-left text-[15px] font-bold transition-colors ${
                            currentView === item.view
                              ? 'bg-[#fff3f1] text-[#ff4d36]'
                              : 'text-[#06143d] hover:bg-[#f4f6f9]'
                          }`}
                        >
                          <span>{item.label}</span>
                          {typeof item.count === 'number' && item.count > 0 && (
                            <span className="font-mono text-xs font-medium text-[#64748b] tabular-nums">
                              {item.count}
                            </span>
                          )}
                        </button>
                      ))}

                      <div className="my-1 border-t border-[#eef2f6]" />

                      {canToggleClientPreview && onToggleClientPreview && (
                        <button
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onToggleClientPreview();
                          }}
                          className="flex w-full items-center justify-between px-6 py-3 text-left text-[15px] font-bold text-[#0073b7] transition-colors hover:bg-[#f0f7fc]"
                        >
                          <span>
                            {isClientPreview
                              ? 'Volver a modo Admin'
                              : 'Ver como Cliente'}
                          </span>
                        </button>
                      )}

                      {canToggleFreemiumPreview && onToggleFreemiumPreview && (
                        <button
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onToggleFreemiumPreview();
                          }}
                          className="flex w-full items-center justify-between px-6 py-3 text-left text-[15px] font-bold text-[#b45309] transition-colors hover:bg-[#fffbeb]"
                        >
                          <span>
                            {isFreemiumPreview
                              ? 'Volver a mi plan Premium'
                              : 'Probar como Freemium'}
                          </span>
                        </button>
                      )}

                      <button
                        role="menuitem"
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onLogout();
                        }}
                        className="flex w-full items-center justify-between px-6 py-3 text-left text-[15px] font-bold text-[#64748b] transition-colors hover:bg-[#f4f6f9] hover:text-[#06143d]"
                      >
                        <span>Cerrar sesión</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Cerrar sesión y salir"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6dee8] bg-white px-3 text-xs font-bold text-[#0f2342] transition-colors hover:border-[#ff4d36] hover:text-[#ff4d36]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Salir</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="whitespace-nowrap text-sm font-bold text-[#06143d] hover:text-[#ff4d36]"
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="hidden h-9 items-center rounded-lg bg-[#ff4d36] px-4 text-xs font-bold text-white transition-colors hover:bg-[#e63e28] whitespace-nowrap sm:inline-flex"
                >
                  Crear cuenta
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Clean navy title band — user details remain inside Mi cuenta dropdown */}
      <div className="bg-[#06143d] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-center px-3 py-1.5 text-center sm:px-5">
          <p className="text-xs font-semibold sm:text-[13px]">
            {currentView === 'perfil' && !isAdmin
              ? 'Perfil de usuario'
              : VIEW_TITLES[currentView]}
          </p>
        </div>
      </div>
    </div>
  );
}

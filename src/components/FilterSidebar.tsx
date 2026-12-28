import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { FilterState, OwnerRepeatFilter } from '../types';
import { PRICE_OPTIONS } from '../data/listings';
import {
  isoDateToSpanish,
  nextDateRange,
  spanishDateToIso,
} from '../lib/dateFilter';
import {
  OPERATION_TYPE_FILTER_OPTIONS,
  PROPERTY_TYPE_FILTER_OPTIONS,
} from '../lib/listingFilters';

export interface FilterFacetCounts {
  total: number;
  operations: Record<string, number>;
  propertyTypes: Record<string, number>;
  provinces: Record<string, number>;
  cities: Record<string, number>;
  neighborhoods: Record<string, number>;
  dates: Record<string, number>;
  contacted: number;
  noAnswer?: number;
  discarded: number;
  unavailable: number;
  rejected?: number;
  favorites: number;
  ownerAll: number;
  ownerUnique: number;
  ownerRepeated: number;
}

interface FilterSidebarProps {
  draftFilters: FilterState;
  onChange: (next: FilterState) => void;
  selectedOperations: string[];
  onChangeOperations: (next: string[]) => void;
  selectedPropertyTypes: string[];
  onChangePropertyTypes: (next: string[]) => void;
  onApply: () => void;
  onHide: () => void;
  onReset: () => void;
  provinces: string[];
  cities: string[];
  neighborhoods: string[];
  availableDates: string[];
  favoritesCount: number;
  repeatedOwnersCount?: number;
  facetCounts?: FilterFacetCounts;
  draftHideNoAnswer?: boolean;
  onDraftHideNoAnswerChange?: (next: boolean) => void;
  draftHideRejected?: boolean;
  onDraftHideRejectedChange?: (next: boolean) => void;
  isMobileDrawer?: boolean;
}

interface SectionToggleProps {
  label: string;
  open: boolean;
  onToggle: () => void;
  boxed?: boolean;
  children?: React.ReactNode;
}

function AccordionRow({
  label,
  open,
  onToggle,
  boxed = true,
  children,
}: SectionToggleProps) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={`flex w-full items-center gap-2 text-left text-sm font-bold text-[#0f2342] transition-colors ${
          boxed
            ? 'h-11 rounded-lg border border-[#d6dee8] bg-white px-3.5 hover:border-[#b5c2d1]'
            : 'py-1.5 hover:text-[#ff4d36]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block text-[10px] text-[#0f2342] transition-transform duration-150 ${
            open ? 'rotate-90' : ''
          }`}
        >
          ▶
        </span>
        <span className="truncate">{label}</span>
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}

interface MultiSelectFilterProps {
  label: string;
  options: string[];
  selected: string[];
  optionCounts?: Record<string, number>;
  onChange: (next: string[]) => void;
}

function MultiSelectFilter({
  label,
  options,
  selected,
  optionCounts,
  onChange,
}: MultiSelectFilterProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, search]);

  const toggleItem = (item: string) => {
    if (selected.includes(item)) {
      onChange(selected.filter((x) => x !== item));
    } else {
      onChange([...selected, item]);
    }
  };

  const handleSelectAll = () => {
    const merged = Array.from(new Set([...selected, ...filteredOptions]));
    onChange(merged);
  };

  const handleClearAll = () => {
    onChange([]);
  };

  const triggerText =
    selected.length === 0
      ? label
      : selected.length === 1
      ? selected[0]
      : `${label} (${selected.length})`;

  const selectedCountTotal = useMemo(() => {
    if (!optionCounts || selected.length === 0) return null;
    return selected.reduce((sum, item) => sum + (optionCounts[item] ?? 0), 0);
  }, [optionCounts, selected]);

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-[#0f2342]">
        {label}
      </span>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-[#d6dee8] bg-white px-3.5 text-left text-sm font-medium text-[#0f2342] transition-colors hover:border-[#b5c2d1]"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={`inline-block shrink-0 text-[10px] text-[#06143d] transition-transform duration-150 ${
              open ? 'rotate-90' : ''
            }`}
          >
            ▶
          </span>
          <span className="truncate">{triggerText}</span>
        </span>
        {selectedCountTotal !== null && (
          <span className="shrink-0 text-xs font-bold text-[#0f2342] tabular-nums">
            ({selectedCountTotal})
          </span>
        )}
      </button>

      {open && (
        <div className="mt-2 rounded-xl border border-[#d6dee8] bg-white p-3">
          {/* Search input + Cerrar button matching screenshot */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Escribe para buscar..."
              aria-label={`Buscar en ${label}`}
              className="h-10 min-w-0 flex-1 rounded-lg border border-[#d6dee8] bg-white px-3 text-sm text-[#0f2342] placeholder:text-[#9aa7b6] focus:border-[#0f2342] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-10 shrink-0 rounded-lg border border-[#d6dee8] bg-white px-3 text-xs font-medium text-[#0f2342] transition-colors hover:bg-[#f4f6f9]"
            >
              Cerrar
            </button>
          </div>

          {/* Marcar todos / Quitar marcas buttons matching screenshot */}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleSelectAll}
              disabled={filteredOptions.length === 0}
              className="h-10 rounded-lg border border-[#d6dee8] bg-white px-2 text-xs font-medium text-[#0f2342] transition-colors hover:bg-[#f4f6f9] disabled:opacity-50"
            >
              Marcar todos
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              disabled={selected.length === 0}
              className="h-10 rounded-lg border border-[#d6dee8] bg-white px-2 text-xs font-medium text-[#0f2342] transition-colors hover:bg-[#f4f6f9] disabled:opacity-50"
            >
              Quitar marcas
            </button>
          </div>

          {/* Checkbox list with hairline dividers matching screenshot */}
          <div className="mt-2.5 max-h-52 overflow-y-auto border-t border-[#e6ecf2]">
            {filteredOptions.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#64748b]">
                Sin resultados
              </p>
            ) : (
              <div className="divide-y divide-[#e6ecf2]">
                {filteredOptions.map((item) => {
                  const checked = selected.includes(item);
                  const count = optionCounts ? optionCounts[item] ?? 0 : undefined;
                  return (
                    <label
                      key={item}
                      className="flex cursor-pointer items-center justify-between gap-2.5 px-1 py-2.5 text-sm text-[#0f2342] transition-colors hover:bg-[#f8fafc]"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(item)}
                          className="h-4 w-4 shrink-0 rounded border-[#b8c4d4] accent-[#0f2342]"
                        />
                        <span
                          className={`truncate ${
                            count === 0 && !checked ? 'text-[#8b9ab0]' : ''
                          }`}
                        >
                          {item}
                        </span>
                      </span>
                      {typeof count === 'number' && (
                        <span
                          className={`shrink-0 text-xs font-bold tabular-nums ${
                            checked
                              ? 'text-[#0f2342]'
                              : count === 0
                              ? 'text-[#b0bcc9]'
                              : 'text-[#475569]'
                          }`}
                        >
                          ({count})
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function FilterSidebar({
  draftFilters,
  onChange,
  selectedOperations,
  onChangeOperations,
  selectedPropertyTypes,
  onChangePropertyTypes,
  onApply,
  onHide,
  onReset,
  provinces,
  cities,
  neighborhoods,
  favoritesCount,
  repeatedOwnersCount = 0,
  facetCounts,
  draftHideNoAnswer = false,
  onDraftHideNoAnswerChange,
  draftHideRejected = false,
  onDraftHideRejectedChange,
  isMobileDrawer = false,
}: FilterSidebarProps) {
  const [openPrice, setOpenPrice] = useState(true);
  const [openDate, setOpenDate] = useState(true);

  const hasActiveFilter = Boolean(
    selectedOperations.length > 0 ||
      selectedPropertyTypes.length > 0 ||
      draftFilters.type !== '' ||
      draftFilters.provinces.length > 0 ||
      draftFilters.cities.length > 0 ||
      draftFilters.neighborhoods.length > 0 ||
      draftFilters.minPrice ||
      draftFilters.maxPrice ||
      draftFilters.publicationDateFrom ||
      draftFilters.publicationDateTo ||
      draftFilters.referenceQuery.trim() ||
      draftFilters.phoneQuery.trim() ||
      draftFilters.onlyFavorites ||
      draftFilters.hideContacted ||
      draftHideNoAnswer ||
      draftHideRejected ||
      !draftFilters.hideDiscarded ||
      !draftFilters.hideUnavailable ||
      draftFilters.ownerRepeatFilter !== 'all'
  );

  return (
    <aside
      aria-label="Filtros de búsqueda"
      className={`rounded-xl border border-[#dce3ec] bg-white ${
        isMobileDrawer
          ? 'w-full p-4'
          : 'w-full p-5 lg:w-[292px] lg:shrink-0'
      }`}
    >
      {!isMobileDrawer && (
        <div className="mb-4 flex items-center justify-between border-b border-[#e6ecf2] pb-3">
          <span className="font-display text-base font-extrabold text-[#0f2342]">
            Filtros
          </span>
          <button
            type="button"
            onClick={onHide}
            aria-label="Cerrar filtros"
            className="rounded-lg p-1.5 text-[#5c6f84] transition-colors hover:bg-[#f4f6f9] hover:text-[#0f2342]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
      <div className="space-y-4">
        <button
          type="button"
          onClick={onApply}
          className="h-11 w-full rounded-lg bg-[#ff4d36] px-4 text-sm font-bold tracking-wide text-white tabular-nums transition-colors hover:bg-[#e63e28]"
        >
          {facetCounts
            ? `APLICAR FILTROS (${facetCounts.total})`
            : 'APLICAR FILTROS'}
        </button>

        {/* Tipo de operación — searchable multi-select (harmony with Provincia / Localidad / Barrio) */}
        <MultiSelectFilter
          label="Tipo de operación"
          options={[...OPERATION_TYPE_FILTER_OPTIONS]}
          selected={selectedOperations}
          optionCounts={facetCounts?.operations}
          onChange={onChangeOperations}
        />

        {/* Tipo de inmueble — searchable multi-select (Habitación, Piso, Apartamento, Estudio, Ático...) */}
        <MultiSelectFilter
          label="Tipo de inmueble"
          options={[...PROPERTY_TYPE_FILTER_OPTIONS]}
          selected={selectedPropertyTypes}
          optionCounts={facetCounts?.propertyTypes}
          onChange={onChangePropertyTypes}
        />

        {/* Provincia — searchable multi-select matching screenshot */}
        <MultiSelectFilter
          label="Provincia"
          options={provinces}
          selected={draftFilters.provinces}
          optionCounts={facetCounts?.provinces}
          onChange={(nextProvinces) =>
            onChange({
              ...draftFilters,
              provinces: nextProvinces,
              cities: [],
              neighborhoods: [],
            })
          }
        />

        {/* Localidad — searchable multi-select matching screenshot */}
        <MultiSelectFilter
          label="Localidad"
          options={cities}
          selected={draftFilters.cities}
          optionCounts={facetCounts?.cities}
          onChange={(nextCities) =>
            onChange({
              ...draftFilters,
              cities: nextCities,
              neighborhoods: [],
            })
          }
        />

        {/* Barrio / zona — searchable multi-select matching screenshot */}
        <MultiSelectFilter
          label="Barrio / zona"
          options={neighborhoods}
          selected={draftFilters.neighborhoods}
          optionCounts={facetCounts?.neighborhoods}
          onChange={(nextNeighborhoods) =>
            onChange({
              ...draftFilters,
              neighborhoods: nextNeighborhoods,
            })
          }
        />

        {/* Precio */}
        <div className="pt-1">
          <AccordionRow
            label="Precio"
            open={openPrice}
            onToggle={() => setOpenPrice((prev) => !prev)}
            boxed={false}
          >
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Precio mínimo"
                value={draftFilters.minPrice}
                onChange={(e) =>
                  onChange({ ...draftFilters, minPrice: e.target.value })
                }
                className="h-11 w-full rounded-lg border border-[#cfd6df] bg-white px-2.5 text-sm font-semibold text-[#0f2342] tabular-nums focus:border-[#0f2342] focus:outline-none"
              >
                <option value="">Mín</option>
                {PRICE_OPTIONS.map((price) => (
                  <option key={price} value={String(price)}>
                    {price} €
                  </option>
                ))}
              </select>

              <select
                aria-label="Precio máximo"
                value={draftFilters.maxPrice}
                onChange={(e) =>
                  onChange({ ...draftFilters, maxPrice: e.target.value })
                }
                className="h-11 w-full rounded-lg border border-[#cfd6df] bg-white px-2.5 text-sm font-semibold text-[#0f2342] tabular-nums focus:border-[#0f2342] focus:outline-none"
              >
                <option value="">Máx</option>
                {PRICE_OPTIONS.map((price) => (
                  <option key={price} value={String(price)}>
                    {price} €
                  </option>
                ))}
              </select>
            </div>
          </AccordionRow>
        </div>

        {/* Fecha de publicación: Fecha desde y Fecha hasta */}
        <div>
          <AccordionRow
            label="Fecha de publicación"
            open={openDate}
            onToggle={() => setOpenDate((prev) => !prev)}
            boxed={false}
          >
            <div className="space-y-2.5">
              <div>
                <label
                  htmlFor={
                    isMobileDrawer ? 'date-from-mobile' : 'date-from-desktop'
                  }
                  className="mb-1 block text-xs font-semibold text-[#4f6278]"
                >
                  Fecha desde
                </label>
                <div className="relative flex items-center">
                  <input
                    id={
                      isMobileDrawer ? 'date-from-mobile' : 'date-from-desktop'
                    }
                    type="date"
                    value={spanishDateToIso(draftFilters.publicationDateFrom)}
                    max={
                      spanishDateToIso(draftFilters.publicationDateTo) ||
                      undefined
                    }
                    onChange={(e) => {
                      const nextVal = e.target.value
                        ? isoDateToSpanish(e.target.value)
                        : '';
                      const range = nextDateRange(
                        'from',
                        nextVal,
                        draftFilters.publicationDateFrom,
                        draftFilters.publicationDateTo
                      );
                      onChange({
                        ...draftFilters,
                        ...range,
                      });
                    }}
                    className="h-11 w-full rounded-lg border border-[#cfd6df] bg-white px-3 pr-8 text-sm font-semibold text-[#0f2342] tabular-nums focus:border-[#0f2342] focus:outline-none"
                  />
                  {draftFilters.publicationDateFrom && (
                    <button
                      type="button"
                      aria-label="Limpiar fecha desde"
                      onClick={() =>
                        onChange({
                          ...draftFilters,
                          publicationDateFrom: '',
                        })
                      }
                      className="absolute right-2 rounded p-1 text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f2342]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor={
                    isMobileDrawer ? 'date-to-mobile' : 'date-to-desktop'
                  }
                  className="mb-1 block text-xs font-semibold text-[#4f6278]"
                >
                  Fecha hasta
                </label>
                <div className="relative flex items-center">
                  <input
                    id={isMobileDrawer ? 'date-to-mobile' : 'date-to-desktop'}
                    type="date"
                    value={spanishDateToIso(draftFilters.publicationDateTo)}
                    min={
                      spanishDateToIso(draftFilters.publicationDateFrom) ||
                      undefined
                    }
                    onChange={(e) => {
                      const nextVal = e.target.value
                        ? isoDateToSpanish(e.target.value)
                        : '';
                      const range = nextDateRange(
                        'to',
                        nextVal,
                        draftFilters.publicationDateFrom,
                        draftFilters.publicationDateTo
                      );
                      onChange({
                        ...draftFilters,
                        ...range,
                      });
                    }}
                    className="h-11 w-full rounded-lg border border-[#cfd6df] bg-white px-3 pr-8 text-sm font-semibold text-[#0f2342] tabular-nums focus:border-[#0f2342] focus:outline-none"
                  />
                  {draftFilters.publicationDateTo && (
                    <button
                      type="button"
                      aria-label="Limpiar fecha hasta"
                      onClick={() =>
                        onChange({
                          ...draftFilters,
                          publicationDateTo: '',
                        })
                      }
                      className="absolute right-2 rounded p-1 text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f2342]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </AccordionRow>
        </div>

        {/* Visibilidad de anuncios gestionados */}
        <fieldset className="rounded-lg border border-[#d6dee8] bg-[#f8fafc] p-3">
          <legend className="sr-only">
            Ocultar anuncios por estado
          </legend>
          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold tracking-wide text-[#0f2342] select-none">
              <span className="flex min-w-0 items-center gap-2">
                <input
                  type="checkbox"
                  checked={draftFilters.hideContacted}
                  onChange={(e) =>
                    onChange({
                      ...draftFilters,
                      hideContacted: e.target.checked,
                    })
                  }
                  className="h-4 w-4 shrink-0 rounded border-[#9aa9bc] accent-[#0f2342]"
                />
                <span className="truncate">OCULTAR CONTACTADOS</span>
              </span>
              {facetCounts && (
                <span className="shrink-0 text-xs font-bold text-[#475569] tabular-nums">
                  ({facetCounts.contacted})
                </span>
              )}
            </label>

            {onDraftHideNoAnswerChange && (
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold tracking-wide text-[#0f2342] select-none">
                <span className="flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draftHideNoAnswer}
                    onChange={(e) => onDraftHideNoAnswerChange(e.target.checked)}
                    className="h-4 w-4 shrink-0 rounded border-[#9aa9bc] accent-[#0f2342]"
                  />
                  <span className="truncate">OCULTAR NO CONTESTA</span>
                </span>
                {facetCounts && (
                  <span className="shrink-0 text-xs font-bold text-[#475569] tabular-nums">
                    ({facetCounts.noAnswer ?? 0})
                  </span>
                )}
              </label>
            )}

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold tracking-wide text-[#0f2342] select-none">
              <span className="flex min-w-0 items-center gap-2">
                <input
                  type="checkbox"
                  checked={draftFilters.hideDiscarded}
                  onChange={(e) =>
                    onChange({
                      ...draftFilters,
                      hideDiscarded: e.target.checked,
                    })
                  }
                  className="h-4 w-4 shrink-0 rounded border-[#9aa9bc] accent-[#0f2342]"
                />
                <span className="truncate">OCULTAR DESCARTADOS</span>
              </span>
              {facetCounts && (
                <span className="shrink-0 text-xs font-bold text-[#475569] tabular-nums">
                  ({facetCounts.discarded})
                </span>
              )}
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold tracking-wide text-[#0f2342] select-none">
              <span className="flex min-w-0 items-center gap-2">
                <input
                  type="checkbox"
                  checked={draftFilters.hideUnavailable}
                  onChange={(e) =>
                    onChange({
                      ...draftFilters,
                      hideUnavailable: e.target.checked,
                    })
                  }
                  className="h-4 w-4 shrink-0 rounded border-[#9aa9bc] accent-[#0f2342]"
                />
                <span className="truncate">OCULTAR NO DISPONIBLES</span>
              </span>
              {facetCounts && (
                <span className="shrink-0 text-xs font-bold text-[#475569] tabular-nums">
                  ({facetCounts.unavailable})
                </span>
              )}
            </label>

            {onDraftHideRejectedChange && (
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold tracking-wide text-[#0f2342] select-none">
                <span className="flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draftHideRejected}
                    onChange={(e) => onDraftHideRejectedChange(e.target.checked)}
                    className="h-4 w-4 shrink-0 rounded border-[#9aa9bc] accent-[#0f2342]"
                  />
                  <span className="truncate">OCULTAR ME RECHAZA</span>
                </span>
                {facetCounts && (
                  <span className="shrink-0 text-xs font-bold text-[#475569] tabular-nums">
                    ({facetCounts.rejected ?? 0})
                  </span>
                )}
              </label>
            )}

            <div className="border-t border-[#e2e8f0] pt-2.5">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold tracking-wide text-[#0f2342] select-none">
                <span className="flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draftFilters.onlyFavorites}
                    onChange={(e) =>
                      onChange({
                        ...draftFilters,
                        onlyFavorites: e.target.checked,
                      })
                    }
                    className="h-4 w-4 shrink-0 rounded border-[#9aa9bc] accent-[#ff4d36]"
                  />
                  <span className="truncate">SOLO FAVORITOS</span>
                </span>
                <span className="shrink-0 text-xs font-bold text-[#475569] tabular-nums">
                  ({facetCounts ? facetCounts.favorites : favoritesCount})
                </span>
              </label>
            </div>

            <div className="border-t border-[#e2e8f0] pt-2.5">
              <label
                htmlFor={
                  isMobileDrawer
                    ? 'owner-repeat-filter-mobile'
                    : 'owner-repeat-filter-desktop'
                }
                className="mb-1.5 block text-[11px] font-bold tracking-wide text-[#0f2342] uppercase"
              >
                Teléfonos repetidos
              </label>
              <select
                id={
                  isMobileDrawer
                    ? 'owner-repeat-filter-mobile'
                    : 'owner-repeat-filter-desktop'
                }
                value={draftFilters.ownerRepeatFilter}
                onChange={(e) =>
                  onChange({
                    ...draftFilters,
                    ownerRepeatFilter: e.target.value as OwnerRepeatFilter,
                  })
                }
                className="h-10 w-full rounded-lg border border-[#cfd6df] bg-white px-2.5 text-xs font-semibold text-[#0f2342] focus:border-[#0f2342] focus:outline-none"
              >
                <option value="all">
                  Mostrar todos
                  {facetCounts ? ` (${facetCounts.ownerAll})` : ''}
                </option>
                <option value="unique">
                  Solo 1 anuncio por teléfono
                  {facetCounts ? ` (${facetCounts.ownerUnique})` : ''}
                </option>
                <option value="repeated">
                  Solo propietarios repetidos
                  {facetCounts
                    ? ` (${facetCounts.ownerRepeated})`
                    : repeatedOwnersCount > 0
                    ? ` (${repeatedOwnersCount})`
                    : ''}
                </option>
              </select>
            </div>
          </div>
        </fieldset>

        {/* Búsqueda directa por teléfono o referencia (omite el resto de filtros) */}
        <div className="space-y-3 rounded-lg border border-[#d6dee8] bg-[#f8fafc] p-3">
          <p className="text-xs leading-snug font-semibold text-[#4f6278]">
            Se omitirán filtros para encontrar directamente el anuncio.
          </p>

          <div>
            <label
              htmlFor={
                isMobileDrawer
                  ? 'phone-search-mobile'
                  : 'phone-search-desktop'
              }
              className="mb-1.5 block text-sm font-medium text-[#0f2342]"
            >
              Teléfono del propietario
            </label>
            <input
              id={
                isMobileDrawer
                  ? 'phone-search-mobile'
                  : 'phone-search-desktop'
              }
              type="search"
              inputMode="tel"
              value={draftFilters.phoneQuery}
              onChange={(e) =>
                onChange({
                  ...draftFilters,
                  phoneQuery: e.target.value,
                })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onApply();
                }
              }}
              placeholder="Ej.: +34 612 345 678"
              className="h-11 w-full rounded-lg border border-[#d6dee8] bg-white px-3.5 text-sm text-[#0f2342] placeholder:text-[#9aa7b6] focus:border-[#0f2342] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={
                isMobileDrawer
                  ? 'reference-search-mobile'
                  : 'reference-search-desktop'
              }
              className="mb-1.5 block text-sm font-medium text-[#0f2342]"
            >
              Referencia RastreaPisos
            </label>
            <input
              id={
                isMobileDrawer
                  ? 'reference-search-mobile'
                  : 'reference-search-desktop'
              }
              type="search"
              value={draftFilters.referenceQuery}
              onChange={(e) =>
                onChange({
                  ...draftFilters,
                  referenceQuery: e.target.value,
                })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onApply();
                }
              }}
              placeholder="Ej.: RP-0001 o 12"
              className="h-11 w-full rounded-lg border border-[#d6dee8] bg-white px-3.5 text-sm text-[#0f2342] placeholder:text-[#9aa7b6] focus:border-[#0f2342] focus:outline-none"
            />
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[#5c6f84]">
          Los anuncios alquilados siempre se ocultan del listado. Revísalos en
          Mi cuenta.
        </p>

        <div
          className={`space-y-2.5 ${
            isMobileDrawer
              ? 'sticky bottom-0 -mx-4 -mb-4 rounded-b-xl border-t border-[#e2e8f0] bg-white px-4 py-3.5 shadow-[0_-4px_12px_rgba(15,35,66,0.06)]'
              : 'pt-1'
          }`}
        >
          <button
            type="button"
            onClick={onApply}
            className="h-11 w-full rounded-lg bg-[#ff4d36] px-4 text-sm font-bold tracking-wide text-white tabular-nums transition-colors hover:bg-[#e63e28]"
          >
            {facetCounts
              ? `APLICAR FILTROS (${facetCounts.total})`
              : 'APLICAR FILTROS'}
          </button>
          <button
            type="button"
            onClick={onHide}
            className="h-11 w-full rounded-lg border border-[#cfd6df] bg-white px-4 text-sm font-bold tracking-wide text-[#0f2342] transition-colors hover:bg-[#f8fafc]"
          >
            OCULTAR FILTROS
          </button>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={onReset}
              className="w-full py-1 text-center text-xs font-semibold text-[#5c6f84] underline-offset-2 hover:text-[#0f2342] hover:underline"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}

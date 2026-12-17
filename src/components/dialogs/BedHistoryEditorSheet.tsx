import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GardenBed, Plant } from '../../types';
import { AgronomicGuild, BedYearHistoryRecord } from '../../types/rotation';
import { BOTANICAL_FAMILY_DETAILS, CropRotationEngine } from '../../logic/cropRotationEngine';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';
import { Check, History, Search, Trash2, X } from 'lucide-react';

export interface BedHistoryEditorSheetProps {
  isOpen: boolean;
  onClose: () => void;
  bed: GardenBed | null;
  selectedYear: number;
  initialEditYear?: number;
  historyRecords: BedYearHistoryRecord[];
  allPlants: Plant[];
  language: 'et' | 'en';
  onSaveYearHistory: (bedId: string, year: number, plantings: BedYearHistoryRecord['plantings']) => void;
}

function guildLabel(guild: AgronomicGuild, isEn: boolean): string {
  if (guild === 'heavy_feeder') return isEn ? 'Heavy feeder' : 'Toitainenõudlik';
  if (guild === 'nitrogen_fixer') return isEn ? 'Nitrogen fixer' : 'Lämmastikusiduja';
  if (guild === 'cover_crop') return isEn ? 'Cover crop' : 'Vahekultuur';
  return isEn ? 'Light feeder' : 'Vähenõudlik';
}

export const BedHistoryEditorSheet: React.FC<BedHistoryEditorSheetProps> = ({
  isOpen,
  onClose,
  bed,
  selectedYear,
  initialEditYear,
  historyRecords,
  allPlants,
  language,
  onSaveYearHistory
}) => {
  const isEn = language === 'en';

  const editableYears = useMemo(
    () => [selectedYear - 1, selectedYear - 2, selectedYear - 3, selectedYear - 4],
    [selectedYear]
  );

  const [editYear, setEditYear] = useState<number>(initialEditYear ?? selectedYear - 1);
  const [selectedPlantIds, setSelectedPlantIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const yearTabRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  // Sync edit year and existing crops when sheet opens or year/bed changes
  useEffect(() => {
    if (!isOpen || !bed) return;
    const targetYear =
      initialEditYear && editableYears.includes(initialEditYear) ? initialEditYear : selectedYear - 1;
    setEditYear(targetYear);
    setQuery('');
  }, [isOpen, bed, initialEditYear, editableYears, selectedYear]);

  useEffect(() => {
    if (!isOpen || !bed) return;
    const rec = historyRecords.find((r) => r.bedId === bed.id && r.year === editYear);
    setSelectedPlantIds((rec?.plantings || []).map((p) => p.plantId));
  }, [isOpen, bed, editYear, historyRecords]);

  // Focus capture/restoration & Escape key dismissal
  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [isOpen, onClose]);

  const handleYearKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % editableYears.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + editableYears.length) % editableYears.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = editableYears.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      const targetYear = editableYears[nextIdx];
      setEditYear(targetYear);
      yearTabRefs.current[targetYear]?.focus();
    }
  };

  const countsByYear = useMemo(() => {
    const map = new Map<number, number>();
    if (!bed) return map;
    for (const yr of editableYears) {
      const rec = historyRecords.find((r) => r.bedId === bed.id && r.year === yr);
      map.set(yr, rec?.plantings.length || 0);
    }
    return map;
  }, [bed, editableYears, historyRecords]);

  const catalogById = useMemo(() => new Map(allPlants.map((p) => [p.id, p])), [allPlants]);

  const filteredPlants = useMemo(() => {
    const q = normalizeEstonianSearch(query);
    const sorted = [...allPlants].sort((a, b) => {
      const aSelected = selectedPlantIds.includes(a.id) ? 0 : 1;
      const bSelected = selectedPlantIds.includes(b.id) ? 0 : 1;
      if (aSelected !== bSelected) return aSelected - bSelected;
      const aName = isEn ? a.nameEn || a.name : a.name;
      const bName = isEn ? b.nameEn || b.name : b.name;
      return aName.localeCompare(bName, 'et');
    });

    if (!q) return sorted;

    return sorted.filter((p) => {
      const fam = CropRotationEngine.resolveFamilyId(p);
      const famInfo = BOTANICAL_FAMILY_DETAILS[fam];
      return (
        normalizeEstonianSearch(p.name).includes(q) ||
        normalizeEstonianSearch(p.nameEn || '').includes(q) ||
        normalizeEstonianSearch(fam).includes(q) ||
        normalizeEstonianSearch(famInfo?.nameEt || '').includes(q) ||
        normalizeEstonianSearch(famInfo?.nameEn || '').includes(q)
      );
    });
  }, [allPlants, query, selectedPlantIds, isEn]);

  const selectedSummaries = useMemo(() => {
    return selectedPlantIds.map((id) => {
      const plant = catalogById.get(id);
      const existing = historyRecords
        .find((r) => r.bedId === bed?.id && r.year === editYear)
        ?.plantings.find((p) => p.plantId === id);

      const name = plant
        ? isEn
          ? plant.nameEn || plant.name
          : plant.name
        : isEn
          ? existing?.plantNameEn || existing?.plantName || id
          : existing?.plantName || id;

      const family = plant
        ? CropRotationEngine.resolveFamilyId(plant)
        : existing?.family || CropRotationEngine.resolveFamilyId(name);
      const guild = plant
        ? CropRotationEngine.resolveGuild(plant)
        : existing?.guild || CropRotationEngine.resolveGuild(family);
      const famInfo = BOTANICAL_FAMILY_DETAILS[family];

      return {
        plantId: id,
        plantName: plant?.name || existing?.plantName || id,
        plantNameEn: plant?.nameEn || existing?.plantNameEn || plant?.name || id,
        plantIcon: plant?.icon || existing?.plantIcon,
        displayName: name,
        family,
        familyName: famInfo ? (isEn ? famInfo.nameEn : famInfo.nameEt) : family,
        guild
      };
    });
  }, [selectedPlantIds, catalogById, historyRecords, bed, editYear, isEn]);

  if (!isOpen || !bed) return null;

  const togglePlant = (plantId: string) => {
    setSelectedPlantIds((prev) =>
      prev.includes(plantId) ? prev.filter((id) => id !== plantId) : [...prev, plantId]
    );
  };

  const handleSave = () => {
    const plantings: BedYearHistoryRecord['plantings'] = selectedSummaries.map((item) => ({
      plantId: item.plantId,
      plantName: item.plantName,
      plantNameEn: item.plantNameEn,
      plantIcon: item.plantIcon,
      family: item.family,
      guild: item.guild
    }));

    onSaveYearHistory(bed.id, editYear, plantings);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      data-testid="bed_history_sheet_backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bed-history-editor-title"
        data-testid="bed_history_editor_sheet"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[90vh] rounded-t-3xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-xl flex flex-col overflow-hidden"
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-[var(--kulv-border,#C9BFA9)]">
          <div className="flex items-center gap-2 min-w-0">
            <History size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="bed-history-editor-title"
                className="m-0 text-base font-bold font-serif-display text-[var(--kulv-text,#2A2E24)] truncate"
              >
                {isEn ? `Bed History: ${bed.name}` : `Peenra ajalugu: ${bed.name}`}
              </h2>
              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                {isEn
                  ? 'Record prior seasons to unlock accurate conflict & next-crop alerts'
                  : 'Lisa eelmiste aastate taimed täpseks külvikorra kontrolliks'}
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close bed history editor' : 'Sulge peenra ajaloo muutja'}
            data-testid="bed_history_close_btn"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-transparent hover:border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 sm:py-3.5 space-y-3 sm:space-y-4">
          {/* Past Year Switcher */}
          <div>
            <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] mb-1.5">
              {isEn ? 'Select past season' : 'Vali möödunud hooaeg'}
            </div>
            <div
              role="tablist"
              aria-label={isEn ? 'Past season year' : 'Varasem hooaeg'}
              className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)]"
            >
              {editableYears.map((yr, idx) => {
                const active = editYear === yr;
                const count = countsByYear.get(yr) || 0;
                return (
                  <button
                    key={yr}
                    ref={(el) => {
                      yearTabRefs.current[yr] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`bed-history-tab-${yr}`}
                    aria-selected={active}
                    aria-controls="bed-history-year-tabpanel"
                    tabIndex={active ? 0 : -1}
                    data-testid={`bed_history_year_${yr}`}
                    onClick={() => setEditYear(yr)}
                    onKeyDown={(e) => handleYearKeyDown(e, idx)}
                    className={`min-h-[44px] rounded-lg text-xs font-mono tabular-nums font-bold transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      active
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                        : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)]'
                    }`}
                  >
                    <span>{yr}</span>
                    <span
                      className={`text-[10px] font-sans font-medium ${
                        active
                          ? 'text-[var(--kulv-button-text,#FFFFFF)]/85'
                          : 'text-[var(--kulv-text-muted,#5F675A)]'
                      }`}
                    >
                      {count > 0 ? `${count}` : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Crops Summary for Edit Year */}
          <div
            id="bed-history-year-tabpanel"
            role="tabpanel"
            aria-labelledby={`bed-history-tab-${editYear}`}
            className="border-t border-[var(--kulv-border,#C9BFA9)] pt-3"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? `Grown in ${editYear}` : `Kasvas ${editYear}. aastal`}{' '}
                <span className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  ({selectedSummaries.length})
                </span>
              </span>
              {selectedSummaries.length > 0 && (
                <button
                  type="button"
                  data-testid="bed_history_clear_year_btn"
                  onClick={() => setSelectedPlantIds([])}
                  className="min-h-[44px] px-2.5 text-xs font-medium text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] bg-transparent border-none cursor-pointer inline-flex items-center gap-1 hover:underline rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>{isEn ? 'Clear year' : 'Tühjenda aasta'}</span>
                </button>
              )}
            </div>

            {selectedSummaries.length === 0 ? (
              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'No crops selected for this year (fallow or unrecorded). Tap crops below to add.'
                  : 'Selle aasta kohta pole kultuure valitud (puhkeaasta või märkimata). Vali allpool taimed.'}
              </p>
            ) : (
              <ul className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/60 border border-[var(--kulv-border,#C9BFA9)] rounded-xl bg-[var(--kulv-bg,#FAF6ED)]">
                {selectedSummaries.map((item) => (
                  <li
                    key={item.plantId}
                    className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {item.displayName}
                      </span>
                      <span className="text-[var(--kulv-text-muted,#5F675A)]">
                        {' · '}
                        {item.familyName}
                        {' · '}
                        {guildLabel(item.guild, isEn)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePlant(item.plantId)}
                      aria-label={
                        isEn ? `Remove ${item.displayName}` : `Eemalda ${item.displayName}`
                      }
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] dark:hover:text-[#FCA5A5] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Search & Toggle Crop Catalog */}
          <div className="border-t border-[var(--kulv-border,#C9BFA9)] pt-3">
            <label
              htmlFor="bed-history-crop-search"
              className="block text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] mb-1.5"
            >
              {isEn ? 'Choose crops grown in this bed' : 'Vali peenras kasvanud kultuurid'}
            </label>
            <div className="relative mb-2.5">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="bed-history-crop-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                data-testid="bed_history_crop_search"
                placeholder={isEn ? 'Filter by crop or family...' : 'Otsi taime või taimerühma...'}
                className="w-full min-h-[44px] pl-9 pr-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)]"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  data-testid="bed_history_search_clear_btn"
                  onClick={() => setQuery('')}
                  aria-label={isEn ? 'Clear search' : 'Tühjenda otsing'}
                  className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[240px] overflow-y-auto pr-0.5">
              {filteredPlants.map((plant) => {
                const isSelected = selectedPlantIds.includes(plant.id);
                const fam = CropRotationEngine.resolveFamilyId(plant);
                const famInfo = BOTANICAL_FAMILY_DETAILS[fam];
                const displayName = isEn ? plant.nameEn || plant.name : plant.name;
                return (
                  <button
                    key={plant.id}
                    type="button"
                    data-testid={`bed_history_plant_toggle_${plant.id}`}
                    aria-pressed={isSelected}
                    onClick={() => togglePlant(plant.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)]/12 text-[var(--kulv-text,#2A2E24)]'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{displayName}</div>
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                        {famInfo ? (isEn ? famInfo.nameEn : famInfo.nameEt) : fam}
                      </div>
                    </div>
                    {isSelected && (
                      <Check
                        size={15}
                        className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
              {filteredPlants.length === 0 && (
                <p className="col-span-full text-xs text-[var(--kulv-text-muted,#5F675A)] py-4 text-center m-0">
                  {isEn ? 'No matching plants in catalog.' : 'Kataloogist ei leitud sobivaid taimi.'}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Thumb-Zone Footer */}
        <div className="px-3.5 sm:px-5 pt-2.5 sm:pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]/90 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[48px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            {isEn ? 'Cancel' : 'Loobu'}
          </button>
          <button
            type="button"
            data-testid="bed_history_save_btn"
            onClick={handleSave}
            className="flex-1 min-h-[44px] sm:min-h-[48px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)] transition-colors"
          >
            {isEn ? `Save ${editYear} History` : `Salvesta ${editYear}. a ajalugu`}
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BedPlantingCell, Plant, SeedPacket } from '../../../types';
import { CompanionEngine } from '../../../logic/companionEngine';
import { normalizeEstonianSearch } from '../../../logic/quickJumpEngine';
import { getLocalizedPlantName } from '../../../logic/plantDisplayName';
import {
  buildVarietyOptionsForPlant,
  getUsableVaultPacketsForPlant
} from '../../../logic/seedToBedLinker';
import { useIsMobileViewport } from '../../../hooks/useIsMobileViewport';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';
import {
  Search,
  X,
  CheckCircle,
  AlertTriangle,
  Sparkles,
  Sprout,
  Package,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

export type BedPlantFilterMode = 'all' | 'in_vault' | 'good_here' | 'in_bed' | 'easy';

interface BedPlantPickerDockProps {
  allPlants: Plant[];
  selectedPlant: Plant | null;
  onSelectPlant: (plant: Plant) => void;
  onDragStartPlant: (e: React.DragEvent, plant: Plant) => void;
  bedPlantings: BedPlantingCell[];
  suggestedCompanions: { good: Plant[]; bad: Plant[] };
  language: 'et' | 'en';
  seedPackets?: SeedPacket[];
  referenceYear?: number;
  selectedVarietyName?: string | null;
  selectedSeedPacketId?: string | null;
  onSelectVariety?: (varietyName: string | null, seedPacketId?: string | null) => void;
  autoCollapseTrigger?: string | null;
}

type PlantBedCompatStatus = 'good' | 'caution' | 'neutral';

interface PlantBedCompat {
  status: PlantBedCompatStatus;
  partnerName?: string;
}

function isEasyNordicPlant(plant: Plant): boolean {
  if (!plant.isNordicSuitable) return false;
  const manageableWater = plant.waterNeed === 'low' || plant.waterNeed === 'medium';
  const fastOrDirect = plant.daysToMaturity <= 75 || plant.weeksBeforeFrostSowIndoors === null;
  return manageableWater && fastOrDirect;
}

export const BedPlantPickerDock: React.FC<BedPlantPickerDockProps> = ({
  allPlants,
  selectedPlant,
  onSelectPlant,
  onDragStartPlant,
  bedPlantings,
  suggestedCompanions,
  language,
  seedPackets = [],
  referenceYear,
  selectedVarietyName = null,
  selectedSeedPacketId = null,
  onSelectVariety,
  autoCollapseTrigger = null
}) => {
  const isEn = language === 'en';
  const isMobile = useIsMobileViewport();
  const effectiveYear = referenceYear || new Date().getFullYear();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterMode, setFilterMode] = useState<BedPlantFilterMode>('all');
  const [isMobileCollapsed, setIsMobileCollapsed] = useState<boolean>(false);
  const prevCollapseTriggerRef = useRef<string | null>(autoCollapseTrigger);

  // Auto-collapse plant picker dock on mobile whenever a planted cell or free-placed plant is selected
  useEffect(() => {
    if (
      isMobile &&
      autoCollapseTrigger &&
      autoCollapseTrigger !== prevCollapseTriggerRef.current
    ) {
      setIsMobileCollapsed(true);
    }
    prevCollapseTriggerRef.current = autoCollapseTrigger;
  }, [isMobile, autoCollapseTrigger]);

  const showBody = !isMobile || !isMobileCollapsed;

  const uniqueBedPlantIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of bedPlantings) {
      ids.add(p.plantId);
    }
    return ids;
  }, [bedPlantings]);

  // Map usable Seed Vault packet counts per catalog plant
  const vaultPacketsByPlantId = useMemo(() => {
    const map = new Map<string, { usableCount: number; firstVariety?: string }>();
    if (seedPackets.length === 0) return map;
    for (const plant of allPlants) {
      const usable = getUsableVaultPacketsForPlant(plant, seedPackets, effectiveYear);
      if (usable.length > 0) {
        const total = usable.reduce((sum, item) => sum + Math.max(0, item.packet.packetsRemaining), 0);
        const firstNamed = usable.find((item) => item.packet.variety.trim().length > 0)?.packet.variety;
        map.set(plant.id, { usableCount: total, firstVariety: firstNamed });
      }
    }
    return map;
  }, [allPlants, seedPackets, effectiveYear]);

  // Build deduplicated variety options for the currently selected plant
  const selectedPlantVarieties = useMemo(() => {
    if (!selectedPlant) return [];
    return buildVarietyOptionsForPlant(selectedPlant, seedPackets, effectiveYear);
  }, [selectedPlant, seedPackets, effectiveYear]);

  // Evaluate each catalog plant against the crops currently growing in this bed
  const compatByPlantId = useMemo(() => {
    const map = new Map<string, PlantBedCompat>();
    if (uniqueBedPlantIds.size === 0) return map;

    const existingIds = Array.from(uniqueBedPlantIds);
    for (const plant of allPlants) {
      let beneficialPartner: string | undefined;
      let conflictPartner: string | undefined;

      for (const existingId of existingIds) {
        if (existingId === plant.id) continue;
        const rec = CompanionEngine.evaluatePair(plant.id, existingId, allPlants, language);
        if (rec.classification === 'incompatible' && !conflictPartner) {
          conflictPartner = rec.plantB;
        } else if (rec.classification === 'beneficial' && !beneficialPartner) {
          beneficialPartner = rec.plantB;
        }
      }

      if (conflictPartner) {
        map.set(plant.id, { status: 'caution', partnerName: conflictPartner });
      } else if (beneficialPartner) {
        map.set(plant.id, { status: 'good', partnerName: beneficialPartner });
      } else {
        map.set(plant.id, { status: 'neutral' });
      }
    }

    return map;
  }, [allPlants, uniqueBedPlantIds, language]);

  const filterCounts = useMemo(() => {
    let inVault = 0;
    let goodHere = 0;
    let inBed = 0;
    let easy = 0;

    for (const plant of allPlants) {
      if (vaultPacketsByPlantId.has(plant.id)) inVault++;
      if (uniqueBedPlantIds.has(plant.id)) inBed++;
      if (isEasyNordicPlant(plant)) easy++;
      if (uniqueBedPlantIds.size > 0) {
        if (compatByPlantId.get(plant.id)?.status === 'good') goodHere++;
      } else if (plant.isNordicSuitable) {
        goodHere++;
      }
    }

    return {
      all: allPlants.length,
      in_vault: inVault,
      good_here: goodHere,
      in_bed: inBed,
      easy
    };
  }, [allPlants, vaultPacketsByPlantId, uniqueBedPlantIds, compatByPlantId]);

  const effectiveFilterMode: BedPlantFilterMode =
    filterMode === 'in_vault' && filterCounts.in_vault === 0 ? 'all' : filterMode;

  const filteredPlants = useMemo(() => {
    const normQuery = normalizeEstonianSearch(searchQuery);

    return allPlants.filter((plant) => {
      if (effectiveFilterMode === 'in_vault') {
        if (!vaultPacketsByPlantId.has(plant.id)) return false;
      } else if (effectiveFilterMode === 'good_here') {
        if (uniqueBedPlantIds.size > 0) {
          if (compatByPlantId.get(plant.id)?.status !== 'good') return false;
        } else if (!plant.isNordicSuitable) {
          return false;
        }
      } else if (effectiveFilterMode === 'in_bed') {
        if (!uniqueBedPlantIds.has(plant.id)) return false;
      } else if (effectiveFilterMode === 'easy') {
        if (!isEasyNordicPlant(plant)) return false;
      }

      if (!normQuery) return true;

      const ownedVarietyNames = seedPackets
        .filter((p) => p.plantId === plant.id && p.variety)
        .map((p) => p.variety);

      const haystack = normalizeEstonianSearch(
        [
          plant.name,
          plant.nameEn || '',
          plant.scientificName || '',
          plant.family || '',
          ...(plant.varieties || []),
          ...ownedVarietyNames
        ].join(' ')
      );
      return haystack.includes(normQuery);
    });
  }, [
    allPlants,
    effectiveFilterMode,
    searchQuery,
    vaultPacketsByPlantId,
    uniqueBedPlantIds,
    compatByPlantId,
    seedPackets
  ]);

  const filterButtons: Array<{ key: BedPlantFilterMode; label: string; count: number }> = [
    { key: 'all', label: isEn ? 'All' : 'Kõik', count: filterCounts.all },
    ...(filterCounts.in_vault > 0
      ? [
          {
            key: 'in_vault' as const,
            label: isEn ? 'In Vault' : 'Seemned olemas',
            count: filterCounts.in_vault
          }
        ]
      : []),
    {
      key: 'good_here',
      label: isEn ? 'Good here' : 'Sobib siia',
      count: filterCounts.good_here
    },
    {
      key: 'easy',
      label: isEn ? 'Easy' : 'Lihtne',
      count: filterCounts.easy
    },
    ...(filterCounts.in_bed > 0
      ? [
          {
            key: 'in_bed' as const,
            label: isEn ? 'In bed' : 'Peenras',
            count: filterCounts.in_bed
          }
        ]
      : [])
  ];

  const activePlantLabel = selectedPlant ? getLocalizedPlantName(selectedPlant, language) : null;

  return (
    <div
      data-testid="plant_tray_dock"
      className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-2.5"
    >
      {/* Streamlined Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
            <Sprout size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span>{isEn ? 'Choose a plant' : 'Vali taim'}</span>
          </div>
          {selectedPlant && activePlantLabel && (
            <div
              data-testid="bed_dock_active_selection"
              className="text-[11px] font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] truncate max-w-full"
            >
              {activePlantLabel}
              {selectedVarietyName ? ` · ${selectedVarietyName}` : ''} · {selectedPlant.spacingCm} cm
            </div>
          )}
        </div>
        <button
          type="button"
          data-testid="bed_plant_picker_toggle"
          aria-expanded={!isMobileCollapsed}
          aria-label={
            isMobileCollapsed
              ? isEn
                ? 'Expand plant picker'
                : 'Ava taimevalija'
              : isEn
                ? 'Collapse plant picker'
                : 'Peida taimevalija'
          }
          onClick={() => setIsMobileCollapsed((prev) => !prev)}
          className="md:hidden inline-flex items-center gap-1 min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] cursor-pointer shrink-0 whitespace-nowrap kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <span>{isMobileCollapsed ? (isEn ? 'Open' : 'Ava') : isEn ? 'Hide' : 'Peida'}</span>
          {isMobileCollapsed ? (
            <ChevronDown size={16} aria-hidden="true" />
          ) : (
            <ChevronUp size={16} aria-hidden="true" />
          )}
        </button>
      </div>

      {showBody && (
        <>
      {/* Inline Variety Selector Bar (prioritizes owned Seed Vault packets, then Estonian varieties) */}
      {selectedPlant && onSelectVariety && selectedPlantVarieties.length > 0 && (
        <div
          data-testid="bed_dock_variety_bar"
          className="pt-2 pb-1.5 border-y border-[var(--kulv-border,#C9BFA9)]/55 flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? `Variety for ${activePlantLabel}`
                : `Sort (${activePlantLabel})`}
            </span>
            {selectedVarietyName && (
              <button
                type="button"
                data-testid="bed_dock_variety_clear_btn"
                onClick={() => onSelectVariety(null, null)}
                className="inline-flex items-center min-h-[44px] px-2.5 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-none rounded-lg cursor-pointer underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Use generic crop' : 'Üldine taim'}
              </button>
            )}
          </div>
          <div
            role="group"
            aria-label={isEn ? 'Select variety to plant' : 'Vali sort istutamiseks'}
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]"
          >
            {selectedPlantVarieties.slice(0, 12).map((opt) => {
              const isActive =
                (opt.seedPacketId && selectedSeedPacketId === opt.seedPacketId) ||
                (!selectedSeedPacketId &&
                  selectedVarietyName?.toLowerCase() === opt.varietyName.toLowerCase());
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isActive}
                  data-testid={`dock_variety_option_${opt.varietyName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`}
                  onClick={() =>
                    onSelectVariety(
                      isActive ? null : opt.varietyName,
                      isActive ? null : opt.seedPacketId || null
                    )
                  }
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    isActive
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                      : opt.source === 'vault'
                        ? 'border-[var(--kulv-primary,#4F6B45)]/65 bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)] font-semibold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 text-[var(--kulv-text,#2A2E24)] font-medium hover:border-[var(--kulv-primary,#4F6B45)]/60'
                  }`}
                >
                  {opt.source === 'vault' && (
                    <Package size={12} aria-hidden="true" className="shrink-0" />
                  )}
                  <span>{opt.varietyName}</span>
                  {opt.source === 'vault' && opt.packetsRemaining !== undefined && (
                    <span className="font-mono tabular-nums text-[10px] opacity-85">
                      · {opt.packetsRemaining} {isEn ? 'pkt' : 'pk'}
                    </span>
                  )}
                  {opt.source === 'estonian' && opt.isMetk && (
                    <span className="text-[10px] opacity-75">· METK</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Instant Search + Compact 1-Tap Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1 min-w-[160px]">
          <Search
            size={15}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="bed_plant_search_input"
            aria-label={isEn ? 'Search crops or varieties to plant' : 'Otsi taimi või sorte istutamiseks'}
            placeholder={
              isEn ? 'Search crop or variety...' : 'Otsi taim või sort (nt Valve)...'
            }
            className="w-full min-h-[44px] pl-9 pr-10 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 text-xs text-[var(--kulv-text,#2A2E24)] placeholder:text-[var(--kulv-text-subtle,#79806F)] focus:outline-2 focus:outline-[var(--kulv-focus,#4F6B45)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={isEn ? 'Clear plant search' : 'Tühjenda taimeotsing'}
              className="absolute right-0 top-0 w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-0 cursor-pointer"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label={isEn ? 'Filter plants' : 'Filtreeri taimi'}
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]"
        >
          {filterButtons.map((btn) => {
            const active = effectiveFilterMode === btn.key;
            return (
              <button
                key={btn.key}
                type="button"
                aria-pressed={active}
                data-testid={`plant_filter_${btn.key}`}
                onClick={() => setFilterMode(btn.key)}
                className={`inline-flex items-center gap-1 min-h-[44px] px-3 rounded-lg border text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors kulv-spring-press ${
                  active
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]/60'
                }`}
              >
                {btn.key === 'in_vault' && <Package size={13} aria-hidden="true" />}
                {btn.key === 'good_here' && <Sparkles size={13} aria-hidden="true" />}
                <span>{btn.label}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-85">{btn.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Helpful empty-bed context when filtering by "Good here" */}
      {effectiveFilterMode === 'good_here' && uniqueBedPlantIds.size === 0 && (
        <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
          {isEn
            ? 'Showing reliable Nordic starter crops. Companion matches appear after your first plant.'
            : 'Kuvame kindlaid põhjamaa algustaimi. Kaaslaste sobivus ilmub pärast esimest taime.'}
        </div>
      )}

      {/* Plant Selection Grid */}
      {filteredPlants.length === 0 ? (
        <div
          data-testid="bed_plant_picker_empty"
          className="py-5 px-4 rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] text-center flex flex-col items-center gap-2"
        >
          <p className="m-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
            {isEn ? 'No plants match your current filter.' : 'Praeguse filtriga sobivaid taimi ei leitud.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilterMode('all');
            }}
            className="min-h-[44px] px-3.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] cursor-pointer kulv-spring-press"
          >
            {isEn ? 'Show all plants' : 'Kuva kõik taimed'}
          </button>
        </div>
      ) : (
        <div
          data-testid="plant_picker_grid"
          className="grid grid-cols-[repeat(auto-fill,minmax(122px,1fr))] gap-2.5 max-h-80 lg:max-h-[440px] overflow-y-auto p-0.5"
        >
          {filteredPlants.map((plant) => {
            const isSelected = selectedPlant?.id === plant.id;
            const compat = compatByPlantId.get(plant.id);
            const vaultInfo = vaultPacketsByPlantId.get(plant.id);
            const displayName = getLocalizedPlantName(plant, language);
            return (
              <button
                key={plant.id}
                type="button"
                aria-pressed={isSelected}
                data-testid={`dock_plant_${plant.id}`}
                title={`${displayName} · ${plant.spacingCm} cm${vaultInfo ? ` · ${isEn ? 'In Vault' : 'Seemnevarus'}` : ''}`}
                draggable
                onDragStart={(e) => onDragStartPlant(e, plant)}
                onClick={() => onSelectPlant(plant)}
                className={`rounded-xl px-2 py-2 min-h-[82px] flex flex-col items-center justify-center gap-0.5 cursor-pointer select-none transition-colors kulv-spring-press ${
                  isSelected
                    ? 'bg-[var(--kulv-accent-soft,#F3D8C2)] border-2 border-[var(--kulv-accent-strong,#8F3E14)]'
                    : 'bg-[var(--kulv-surface-muted,#EFE6D4)]/65 border border-[var(--kulv-border,#C9BFA9)] hover:border-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                <BotanicalPlantIcon plantId={plant.id} plantName={displayName} plantIcon={plant.icon} size={26} ariaHidden />
                <span className="text-[11px] font-bold mt-0.5 text-center leading-snug w-full whitespace-normal break-words text-[var(--kulv-text,#2A2E24)]">
                  {displayName}
                </span>
                <span
                  className={`text-[10px] font-mono tabular-nums ${
                    isSelected
                      ? 'text-[var(--kulv-text,#2A2E24)]'
                      : 'text-[var(--kulv-text-muted,#5F675A)]'
                  }`}
                >
                  {vaultInfo
                    ? `${isEn ? 'Vault' : 'Varus'} · ${vaultInfo.usableCount}`
                    : `${plant.spacingCm} cm`}
                </span>
                {compat?.status === 'good' && (
                  <span
                    data-testid={`plant_compat_good_${plant.id}`}
                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                  >
                    <CheckCircle size={10} aria-hidden="true" />
                    <span>{isEn ? 'Match' : 'Sobib'}</span>
                  </span>
                )}
                {compat?.status === 'caution' && (
                  <span
                    data-testid={`plant_compat_caution_${plant.id}`}
                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--kulv-danger-text,#8C1D18)]"
                  >
                    <AlertTriangle size={10} aria-hidden="true" />
                    <span>{isEn ? 'Caution' : 'Väldi'}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Companion Quick-Pick Helpers for Currently Active Plant */}
      {selectedPlant && (suggestedCompanions.good.length > 0 || suggestedCompanions.bad.length > 0) && (
        <div className="pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/55 flex flex-col gap-1.5 text-[11px]">
          {suggestedCompanions.good.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                <CheckCircle size={12} aria-hidden="true" />
                <span>{isEn ? 'Pairs well with:' : 'Sobivad naabrid:'}</span>
              </span>
              {suggestedCompanions.good.slice(0, 4).map((gp) => {
                const gpLabel = getLocalizedPlantName(gp, language);
                return (
                  <button
                    key={gp.id}
                    type="button"
                    onClick={() => onSelectPlant(gp)}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-primary-soft,#E2ECE3)]/75 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold cursor-pointer hover:bg-[var(--kulv-primary-soft,#E2ECE3)] transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <BotanicalPlantIcon plantId={gp.id} plantName={gpLabel} plantIcon={gp.icon} size={15} ariaHidden />
                    <span>{gpLabel}</span>
                  </button>
                );
              })}
            </div>
          )}
          {suggestedCompanions.bad.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap text-[var(--kulv-danger-text,#8C1D18)]">
              <span className="inline-flex items-center gap-1 font-bold">
                <AlertTriangle size={12} aria-hidden="true" />
                <span>{isEn ? 'Avoid next to:' : 'Väldi kõrval:'}</span>
              </span>
              <span>
                {suggestedCompanions.bad
                  .slice(0, 4)
                  .map((bp) => getLocalizedPlantName(bp, language))
                  .join(' · ')}
              </span>
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
};

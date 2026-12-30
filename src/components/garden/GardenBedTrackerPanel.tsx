import React, { useMemo, useState } from 'react';
import { GardenBed, JournalEntry, Plant, SeasonWave } from '../../types';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import {
  BedTrackerFilter,
  BedTrackerSort,
  BedTrackerSummary,
  buildGardenTrackerSnapshot,
  filterAndSortBedSummaries
} from '../../logic/gardenTrackerEngine';
import { buildBedGeometrySvgPath } from '../../logic/bedGeometryEngine';
import { SeedActionType } from '../../logic/seedTransplantShoppingEngine';
import { BedHarvestSummary, calculateBedHarvestSummary } from '../../logic/harvestAnalytics';
import { BedRotationAudit, buildYardRotationAudit } from '../../logic/yardRotationAuditEngine';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { YardPresetArtwork } from './YardPresetArtwork';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Compass,
  Droplets,
  Grid,
  History,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Scale,
  Search,
  ShieldAlert,
  Sprout,
  X
} from 'lucide-react';

interface GardenBedTrackerPanelProps {
  beds: GardenBed[];
  allPlants: Plant[];
  journal?: JournalEntry[];
  language: 'et' | 'en';
  onOpenBedDesigner: (bedId: string) => void;
  onLocateBedOnMap: (bedId: string) => void;
  onOpenAddBed: () => void;
  onOpenQuickHarvest?: (bedId?: string) => void;
  onOpenFieldModeForBed?: (bedId: string) => void;
  onOpenRotationForBed?: (bedId: string) => void;
}

const BedShapeThumbnail: React.FC<{ summary: BedTrackerSummary }> = ({ summary }) => {
  const pad = 6;
  const box = 56;
  const maxDim = Math.max(0.6, summary.boundingWidthM, summary.boundingLengthM);
  const scale = (box - pad * 2) / maxDim;
  const shapeW = summary.boundingWidthM * scale;
  const shapeH = summary.boundingLengthM * scale;
  const tx = (box - shapeW) / 2;
  const ty = (box - shapeH) / 2;
  const pathD = buildBedGeometrySvgPath(summary.geometry, scale);

  return (
    <div className="w-14 h-14 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] flex items-center justify-center shrink-0">
      <svg viewBox={`0 0 ${box} ${box}`} className="w-12 h-12" aria-hidden="true">
        <g transform={`translate(${tx}, ${ty})`}>
          <path
            d={pathD}
            fillRule="evenodd"
            fill={summary.totalPlantings > 0 ? 'rgba(79, 107, 69, 0.34)' : 'rgba(121, 99, 79, 0.28)'}
            stroke={summary.totalPlantings > 0 ? 'var(--kulv-primary, #385A40)' : 'var(--kulv-border, #8E7F6B)'}
            strokeWidth={1.8}
          />
        </g>
      </svg>
    </div>
  );
};

export const GardenBedTrackerPanel: React.FC<GardenBedTrackerPanelProps> = ({
  beds,
  allPlants,
  journal = [],
  language,
  onOpenBedDesigner,
  onLocateBedOnMap,
  onOpenAddBed,
  onOpenQuickHarvest,
  onOpenFieldModeForBed,
  onOpenRotationForBed
}) => {
  const isEn = language === 'en';
  const selectedRegion = useCropRotationStore((s) => s.selectedRegion);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);
  const successionSlots = useCropRotationStore((s) => s.successionSlots);
  const historyRecords = useCropRotationStore((s) => s.historyRecords);

  const [filter, setFilter] = useState<BedTrackerFilter>('all');
  const [sort, setSort] = useState<BedTrackerSort>('next_action');
  const [query, setQuery] = useState('');
  const [layoutView, setLayoutView] = useState<'cards' | 'table'>('cards');

  const snapshot = useMemo(
    () =>
      buildGardenTrackerSnapshot({
        beds,
        allPlants,
        regionId: selectedRegion,
        year: selectedYear
      }),
    [beds, allPlants, selectedRegion, selectedYear]
  );

  const harvestByBedId = useMemo(() => {
    const map = new Map<string, BedHarvestSummary>();
    for (const bed of beds) {
      map.set(bed.id, calculateBedHarvestSummary(bed, journal, { year: selectedYear, allPlants }));
    }
    return map;
  }, [beds, journal, selectedYear, allPlants]);

  const rotationByBedId = useMemo(() => {
    const audit = buildYardRotationAudit({
      beds,
      allPlants,
      successionSlots,
      historyRecords,
      selectedYear
    });
    const map = new Map<string, BedRotationAudit>();
    for (const b of audit.beds) {
      map.set(b.bedId, b);
    }
    return map;
  }, [beds, allPlants, successionSlots, historyRecords, selectedYear]);

  const bedById = useMemo(() => {
    const map = new Map<string, GardenBed>();
    for (const bed of beds) {
      map.set(bed.id, bed);
    }
    return map;
  }, [beds]);

  const visibleBeds = useMemo(
    () => filterAndSortBedSummaries(snapshot.beds, { filter, query, sort }),
    [snapshot.beds, filter, query, sort]
  );

  const actionLabel = (action: SeedActionType): string => {
    if (action === 'indoor_sow') return isEn ? 'Start indoors' : 'Ettekasvatus';
    if (action === 'transplant_out') return isEn ? 'Transplant' : 'Istutus';
    if (action === 'plant_sets') return isEn ? 'Plant sets' : 'Mahapanek';
    return isEn ? 'Direct sow' : 'Otsekülv';
  };

  const waveShort = (w: SeasonWave): string => {
    if (w === 'spring') return isEn ? 'Spring' : 'Kevad';
    if (w === 'summer') return isEn ? 'Summer' : 'Suvi';
    return isEn ? 'Autumn' : 'Sügis';
  };

  return (
    <section
      data-testid="garden_bed_tracker_panel"
      aria-label={isEn ? 'Beds and season tracker' : 'Peenarde ja hooaja ülevaade'}
      className="flex flex-col gap-3 kulv-organic-enter"
    >
      {/* 1. Season Readiness KPI Strip (Single-Elevation, Hairline Divided) */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] kulv-herbarium-surface overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[var(--kulv-border,#C9BFA9)]/70">
          <div className="px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Active Beds' : 'Kasutuses peenrad'}
            </div>
            <div
              data-testid="tracker_kpi_beds"
              className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
            >
              {snapshot.plantedBedCount} / {snapshot.bedCount}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {snapshot.totalNetAreaM2.toFixed(2)} m² {isEn ? 'net soil' : 'kasvupinda'}
            </div>
          </div>

          <div className="px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? '3-Wave Coverage' : '3-laine jaotus'}
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-1">
              {snapshot.waveTotals.spring} · {snapshot.waveTotals.summer} · {snapshot.waveTotals.autumn}
            </div>
            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Spring · Summer · Autumn' : 'Kevad · Suvi · Sügis'}
            </div>
          </div>

          <div className="px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Next Frost-Adjusted Action' : 'Järgmine külvi- või istutusaeg'}
            </div>
            {snapshot.nextYardAction ? (
              <>
                <div className="text-sm font-bold text-[var(--kulv-primary,#385A40)] dark:text-[var(--kulv-primary,#A7C080)] mt-0.5 truncate">
                  <span className="font-mono tabular-nums">
                    {isEn ? snapshot.nextYardAction.labelEn : snapshot.nextYardAction.labelEt}
                  </span>{' '}
                  · {isEn ? snapshot.nextYardAction.plantNameEn : snapshot.nextYardAction.plantName}
                </div>
                <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                  {actionLabel(snapshot.nextYardAction.actionType)} · {snapshot.nextYardAction.bedName}
                </div>
              </>
            ) : (
              <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-1">
                {isEn ? 'Plant a bed to generate dates' : 'Lisa taimed kuupäevade arvutamiseks'}
              </div>
            )}
          </div>

          <div className="px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Soil & Seed Readiness' : 'Mulla ja seemnete maht'}
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-1">
              {snapshot.totalSoilLiters} L · {snapshot.totalSeedPackets} {isEn ? 'pkts' : 'pakki'}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {snapshot.totalPlantsPlanned} {isEn ? 'plants' : 'taime'}
              {snapshot.totalSeedlingPlugs > 0 &&
                ` · ${snapshot.totalSeedlingPlugs} ${isEn ? 'plugs' : 'istikut'}`}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Search, Status Filters, Sort & View Switch */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3.5 py-2.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[200px]">
            <Search
              size={14}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
            />
            <input
              type="text"
              data-testid="tracker_search_input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isEn ? 'Search bed or planted crop...' : 'Otsi peenart või istutatud kultuuri...'}
              aria-label={isEn ? 'Search beds or crops' : 'Otsi peenraid või taimi'}
              className="w-full pl-8 pr-8 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs text-[var(--kulv-text,#2A2E24)]"
            />
            {query && (
              <button
                type="button"
                aria-label={isEn ? 'Clear search' : 'Tühjenda otsing'}
                onClick={() => setQuery('')}
                className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-none cursor-pointer"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              aria-label={isEn ? 'Sort beds' : 'Sorteeri peenrad'}
              data-testid="tracker_sort_select"
              value={sort}
              onChange={(e) => setSort(e.target.value as BedTrackerSort)}
              className="px-2.5 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              <option value="next_action">{isEn ? 'Sort: Next Action' : 'Järjestus: Järgmine töö'}</option>
              <option value="name">{isEn ? 'Sort: Name' : 'Järjestus: Nimi'}</option>
              <option value="area">{isEn ? 'Sort: Net Area' : 'Järjestus: Pindala'}</option>
            </select>

            {/* Cards vs Table Switch */}
            <div
              role="group"
              aria-label={isEn ? 'Tracker layout' : 'Ülevaate paigutus'}
              className="inline-flex items-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 p-0.5"
            >
              <button
                type="button"
                data-testid="tracker_layout_cards_btn"
                aria-pressed={layoutView === 'cards'}
                aria-label={isEn ? 'Card view' : 'Kaardivaade'}
                onClick={() => setLayoutView('cards')}
                className={`p-2 min-h-[44px] min-w-[44px] rounded-md border-none cursor-pointer flex items-center justify-center kulv-spring-press ${
                  layoutView === 'cards'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <LayoutGrid size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="tracker_layout_table_btn"
                aria-pressed={layoutView === 'table'}
                aria-label={isEn ? 'Table view' : 'Tabelivaade'}
                onClick={() => setLayoutView('table')}
                className={`p-2 min-h-[44px] min-w-[44px] rounded-md border-none cursor-pointer flex items-center justify-center kulv-spring-press ${
                  layoutView === 'table'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <List size={15} aria-hidden="true" />
              </button>
            </div>

            {snapshot.bedCount === 0 && (
              <button
                type="button"
                data-testid="tracker_add_bed_btn"
                onClick={onOpenAddBed}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors kulv-spring-press"
              >
                <Plus size={14} aria-hidden="true" />
                <span>{isEn ? 'Add Bed' : 'Lisa peenar'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Status Filter Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all', et: `Kõik (${snapshot.bedCount})`, en: `All (${snapshot.bedCount})` },
              { id: 'planted', et: `Istutatud (${snapshot.plantedBedCount})`, en: `Planted (${snapshot.plantedBedCount})` },
              { id: 'empty', et: `Tühjad (${snapshot.emptyBedCount})`, en: `Needs Planting (${snapshot.emptyBedCount})` },
              { id: 'covered', et: `Kattega (${snapshot.coveredBedCount})`, en: `Covered (${snapshot.coveredBedCount})` }
            ] as Array<{ id: BedTrackerFilter; et: string; en: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`tracker_filter_${tab.id}`}
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 min-h-[44px] rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors kulv-spring-press ${
                filter === tab.id
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {isEn ? tab.en : tab.et}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Bed Tracker Cards or Compact Desktop Ledger */}
      {visibleBeds.length === 0 ? (
        <div
          data-testid="tracker_empty_state"
          className="rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-4 py-8 text-center flex flex-col items-center gap-2"
        >
          <Sprout size={22} className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true" />
          <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
            {snapshot.bedCount === 0
              ? isEn
                ? 'No beds in your yard yet'
                : 'Aias pole veel ühtegi peenart'
              : isEn
                ? 'No beds match your filter'
                : 'Ükski peenar ei vasta valitud filtrile'}
          </div>
          {snapshot.bedCount > 0 ? (
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setQuery('');
              }}
              className="mt-1 px-3 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer kulv-spring-press"
            >
              {isEn ? 'Reset filters' : 'Lähtesta filtrid'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAddBed}
              className="mt-1 px-3.5 py-2 min-h-[44px] rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold cursor-pointer kulv-spring-press"
            >
              {isEn ? 'Add your first bed' : 'Lisa esimene peenar'}
            </button>
          )}
        </div>
      ) : layoutView === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {visibleBeds.map((item) => (
            <article
              key={item.bedId}
              data-testid={`tracker_bed_card_${item.bedId}`}
              className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col justify-between overflow-hidden kulv-spring-card hover:border-[var(--kulv-primary,#4F6B45)]/65"
            >
              <div className="p-3.5 flex flex-col gap-3">
                {/* Top Identity Row with Unified Botanical Artwork (or True-Shape Silhouette for custom cutouts) */}
                <div className="flex items-start gap-3">
                  {(() => {
                    const sourceBed = bedById.get(item.bedId);
                    const isCustomShape =
                      item.cutoutCount > 0 || item.geometry.type !== 'rectangle';
                    if (isCustomShape) {
                      return <BedShapeThumbnail summary={item} />;
                    }
                    return (
                      <div className="w-14 h-14 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] flex items-center justify-center shrink-0">
                        <YardPresetArtwork
                          bedType={sourceBed?.type}
                          structure={sourceBed?.structure}
                          growingMethod={sourceBed?.growingMethod}
                          coverType={sourceBed?.coverType}
                          enclosureType={sourceBed?.features?.greenhouseTunnel?.enclosureType}
                          size="sm"
                          data-testid={`tracker_bed_artwork_${item.bedId}`}
                        />
                      </div>
                    );
                  })()}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                        {item.bedName}
                      </h3>
                      {item.irrigationEnabled && (
                        <Droplets
                          size={14}
                          className="text-[#2B7A9E] shrink-0"
                          aria-label={isEn ? 'Irrigation enabled' : 'Kastmine sees'}
                        />
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5 truncate">
                      {isEn ? item.structureLabelEn : item.structureLabelEt}
                      {' · '}
                      {isEn ? item.coverLabelEn : item.coverLabelEt}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-1">
                      {item.netAreaM2.toFixed(2)} m² · {item.totalVolumeLiters} L
                      {item.cutoutCount > 0 &&
                        ` · -${item.cutoutAreaM2.toFixed(2)} m² (${item.cutoutCount} ${
                          isEn ? 'cutout' : 'ava'
                        })`}
                    </div>
                  </div>
                </div>

                {/* 3-Wave Seasonal Progress Strip */}
                <div className="grid grid-cols-3 gap-1.5 pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/55">
                  {(['spring', 'summer', 'autumn'] as SeasonWave[]).map((w) => {
                    const waveData = item.waves[w];
                    const hasCrops = waveData.cellCount > 0;
                    return (
                      <div
                        key={w}
                        className={`rounded-lg px-2 py-1.5 border text-[11px] ${
                          hasCrops
                            ? 'border-[var(--kulv-primary,#4F6B45)]/45 bg-[var(--kulv-surface-muted,#EFE6D4)]/55 text-[var(--kulv-text,#2A2E24)]'
                            : 'border-dashed border-[var(--kulv-border,#C9BFA9)]/80 bg-transparent text-[var(--kulv-text-muted,#5F675A)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 font-semibold">
                          <span>{waveShort(w)}</span>
                          <span className="font-mono tabular-nums">{waveData.cellCount}</span>
                        </div>
                        <div className="mt-1 flex items-center gap-1 min-h-[18px]">
                          {hasCrops ? (
                            <span
                              role="img"
                              className="inline-flex items-center gap-1"
                              aria-label={(isEn ? waveData.cropNamesEn : waveData.cropNamesEt).join(', ')}
                            >
                              {waveData.cropNamesEt.slice(0, 3).map((cropNameEt, idx) => (
                                <BotanicalPlantIcon
                                  key={`${w}-${cropNameEt}-${idx}`}
                                  plantName={cropNameEt}
                                  plantIcon={waveData.cropIcons[idx]}
                                  size={16}
                                  ariaHidden
                                />
                              ))}
                            </span>
                          ) : (
                            <span className="truncate text-[11px]">{isEn ? 'Open' : 'Vaba'}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Next Action Line */}
                <div className="flex items-center gap-1.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  <CalendarClock size={14} className="text-[var(--kulv-primary,#385A40)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0" aria-hidden="true" />
                  {item.nextAction ? (
                    <span className="truncate">
                      <strong className="font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? item.nextAction.labelEn : item.nextAction.labelEt}
                      </strong>{' '}
                      · {actionLabel(item.nextAction.actionType)}:{' '}
                      {isEn ? item.nextAction.plantNameEn : item.nextAction.plantName}
                    </span>
                  ) : (
                    <span>
                      {isEn ? 'Ready for planting or 3-wave preset' : 'Valmis istutamiseks või 3-laine malliks'}
                    </span>
                  )}
                </div>

                {/* Live Season Harvest Yield Progress */}
                {(() => {
                  const h = harvestByBedId.get(item.bedId);
                  if (!h || (h.totalHarvests === 0 && h.expectedYieldKg === 0)) return null;
                  const pct = h.targetProgressPct !== null ? Math.min(100, h.targetProgressPct) : 0;
                  return (
                    <div
                      data-testid={`tracker_bed_harvest_${item.bedId}`}
                      className="flex flex-col gap-1 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/50"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                        <span className="text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1">
                          <Scale size={12} className="text-[var(--kulv-accent-strong,#8F3E14)]" aria-hidden="true" />
                          <span>
                            {h.totalWeightKg.toFixed(2)} kg
                            {h.expectedYieldKg > 0 ? ` / ${h.expectedYieldKg.toFixed(1)} kg` : ''}
                          </span>
                        </span>
                        <span className="font-semibold text-[var(--kulv-primary,#385A40)] dark:text-[var(--kulv-primary,#A7C080)]">
                          {h.yieldPerSqmKg.toFixed(2)} kg/m²
                        </span>
                      </div>
                      {h.expectedYieldKg > 0 && (
                        <div className="w-full h-1.5 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--kulv-primary,#4F6B45)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Compact Unboxed Crop Rotation Health & Next-Season Cue */}
                {(() => {
                  const rot = rotationByBedId.get(item.bedId);
                  if (!rot) return null;
                  const topRec = rot.recommendations[0];
                  const isConflict = rot.status === 'conflict';
                  const isCaution = rot.status === 'caution';
                  const isSynergy = rot.status === 'synergy';
                  const textColor = isConflict
                    ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                    : isCaution
                      ? 'text-[var(--kulv-warning-text,#92400E)]'
                      : isSynergy || rot.status === 'safe'
                        ? 'text-[var(--kulv-primary,#385A40)] dark:text-[var(--kulv-primary,#A7C080)]'
                        : 'text-[var(--kulv-text-muted,#5F675A)]';

                  const summaryText = isConflict
                    ? isEn
                      ? `Rotation conflict (${rot.dangerCount})`
                      : `Külvikorra konflikt (${rot.dangerCount})`
                    : isCaution
                      ? isEn
                        ? 'Rotation caution'
                        : 'Külvikorra märkus'
                      : isSynergy
                        ? isEn
                          ? 'Nitrogen boost'
                          : 'Lämmastikusünergia'
                        : rot.status === 'no_history'
                          ? isEn
                            ? 'No bed history'
                            : 'Ajalugu puudub'
                          : isEn
                            ? 'Rotation balanced'
                            : 'Külvikord korras';

                  const nextCue = topRec
                    ? isEn
                      ? `Next: ${topRec.familyNameEn}`
                      : `Järgmine: ${topRec.familyNameEt}`
                    : '';

                  return (
                    <div
                      data-testid={`tracker_bed_rotation_${item.bedId}`}
                      className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/50 text-[11px]"
                    >
                      <span className={`inline-flex items-center gap-1 min-w-0 font-semibold ${textColor}`}>
                        {isConflict ? (
                          <AlertTriangle size={12} aria-hidden="true" className="shrink-0" />
                        ) : isCaution ? (
                          <ShieldAlert size={12} aria-hidden="true" className="shrink-0" />
                        ) : isSynergy ? (
                          <Sprout size={12} aria-hidden="true" className="shrink-0" />
                        ) : rot.status === 'no_history' ? (
                          <History size={12} aria-hidden="true" className="shrink-0" />
                        ) : (
                          <CheckCircle2 size={12} aria-hidden="true" className="shrink-0" />
                        )}
                        <span className="truncate">
                          {summaryText}
                          {nextCue ? ` · ${nextCue}` : ''}
                        </span>
                      </span>
                      {onOpenRotationForBed && (
                        <button
                          type="button"
                          data-testid={`tracker_open_rotation_${item.bedId}`}
                          onClick={() => onOpenRotationForBed(item.bedId)}
                          className="min-h-[44px] px-1.5 bg-transparent border-none text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer kulv-spring-press"
                        >
                          {isEn ? 'Rotation' : 'Külvikord'}
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Card Action Footer */}
              <div className="px-3.5 py-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/65 bg-[var(--kulv-bg,#FAF6ED)]/55 flex items-center gap-2">
                <button
                  type="button"
                  data-testid={`tracker_open_designer_${item.bedId}`}
                  onClick={() => onOpenBedDesigner(item.bedId)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold whitespace-nowrap cursor-pointer kulv-spring-press"
                >
                  <Grid size={14} aria-hidden="true" />
                  <span>{isEn ? 'Open Designer' : 'Ava peenar'}</span>
                </button>
                {onOpenQuickHarvest && (
                  <button
                    type="button"
                    data-testid={`tracker_log_harvest_${item.bedId}`}
                    onClick={() => onOpenQuickHarvest(item.bedId)}
                    aria-label={isEn ? `Log harvest for ${item.bedName}` : `Lisa saak: ${item.bedName}`}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer kulv-spring-press"
                  >
                    <Scale size={14} aria-hidden="true" />
                    <span>{isEn ? 'Harvest' : 'Saak'}</span>
                  </button>
                )}
                {onOpenFieldModeForBed && (
                  <button
                    type="button"
                    data-testid={`tracker_field_mode_${item.bedId}`}
                    onClick={() => onOpenFieldModeForBed(item.bedId)}
                    aria-label={isEn ? `Walk ${item.bedName} in Field Mode` : `Ava ${item.bedName} põllurežiimis`}
                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary,#4F6B45)] hover:border-[var(--kulv-primary,#4F6B45)] shrink-0 cursor-pointer kulv-spring-press"
                  >
                    <Compass size={16} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  data-testid={`tracker_locate_map_${item.bedId}`}
                  onClick={() => onLocateBedOnMap(item.bedId)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer kulv-spring-press"
                >
                  <MapPin size={14} aria-hidden="true" />
                  <span>{isEn ? 'On Map' : 'Kaardil'}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        /* Compact Desktop Ledger Table */
        <div
          data-testid="tracker_table_view"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-x-auto"
        >
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-bg,#FAF6ED)]/65 text-[11px] text-[var(--kulv-text-muted,#5F675A)] text-left">
                <th scope="col" className="py-2.5 px-3 font-semibold">{isEn ? 'Bed' : 'Peenar'}</th>
                <th scope="col" className="py-2.5 px-2 font-semibold text-right">{isEn ? 'Net Area & Soil' : 'Pindala ja muld'}</th>
                <th scope="col" className="py-2.5 px-2 font-semibold text-center">{isEn ? 'Sp / Su / Au' : 'Ke / Su / Sü'}</th>
                <th scope="col" className="py-2.5 px-2 font-semibold text-right">{isEn ? 'Yield' : 'Saak'}</th>
                <th scope="col" className="py-2.5 px-2 font-semibold">{isEn ? 'Rotation' : 'Külvikord'}</th>
                <th scope="col" className="py-2.5 px-2 font-semibold">{isEn ? 'Next Action' : 'Järgmine töö'}</th>
                <th scope="col" className="py-2.5 px-3 font-semibold text-right">{isEn ? 'Actions' : 'Tegevused'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/50">
              {visibleBeds.map((item) => {
                const h = harvestByBedId.get(item.bedId);
                const rot = rotationByBedId.get(item.bedId);
                const isConflict = rot?.status === 'conflict';
                const isCaution = rot?.status === 'caution';
                const isSynergy = rot?.status === 'synergy';
                const rotClass = isConflict
                  ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                  : isCaution
                    ? 'text-[var(--kulv-warning-text,#92400E)]'
                    : isSynergy || rot?.status === 'safe'
                      ? 'text-[var(--kulv-primary,#385A40)] dark:text-[var(--kulv-primary,#A7C080)]'
                      : 'text-[var(--kulv-text-muted,#5F675A)]';
                const rotLabel = !rot
                  ? '—'
                  : isConflict
                    ? isEn
                      ? `Conflict (${rot.dangerCount})`
                      : `Konflikt (${rot.dangerCount})`
                    : isCaution
                      ? isEn
                        ? 'Caution'
                        : 'Ettevaatust'
                      : isSynergy
                        ? isEn
                          ? 'Nitrogen boost'
                          : 'Lämmastikusünergia'
                        : rot.status === 'no_history'
                          ? isEn
                            ? 'No history'
                            : 'Ajalugu puudub'
                          : isEn
                            ? 'Balanced'
                            : 'Tasakaalus';
                const topRec = rot?.recommendations[0];

                return (
                  <tr key={item.bedId}>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-[var(--kulv-text,#2A2E24)]">{item.bedName}</div>
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? item.structureLabelEn : item.structureLabelEt} ·{' '}
                        {isEn ? item.coverLabelEn : item.coverLabelEt}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap text-[var(--kulv-text,#2A2E24)]">
                      <div>{item.netAreaM2.toFixed(2)} m²</div>
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">{item.totalVolumeLiters} L</div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums whitespace-nowrap text-[var(--kulv-text,#2A2E24)]">
                      {item.waves.spring.cellCount} / {item.waves.summer.cellCount} / {item.waves.autumn.cellCount}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                      {h && (h.totalHarvests > 0 || h.expectedYieldKg > 0) ? (
                        <div>
                          <div className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                            {h.totalWeightKg.toFixed(2)} kg
                          </div>
                          <div className="text-[11px] text-[var(--kulv-primary,#385A40)] dark:text-[var(--kulv-primary,#A7C080)]">
                            {h.yieldPerSqmKg.toFixed(2)} kg/m²
                          </div>
                        </div>
                      ) : (
                        <span className="text-[var(--kulv-text-muted,#5F675A)]">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <div className={`inline-flex items-center gap-1 font-semibold ${rotClass}`}>
                        {isConflict ? (
                          <AlertTriangle size={12} aria-hidden="true" className="shrink-0" />
                        ) : isCaution ? (
                          <ShieldAlert size={12} aria-hidden="true" className="shrink-0" />
                        ) : isSynergy ? (
                          <Sprout size={12} aria-hidden="true" className="shrink-0" />
                        ) : rot?.status === 'no_history' ? (
                          <History size={12} aria-hidden="true" className="shrink-0" />
                        ) : (
                          <CheckCircle2 size={12} aria-hidden="true" className="shrink-0" />
                        )}
                        <span>{rotLabel}</span>
                      </div>
                      {topRec && (
                        <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                          {isEn ? `Next: ${topRec.familyNameEn}` : `Järgmine: ${topRec.familyNameEt}`}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-[var(--kulv-text-muted,#5F675A)]">
                      {item.nextAction ? (
                        <span className="whitespace-nowrap">
                          <strong className="font-mono tabular-nums text-[var(--kulv-primary,#385A40)] dark:text-[var(--kulv-primary,#A7C080)]">
                            {isEn ? item.nextAction.labelEn : item.nextAction.labelEt}
                          </strong>{' '}
                          · {isEn ? item.nextAction.plantNameEn : item.nextAction.plantName}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenBedDesigner(item.bedId)}
                          className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold cursor-pointer kulv-spring-press"
                        >
                          {isEn ? 'Open' : 'Ava'}
                        </button>
                        {onOpenQuickHarvest && (
                          <button
                            type="button"
                            data-testid={`tracker_table_harvest_${item.bedId}`}
                            onClick={() => onOpenQuickHarvest(item.bedId)}
                            className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] text-xs font-semibold cursor-pointer kulv-spring-press"
                          >
                            {isEn ? 'Harvest' : 'Saak'}
                          </button>
                        )}
                        {onOpenRotationForBed && (
                          <button
                            type="button"
                            data-testid={`tracker_table_rotation_${item.bedId}`}
                            onClick={() => onOpenRotationForBed(item.bedId)}
                            className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary,#385A40)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold cursor-pointer kulv-spring-press"
                          >
                            {isEn ? 'Rotation' : 'Külvikord'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onLocateBedOnMap(item.bedId)}
                          className="px-2.5 py-1.5 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer kulv-spring-press"
                        >
                          {isEn ? 'Map' : 'Kaart'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

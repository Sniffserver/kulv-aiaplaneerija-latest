import React, { useState, useEffect, useMemo, useRef } from 'react';
import { GARDEN_ENTITY_PRESETS, EntityPreset } from '../../data/gardenEntityPresets';
import { GardenBed, Plant } from '../../types';
import { CompanionEngine, CompanionRecommendation } from '../../logic/companionEngine';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';
import { useComfortPreferences } from '../../hooks/useComfortPreferences';
import { useIsMobileViewport } from '../../hooks/useIsMobileViewport';
import { YardPresetArtwork } from './YardPresetArtwork';
import { formatDimensionsM, formatLocaleNumber, formatLocalizedCount } from '../../i18n/localeFormat';
import {
  Plus,
  Home,
  Sprout,
  Shovel,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Search,
  X,
  Sun,
  Info,
  SlidersHorizontal
} from 'lucide-react';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1';

export interface YardObjectDockProps {
  onAddPreset: (preset: EntityPreset) => void;
  onDragStartPreset?: (e: React.DragEvent, preset: EntityPreset) => void;
  advancedMode?: boolean;
  selectedBed?: GardenBed | null;
  selectedEntityId?: string | null;
  beds?: GardenBed[];
  plants?: Plant[];
  language?: 'et' | 'en';
}

type TabKey = 'growing' | 'structures' | 'infrastructure';
type GrowingFilterKey = 'all' | 'beds' | 'trees_shrubs' | 'herbs_flowers';

interface PresetCompanionFeedback {
  status: 'beneficial' | 'incompatible' | 'neutral';
  label: string;
  detail?: string;
  source?: string;
}

const COMPACT_DOCK_LABELS: Record<string, { et: string; en: string }> = {
  preset_greenhouse: { et: 'Kasvuhoone', en: 'Greenhouse' },
  preset_cold_frame: { et: 'Külmkasvu', en: 'Cold Frame' },
  preset_raised_bed: { et: 'Kõrgpeenar', en: 'Raised Bed' },
  preset_hugelkultur_bed: { et: 'Soojapeenar', en: 'Hugelkultur' },
  preset_inground_bed: { et: 'Avamaa', en: 'In-Ground' },
  preset_pot: { et: 'Terrassikast', en: 'Planter Box' },
  preset_tall_raised_bed: { et: 'Jalgadel kast', en: 'Tall Bed' },
  preset_vertical_bed: { et: 'Vertikaalpeenar', en: 'Vertical Bed' },
  preset_polytunnel: { et: 'Kiletunnel', en: 'Polytunnel' },
  preset_terraced_bed: { et: 'Terrasspeenar', en: 'Terraced Bed' },
  preset_perennial_bed: { et: 'Püsipeenar', en: 'Perennial Bed' },
  preset_nodig_bed: { et: 'No-Dig peenar', en: 'No-Dig Bed' },
  preset_square_foot_bed: { et: 'Ruutjalapeenar', en: 'Sq-Foot Bed' },
  preset_keyhole_bed: { et: 'Võtmeauk', en: 'Keyhole Bed' }
};

function getPresetTitle(preset: EntityPreset, language: 'et' | 'en'): string {
  return language === 'en' && preset.nameEn ? preset.nameEn : preset.name;
}

function getCompactPresetLabel(preset: EntityPreset, language: 'et' | 'en'): string {
  const mapped = COMPACT_DOCK_LABELS[preset.id];
  if (mapped) return language === 'en' ? mapped.en : mapped.et;
  return getPresetTitle(preset, language);
}

function getPresetDescription(preset: EntityPreset, language: 'et' | 'en'): string {
  return language === 'en' && preset.descriptionEn ? preset.descriptionEn : preset.description;
}

function getSunLabel(sunNeed: EntityPreset['sunNeed'], language: 'et' | 'en'): string | null {
  if (!sunNeed) return null;
  if (sunNeed === 'full') return language === 'en' ? 'Full sun' : 'Täispäike';
  if (sunNeed === 'partial') return language === 'en' ? 'Part shade' : 'Poolvari';
  return language === 'en' ? 'Shade' : 'Vari';
}

function evaluatePresetCompanions(
  preset: EntityPreset,
  targetCrops: { plantId: string; plantName: string }[],
  allPlants: Plant[],
  contextLabel: string,
  language: 'et' | 'en'
): PresetCompanionFeedback | null {
  const candidateIds = preset.companionPlantIds || [];
  if (candidateIds.length === 0 || targetCrops.length === 0) return null;

  const beneficial: CompanionRecommendation[] = [];
  const incompatible: CompanionRecommendation[] = [];

  for (const candId of candidateIds) {
    for (const crop of targetCrops) {
      const rec = CompanionEngine.evaluatePair(candId, crop.plantId, allPlants, language);
      if (rec.classification === 'beneficial') {
        beneficial.push(rec);
      } else if (rec.classification === 'incompatible') {
        incompatible.push(rec);
      }
    }
  }

  if (incompatible.length > 0) {
    const first = incompatible[0];
    return {
      status: 'incompatible',
      label:
        language === 'en'
          ? `Caution with ${first.plantB} (${contextLabel})`
          : `Ettevaatust: ${first.plantB} (${contextLabel})`,
      detail: first.explanation,
      source: first.source
    };
  }

  if (beneficial.length > 0) {
    const first = beneficial[0];
    return {
      status: 'beneficial',
      label:
        language === 'en'
          ? `Good companion for ${first.plantB}`
          : `Soodne kaaslane: ${first.plantB}`,
      detail: first.explanation,
      source: first.source
    };
  }

  return null;
}

export const YardObjectDock: React.FC<YardObjectDockProps> = ({
  onAddPreset,
  onDragStartPreset,
  advancedMode = false,
  selectedBed = null,
  selectedEntityId = null,
  beds = [],
  plants = [],
  language = 'et'
}) => {
  const { calmFocusMode } = useComfortPreferences();
  const isMobile = useIsMobileViewport();
  const [activeTab, setActiveTab] = useState<TabKey>('growing');
  // Compact single-row quick-add strip by default so the 2D garden map stays immediately above the fold.
  const [isCatalogExpanded, setIsCatalogExpanded] = useState<boolean>(false);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [growingFilter, setGrowingFilter] = useState<GrowingFilterKey>('all');
  const [onlyGoodCompanions, setOnlyGoodCompanions] = useState<boolean>(false);
  const [expandedPresetId, setExpandedPresetId] = useState<string | null>(null);

  const tabButtonRefs = useRef<Partial<Record<TabKey, HTMLButtonElement | null>>>({});
  const subFilterRefs = useRef<Partial<Record<GrowingFilterKey, HTMLButtonElement | null>>>({});
  const prevSelectionRef = useRef<string | null>(selectedEntityId ?? selectedBed?.id ?? null);

  useEffect(() => {
    if (calmFocusMode) {
      setIsCatalogExpanded(false);
    }
  }, [calmFocusMode]);

  // Auto-collapse dock and expanded catalog on mobile when a yard bed or entity is selected
  useEffect(() => {
    const currentSelection = selectedEntityId ?? selectedBed?.id ?? null;
    if (isMobile && currentSelection && currentSelection !== prevSelectionRef.current) {
      setIsCollapsed(true);
      setIsCatalogExpanded(false);
    }
    prevSelectionRef.current = currentSelection;
  }, [isMobile, selectedEntityId, selectedBed?.id]);

  // Reset back to unified Plants & Beds tab whenever Advanced Mode is turned off
  useEffect(() => {
    if (!advancedMode && activeTab !== 'growing') {
      setActiveTab('growing');
    }
  }, [advancedMode, activeTab]);

  // Distinct active crops in selected bed (preferred) or across all garden beds
  const { targetCrops, contextLabel } = useMemo(() => {
    const map = new Map<string, { plantId: string; plantName: string }>();
    if (selectedBed && selectedBed.plantings && selectedBed.plantings.length > 0) {
      for (const cell of selectedBed.plantings) {
        if (!map.has(cell.plantId)) {
          map.set(cell.plantId, { plantId: cell.plantId, plantName: cell.plantName });
        }
      }
      return {
        targetCrops: Array.from(map.values()),
        contextLabel: selectedBed.name
      };
    }

    for (const bed of beds) {
      for (const cell of bed.plantings || []) {
        if (!map.has(cell.plantId)) {
          map.set(cell.plantId, { plantId: cell.plantId, plantName: cell.plantName });
        }
      }
    }
    return {
      targetCrops: Array.from(map.values()),
      contextLabel: language === 'en' ? 'garden beds' : 'aia peenrad'
    };
  }, [selectedBed, beds, language]);

  const unifiedGrowingPresets = useMemo(
    () => [...(GARDEN_ENTITY_PRESETS.beds || []), ...(GARDEN_ENTITY_PRESETS.plants || [])],
    []
  );

  // Compact 2-row grid presets showing all 14 bed types for instant 1-tap adding & drag-and-drop
  const quickAddBedPresets = useMemo(
    () => GARDEN_ENTITY_PRESETS.beds || [],
    []
  );

  const companionFeedbackById = useMemo(() => {
    const map = new Map<string, PresetCompanionFeedback | null>();
    for (const preset of unifiedGrowingPresets) {
      map.set(preset.id, evaluatePresetCompanions(preset, targetCrops, plants, contextLabel, language));
    }
    return map;
  }, [unifiedGrowingPresets, targetCrops, plants, contextLabel, language]);

  const tabs = useMemo(() => {
    const base: { key: TabKey; label: string; icon: React.ReactNode }[] = [
      {
        key: 'growing',
        label: language === 'en' ? 'Plants & Beds' : 'Taimed ja peenrad',
        icon: <Sprout size={16} aria-hidden="true" />
      }
    ];

    if (advancedMode) {
      base.push(
        {
          key: 'structures',
          label: language === 'en' ? 'Buildings' : 'Ehitised',
          icon: <Home size={16} aria-hidden="true" />
        },
        {
          key: 'infrastructure',
          label: language === 'en' ? 'Infrastructure & Water' : 'Taristu ja vesi',
          icon: <Shovel size={16} aria-hidden="true" />
        }
      );
    }

    return base;
  }, [advancedMode, language]);

  const rawTabPresets: EntityPreset[] = useMemo(() => {
    if (activeTab === 'growing') return unifiedGrowingPresets;
    return GARDEN_ENTITY_PRESETS[activeTab] || [];
  }, [activeTab, unifiedGrowingPresets]);

  const filteredPresets = useMemo(() => {
    const q = normalizeEstonianSearch(searchQuery);

    return rawTabPresets.filter((preset) => {
      if (activeTab === 'growing' && growingFilter !== 'all') {
        const group = preset.subGroup || (preset.category === 'bed' ? 'beds' : 'trees_shrubs');
        if (group !== growingFilter) return false;
      }

      if (activeTab === 'growing' && onlyGoodCompanions && targetCrops.length > 0) {
        const fb = companionFeedbackById.get(preset.id);
        if (!fb || fb.status !== 'beneficial') return false;
      }

      if (!q) return true;
      const haystack = normalizeEstonianSearch(
        [
          preset.name,
          preset.nameEn || '',
          preset.description,
          preset.descriptionEn || '',
          preset.companionSummaryEt || '',
          preset.companionSummaryEn || '',
          ...(preset.companionPlantIds || [])
        ].join(' ')
      );
      return haystack.includes(q);
    });
  }, [rawTabPresets, activeTab, growingFilter, onlyGoodCompanions, targetCrops.length, companionFeedbackById, searchQuery]);

  const isGroupedGrowingView =
    activeTab === 'growing' && growingFilter === 'all' && !searchQuery.trim() && !onlyGoodCompanions;

  const bedPresetsSection = useMemo(
    () => (isGroupedGrowingView ? filteredPresets.filter((p) => p.category === 'bed') : []),
    [isGroupedGrowingView, filteredPresets]
  );

  const plantPresetsSection = useMemo(
    () => (isGroupedGrowingView ? filteredPresets.filter((p) => p.category !== 'bed') : []),
    [isGroupedGrowingView, filteredPresets]
  );

  const subFilterOptions: { key: GrowingFilterKey; label: string }[] = [
    { key: 'all', label: language === 'en' ? 'All' : 'Kõik' },
    { key: 'beds', label: language === 'en' ? 'Beds & Greenhouse' : 'Peenrad ja kasvuhoone' },
    { key: 'trees_shrubs', label: language === 'en' ? 'Trees & Shrubs' : 'Puud ja põõsad' },
    { key: 'herbs_flowers', label: language === 'en' ? 'Herbs & Companions' : 'Ürdid ja seltsilistaimed' }
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentKey: TabKey) => {
    const idx = tabs.findIndex((t) => t.key === currentKey);
    if (idx === -1) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      const nextKey = tabs[nextIdx].key;
      setActiveTab(nextKey);
      tabButtonRefs.current[nextKey]?.focus();
    }
  };

  const handleSubFilterKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentKey: GrowingFilterKey) => {
    const idx = subFilterOptions.findIndex((o) => o.key === currentKey);
    if (idx === -1) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % subFilterOptions.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + subFilterOptions.length) % subFilterOptions.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = subFilterOptions.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      const nextKey = subFilterOptions[nextIdx].key;
      setGrowingFilter(nextKey);
      subFilterRefs.current[nextKey]?.focus();
    }
  };

  const renderPresetCard = (preset: EntityPreset) => {
    const title = getPresetTitle(preset, language);
    const description = getPresetDescription(preset, language);
    const sunLabel = getSunLabel(preset.sunNeed, language);
    const companionSummary =
      language === 'en' ? preset.companionSummaryEn || preset.companionSummaryEt : preset.companionSummaryEt;
    const liveFeedback = activeTab === 'growing' ? companionFeedbackById.get(preset.id) : null;
    const isExpanded = expandedPresetId === preset.id;

    return (
      <div
        key={preset.id}
        draggable
        onDragStart={(e) => onDragStartPreset && onDragStartPreset(e, preset)}
        data-testid={`preset_card_${preset.id}`}
        className="flex flex-col rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] transition-colors duration-150 hover:border-[var(--kulv-border-hover,#8FA47E)] kulv-spring-card"
      >
        <div className="flex items-center justify-between gap-2 p-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1 cursor-grab active:cursor-grabbing">
            <YardPresetArtwork
              presetId={preset.id}
              category={preset.category}
              subType={preset.subType}
              subGroup={preset.subGroup}
              bedType={preset.bedData?.type}
              structure={preset.bedData?.structure}
              growingMethod={preset.bedData?.growingMethod}
              coverType={preset.bedData?.coverType}
              enclosureType={preset.bedData?.features?.greenhouseTunnel?.enclosureType}
              fallbackEmoji={preset.icon}
              size="md"
              data-testid={`preset_artwork_${preset.id}`}
            />

            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-[var(--kulv-text,#2A2E24)] truncate">{title}</div>
              <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] truncate mt-0.5">
                {formatDimensionsM(preset.defaultWidth, preset.defaultLength, language)} ·{' '}
                {language === 'en' ? 'H' : 'K'} {formatLocaleNumber(preset.defaultHeight, language)} m
                {sunLabel ? ` · ${sunLabel}` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {(description || companionSummary || liveFeedback?.detail) && (
              <button
                type="button"
                onClick={() => setExpandedPresetId((prev) => (prev === preset.id ? null : preset.id))}
                data-testid={`preset_info_toggle_${preset.id}`}
                aria-expanded={isExpanded}
                aria-label={
                  language === 'en' ? `Companion and size details for ${title}` : `Üksikasjad ja kaaslased: ${title}`
                }
                className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center cursor-pointer shrink-0 transition-colors duration-150 kulv-spring-press ${FOCUS_RING}`}
              >
                <Info size={16} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onAddPreset(preset)}
              data-testid={`preset_add_${preset.id}`}
              title={language === 'en' ? `Add to garden: ${title}` : `Lisa aeda: ${title}`}
              aria-label={language === 'en' ? `Add ${title}` : `Lisa ${title}`}
              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary,#4F6B45)] hover:text-[var(--kulv-button-text,#FFFFFF)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center justify-center cursor-pointer shrink-0 transition-colors duration-150 kulv-spring-press ${FOCUS_RING}`}
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Concise inline companion signal (always icon + text, never color alone) */}
        {liveFeedback && (
          <div
            data-testid={`preset_companion_hint_${preset.id}`}
            className={`mx-2.5 mb-2 px-2 py-1 rounded-md flex items-center gap-1.5 text-[11px] font-semibold leading-snug ${
              liveFeedback.status === 'incompatible'
                ? 'bg-[var(--kulv-accent-soft,#F3D8C2)]/65 text-[var(--kulv-danger-text,#8C1D18)]'
                : 'bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
            }`}
          >
            {liveFeedback.status === 'incompatible' ? (
              <AlertTriangle size={12} className="shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={12} className="shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{liveFeedback.label}</span>
          </div>
        )}

        {/* Expandable agronomic description & companion guidance */}
        {isExpanded && (
          <div
            data-testid={`preset_details_${preset.id}`}
            className="mx-2.5 mb-2.5 pt-2 border-t border-[var(--kulv-border,#C9BFA9)] text-[11px] leading-relaxed text-[var(--kulv-text-muted,#5F675A)] flex flex-col gap-1.5 kulv-organic-enter"
          >
            <p className="m-0 text-[var(--kulv-text,#2A2E24)]">{description}</p>
            {preset.sunNeed && (
              <div className="flex items-center gap-1.5">
                <Sun size={12} className="shrink-0 text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>
                  {language === 'en' ? 'Light:' : 'Valgus:'} {sunLabel}
                </span>
              </div>
            )}
            {companionSummary && (
              <div className="flex items-start gap-1.5 text-[var(--kulv-text,#2A2E24)]">
                <Sprout size={12} className="shrink-0 mt-0.5 text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>{companionSummary}</span>
              </div>
            )}
            {liveFeedback?.detail && (
              <div className="p-2 rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]">
                <div className="font-semibold mb-0.5">{liveFeedback.label}</div>
                <div>{liveFeedback.detail}</div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      data-testid="yard_object_dock"
      aria-label={language === 'en' ? 'Yard object dock' : 'Aiaobjektide dokk'}
      className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col overflow-hidden"
    >
      {/* Herbarium Header Row */}
      <div
        className={`kulv-herbarium-surface flex items-center justify-between gap-2 px-3 py-1 bg-[var(--kulv-surface-muted,#EFE6D4)] ${
          isCollapsed ? '' : 'border-b border-[var(--kulv-border,#C9BFA9)]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Sprout size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
          <span className="font-serif-display text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
            {language === 'en' ? 'Add to garden' : 'Lisa aeda'}
          </span>
          <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            ·{' '}
            {formatLocalizedCount(quickAddBedPresets.length, language, {
              etSingular: 'peenratüüp',
              etPartitive: 'peenratüüpi',
              enSingular: 'bed type',
              enPlural: 'bed types'
            })}{' '}
            ·{' '}
            {formatLocalizedCount(unifiedGrowingPresets.length, language, {
              etSingular: 'mall',
              etPartitive: 'malli',
              enSingular: 'preset',
              enPlural: 'presets'
            })}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isCollapsed && (
            <button
              type="button"
              onClick={() => setIsCatalogExpanded((prev) => !prev)}
              data-testid="dock_expand_catalog_btn"
              aria-expanded={isCatalogExpanded}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer whitespace-nowrap shrink-0 transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              <Search size={13} aria-hidden="true" />
              <span>
                {isCatalogExpanded
                  ? language === 'en'
                    ? 'Compact bar'
                    : 'Kompaktne riba'
                  : language === 'en'
                    ? 'Browse all & search'
                    : 'Sirvi kõiki ja otsi'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            data-testid="dock_collapse_toggle"
            aria-expanded={!isCollapsed}
            aria-label={
              language === 'en'
                ? isCollapsed
                  ? 'Expand object dock'
                  : 'Collapse object dock'
                : isCollapsed
                  ? 'Laienda objektide dokk'
                  : 'Ahenda objektide dokk'
            }
            className={`inline-flex items-center gap-1 min-h-[44px] px-2.5 rounded-lg text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] bg-transparent border-0 cursor-pointer whitespace-nowrap shrink-0 kulv-spring-press ${FOCUS_RING}`}
          >
            <span>{isCollapsed ? (language === 'en' ? 'Open' : 'Ava') : language === 'en' ? 'Hide' : 'Peida'}</span>
            {isCollapsed ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Compact 2-Row Grid of All Bed Types (keeps 2D garden canvas immediately above the fold) */}
      {!isCollapsed && !isCatalogExpanded && (
        <div
          data-testid="dock_compact_strip"
          className="px-3 py-2.5 grid grid-rows-2 grid-flow-col auto-cols-[max-content] gap-2 overflow-x-auto bg-[var(--kulv-surface,#FFFDF8)]"
        >
          {quickAddBedPresets.map((preset) => {
            const title = getPresetTitle(preset, language);
            const compactLabel = getCompactPresetLabel(preset, language);
            return (
              <div
                key={preset.id}
                draggable
                onDragStart={(e) => onDragStartPreset && onDragStartPreset(e, preset)}
                data-testid={`preset_card_${preset.id}`}
                title={title}
                className="inline-flex items-center justify-between gap-2.5 pl-2 pr-1 py-1 min-w-[196px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/55 hover:border-[var(--kulv-primary,#4F6B45)] shrink-0 transition-colors"
              >
                <div className="flex items-center gap-2 shrink-0">
                  <YardPresetArtwork
                    presetId={preset.id}
                    category={preset.category}
                    subType={preset.subType}
                    subGroup={preset.subGroup}
                    bedType={preset.bedData?.type}
                    structure={preset.bedData?.structure}
                    growingMethod={preset.bedData?.growingMethod}
                    coverType={preset.bedData?.coverType}
                    enclosureType={preset.bedData?.features?.greenhouseTunnel?.enclosureType}
                    fallbackEmoji={preset.icon}
                    size="sm"
                    loading="eager"
                    data-testid={`compact_artwork_${preset.id}`}
                  />
                  <div className="flex flex-col leading-tight cursor-grab shrink-0">
                    <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                      {compactLabel}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                      {formatDimensionsM(preset.defaultWidth, preset.defaultLength, language)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onAddPreset(preset)}
                  data-testid={`preset_add_${preset.id}`}
                  title={language === 'en' ? `Add to garden: ${title}` : `Lisa aeda: ${title}`}
                  aria-label={language === 'en' ? `Add ${title}` : `Lisa ${title}`}
                  className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary,#4F6B45)] hover:text-[var(--kulv-button-text,#FFFFFF)] flex items-center justify-center cursor-pointer shrink-0 transition-colors kulv-spring-press ${FOCUS_RING}`}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Searchable Catalog (Progressive Disclosure) */}
      {!isCollapsed && isCatalogExpanded && (
        <div className="kulv-organic-enter flex flex-col">
          {/* Category Tabs (shown only in Advanced Mode where Buildings / Infrastructure are unlocked) */}
          {advancedMode && (
            <div
              role="tablist"
              aria-label={language === 'en' ? 'Yard object categories' : 'Aiaobjektide kategooriad'}
              className="flex items-center border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-x-auto"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    ref={(el) => {
                      tabButtonRefs.current[tab.key] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.key)}
                    onKeyDown={(e) => handleTabKeyDown(e, tab.key)}
                    data-testid={`dock_tab_${tab.key}`}
                    className={`inline-flex items-center gap-1.5 px-3.5 min-h-[44px] text-xs whitespace-nowrap shrink-0 border-0 border-b-2 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                      isActive
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold'
                        : 'border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Unified Taimestik & Peenrad Search + Sub-Filters */}
          {activeTab === 'growing' && (
            <div className="flex flex-col gap-2 px-3 pt-2.5 pb-2 border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search
                    size={15}
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape' && searchQuery) {
                        e.preventDefault();
                        setSearchQuery('');
                      }
                    }}
                    data-testid="dock_search_input"
                    aria-label={
                      language === 'en'
                        ? 'Search beds, greenhouse, trees, or companions'
                        : 'Otsi peenraid, kasvuhoonet, puid või kaaslasi'
                    }
                    placeholder={
                      language === 'en'
                        ? 'Search beds, greenhouse, herbs, or crops...'
                        : 'Otsi peenart, kasvuhoonet, ürte või kaaslast...'
                    }
                    className={`w-full min-h-[44px] pl-9 pr-10 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[13px] text-[var(--kulv-text,#2A2E24)] placeholder:text-[var(--kulv-text-subtle,#79806F)] ${FOCUS_RING}`}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={language === 'en' ? 'Clear search' : 'Tühjenda otsing'}
                      className={`absolute right-0 top-0 w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-0 cursor-pointer ${FOCUS_RING}`}
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>

                {targetCrops.length > 0 && (
                  <button
                    type="button"
                    aria-pressed={onlyGoodCompanions}
                    onClick={() => setOnlyGoodCompanions((prev) => !prev)}
                    data-testid="dock_companion_filter_btn"
                    className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                      onlyGoodCompanions
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-[var(--kulv-primary,#4F6B45)]'
                        : 'bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] border-[var(--kulv-border,#C9BFA9)] hover:border-[var(--kulv-border-hover,#8FA47E)]'
                    }`}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>
                      {language === 'en'
                        ? `Companion matches (${contextLabel})`
                        : `Soodsad kaaslased (${contextLabel})`}
                    </span>
                  </button>
                )}
              </div>

              {/* Segmented sub-filters (ArrowLeft/ArrowRight/Home/End navigation) */}
              <div
                role="group"
                aria-label={language === 'en' ? 'Filter plants and beds' : 'Filtreeri taimestikku ja peenraid'}
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                {subFilterOptions.map((opt) => {
                  const selected = growingFilter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      ref={(el) => {
                        subFilterRefs.current[opt.key] = el;
                      }}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setGrowingFilter(opt.key)}
                      onKeyDown={(e) => handleSubFilterKeyDown(e, opt.key)}
                      data-testid={`dock_subfilter_${opt.key}`}
                      className={`inline-flex items-center min-h-[44px] px-3 rounded-lg border text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 kulv-spring-press ${FOCUS_RING} ${
                        selected
                          ? 'bg-[var(--kulv-primary-soft,#E2ECE3)] border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold'
                          : 'bg-transparent border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Presets Body */}
          <div className="p-3 max-h-[300px] overflow-y-auto flex flex-col gap-3">
            {filteredPresets.length === 0 ? (
              <div
                data-testid="dock_empty_state"
                className="kulv-organic-enter py-5 px-4 rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] text-center flex flex-col items-center gap-2"
              >
                <YardPresetArtwork variant="garden-plot" size="lg" fallbackEmoji="🌿" />
                <p className="m-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {language === 'en'
                    ? 'No matching beds or plants found.'
                    : 'Sobivaid peenraid ega taimi ei leitud.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setGrowingFilter('all');
                    setOnlyGoodCompanions(false);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap shrink-0 kulv-spring-press ${FOCUS_RING}`}
                >
                  {language === 'en' ? 'Reset filters' : 'Lähtesta filtrid'}
                </button>
              </div>
            ) : isGroupedGrowingView ? (
              <>
                {bedPresetsSection.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      <span>{language === 'en' ? 'Beds & Greenhouse' : 'Peenrad ja kasvuhooned'}</span>
                      <span className="font-mono tabular-nums">{bedPresetsSection.length}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {bedPresetsSection.map(renderPresetCard)}
                    </div>
                  </div>
                )}

                {plantPresetsSection.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      <span>{language === 'en' ? 'Plants, Trees & Companions' : 'Taimed, puud ja kaaslased'}</span>
                      <span className="font-mono tabular-nums">{plantPresetsSection.length}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {plantPresetsSection.map(renderPresetCard)}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {filteredPresets.map(renderPresetCard)}
              </div>
            )}
          </div>

          {/* Footer Guidance */}
          <div className="border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] px-3 py-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Info size={12} className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0" aria-hidden="true" />
              <span>
                {language === 'en'
                  ? 'Click "+" or drag onto the 2D yard plan. Dimensions are in meters.'
                  : 'Klõpsa "+" või lohista objekt otse krundiplaanile. Mõõtmed on meetrites.'}
              </span>
            </div>

            {!advancedMode && (
              <div data-testid="dock_advanced_mode_hint" className="flex items-center gap-1 text-[11px]">
                <SlidersHorizontal size={12} className="shrink-0" aria-hidden="true" />
                <span>
                  {language === 'en'
                    ? 'Buildings & Infrastructure: Settings → Advanced mode'
                    : 'Ehitised ja Taristu: Seaded → Täiustatud režiim'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

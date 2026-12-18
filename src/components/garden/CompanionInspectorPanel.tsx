import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GardenEntity, Plant } from '../../types';
import {
  CompanionEngine,
  BedHarmonyScore,
  CompanionRecommendation,
  CrossBedInteraction
} from '../../logic/companionEngine';
import {
  Leaf,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  HelpCircle,
  X,
  Sparkles,
  ShieldCheck,
  Compass,
  MinusCircle
} from 'lucide-react';

interface CompanionInspectorPanelProps {
  selectedEntity: GardenEntity | null;
  allEntities: GardenEntity[];
  allPlants: Plant[];
  language: 'et' | 'en';
  filter: 'all' | 'beneficial' | 'incompatible' | 'uncertain';
  onFilterChange: (filter: 'all' | 'beneficial' | 'incompatible' | 'uncertain') => void;
  onClose: () => void;
  onSelectEntity: (entityId: string) => void;
  onOptimizeBed?: (bedId: string) => void;
}

const FILTER_TABS = [
  { id: 'all', et: 'Kõik', en: 'All' },
  { id: 'beneficial', et: 'Soodsad', en: 'Beneficial' },
  { id: 'incompatible', et: 'Konfliktid', en: 'Conflicts' },
  { id: 'uncertain', et: 'Rahvatarkus', en: 'Traditional' }
] as const;

export const CompanionInspectorPanel: React.FC<CompanionInspectorPanelProps> = ({
  selectedEntity,
  allEntities,
  allPlants,
  language,
  filter,
  onFilterChange,
  onClose,
  onSelectEntity,
  onOptimizeBed
}) => {
  const [showLegend, setShowLegend] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const activePlantings = useMemo(() => {
    return selectedEntity?.bedData?.plantings || [];
  }, [selectedEntity]);

  const bedHarmony: BedHarmonyScore | null = useMemo(() => {
    if (!selectedEntity || activePlantings.length === 0) return null;
    return CompanionEngine.calculateBedHarmony(activePlantings, allPlants, language);
  }, [selectedEntity, activePlantings, allPlants, language]);

  const nearbyInteractions: CrossBedInteraction[] = useMemo(() => {
    if (!selectedEntity) return [];
    return CompanionEngine.evaluateCrossBedInteractionsForEntity(selectedEntity, allEntities, allPlants, 1.5, language);
  }, [selectedEntity, allEntities, allPlants, language]);

  const allPairings = useMemo(() => {
    const list: Array<{
      rec: CompanionRecommendation;
      isCrossBed?: boolean;
      neighborBedName?: string;
      neighborBedId?: string;
    }> = [];

    if (bedHarmony) {
      for (const rec of bedHarmony.recommendations) {
        list.push({ rec, isCrossBed: false });
      }
    }

    for (const cross of nearbyInteractions) {
      const neighborName = cross.bedAId === selectedEntity?.id ? cross.bedBName : cross.bedAName;
      const neighborId = cross.bedAId === selectedEntity?.id ? cross.bedBId : cross.bedAId;
      for (const rec of cross.pairings) {
        list.push({
          rec,
          isCrossBed: true,
          neighborBedName: neighborName,
          neighborBedId: neighborId
        });
      }
    }
    return list;
  }, [bedHarmony, nearbyInteractions, selectedEntity]);

  const filterCounts = useMemo(
    () => ({
      all: allPairings.length,
      beneficial: allPairings.filter(({ rec }) => rec.classification === 'beneficial').length,
      incompatible: allPairings.filter(({ rec }) => rec.classification === 'incompatible').length,
      uncertain: allPairings.filter(
        ({ rec }) => rec.confidence === 'insufficient' || rec.confidence === 'traditional'
      ).length
    }),
    [allPairings]
  );

  const displayedPairings = useMemo(() => {
    return allPairings.filter(({ rec }) => {
      if (filter === 'all') return true;
      if (filter === 'beneficial') return rec.classification === 'beneficial';
      if (filter === 'incompatible') return rec.classification === 'incompatible';
      if (filter === 'uncertain') return rec.confidence === 'insufficient' || rec.confidence === 'traditional';
      return true;
    });
  }, [allPairings, filter]);

  const handleFilterTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % FILTER_TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + FILTER_TABS.length) % FILTER_TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = FILTER_TABS.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      onFilterChange(FILTER_TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const isBedEntity = selectedEntity && (selectedEntity.category === 'bed' || Boolean(selectedEntity.bedData));

  return (
    <>
      {/* Mobile bottom-sheet backdrop (dismisses sheet without triggering canvas drag) */}
      <div
        data-testid="companion_inspector_mobile_backdrop"
        data-canvas-control="true"
        aria-hidden="true"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        className="md:hidden fixed inset-0 z-30 bg-black/30 backdrop-blur-[1px]"
      />

      <div
        className="companion-inspector-panel fixed inset-x-0 bottom-0 z-40 w-full max-h-[68dvh] rounded-t-2xl rounded-b-none pb-[max(1rem,env(safe-area-inset-bottom))] md:absolute md:inset-x-auto md:right-3 md:top-16 md:bottom-3 md:z-20 md:w-[340px] lg:w-[380px] md:max-h-[calc(100%-5rem)] md:rounded-xl md:pb-4 overflow-y-auto overscroll-contain bg-[var(--kulv-surface,#FFFDF8)]/98 backdrop-blur-md border border-[var(--kulv-border,#C9BFA9)] shadow-xl flex flex-col p-4 text-[var(--kulv-text,#2A2E24)]"
        data-testid="companion_inspector_panel"
        data-canvas-control="true"
        role="region"
        aria-label={language === 'en' ? 'Companion Planting Intelligence Panel' : 'Kaaslastaimede sünergia paneel'}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
      >
        {/* Mobile sheet drag handle affordance */}
        <div className="md:hidden flex justify-center pb-2 -mt-1" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-[var(--kulv-border,#C9BFA9)]/60 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="p-2 rounded-lg bg-[var(--kulv-primary,#4F6B45)]/12 text-[var(--kulv-primary,#4F6B45)] shrink-0">
              <Leaf size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="m-0 text-xs font-bold tracking-tight truncate">
                {language === 'en' ? 'Companion Intelligence' : 'Seltsilistaimede sobivus'}
              </h3>
              <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                {language === 'en' ? 'Within-bed & 1.5 m neighbor analysis' : 'Peenra sees ja 1,5 m ümbruses'}
              </p>
            </div>
          </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowLegend(!showLegend)}
            className="min-h-[44px] px-2.5 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] rounded-lg border border-transparent hover:border-[var(--kulv-border,#C9BFA9)] text-xs font-semibold flex items-center gap-1 cursor-pointer bg-transparent"
            title={language === 'en' ? 'View Legend & Science Guide' : 'Vaata legendi ja teaduse selgitust'}
            aria-expanded={showLegend}
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>{language === 'en' ? 'Guide' : 'Juhend'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-lg text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] border border-transparent hover:border-[var(--kulv-border,#C9BFA9)] flex items-center justify-center cursor-pointer bg-transparent"
            aria-label={language === 'en' ? 'Close panel' : 'Sulge paneel'}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Collapsible Scientific & Horticultural Legend */}
      {showLegend && (
        <div className="my-2.5 p-3 rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]/80 border border-[var(--kulv-border,#C9BFA9)] text-xs flex flex-col gap-2">
          <div className="font-bold flex items-center gap-1.5 text-[var(--kulv-text,#2A2E24)]">
            <ShieldCheck size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{language === 'en' ? 'Scientific Methodology' : 'Teaduslik metoodika'}</span>
          </div>

          <div className="flex flex-col gap-1.5 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            <div>
              <strong className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]">
                {language === 'en' ? 'Beneficial (+): ' : 'Soodne (+): '}
              </strong>
              {language === 'en'
                ? 'Pest masking, pollinator attraction, or complementary root depths.'
                : 'Kahjuripeletus, tolmeldajate ligimeelitamine või erinevad juurekihid.'}
            </div>
            <div>
              <strong className="text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]">
                {language === 'en' ? 'Conflict (!): ' : 'Konflikt (!): '}
              </strong>
              {language === 'en'
                ? 'Shared pathogens (Phytophthora blight) or allelopathic root inhibition.'
                : 'Ühised haigustekitajad (lehemädanik) või allelopaatiline juurepärssimine.'}
            </div>
            <div>
              <strong className="text-[var(--kulv-text,#2A2E24)]">
                {language === 'en' ? 'Neutral: ' : 'Neutraalne: '}
              </strong>
              {language === 'en'
                ? 'No documented conflict; safe with standard spacing.'
                : 'Eraldi mõju puudub; tavavahega ohutu kõrvuti kasvatada.'}
            </div>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label={language === 'en' ? 'Filter companion relationships' : 'Filtreeri seltsilistaimede seoseid'}
        className="flex items-center gap-1.5 my-2.5 overflow-x-auto pb-1"
      >
        {FILTER_TABS.map((tab, idx) => {
          const active = filter === tab.id;
          const count = filterCounts[tab.id];
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`companion_filter_tab_${tab.id}`}
              onClick={() => onFilterChange(tab.id)}
              onKeyDown={(e) => handleFilterTabKeyDown(e, idx)}
              className={`px-3 py-2 min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer border inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] ${
                active
                  ? tab.id === 'incompatible'
                    ? 'bg-[var(--kulv-accent-soft,#F3D8C2)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] border-[var(--kulv-danger,#B85C33)]'
                    : 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-[var(--kulv-primary,#4F6B45)]'
                  : 'bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-text,#2A2E24)] border-[var(--kulv-border,#C9BFA9)]'
              }`}
            >
              <span>{language === 'en' ? tab.en : tab.et}</span>
              {selectedEntity && (
                <span className="font-mono tabular-nums text-[11px] opacity-80">{count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Entity Card */}
      {selectedEntity ? (
        <div className="flex flex-col gap-2.5">
          <div className="p-3 rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]/55 border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-xs truncate">{selectedEntity.name}</span>
              {bedHarmony && (
                <span
                  className={`font-extrabold text-xs font-mono tabular-nums ${
                    bedHarmony.harmonyPercentage >= 80
                      ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]'
                      : bedHarmony.harmonyPercentage >= 50
                        ? 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]'
                        : 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
                  }`}
                >
                  {bedHarmony.harmonyPercentage}% · +{bedHarmony.positivePairs} / -{bedHarmony.negativePairs}
                </span>
              )}
            </div>

            {bedHarmony && (
              <div className="w-full bg-[var(--kulv-border,#C9BFA9)]/40 h-2 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${bedHarmony.harmonyPercentage}%`,
                    backgroundColor:
                      bedHarmony.harmonyPercentage >= 80
                        ? 'var(--kulv-primary, #4F6B45)'
                        : bedHarmony.harmonyPercentage >= 50
                          ? '#D9A03D'
                          : 'var(--kulv-danger, #B85C33)'
                  }}
                />
              </div>
            )}

            <div className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
              {bedHarmony ? (
                <span>
                  {activePlantings.length} {language === 'en' ? 'plants in bed' : 'taime peenras'} · {bedHarmony.summary}
                </span>
              ) : (
                <span>
                  {language === 'en'
                    ? 'No plantings in this bed yet. Open the optimizer to apply a Nordic guild.'
                    : 'Peenras pole veel taimi. Ava optimeerija põhjamaise koosluse rakendamiseks.'}
                </span>
              )}
            </div>

            {/* 1-Tap Optimize Bed Layout CTA */}
            {isBedEntity && onOptimizeBed && (
              <button
                type="button"
                data-testid="companion_inspector_optimize_btn"
                onClick={() => onOptimizeBed(selectedEntity.id)}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-bold cursor-pointer"
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>
                  {bedHarmony && bedHarmony.negativePairs > 0
                    ? language === 'en'
                      ? 'Auto-Fix Conflicts & Optimize Bed'
                      : 'Lahenda konfliktid ja paiguta ümber'
                    : language === 'en'
                      ? 'Optimize Bed Layout'
                      : 'Optimeeri peenra paigutus'}
                </span>
              </button>
            )}
          </div>

          {/* Pairings List */}
          <div className="flex flex-col gap-2 mt-0.5">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--kulv-text-muted,#5F675A)] px-0.5">
              <span>{language === 'en' ? 'Detected Pairings' : 'Tuvastatud seosed'}</span>
              <span className="font-mono tabular-nums">{displayedPairings.length}</span>
            </div>

            {displayedPairings.length === 0 ? (
              <div className="p-4 text-center text-xs text-[var(--kulv-text-muted,#5F675A)] bg-[var(--kulv-surface-muted,#EFE6D4)]/40 rounded-lg">
                {language === 'en'
                  ? 'No companion relationships match the active filter.'
                  : 'Valitud filtriga naabrussuhteid ei leitud.'}
              </div>
            ) : (
              displayedPairings.map(({ rec, isCrossBed, neighborBedName, neighborBedId }, idx) => {
                const isGood = rec.classification === 'beneficial';
                const isBad = rec.classification === 'incompatible';

                return (
                  <div
                    key={`pair_${idx}_${rec.canonicalIdA}_${rec.canonicalIdB}`}
                    className={`p-3 rounded-lg border text-xs flex flex-col gap-1.5 ${
                      isBad
                        ? 'border-[var(--kulv-danger,#B85C33)]/45 bg-[var(--kulv-accent-soft,#F3D8C2)]/35'
                        : isGood
                          ? 'border-[var(--kulv-primary,#4F6B45)]/45 bg-[var(--kulv-primary-soft,#E2ECE3)]/35'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-xs flex items-center gap-1.5 min-w-0">
                        {isBad ? (
                          <AlertTriangle size={14} className="text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5] shrink-0" aria-hidden="true" />
                        ) : isGood ? (
                          <CheckCircle2 size={14} className="text-[var(--kulv-primary,#4F6B45)] dark:text-[#A7C080] shrink-0" aria-hidden="true" />
                        ) : (
                          <MinusCircle size={14} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">
                          {rec.plantA} + {rec.plantB}
                        </span>
                      </div>

                      <span
                        className={`text-[11px] font-bold whitespace-nowrap ${
                          isBad
                            ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]'
                            : isGood
                              ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]'
                              : 'text-[var(--kulv-text-muted,#5F675A)]'
                        }`}
                      >
                        {isBad
                          ? language === 'en'
                            ? 'Conflict'
                            : 'Konflikt'
                          : isGood
                            ? language === 'en'
                              ? 'Beneficial'
                              : 'Soodne'
                            : language === 'en'
                              ? 'Neutral'
                              : 'Neutraalne'}
                      </span>
                    </div>

                    {isCrossBed && neighborBedName && (
                      <div className="flex items-center gap-1 text-[11px] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[#E59B6E] font-semibold flex-wrap">
                        <Compass size={12} aria-hidden="true" />
                        <span>
                          {language === 'en'
                            ? `Neighbor bed (≤1.5 m): ${neighborBedName}`
                            : `Naaberpeenar (≤1,5 m): ${neighborBedName}`}
                        </span>
                        {neighborBedId && (
                          <button
                            type="button"
                            onClick={() => onSelectEntity(neighborBedId)}
                            className="underline min-h-[44px] px-2 inline-flex items-center bg-transparent border-none text-inherit cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                          >
                            {language === 'en' ? 'view' : 'vaata'}
                          </button>
                        )}
                      </div>
                    )}

                    <p className="m-0 text-xs leading-relaxed text-[var(--kulv-text,#2A2E24)]">{rec.explanation}</p>

                    <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-[var(--kulv-border,#C9BFA9)]/50 text-[var(--kulv-text-muted,#5F675A)] flex-wrap gap-1">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        {rec.confidence === 'established' ? (
                          <>
                            <ShieldCheck size={12} className="text-[var(--kulv-primary,#4F6B45)] dark:text-[#A7C080]" aria-hidden="true" />
                            <span className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]">
                              {language === 'en' ? 'Established Science' : 'Teaduslikult kinnitatud'}
                            </span>
                          </>
                        ) : rec.confidence === 'traditional' ? (
                          <>
                            <BookOpen size={12} className="text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]" aria-hidden="true" />
                            <span className="text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]">
                              {language === 'en' ? 'Traditional Lore' : 'Rahvatarkus'}
                            </span>
                          </>
                        ) : (
                          <>
                            <HelpCircle size={12} aria-hidden="true" />
                            <span>{language === 'en' ? 'Undocumented' : 'Dokumenteerimata'}</span>
                          </>
                        )}
                      </span>
                      <span className="truncate max-w-[190px] font-mono" title={rec.source}>
                        {rec.source}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="p-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)] flex flex-col items-center gap-2">
          <span className="p-2.5 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-primary,#4F6B45)]">
            <Compass size={22} aria-hidden="true" />
          </span>
          <span className="font-bold text-sm text-[var(--kulv-text,#2A2E24)]">
            {language === 'en' ? 'Select a Bed to Inspect' : 'Vali peenar uurimiseks'}
          </span>
          <span className="max-w-[260px] text-xs leading-relaxed">
            {language === 'en'
              ? 'Select any bed on the canvas to inspect its Harmony Score, 1.5 m neighbor synergies, and launch 1-tap layout optimization.'
              : 'Vali krundiplaanilt peenar, et näha koosmõju indeksit, 1,5 m naabrusseoseid ja käivitada automaatne paigutuse optimeerimine.'}
          </span>
        </div>
      )}
      </div>
    </>
  );
};

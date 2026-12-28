import React, { useMemo, useState } from 'react';
import { BedHarmonyScore } from '../../../logic/companionEngine';
import { getLocalizedPlantName } from '../../../logic/plantDisplayName';
import { Plant } from '../../../types';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle,
  GitBranch,
  Sprout,
  X
} from 'lucide-react';

type PairFilter = 'all' | 'good' | 'conflict';

interface DeduplicatedPair {
  key: string;
  plantA: string;
  plantB: string;
  classification: 'beneficial' | 'incompatible';
  explanation: string;
  count: number;
}

export interface BedCompanionQuickViewProps {
  id?: string;
  language: 'et' | 'en';
  bedHarmony: BedHarmonyScore;
  plantedCount: number;
  focusPlant: Plant | null;
  focusIsInspected?: boolean;
  focusCompanions: { good: Plant[]; bad: Plant[] };
  bedPlantIds: Set<string>;
  showCompanionLinks: boolean;
  onToggleCompanionLinks: () => void;
  onSelectCompanionPlant: (plant: Plant) => void;
  onOpenFullAgronomy: () => void;
  onClose: () => void;
}

export const BedCompanionQuickView: React.FC<BedCompanionQuickViewProps> = ({
  id = 'bed-companion-quickview',
  language,
  bedHarmony,
  plantedCount,
  focusPlant,
  focusIsInspected = false,
  focusCompanions,
  bedPlantIds,
  showCompanionLinks,
  onToggleCompanionLinks,
  onSelectCompanionPlant,
  onOpenFullAgronomy,
  onClose
}) => {
  const isEn = language === 'en';
  const [pairFilter, setPairFilter] = useState<PairFilter>('all');

  const uniquePairs = useMemo<DeduplicatedPair[]>(() => {
    const map = new Map<string, DeduplicatedPair>();
    for (const rec of bedHarmony.recommendations) {
      if (rec.classification !== 'beneficial' && rec.classification !== 'incompatible') continue;
      const sortedKey = [rec.canonicalIdA, rec.canonicalIdB].sort().join('::') + `:${rec.classification}`;
      const existing = map.get(sortedKey);
      if (existing) {
        existing.count += 1;
        continue;
      }
      map.set(sortedKey, {
        key: sortedKey,
        plantA: rec.plantA,
        plantB: rec.plantB,
        classification: rec.classification,
        explanation: isEn ? rec.explanationEn : rec.explanationEt,
        count: 1
      });
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.classification === b.classification) return b.count - a.count;
      return a.classification === 'incompatible' ? -1 : 1;
    });
  }, [bedHarmony.recommendations, isEn]);

  const goodPairCount = uniquePairs.filter((p) => p.classification === 'beneficial').length;
  const conflictPairCount = uniquePairs.filter((p) => p.classification === 'incompatible').length;

  const visiblePairs = useMemo(() => {
    if (pairFilter === 'good') return uniquePairs.filter((p) => p.classification === 'beneficial');
    if (pairFilter === 'conflict') return uniquePairs.filter((p) => p.classification === 'incompatible');
    return uniquePairs;
  }, [uniquePairs, pairFilter]);

  const focusPlantLabel = focusPlant ? getLocalizedPlantName(focusPlant, language) : null;
  const clampedPct = Math.max(0, Math.min(100, bedHarmony.harmonyPercentage));

  const statusText =
    bedHarmony.negativePairs > 0
      ? isEn
        ? 'Check conflicts'
        : 'Kontrolli konflikte'
      : bedHarmony.positivePairs > 0
        ? isEn
          ? 'Strong synergy'
          : 'Hea koosmõju'
        : isEn
          ? 'Neutral bed'
          : 'Neutraalne peenar';

  return (
    <section
      id={id}
      data-testid="bed_companion_quickview"
      aria-label={isEn ? 'Companion plants quick view' : 'Kaastaimede kiirvaade'}
      className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] kulv-herbarium-surface kulv-organic-enter px-3 py-2.5 flex flex-col gap-2"
    >
      {/* Header Row: Harmony Score + Inline Counts + Actions */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
            {bedHarmony.negativePairs > 0 ? (
              <AlertTriangle size={14} className="text-[var(--kulv-danger-text,#8C1D18)] shrink-0" aria-hidden="true" />
            ) : (
              <Sprout size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            )}
            <span>{isEn ? 'Companion Quick-View' : 'Kaastaimede kiirvaade'}</span>
          </div>

          <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            <strong className="text-[var(--kulv-text,#2A2E24)]" data-testid="quickview_harmony_pct">
              {clampedPct}%
            </strong>{' '}
            · {statusText} ·{' '}
            <span className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
              +{bedHarmony.positivePairs}
            </span>
            {' / '}
            <span
              className={
                bedHarmony.negativePairs > 0
                  ? 'text-[var(--kulv-danger-text,#8C1D18)] font-bold'
                  : 'text-[var(--kulv-text-muted,#5F675A)]'
              }
            >
              −{bedHarmony.negativePairs}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-pressed={showCompanionLinks}
            data-testid="quickview_toggle_links_btn"
            onClick={onToggleCompanionLinks}
            className={`inline-flex items-center gap-1 px-2.5 min-h-[44px] rounded-lg border text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              showCompanionLinks
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
            }`}
          >
            <GitBranch size={12} aria-hidden="true" />
            <span>{isEn ? 'Links' : 'Jooned'}</span>
          </button>

          <button
            type="button"
            data-testid="quickview_open_agronomy_btn"
            onClick={onOpenFullAgronomy}
            className="inline-flex items-center gap-1 px-2.5 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <span>{isEn ? 'Full analysis' : 'Täisanalüüs'}</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="quickview_close_btn"
            aria-label={isEn ? 'Close companion quick view' : 'Sulge kaastaimede kiirvaade'}
            onClick={onClose}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Slim Harmony Meter */}
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clampedPct}
        aria-label={isEn ? 'Bed companion harmony score' : 'Peenra kaastaimede koosmõju skoor'}
        className="w-full h-1.5 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            bedHarmony.negativePairs > 0
              ? 'bg-[var(--kulv-danger-text,#8C1D18)]'
              : 'bg-[var(--kulv-primary,#4F6B45)]'
          }`}
          style={{ width: `${clampedPct}%` }}
        />
      </div>

      {/* Compact 2-Column Content Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-0.5">
        {/* Column 1: Active / Inspected Plant Companions (1-Tap Pick) */}
        <div className="flex flex-col gap-1.5 min-w-0">
          {focusPlant && focusPlantLabel ? (
            <>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--kulv-text,#2A2E24)]">
                <BotanicalPlantIcon
                  plantId={focusPlant.id}
                  plantName={focusPlantLabel}
                  plantIcon={focusPlant.icon}
                  size={16}
                  ariaHidden
                />
                <span className="truncate">
                  {focusIsInspected
                    ? isEn
                      ? `Neighbors for ${focusPlantLabel} (in bed)`
                      : `Naabrid: ${focusPlantLabel} (peenras)`
                    : isEn
                      ? `Best neighbors for ${focusPlantLabel}`
                      : `Sobivad naabrid: ${focusPlantLabel}`}
                </span>
              </div>

              {focusCompanions.good.length > 0 ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {focusCompanions.good.slice(0, 5).map((partner) => {
                    const label = getLocalizedPlantName(partner, language);
                    const alreadyInBed = bedPlantIds.has(partner.id);
                    return (
                      <button
                        key={partner.id}
                        type="button"
                        data-testid={`quickview_pick_companion_${partner.id}`}
                        onClick={() => onSelectCompanionPlant(partner)}
                        className="inline-flex items-center gap-1.5 px-2.5 min-h-[44px] rounded-lg border border-[var(--kulv-primary,#4F6B45)]/55 bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold cursor-pointer hover:bg-[var(--kulv-primary-soft,#E2ECE3)] transition-colors kulv-spring-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        <BotanicalPlantIcon
                          plantId={partner.id}
                          plantName={label}
                          plantIcon={partner.icon}
                          size={14}
                          ariaHidden
                        />
                        <span>{label}</span>
                        {alreadyInBed && (
                          <CheckCircle size={11} className="shrink-0 opacity-80" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'No specific companion matches recorded for this plant.'
                    : 'Sellele taimele pole kindlaid soovitatud kaaslasi märgitud.'}
                </p>
              )}

              {focusCompanions.bad.length > 0 && (
                <div className="flex items-start gap-1.5 text-[11px] text-[var(--kulv-danger-text,#8C1D18)] pt-0.5">
                  <AlertTriangle size={12} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-snug">
                    <strong>{isEn ? 'Avoid next to:' : 'Väldi kõrval:'}</strong>{' '}
                    {focusCompanions.bad
                      .slice(0, 5)
                      .map((bp) => getLocalizedPlantName(bp, language))
                      .join(' · ')}
                  </span>
                </div>
              )}
            </>
          ) : (
            <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'Select a plant from the picker to see recommended neighbors.'
                : 'Vali taimevalijast taim, et näha soovitatud naabreid.'}
            </p>
          )}
        </div>

        {/* Column 2: Active Bed Companion Pairs */}
        <div className="flex flex-col gap-1.5 min-w-0 md:pl-2.5 md:border-l md:border-[var(--kulv-border,#C9BFA9)]/55">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Pairs in this bed' : 'Paarid selles peenras'}
            </span>
            {uniquePairs.length > 0 && goodPairCount > 0 && conflictPairCount > 0 && (
              <div
                role="group"
                aria-label={isEn ? 'Filter bed pairs' : 'Filtreeri peenra paare'}
                className="inline-flex items-center gap-1"
              >
                {(['all', 'conflict', 'good'] as const).map((filterKey) => (
                  <button
                    key={filterKey}
                    type="button"
                    aria-pressed={pairFilter === filterKey}
                    data-testid={`quickview_filter_${filterKey}`}
                    onClick={() => setPairFilter(filterKey)}
                    className={`px-2 py-0.5 min-h-[28px] rounded text-[10.5px] font-semibold border cursor-pointer whitespace-nowrap ${
                      pairFilter === filterKey
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                        : 'border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {filterKey === 'all'
                      ? isEn
                        ? 'All'
                        : 'Kõik'
                      : filterKey === 'conflict'
                        ? `${isEn ? 'Conflict' : 'Konflikt'} (${conflictPairCount})`
                        : `${isEn ? 'Match' : 'Soodne'} (${goodPairCount})`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {plantedCount < 2 ? (
            <p
              data-testid="quickview_empty_bed_msg"
              className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug"
            >
              {isEn
                ? 'Add at least two plants to the bed to inspect neighbor synergy.'
                : 'Lisa peenrasse vähemalt kaks taime, et näha naabrite koosmõju.'}
            </p>
          ) : visiblePairs.length === 0 ? (
            <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-snug">
              {isEn
                ? 'No notable beneficial or conflicting neighbor pairs yet.'
                : 'Silmapaistvaid soodsaid ega konfliktseid naaberpaare veel pole.'}
            </p>
          ) : (
            <ul
              data-testid="quickview_pairs_list"
              className="m-0 p-0 list-none flex flex-col gap-1 max-h-32 overflow-y-auto"
            >
              {visiblePairs.slice(0, 6).map((pair) => {
                const isHarmful = pair.classification === 'incompatible';
                return (
                  <li
                    key={pair.key}
                    className={`flex items-start gap-1.5 px-2 py-1 rounded-md text-[11px] leading-snug ${
                      isHarmful
                        ? 'bg-[var(--kulv-accent-soft,#F3D8C2)]/65 text-[var(--kulv-danger-text,#8C1D18)]'
                        : 'bg-[var(--kulv-primary-soft,#E2ECE3)]/55 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                    }`}
                  >
                    {isHarmful ? (
                      <AlertTriangle size={12} className="shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle size={12} className="shrink-0 mt-0.5 text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <span className="font-bold">
                        {pair.plantA} + {pair.plantB}
                        {pair.count > 1 ? ` ×${pair.count}` : ''}
                      </span>
                      {pair.explanation && (
                        <span className="block text-[10.5px] opacity-90 line-clamp-2">
                          {pair.explanation}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};

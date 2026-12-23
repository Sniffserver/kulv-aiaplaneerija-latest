import React, { useMemo, useState } from 'react';
import { Award, Check, Plus, ShoppingBag, Sprout, X } from 'lucide-react';
import type { GardenBed, HarvestQuality, JournalEntry, Plant } from '../../types';
import {
  calculateVarietyScorecard,
  formatGrowAgainLabel,
  formatShortEstonianDate,
  type VarietyScorecardRow
} from '../../logic/varietyScorecardEngine';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';
import { formatEtCount } from '../../i18n/estonianGrammar';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

export interface VarietyScorecardSectionProps {
  journal: JournalEntry[];
  beds: GardenBed[];
  plants: Plant[];
  selectedYear: number;
  language: 'et' | 'en';
  onOpenQuickHarvest?: (bedId?: string) => void;
}

function qualityLabel(quality: HarvestQuality | null, isEn: boolean): string {
  switch (quality) {
    case 'excellent':
      return isEn ? 'Excellent' : 'Suurepärane';
    case 'good':
      return isEn ? 'Good' : 'Hea';
    case 'fair':
      return isEn ? 'Fair' : 'Rahuldav';
    case 'poor':
      return isEn ? 'Poor' : 'Nõrk';
    default:
      return isEn ? 'Unrated' : 'Hindamata';
  }
}

export const VarietyScorecardSection: React.FC<VarietyScorecardSectionProps> = ({
  journal,
  beds,
  plants,
  selectedYear,
  language,
  onOpenQuickHarvest
}) => {
  const isEn = language === 'en';
  const customItems = useSeedInventoryStore((s) => s.customItems);
  const addCustomItem = useSeedInventoryStore((s) => s.addCustomItem);

  const [verdictFilter, setVerdictFilter] = useState<'all' | 'grow_again'>('all');
  const [cropFilter, setCropFilter] = useState<string>('all');
  const [restockNotice, setRestockNotice] = useState<string | null>(null);

  const scorecard = useMemo(
    () =>
      calculateVarietyScorecard({
        journal,
        beds,
        allPlants: plants,
        year: selectedYear
      }),
    [journal, beds, plants, selectedYear]
  );

  const existingShoppingSeedNames = useMemo(() => {
    const names = new Set<string>();
    for (const item of customItems) {
      if (item.category !== 'seeds') continue;
      const norm = normalizeEstonianSearch(item.name);
      if (norm) names.add(norm);
    }
    return names;
  }, [customItems]);

  const buildRestockItemName = (row: VarietyScorecardRow): string => {
    const cropLabel = isEn && row.plantNameEn ? row.plantNameEn : row.plantName;
    if (row.isGenericVariety || !row.varietyName) {
      return cropLabel;
    }
    return `${cropLabel} (${row.varietyName})`;
  };

  const isRowInShoppingList = (row: VarietyScorecardRow): boolean => {
    if (row.isGenericVariety || !row.varietyName) return false;
    const etLabel = normalizeEstonianSearch(`${row.plantName} (${row.varietyName})`);
    const enLabel = row.plantNameEn
      ? normalizeEstonianSearch(`${row.plantNameEn} (${row.varietyName})`)
      : '';
    const varietyOnly = normalizeEstonianSearch(row.varietyName);
    if (existingShoppingSeedNames.has(etLabel) || (enLabel && existingShoppingSeedNames.has(enLabel))) {
      return true;
    }
    for (const existing of existingShoppingSeedNames) {
      if (varietyOnly && existing.includes(varietyOnly) && existing.includes(normalizeEstonianSearch(row.plantName))) {
        return true;
      }
    }
    return false;
  };

  const handleRestockForNextSpring = (row: VarietyScorecardRow) => {
    if (row.isGenericVariety || !row.varietyName) return;
    if (isRowInShoppingList(row)) return;

    const itemName = buildRestockItemName(row);
    addCustomItem({
      name: itemName,
      category: 'seeds',
      quantity: 1,
      unit: isEn ? 'pkt' : 'pakk'
    });

    setRestockNotice(
      isEn
        ? `Added "${itemName}" to your next-spring seed shopping list.`
        : `„${itemName}“ lisati kevadisse seemnete ostunimekirja.`
    );
  };

  const visibleRows = useMemo(() => {
    return scorecard.rows.filter((row) => {
      if (verdictFilter === 'grow_again' && row.growAgain !== 'yes') return false;
      if (cropFilter !== 'all' && row.plantId !== cropFilter) return false;
      return true;
    });
  }, [scorecard.rows, verdictFilter, cropFilter]);

  const formatYieldCell = (row: VarietyScorecardRow): string => {
    const parts: string[] = [];
    if (row.totalWeightKg > 0) parts.push(`${row.totalWeightKg.toFixed(2)} kg`);
    if (row.totalPieces > 0) parts.push(`${row.totalPieces} ${isEn ? 'pcs' : 'tk'}`);
    if (parts.length === 0) return '—';
    return parts.join(' · ');
  };

  const verdictClassName = (verdict: VarietyScorecardRow['growAgain']): string => {
    if (verdict === 'yes') {
      return 'font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]';
    }
    if (verdict === 'no') {
      return 'font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300';
    }
    return 'font-medium text-[var(--kulv-text-muted,#5F675A)]';
  };

  const safeTestKey = (key: string) => key.toLowerCase().replace(/[^a-z0-9]+/g, '_');

  return (
    <section
      data-testid="variety_scorecard_section"
      aria-labelledby="variety-scorecard-heading"
      className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
    >
      {/* Header & Controls */}
      <div className="px-4 py-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2
              id="variety-scorecard-heading"
              className="m-0 text-sm sm:text-base font-bold font-serif-display text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5"
            >
              <Award size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <span>{isEn ? 'Variety Performance Scorecard' : 'Sortide hooaja tulemused'}</span>
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              · {selectedYear}
              {scorecard.totalVarieties > 0 && (
                <>
                  {' '}
                  ·{' '}
                  {isEn
                    ? `${scorecard.totalVarieties} ${scorecard.totalVarieties === 1 ? 'variety' : 'varieties'}`
                    : formatEtCount(scorecard.totalVarieties, 'sort', 'sorti')}
                </>
              )}
              {scorecard.growAgainCount > 0 && (
                <>
                  {' '}
                  · {scorecard.growAgainCount} {isEn ? 'grow again' : 'kasvatan jälle'}
                </>
              )}
            </span>
          </div>
          <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
            {isEn
              ? 'Compare yield, quality, and earliness per variety, then restock winners for next spring.'
              : 'Võrdle sortide kogusaaki, kvaliteeti ja varajasust ning lisa parimad kevadisse seemnelisti.'}
          </p>
        </div>

        {scorecard.rows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={isEn ? 'Filter scorecard verdict' : 'Filtreeri hinnangu järgi'}
              className="inline-flex items-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] p-0.5"
            >
              <button
                type="button"
                aria-pressed={verdictFilter === 'all'}
                data-testid="scorecard_filter_all"
                onClick={() => setVerdictFilter('all')}
                className={`min-h-[38px] px-2.5 rounded-lg border-none text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  verdictFilter === 'all'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {isEn ? 'All' : 'Kõik'}
              </button>
              <button
                type="button"
                aria-pressed={verdictFilter === 'grow_again'}
                data-testid="scorecard_filter_grow_again"
                onClick={() => setVerdictFilter('grow_again')}
                className={`min-h-[38px] px-2.5 rounded-lg border-none text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  verdictFilter === 'grow_again'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {isEn ? 'Grow again' : 'Kasvatan jälle'}
                {scorecard.growAgainCount > 0 ? ` (${scorecard.growAgainCount})` : ''}
              </button>
            </div>

            {scorecard.cropOptions.length > 1 && (
              <select
                aria-label={isEn ? 'Filter by crop' : 'Filtreeri kultuuri järgi'}
                data-testid="scorecard_crop_filter"
                value={cropFilter}
                onChange={(e) => setCropFilter(e.target.value)}
                className="min-h-[44px] sm:min-h-[40px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
              >
                <option value="all">{isEn ? 'All crops' : 'Kõik taimed'}</option>
                {scorecard.cropOptions.map((c) => (
                  <option key={c.plantId} value={c.plantId}>
                    {isEn && c.plantNameEn ? c.plantNameEn : c.plantName} ({c.count})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* Live restock confirmation notice */}
      {restockNotice && (
        <div
          role="status"
          aria-live="polite"
          data-testid="scorecard_restock_notice"
          className="px-4 py-2 border-b border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-1.5">
            <Check size={14} className="shrink-0" aria-hidden="true" />
            <span>{restockNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setRestockNotice(null)}
            aria-label={isEn ? 'Dismiss notice' : 'Sulge teade'}
            className="min-w-[44px] min-h-[44px] -my-2 -mr-2 rounded-lg bg-transparent border-none text-current inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Body */}
      {scorecard.rows.length === 0 ? (
        <div
          data-testid="variety_scorecard_empty"
          className="px-4 py-6 text-center flex flex-col items-center gap-2.5"
        >
          <Sprout size={22} className="text-[var(--kulv-primary,#4F6B45)] opacity-80" aria-hidden="true" />
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] max-w-md leading-relaxed">
            {isEn
              ? `No harvests logged for ${selectedYear} yet. Pick your planted variety when logging a harvest to compare which varieties thrived best.`
              : `${selectedYear}. aasta saagikoristusi pole veel lisatud. Vali saagi lisamisel peenrast tuvastatud sort, et võrrelda sortide saagikust ja kvaliteeti.`}
          </p>
          {onOpenQuickHarvest && (
            <button
              type="button"
              data-testid="scorecard_empty_log_btn"
              onClick={() => onOpenQuickHarvest()}
              className="kulv-spring-press min-h-[44px] px-4 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} aria-hidden="true" />
              <span>{isEn ? 'Log variety harvest' : 'Logi sordi saak'}</span>
            </button>
          )}
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="px-4 py-6 text-center flex flex-col items-center gap-2">
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? 'No varieties match the active filter yet.'
              : 'Valitud filtriga sorte ei leitud.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setVerdictFilter('all');
              setCropFilter('all');
            }}
            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer"
          >
            {isEn ? 'Show all varieties' : 'Näita kõiki sorte'}
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Archival Ledger Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface-muted,#EFE6D4)]/35 text-[11px] font-semibold uppercase tracking-wide text-[var(--kulv-text-muted,#5F675A)]">
                  <th className="py-2.5 pl-4 pr-3">{isEn ? 'Crop & Variety' : 'Taim ja sort'}</th>
                  <th className="py-2.5 px-3">{isEn ? 'Total Yield' : 'Kogusaak'}</th>
                  <th className="py-2.5 px-3">{isEn ? 'First Harvest' : 'Esimene saak'}</th>
                  <th className="py-2.5 px-3">{isEn ? 'Quality' : 'Kvaliteet'}</th>
                  <th className="py-2.5 px-3">{isEn ? 'Verdict' : 'Hinnang'}</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">{isEn ? 'Next Spring' : 'Järgmine kevad'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/55 text-xs">
                {visibleRows.map((row) => {
                  const cropLabel = isEn && row.plantNameEn ? row.plantNameEn : row.plantName;
                  const alreadyInList = isRowInShoppingList(row);
                  const testSlug = safeTestKey(row.key);

                  return (
                    <tr
                      key={row.key}
                      data-testid={`scorecard_row_${testSlug}`}
                      className="hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/25 transition-colors"
                    >
                      <td className="py-3 pl-4 pr-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="shrink-0" aria-hidden="true">
                            <BotanicalPlantIcon
                              plantId={row.plantId}
                              plantName={row.plantName}
                              size={22}
                              ariaHidden
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                              {row.isGenericVariety
                                ? `${cropLabel} · ${isEn ? 'Unspecified variety' : 'Sort määramata'}`
                                : `${cropLabel} · ${row.varietyName}`}
                            </div>
                            {row.bedNames.length > 0 && (
                              <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                                {row.bedNames.join(', ')}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                          {formatYieldCell(row)}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {isEn
                            ? `${row.harvestCount} ${row.harvestCount === 1 ? 'pick' : 'picks'}`
                            : formatEtCount(row.harvestCount, 'korje', 'korjet')}
                        </div>
                      </td>

                      <td className="py-3 px-3 font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                        {formatShortEstonianDate(row.firstHarvestDate)}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                          {qualityLabel(row.dominantQuality, isEn)}
                        </span>
                        {row.avgQualityScore !== null && (
                          <span className="ml-1 font-mono text-[11px] tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                            ({row.avgQualityScore.toFixed(1)}/4)
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={verdictClassName(row.growAgain)}>
                          {formatGrowAgainLabel(row.growAgain, language)}
                        </span>
                      </td>

                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                        {row.isGenericVariety ? (
                          <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">—</span>
                        ) : alreadyInList ? (
                          <span
                            data-testid={`scorecard_restocked_${testSlug}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                          >
                            <Check size={14} aria-hidden="true" />
                            <span>{isEn ? 'In shopping list' : 'Ostunimekirjas'}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            data-testid={`scorecard_restock_${testSlug}`}
                            onClick={() => handleRestockForNextSpring(row)}
                            className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                              row.isTopPerformer
                                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary,#4F6B45)] hover:text-[var(--kulv-button-text,#FFFFFF)]'
                                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                            }`}
                          >
                            <ShoppingBag size={13} aria-hidden="true" />
                            <span>{isEn ? 'Restock for spring' : 'Lisa seemnelisti'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Single-Column Flat Rows (zero nested cards, 44px touch actions) */}
          <div className="md:hidden divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
            {visibleRows.map((row) => {
              const cropLabel = isEn && row.plantNameEn ? row.plantNameEn : row.plantName;
              const alreadyInList = isRowInShoppingList(row);
              const testSlug = safeTestKey(row.key);

              return (
                <div
                  key={row.key}
                  data-testid={`scorecard_mobile_row_${testSlug}`}
                  className="px-4 py-3 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <BotanicalPlantIcon
                        plantId={row.plantId}
                        plantName={row.plantName}
                        size={20}
                        ariaHidden
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                          {row.isGenericVariety
                            ? `${cropLabel} · ${isEn ? 'Unspecified' : 'Määramata'}`
                            : `${cropLabel} · ${row.varietyName}`}
                        </div>
                        {row.bedNames.length > 0 && (
                          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                            {row.bedNames.join(', ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                        {formatYieldCell(row)}
                      </div>
                      <div className={`text-[11px] ${verdictClassName(row.growAgain)}`}>
                        {formatGrowAgainLabel(row.growAgain, language)}
                      </div>
                    </div>
                  </div>

                  {/* Quiet unboxed metadata line */}
                  <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                    <span>
                      {isEn
                        ? `${row.harvestCount} ${row.harvestCount === 1 ? 'pick' : 'picks'}`
                        : formatEtCount(row.harvestCount, 'korje', 'korjet')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {isEn ? 'First:' : 'Esimene:'} {formatShortEstonianDate(row.firstHarvestDate)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans">
                      {qualityLabel(row.dominantQuality, isEn)}
                      {row.avgQualityScore !== null ? ` (${row.avgQualityScore.toFixed(1)}/4)` : ''}
                    </span>
                  </div>

                  {!row.isGenericVariety && (
                    <div className="pt-0.5">
                      {alreadyInList ? (
                        <span
                          data-testid={`scorecard_mobile_restocked_${testSlug}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                        >
                          <Check size={14} aria-hidden="true" />
                          <span>{isEn ? 'In next-spring shopping list' : 'Kevadises ostunimekirjas'}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-testid={`scorecard_mobile_restock_${testSlug}`}
                          onClick={() => handleRestockForNextSpring(row)}
                          className={`kulv-spring-press w-full min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            row.isTopPerformer
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)]'
                          }`}
                        >
                          <ShoppingBag size={14} aria-hidden="true" />
                          <span>{isEn ? 'Restock for next spring' : 'Lisa kevadisse seemnelisti'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};

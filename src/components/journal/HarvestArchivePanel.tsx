import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Download,
  Scale,
  Search,
  Sprout,
  TrendingUp,
  X
} from 'lucide-react';
import type { JournalEntry, Plant } from '../../types';
import { formatEtCount } from '../../i18n/estonianGrammar';
import {
  buildHarvestArchiveCsv,
  calculateCropYieldComparison,
  extractHarvestYears,
  getHarvestBedLeaderboard,
  getHarvestSeasonInsights,
  getMonthlyHarvestCadence,
  getMultiSeasonCropMatrix
} from '../../logic/cropYieldComparison';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

export interface HarvestArchivePanelProps {
  entries: JournalEntry[];
  language: 'et' | 'en';
  plants?: Plant[];
  onLogHarvest?: () => void;
}

type ArchiveSortKey = 'current' | 'delta' | 'multi' | 'alpha';

function formatMmddShort(mmdd: string | null, isEn: boolean): string {
  if (!mmdd || mmdd.length !== 5) return '—';
  const [mRaw, dRaw] = mmdd.split('-');
  const mIdx = parseInt(mRaw, 10) - 1;
  const d = parseInt(dRaw, 10);
  if (Number.isNaN(mIdx) || mIdx < 0 || mIdx > 11 || Number.isNaN(d)) return mmdd;
  const monthsEt = ['jaan', 'veebr', 'märts', 'apr', 'mai', 'juuni', 'juuli', 'aug', 'sept', 'okt', 'nov', 'dets'];
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return isEn ? `${monthsEn[mIdx]} ${d}` : `${d}. ${monthsEt[mIdx]}`;
}

export const HarvestArchivePanel: React.FC<HarvestArchivePanelProps> = ({
  entries,
  language,
  plants = [],
  onLogHarvest
}) => {
  const isEn = language === 'en';
  const availableYears = useMemo(() => extractHarvestYears(entries), [entries]);
  const [selectedYear, setSelectedYear] = useState<number>(
    () => availableYears[0] ?? new Date().getFullYear()
  );
  const [compareYear, setCompareYear] = useState<number>(
    () => availableYears[1] ?? (availableYears[0] ?? new Date().getFullYear()) - 1
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<ArchiveSortKey>('current');
  const [spotlightCropA, setSpotlightCropA] = useState<string>('');
  const [spotlightCropB, setSpotlightCropB] = useState<string>('');

  // Keep selectedYear & compareYear valid when harvest entries change across seasons
  useEffect(() => {
    if (availableYears.length === 0) return;
    if (!availableYears.includes(selectedYear)) {
      setSelectedYear(availableYears[0]);
    }
    if (!availableYears.includes(compareYear)) {
      setCompareYear(availableYears[1] ?? availableYears[0]);
    }
  }, [availableYears, selectedYear, compareYear]);

  const summary = useMemo(
    () => calculateCropYieldComparison(entries, selectedYear, compareYear, language, plants),
    [entries, selectedYear, compareYear, language, plants]
  );

  const multiSeasonMatrix = useMemo(
    () => getMultiSeasonCropMatrix(entries, { language, plants, maxYears: 4 }),
    [entries, language, plants]
  );

  const matrixByCropKey = useMemo(
    () => new Map(multiSeasonMatrix.rows.map((r) => [r.cropKey, r])),
    [multiSeasonMatrix.rows]
  );

  const summaryRowByCropKey = useMemo(
    () => new Map(summary.rows.map((r) => [r.cropKey, r])),
    [summary.rows]
  );

  // Sync default 2-crop spotlight selections cleanly when recorded crops change
  useEffect(() => {
    const crops = multiSeasonMatrix.rows;
    if (crops.length < 2) {
      if (spotlightCropA) setSpotlightCropA('');
      if (spotlightCropB) setSpotlightCropB('');
      return;
    }
    const validKeys = new Set(crops.map((c) => c.cropKey));
    const nextA = validKeys.has(spotlightCropA) ? spotlightCropA : crops[0].cropKey;
    const nextB =
      validKeys.has(spotlightCropB) && spotlightCropB !== nextA
        ? spotlightCropB
        : crops.find((c) => c.cropKey !== nextA)?.cropKey || crops[1].cropKey;

    if (nextA !== spotlightCropA) setSpotlightCropA(nextA);
    if (nextB !== spotlightCropB) setSpotlightCropB(nextB);
  }, [multiSeasonMatrix.rows, spotlightCropA, spotlightCropB]);

  const filteredAndSortedRows = useMemo(() => {
    const q = normalizeEstonianSearch(searchQuery);
    const matched = !q
      ? [...summary.rows]
      : summary.rows.filter((row) => normalizeEstonianSearch(row.cropName).includes(q));

    matched.sort((a, b) => {
      if (sortBy === 'delta') {
        const aVal = a.diffPercentage ?? -999999;
        const bVal = b.diffPercentage ?? -999999;
        return bVal - aVal || b.currentYearKg - a.currentYearKg;
      }
      if (sortBy === 'multi') {
        const aMulti = matrixByCropKey.get(a.cropKey)?.totalMultiSeasonKg ?? a.currentYearKg;
        const bMulti = matrixByCropKey.get(b.cropKey)?.totalMultiSeasonKg ?? b.currentYearKg;
        return bMulti - aMulti || b.currentYearKg - a.currentYearKg;
      }
      if (sortBy === 'alpha') {
        return a.cropName.localeCompare(b.cropName, isEn ? 'en' : 'et');
      }
      return (
        b.currentYearKg - a.currentYearKg ||
        b.currentYearPicks - a.currentYearPicks ||
        a.cropName.localeCompare(b.cropName, isEn ? 'en' : 'et')
      );
    });

    return matched;
  }, [summary.rows, searchQuery, sortBy, matrixByCropKey, isEn]);

  const maxRowKg = useMemo(
    () =>
      Math.max(
        0.1,
        ...filteredAndSortedRows.map((r) => Math.max(r.currentYearKg, r.compareYearKg ?? 0))
      ),
    [filteredAndSortedRows]
  );

  const insights = useMemo(
    () => getHarvestSeasonInsights(entries, selectedYear, language, plants),
    [entries, selectedYear, language, plants]
  );

  const bedLeaderboard = useMemo(
    () => getHarvestBedLeaderboard(entries, selectedYear, language),
    [entries, selectedYear, language]
  );

  const monthlyCadence = useMemo(
    () => getMonthlyHarvestCadence(entries, selectedYear, language),
    [entries, selectedYear, language]
  );

  const maxMonthlyKg = useMemo(
    () => Math.max(0.1, ...monthlyCadence.map((m) => m.totalKg)),
    [monthlyCadence]
  );

  const totalDeltaPct =
    summary.totalCompareKg > 0
      ? Math.round(((summary.totalCurrentKg - summary.totalCompareKg) / summary.totalCompareKg) * 100)
      : null;

  const spotlightRowA = matrixByCropKey.get(spotlightCropA) ?? null;
  const spotlightRowB = matrixByCropKey.get(spotlightCropB) ?? null;

  const handleExportCsv = () => {
    const csv = buildHarvestArchiveCsv(summary, language);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kulv_saagiarhiiv_${selectedYear}_vs_${compareYear}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      data-testid="harvest_archive_panel"
      aria-label={isEn ? 'Multi-season harvest archive' : 'Mitme hooaja saagiarhiiv'}
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-5"
    >
      {/* Header & Season Selectors */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]">
            {isEn ? 'Multi-season harvest archive' : 'Mitme hooaja saagiarhiiv'}
          </h2>
          <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? 'Compare per-crop yields across seasons, benchmark crops side by side, and export your ledger.'
              : 'Võrdle taimede saagikust hooaegade lõikes, kõrvuta kultuure ja ekspordi tulemused CSV-faili.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            <span>{isEn ? 'Season' : 'Hooaeg'}</span>
            <select
              aria-label={isEn ? 'Primary season year' : 'Valitud hooaeg'}
              data-testid="harvest_archive_year_select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-mono font-bold tabular-nums text-[var(--kulv-text,#2A2E24)] cursor-pointer"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            <span>{isEn ? 'vs' : 'vs'}</span>
            <select
              aria-label={isEn ? 'Comparison season year' : 'Võrdlushooaeg'}
              data-testid="harvest_archive_compare_select"
              value={compareYear}
              onChange={(e) => setCompareYear(Number(e.target.value))}
              className="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-mono font-bold tabular-nums text-[var(--kulv-text,#2A2E24)] cursor-pointer"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            data-testid="harvest_archive_export_csv_btn"
            disabled={summary.rows.length === 0}
            onClick={handleExportCsv}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-50 text-[var(--kulv-text,#2A2E24)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Download size={14} aria-hidden="true" />
            <span>{isEn ? 'Export CSV' : 'Ekspordi CSV'}</span>
          </button>
        </div>
      </div>

      {/* Summary Strip (unboxed clean hairline dividers, tabular-nums) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-y border-[var(--kulv-border,#C9BFA9)]/65 py-3.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1.5">
            <Scale size={13} aria-hidden="true" />
            <span>{isEn ? `Total yield (${selectedYear})` : `Kogusaak (${selectedYear})`}</span>
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
            {summary.totalCurrentKg.toFixed(2)} kg
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? `${insights.harvestCount} ${insights.harvestCount === 1 ? 'harvest entry' : 'harvest entries'}`
              : formatEtCount(insights.harvestCount, 'saagikorje', 'saagikorjet')}
          </span>
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1.5">
            <TrendingUp size={13} aria-hidden="true" />
            <span>{isEn ? `vs ${compareYear}` : `Võrreldes ${compareYear}`}</span>
          </span>
          <span
            className={`text-xl font-bold font-mono tabular-nums ${
              totalDeltaPct !== null && totalDeltaPct > 0
                ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                : totalDeltaPct !== null && totalDeltaPct < 0
                  ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
                  : 'text-[var(--kulv-text,#2A2E24)]'
            }`}
          >
            {totalDeltaPct !== null ? `${totalDeltaPct > 0 ? '+' : ''}${totalDeltaPct}%` : '—'}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {compareYear}: {summary.totalCompareKg.toFixed(2)} kg
          </span>
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1.5">
            <Sprout size={13} aria-hidden="true" />
            <span>{isEn ? 'Top crop' : 'Parim taim'}</span>
          </span>
          <span className="text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)] truncate inline-flex items-center gap-1.5">
            {insights.topCropName && (
              <BotanicalPlantIcon
                plantId={insights.topCropPlantId || ''}
                plantName={insights.topCropName}
                size={20}
                className="shrink-0"
              />
            )}
            <span className="truncate">{insights.topCropName || '—'}</span>
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1">
            {insights.topCropName ? (
              <>
                <span>{insights.topCropKg.toFixed(2)} kg</span>
                {insights.bestDayDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <Calendar size={11} aria-hidden="true" />
                    <span>{insights.bestDayDate}</span>
                  </>
                )}
              </>
            ) : (
              <span>{isEn ? 'No harvests logged yet' : 'Saaki pole veel märgitud'}</span>
            )}
          </span>
        </div>
      </div>

      {/* Populated Comparison Table vs Calm Empty State */}
      {summary.rows.length === 0 ? (
        <div className="py-8 px-4 text-center flex flex-col items-center gap-3">
          <p className="m-0 text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
            {isEn
              ? `No harvest logs recorded for ${selectedYear} or ${compareYear} yet.`
              : `Aastateks ${selectedYear} ja ${compareYear} ei ole veel saagikirjeid lisatud.`}
          </p>
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] max-w-md">
            {isEn
              ? 'Log a harvest weight in your garden journal to unlock automatic season-over-season crop comparisons.'
              : 'Märgi aiapäevikusse saagi kaal, et võrrelda taimede saagikust aastate lõikes.'}
          </p>
          {onLogHarvest && (
            <button
              type="button"
              onClick={onLogHarvest}
              className="min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer transition-colors"
            >
              {isEn ? 'Log first harvest' : 'Märgi esimene saak'}
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Search & Sort Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search
                size={14}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
              />
              <input
                type="text"
                data-testid="harvest_archive_search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search crops...' : 'Otsi kultuuri...'}
                aria-label={isEn ? 'Search harvested crops' : 'Otsi saagikultuure'}
                className="w-full min-h-[44px] pl-8 pr-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs text-[var(--kulv-text,#2A2E24)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={isEn ? 'Clear crop search' : 'Tühjenda kultuuri otsing'}
                  className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] hidden sm:inline">
                {isEn
                  ? `${filteredAndSortedRows.length} ${filteredAndSortedRows.length === 1 ? 'crop' : 'crops'}`
                  : formatEtCount(filteredAndSortedRows.length, 'kultuur', 'kultuuri')}
              </span>
              <select
                aria-label={isEn ? 'Sort crop comparison' : 'Sorteeri kultuuride võrdlus'}
                data-testid="harvest_archive_sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ArchiveSortKey)}
                className="min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer"
              >
                <option value="current">
                  {isEn ? `Sort: ${selectedYear} yield` : `Järjesta: ${selectedYear} saak`}
                </option>
                <option value="delta">
                  {isEn ? 'Sort: YoY change %' : 'Järjesta: muutus (%)'}
                </option>
                <option value="multi">
                  {isEn ? 'Sort: Multi-season total' : 'Järjesta: mitme hooaja kogusaak'}
                </option>
                <option value="alpha">
                  {isEn ? 'Sort: Crop A–Z' : 'Järjesta: kultuur A–Z'}
                </option>
              </select>
            </div>
          </div>

          {filteredAndSortedRows.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'No harvested crops match your search.'
                : 'Ükski kultuur ei vasta otsingule.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--kulv-border,#C9BFA9)] text-xs text-[var(--kulv-text-muted,#5F675A)]">
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      {isEn ? 'Crop' : 'Kultuur'}
                    </th>
                    <th scope="col" className="py-2.5 px-3 font-semibold text-right font-mono tabular-nums">
                      {selectedYear} (kg)
                    </th>
                    <th scope="col" className="py-2.5 px-3 font-semibold text-right font-mono tabular-nums">
                      {compareYear} (kg)
                    </th>
                    <th scope="col" className="py-2.5 pl-3 font-semibold text-right">
                      {isEn ? 'Change' : 'Muutus'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedRows.map((row) => {
                    const matrixRow = matrixByCropKey.get(row.cropKey);
                    const curPct =
                      row.currentYearKg > 0
                        ? Math.max(6, Math.round((row.currentYearKg / maxRowKg) * 100))
                        : 0;
                    const cmpPct =
                      row.compareYearKg !== null && row.compareYearKg > 0
                        ? Math.max(6, Math.round((row.compareYearKg / maxRowKg) * 100))
                        : 0;

                    return (
                      <tr
                        key={row.cropKey}
                        className="border-b border-[var(--kulv-border,#C9BFA9)]/40 last:border-b-0 hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/45 transition-colors"
                      >
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-col gap-1">
                            <span className="inline-flex items-center gap-2 font-semibold text-[var(--kulv-text,#2A2E24)]">
                              <BotanicalPlantIcon
                                plantId={row.plantId || ''}
                                plantName={row.cropName}
                                size={20}
                                className="shrink-0"
                              />
                              <span>{row.cropName}</span>
                            </span>
                            {/* Quiet unboxed metadata line */}
                            <div className="pl-7 text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {row.currentYearPicks > 0 && (
                                <span>
                                  {isEn
                                    ? `${row.currentYearPicks} ${row.currentYearPicks === 1 ? 'pick' : 'picks'}`
                                    : formatEtCount(row.currentYearPicks, 'korje', 'korjet')}
                                </span>
                              )}
                              {row.avgKgPerPick > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {row.avgKgPerPick.toFixed(2)} {isEn ? 'kg/pick' : 'kg/korje'}
                                  </span>
                                </>
                              )}
                              {row.currentYearPieces > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {row.currentYearPieces} {isEn ? 'pcs' : 'tk'}
                                  </span>
                                </>
                              )}
                              {matrixRow && matrixRow.seasonsGrown >= 2 && matrixRow.peakYear && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-sans">
                                    {isEn ? `Peak ${matrixRow.peakYear}` : `Tipp ${matrixRow.peakYear}`}
                                  </span>
                                </>
                              )}
                            </div>
                            {/* Paired visual comparison bars */}
                            {(curPct > 0 || cmpPct > 0) && (
                              <div className="pl-7 flex flex-col gap-1 max-w-[220px]" aria-hidden="true">
                                <div className="h-1.5 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[var(--kulv-primary,#4F6B45)]"
                                    style={{ width: `${curPct}%` }}
                                  />
                                </div>
                                {row.compareYearKg !== null && (
                                  <div className="h-1 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-[var(--kulv-accent,#B86B35)]/75"
                                      style={{ width: `${cmpPct}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right align-top font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                          {row.currentYearKg.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right align-top font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {row.compareYearKg !== null ? row.compareYearKg.toFixed(2) : '—'}
                        </td>
                        <td
                          className={`py-2.5 pl-3 text-right align-top font-mono tabular-nums text-xs font-bold ${
                            row.diffPercentage !== null && row.diffPercentage > 0
                              ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                              : row.diffPercentage !== null && row.diffPercentage < 0
                                ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
                                : 'text-[var(--kulv-text-muted,#5F675A)]'
                          }`}
                        >
                          {row.diffText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Multi-Season Crop Matrix (up to 4 recorded seasons) */}
      {multiSeasonMatrix.years.length >= 2 && multiSeasonMatrix.rows.length > 0 && (
        <div
          data-testid="harvest_multi_season_matrix"
          className="pt-4 border-t border-[var(--kulv-border,#C9BFA9)]/65 flex flex-col gap-2.5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
              {isEn
                ? `Multi-season yield matrix (${multiSeasonMatrix.years[multiSeasonMatrix.years.length - 1]}–${multiSeasonMatrix.years[0]})`
                : `Mitme hooaja saagimaatriks (${multiSeasonMatrix.years[multiSeasonMatrix.years.length - 1]}–${multiSeasonMatrix.years[0]})`}
            </h3>
            <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'Combined kilograms per crop across recorded seasons'
                : 'Kultuuride saagid kilogrammides salvestatud hooaegade lõikes'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text-muted,#5F675A)]">
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    {isEn ? 'Crop' : 'Kultuur'}
                  </th>
                  {multiSeasonMatrix.years.map((yr) => (
                    <th
                      key={yr}
                      scope="col"
                      className="py-2 px-2.5 font-semibold text-right font-mono tabular-nums"
                    >
                      {yr}
                    </th>
                  ))}
                  <th scope="col" className="py-2 px-2.5 font-semibold text-right font-mono tabular-nums">
                    {isEn ? 'Total' : 'Kokku'}
                  </th>
                  <th scope="col" className="py-2 pl-2.5 font-semibold text-right">
                    {isEn ? 'Peak' : 'Tipp'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {multiSeasonMatrix.rows.slice(0, 8).map((mRow) => (
                  <tr
                    key={mRow.cropKey}
                    className="border-b border-[var(--kulv-border,#C9BFA9)]/40 last:border-b-0"
                  >
                    <td className="py-2 pr-3 font-semibold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                      {mRow.cropName}
                    </td>
                    {multiSeasonMatrix.years.map((yr) => {
                      const val = mRow.yearlyKg[yr] ?? 0;
                      const isPeak = mRow.peakYear === yr && val > 0;
                      return (
                        <td
                          key={yr}
                          className={`py-2 px-2.5 text-right font-mono tabular-nums ${
                            isPeak
                              ? 'font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                              : val > 0
                                ? 'text-[var(--kulv-text,#2A2E24)]'
                                : 'text-[var(--kulv-text-muted,#5F675A)]/60'
                          }`}
                        >
                          {val > 0 ? val.toFixed(1) : '—'}
                        </td>
                      );
                    })}
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                      {mRow.totalMultiSeasonKg.toFixed(1)} kg
                    </td>
                    <td className="py-2 pl-2.5 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                      {mRow.peakYear ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Side-by-Side Crop Comparison Spotlight */}
      {multiSeasonMatrix.rows.length >= 2 && spotlightRowA && spotlightRowB && (
        <div
          data-testid="harvest_crop_spotlight"
          className="pt-4 border-t border-[var(--kulv-border,#C9BFA9)]/65 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5">
              <ArrowLeftRight size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span>
                {isEn ? 'Side-by-side crop comparison' : 'Kultuuride kõrvuti võrdlus'}
              </span>
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={isEn ? 'First crop to compare' : 'Esimene võrreldav kultuur'}
                data-testid="harvest_spotlight_crop_a"
                value={spotlightCropA}
                onChange={(e) => setSpotlightCropA(e.target.value)}
                className="min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer"
              >
                {multiSeasonMatrix.rows.map((c) => (
                  <option key={c.cropKey} value={c.cropKey}>
                    {c.cropName}
                  </option>
                ))}
              </select>

              <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)]">vs</span>

              <select
                aria-label={isEn ? 'Second crop to compare' : 'Teine võrreldav kultuur'}
                data-testid="harvest_spotlight_crop_b"
                value={spotlightCropB}
                onChange={(e) => setSpotlightCropB(e.target.value)}
                className="min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer"
              >
                {multiSeasonMatrix.rows.map((c) => (
                  <option key={c.cropKey} value={c.cropKey}>
                    {c.cropName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--kulv-border,#C9BFA9)]/65 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/75 bg-[var(--kulv-bg,#FAF6ED)]/65">
            {[spotlightRowA, spotlightRowB].map((crop, idx) => {
              const yoyRow = summaryRowByCropKey.get(crop.cropKey);
              const seasonKg = crop.yearlyKg[selectedYear] ?? 0;
              const harvestWindow =
                crop.earliestMmdd && crop.latestMmdd
                  ? crop.earliestMmdd === crop.latestMmdd
                    ? formatMmddShort(crop.earliestMmdd, isEn)
                    : `${formatMmddShort(crop.earliestMmdd, isEn)} – ${formatMmddShort(crop.latestMmdd, isEn)}`
                  : '—';

              return (
                <div
                  key={`${crop.cropKey}-${idx}`}
                  data-testid={idx === 0 ? 'harvest_spotlight_card_a' : 'harvest_spotlight_card_b'}
                  className="p-3.5 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-bold text-sm text-[var(--kulv-text,#2A2E24)] truncate">
                      <BotanicalPlantIcon
                        plantId={crop.plantId || ''}
                        plantName={crop.cropName}
                        size={20}
                        className="shrink-0"
                      />
                      <span className="truncate">{crop.cropName}</span>
                    </span>
                    <span className="text-xs font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] whitespace-nowrap">
                      {crop.totalMultiSeasonKg.toFixed(2)} kg
                    </span>
                  </div>

                  <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                    <div>
                      <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? `${selectedYear} yield` : `${selectedYear} saak`}
                      </dt>
                      <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {seasonKg.toFixed(2)} kg
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? `vs ${compareYear}` : `vs ${compareYear}`}
                      </dt>
                      <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {yoyRow?.diffText ?? '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Picks & avg' : 'Korjed ja keskm.'}
                      </dt>
                      <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {crop.totalPicks} · {crop.avgKgPerPick.toFixed(2)} kg
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Harvest window' : 'Saagiaeg'}
                      </dt>
                      <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {harvestWindow}
                      </dd>
                    </div>
                  </dl>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Monthly Harvest Rhythm & Per-Bed Yield Breakdown */}
      {insights.harvestCount > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/65">
          <div data-testid="harvest_monthly_rhythm" className="flex flex-col gap-2.5">
            <h3 className="m-0 text-xs font-bold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? `Monthly harvest rhythm (${selectedYear})` : `Kuine saagirütm (${selectedYear})`}
            </h3>
            <div className="flex flex-col gap-1.5">
              {monthlyCadence.map((point) => {
                const widthPct =
                  point.totalKg > 0 ? Math.max(8, Math.round((point.totalKg / maxMonthlyKg) * 100)) : 0;
                return (
                  <div key={point.monthIndex} className="flex items-center gap-2 text-xs">
                    <span className="w-11 shrink-0 font-mono text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      {point.label}
                    </span>
                    <div className="flex-1 h-2.5 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--kulv-primary,#4F6B45)]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="w-14 shrink-0 text-right font-mono tabular-nums text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {point.totalKg > 0 ? `${point.totalKg.toFixed(1)} kg` : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {bedLeaderboard.length > 0 && (
            <div data-testid="harvest_bed_leaderboard" className="flex flex-col gap-2.5">
              <h3 className="m-0 text-xs font-bold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? `Yield by garden bed (${selectedYear})` : `Saak peenarde lõikes (${selectedYear})`}
              </h3>
              <ul className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/50">
                {bedLeaderboard.map((bedRow) => (
                  <li
                    key={bedRow.bedName}
                    className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-[var(--kulv-text,#2A2E24)] truncate">
                      {bedRow.bedName}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                      <strong className="text-[var(--kulv-text,#2A2E24)]">{bedRow.totalKg.toFixed(2)} kg</strong>
                      {' · '}
                      {isEn
                        ? `${bedRow.entryCount} ${bedRow.entryCount === 1 ? 'log' : 'logs'}`
                        : formatEtCount(bedRow.entryCount, 'kirje', 'kirjet')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default HarvestArchivePanel;

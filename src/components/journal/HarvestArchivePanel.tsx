import React, { useEffect, useMemo, useState } from 'react';
import { Download, Scale, Sprout, TrendingUp, Calendar } from 'lucide-react';
import type { JournalEntry } from '../../types';
import { formatEtCount } from '../../i18n/estonianGrammar';
import {
  buildHarvestArchiveCsv,
  calculateCropYieldComparison,
  extractHarvestYears,
  getHarvestBedLeaderboard,
  getHarvestSeasonInsights,
  getMonthlyHarvestCadence
} from '../../logic/cropYieldComparison';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

export interface HarvestArchivePanelProps {
  entries: JournalEntry[];
  language: 'et' | 'en';
  onLogHarvest?: () => void;
}

export const HarvestArchivePanel: React.FC<HarvestArchivePanelProps> = ({
  entries,
  language,
  onLogHarvest
}) => {
  const isEn = language === 'en';
  const availableYears = useMemo(() => extractHarvestYears(entries), [entries]);
  const [selectedYear, setSelectedYear] = useState<number>(() => availableYears[0] ?? new Date().getFullYear());
  const [compareYear, setCompareYear] = useState<number>(
    () => availableYears[1] ?? (availableYears[0] ?? new Date().getFullYear()) - 1
  );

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
    () => calculateCropYieldComparison(entries, selectedYear, compareYear, language),
    [entries, selectedYear, compareYear, language]
  );

  const insights = useMemo(
    () => getHarvestSeasonInsights(entries, selectedYear),
    [entries, selectedYear]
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
              ? 'Compare per-crop yields across seasons and export your harvest ledger.'
              : 'Võrdle taimede saagikust hooaegade lõikes ja ekspordi tulemused CSV-faili.'}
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
            {totalDeltaPct !== null
              ? `${totalDeltaPct > 0 ? '+' : ''}${totalDeltaPct}%`
              : '—'}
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
              {summary.rows.map((row) => (
                <tr
                  key={row.cropName}
                  className="border-b border-[var(--kulv-border,#C9BFA9)]/40 last:border-b-0 hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/45 transition-colors"
                >
                  <td className="py-2.5 pr-3 font-semibold text-[var(--kulv-text,#2A2E24)]">
                    <span className="inline-flex items-center gap-2">
                      <BotanicalPlantIcon
                        plantId={row.plantId || ''}
                        plantName={row.cropName}
                        size={20}
                        className="shrink-0"
                      />
                      <span>{row.cropName}</span>
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                    {row.currentYearKg.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    {row.compareYearKg !== null ? row.compareYearKg.toFixed(2) : '—'}
                  </td>
                  <td
                    className={`py-2.5 pl-3 text-right font-mono tabular-nums text-xs font-bold ${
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
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Monthly Harvest Rhythm & Per-Bed Yield Breakdown */}
      {insights.harvestCount > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/65">
          <div
            data-testid="harvest_monthly_rhythm"
            className="flex flex-col gap-2.5"
          >
            <h3 className="m-0 text-xs font-bold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? `Monthly harvest rhythm (${selectedYear})` : `Kuine saagirütm (${selectedYear})`}
            </h3>
            <div className="flex flex-col gap-1.5">
              {monthlyCadence.map((point) => {
                const widthPct = point.totalKg > 0 ? Math.max(8, Math.round((point.totalKg / maxMonthlyKg) * 100)) : 0;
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
            <div
              data-testid="harvest_bed_leaderboard"
              className="flex flex-col gap-2.5"
            >
              <h3 className="m-0 text-xs font-bold text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? `Yield by garden bed (${selectedYear})` : `Saak peenarde lõikes (${selectedYear})`}
              </h3>
              <ul className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/50">
                {bedLeaderboard.map((bedRow) => (
                  <li key={bedRow.bedName} className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs">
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

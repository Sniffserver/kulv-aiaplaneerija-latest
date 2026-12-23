import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { GardenBed, HarvestQuality, JournalEntry, Plant } from '../../types';
import {
  buildYardYieldReport,
  generateBedYieldCSV
} from '../../logic/harvestAnalytics';
import { normalizeEstonianSearch } from '../../logic/quickJumpEngine';
import { formatEtCount } from '../../i18n/estonianGrammar';
import {
  Award,
  BarChart3,
  FileSpreadsheet,
  Info,
  Plus,
  Scale,
  Search,
  TrendingUp,
  X
} from 'lucide-react';
import { VarietyScorecardSection } from './VarietyScorecardSection';

export interface BedYieldProgressDashboardProps {
  beds: GardenBed[];
  journal: JournalEntry[];
  plants: Plant[];
  language: 'et' | 'en';
  onOpenQuickHarvest: (bedId?: string) => void;
}

const QUALITY_ORDER: Array<{ key: HarvestQuality; et: string; en: string }> = [
  { key: 'excellent', et: 'Suurepärane', en: 'Excellent' },
  { key: 'good', et: 'Hea', en: 'Good' },
  { key: 'fair', et: 'Rahuldav', en: 'Fair' },
  { key: 'poor', et: 'Nõrk', en: 'Poor' }
];

export const BedYieldProgressDashboard: React.FC<BedYieldProgressDashboardProps> = ({
  beds,
  journal,
  plants,
  language,
  onOpenQuickHarvest
}) => {
  const isEn = language === 'en';
  const defaultYear = useMemo(() => new Date().getFullYear(), []);
  const [selectedYear, setSelectedYear] = useState<number>(defaultYear);
  const [compareYear, setCompareYear] = useState<number>(defaultYear - 1);
  const [showCompareYear, setShowCompareYear] = useState<boolean>(false);
  const [bedQuery, setBedQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'weight' | 'efficiency' | 'progress'>('weight');
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  const report = useMemo(
    () =>
      buildYardYieldReport({
        beds,
        journal,
        allPlants: plants,
        year: selectedYear,
        compareYear
      }),
    [beds, journal, plants, selectedYear, compareYear]
  );

  const compareYearOptions = useMemo(() => {
    const others = report.availableYears.filter((yr) => yr !== selectedYear);
    if (!others.includes(compareYear) && compareYear !== selectedYear) {
      others.push(compareYear);
    }
    return others.length > 0 ? others.sort((a, b) => b - a) : [selectedYear - 1];
  }, [report.availableYears, selectedYear, compareYear]);

  const filteredBeds = useMemo(() => {
    const q = normalizeEstonianSearch(bedQuery);
    const matched = !q
      ? [...report.bedSummaries]
      : report.bedSummaries.filter((b) => {
          const crops = normalizeEstonianSearch(b.byPlant.map((p) => p.plantName).join(' '));
          return normalizeEstonianSearch(b.bedName).includes(q) || crops.includes(q);
        });

    if (sortBy === 'efficiency') {
      matched.sort(
        (a, b) =>
          b.yieldPerSqmKg - a.yieldPerSqmKg ||
          b.totalWeightKg - a.totalWeightKg ||
          a.bedName.localeCompare(b.bedName)
      );
    } else if (sortBy === 'progress') {
      matched.sort((a, b) => {
        const aPct = a.targetProgressPct ?? -1;
        const bPct = b.targetProgressPct ?? -1;
        return bPct - aPct || b.totalWeightKg - a.totalWeightKg || a.bedName.localeCompare(b.bedName);
      });
    }
    return matched;
  }, [report.bedSummaries, bedQuery, sortBy]);

  const bedChartData = useMemo(
    () =>
      filteredBeds.map((b) => ({
        name: b.bedName.length > 16 ? `${b.bedName.slice(0, 15)}…` : b.bedName,
        fullName: b.bedName,
        actualKg: b.totalWeightKg,
        expectedKg: b.expectedYieldKg,
        yieldPerSqm: b.yieldPerSqmKg,
        areaSqm: b.bedAreaSqm
      })),
    [filteredBeds]
  );

  const curveChartData = useMemo(
    () =>
      report.cumulativeSeries.map((pt) => ({
        label: isEn ? pt.labelEn : pt.labelEt,
        cumulativeKg: pt.cumulativeKg,
        dayWeightKg: pt.dayWeightKg,
        compareKg: pt.compareCumulativeKg
      })),
    [report.cumulativeSeries, isEn]
  );

  const compareTotalKg = useMemo(() => {
    if (report.cumulativeSeries.length === 0) return null;
    const lastPoint = report.cumulativeSeries[report.cumulativeSeries.length - 1];
    return typeof lastPoint.compareCumulativeKg === 'number' && lastPoint.compareCumulativeKg > 0
      ? lastPoint.compareCumulativeKg
      : null;
  }, [report.cumulativeSeries]);

  const hasCompareSeries = compareTotalKg !== null;
  const yoyDeltaKg =
    showCompareYear && compareTotalKg !== null
      ? Math.round((report.totalWeightKg - compareTotalKg) * 100) / 100
      : null;

  const handleExportBedYieldCSV = () => {
    const csv = generateBedYieldCSV(report, language);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kulv_peenarde_saagikus_${report.year}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setCsvNotice(
      isEn
        ? `Exported ${report.year} bed yield report (${report.bedSummaries.length} ${report.bedSummaries.length === 1 ? 'bed' : 'beds'}).`
        : `Eksporditud ${report.year}. aasta saagikuse tabel (${formatEtCount(report.bedSummaries.length, 'peenar', 'peenart')}).`
    );
  };

  return (
    <section
      data-testid="bed_yield_progress_dashboard"
      aria-label={isEn ? 'Bed yield and harvest progress' : 'Peenarde saagikus ja hooaja progress'}
      className="flex flex-col gap-4"
    >
      {/* Controls Bar */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <select
            aria-label={isEn ? 'Harvest season year' : 'Saagiaasta'}
            data-testid="yield_year_select"
            value={selectedYear}
            onChange={(e) => {
              const nextYear = Number(e.target.value);
              setSelectedYear(nextYear);
              if (compareYear === nextYear) {
                setCompareYear(nextYear - 1);
              }
            }}
            className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
          >
            {report.availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {isEn ? `Season ${yr}` : `Hooaeg ${yr}`}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-pressed={showCompareYear}
            data-testid="yield_compare_toggle"
            onClick={() => setShowCompareYear((prev) => !prev)}
            className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              showCompareYear
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text-muted,#5F675A)]'
            }`}
          >
            {isEn ? `Compare ${compareYear}` : `Võrdle ${compareYear}`}
          </button>

          {showCompareYear && (
            <select
              aria-label={isEn ? 'Comparison season year' : 'Võrdlushooaeg'}
              data-testid="yield_compare_year_select"
              value={compareYear}
              onChange={(e) => setCompareYear(Number(e.target.value))}
              className="min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
            >
              {compareYearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {isEn ? `vs ${yr}` : `vs ${yr}`}
                </option>
              ))}
            </select>
          )}

          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search
              size={14}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
            />
            <input
              type="text"
              data-testid="yield_bed_search"
              value={bedQuery}
              onChange={(e) => setBedQuery(e.target.value)}
              placeholder={isEn ? 'Filter beds or crops...' : 'Filtreeri peenart või taime...'}
              aria-label={isEn ? 'Filter beds or harvested crops' : 'Filtreeri peenraid või korjatud taimi'}
              className="w-full min-h-[44px] pl-8 pr-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs text-[var(--kulv-text,#2A2E24)]"
            />
            {bedQuery && (
              <button
                type="button"
                onClick={() => setBedQuery('')}
                aria-label={isEn ? 'Clear filter' : 'Tühjenda filter'}
                className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="yield_export_csv_btn"
            onClick={handleExportBedYieldCSV}
            className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)]"
          >
            <FileSpreadsheet size={15} aria-hidden="true" />
            <span>{isEn ? 'Bed Yield CSV' : 'Peenarde CSV'}</span>
          </button>

          <button
            type="button"
            data-testid="yield_log_harvest_btn"
            onClick={() => onOpenQuickHarvest()}
            className="min-h-[44px] px-3.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)]"
          >
            <Plus size={15} aria-hidden="true" />
            <span>{isEn ? 'Log Harvest' : 'Lisa saak'}</span>
          </button>
        </div>
      </div>

      {csvNotice && (
        <div
          role="status"
          data-testid="yield_csv_notice"
          className="kulv-organic-enter rounded-xl border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-primary-soft,#E2ECE3)]/70 px-3.5 py-2 text-xs font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] flex items-center justify-between gap-2"
        >
          <span>{csvNotice}</span>
          <button
            type="button"
            onClick={() => setCsvNotice(null)}
            aria-label={isEn ? 'Dismiss notice' : 'Sulge teade'}
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl border-none bg-transparent text-current inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 4-Cell Season Harvest KPI Strip */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[var(--kulv-border,#C9BFA9)]/70">
          <div className="px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Season Harvested' : 'Hooaja kogusaak'}
            </div>
            <div
              data-testid="yield_kpi_total_kg"
              className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
            >
              {report.totalWeightKg.toFixed(2)} kg
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {report.totalHarvests} {isEn ? 'logs' : 'korjet'}
              {report.totalPieces > 0 ? ` · ${report.totalPieces} ${isEn ? 'pcs' : 'tk'}` : ''}
            </div>
            {yoyDeltaKg !== null && (
              <div
                data-testid="yield_yoy_delta"
                className={`text-[11px] font-mono tabular-nums font-semibold mt-0.5 ${
                  yoyDeltaKg >= 0
                    ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                    : 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                }`}
              >
                {yoyDeltaKg >= 0 ? '+' : ''}
                {yoyDeltaKg.toFixed(2)} kg {isEn ? `vs ${report.compareYear}` : `vs ${report.compareYear}`}
              </div>
            )}
          </div>

          <div className="px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Target Progress' : 'Sihi täitumus'}
            </div>
            <div
              data-testid="yield_kpi_progress_pct"
              className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] mt-0.5"
            >
              {report.targetProgressPct !== null ? `${report.targetProgressPct}%` : '—'}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {report.totalExpectedKg > 0
                ? isEn
                  ? `of ${report.totalExpectedKg.toFixed(1)} kg target`
                  : `siht ${report.totalExpectedKg.toFixed(1)} kg`
                : isEn
                ? 'Plant beds to set target'
                : 'Istuta peenrad sihi jaoks'}
            </div>
          </div>

          <div className="px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Avg Bed Efficiency' : 'Keskmine saagikus'}
            </div>
            <div
              data-testid="yield_kpi_efficiency"
              className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
            >
              {report.avgYieldPerSqmKg.toFixed(2)} kg/m²
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {report.totalNetAreaSqm.toFixed(2)} m² {isEn ? 'net soil' : 'netopinda'}
            </div>
          </div>

          <div className="px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Top Performing Bed' : 'Parim peenar'}
            </div>
            {report.topBed ? (
              <>
                <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] mt-1 truncate">
                  {report.topBed.bedName}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]">
                  {report.topBed.yieldPerSqmKg.toFixed(2)} kg/m² · {report.topBed.totalWeightKg.toFixed(2)} kg
                </div>
              </>
            ) : (
              <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-1">
                {isEn ? 'Log harvests to rank beds' : 'Lisa saagid võrdluseks'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Seasonal Variety Performance Scorecard (zero new tabs) */}
      <VarietyScorecardSection
        journal={journal}
        beds={beds}
        plants={plants}
        selectedYear={selectedYear}
        language={language}
        onOpenQuickHarvest={onOpenQuickHarvest}
      />

      {/* Visual Progress Charts (2-Column Desktop, Stacked Mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 1: Per-Bed Actual vs Target Yield */}
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="m-0 text-sm font-bold font-serif-display text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
                <BarChart3 size={15} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                <span>{isEn ? 'Yield per Bed: Actual vs Target' : 'Peenarde saak: tegelik vs siht'}</span>
              </h2>
              <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                {isEn
                  ? 'Logged kilograms compared to Nordic expected seasonal yield'
                  : 'Korjatud kilogrammid võrreldes põhjamaise eeldatava sihtsaagiga'}
              </p>
            </div>
          </div>

          {bedChartData.length === 0 ? (
            <div className="min-h-[220px] rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] flex flex-col items-center justify-center gap-2 p-4 text-center">
              <Scale size={20} className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true" />
              <p className="m-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'No beds match your filter.' : 'Ükski peenar ei vasta filtrile.'}
              </p>
            </div>
          ) : (
            <div className="w-full h-[250px]" data-testid="yield_bar_chart_container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bedChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(130, 122, 106, 0.22)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--kulv-text-muted,#5F675A)' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--kulv-text-muted,#5F675A)' }}
                    unit=" kg"
                    width={46}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      `${Number(value ?? 0).toFixed(2)} kg`,
                      String(name)
                    ]}
                    contentStyle={{
                      backgroundColor: 'var(--kulv-surface,#FFFDF8)',
                      borderColor: 'var(--kulv-border,#C9BFA9)',
                      borderRadius: '10px',
                      fontSize: '12px'
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar
                    dataKey="actualKg"
                    name={isEn ? 'Harvested (kg)' : 'Korjatud (kg)'}
                    fill="#4F6B45"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="expectedKg"
                    name={isEn ? 'Season target (kg)' : 'Hooaja siht (kg)'}
                    fill="#C2A67D"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Chart 2: Cumulative Season Harvest Curve */}
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="m-0 text-sm font-bold font-serif-display text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
                <TrendingUp
                  size={15}
                  className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]"
                  aria-hidden="true"
                />
                <span>{isEn ? `Cumulative Harvest Curve (${report.year})` : `Kumulatiivne saagikõver (${report.year})`}</span>
              </h2>
              <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                {isEn
                  ? 'Running total kilograms harvested across the season'
                  : 'Kogunenud saak kilogrammides läbi kasvuperioodi'}
              </p>
            </div>
          </div>

          {curveChartData.length === 0 ? (
            <div
              data-testid="yield_curve_empty_state"
              className="min-h-[220px] rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] flex flex-col items-center justify-center gap-2.5 p-4 text-center"
            >
              <TrendingUp size={22} className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true" />
              <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn
                  ? `No harvests logged in ${report.year} yet`
                  : `${report.year}. aastal pole veel saagikoristusi`}
              </div>
              <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] max-w-xs">
                {isEn
                  ? 'Log your first basket of produce to build your seasonal yield curve and bed rankings.'
                  : 'Salvesta esimene saagikoristus, et näha hooaja kogunemiskõverat ja peenarde paremusjärjestust.'}
              </p>
              <button
                type="button"
                onClick={() => onOpenQuickHarvest()}
                className="min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus size={14} aria-hidden="true" />
                <span>{isEn ? 'Log First Harvest' : 'Lisa esimene saak'}</span>
              </button>
            </div>
          ) : (
            <div className="w-full h-[250px]" data-testid="yield_curve_chart_container">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={curveChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(130, 122, 106, 0.22)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--kulv-text-muted,#5F675A)' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--kulv-text-muted,#5F675A)' }}
                    unit=" kg"
                    width={46}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      `${Number(value ?? 0).toFixed(2)} kg`,
                      String(name)
                    ]}
                    contentStyle={{
                      backgroundColor: 'var(--kulv-surface,#FFFDF8)',
                      borderColor: 'var(--kulv-border,#C9BFA9)',
                      borderRadius: '10px',
                      fontSize: '12px'
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Area
                    type="monotone"
                    dataKey="cumulativeKg"
                    name={`${report.year} (kg)`}
                    stroke="#4F6B45"
                    strokeWidth={2.2}
                    fill="#4F6B45"
                    fillOpacity={0.18}
                  />
                  {showCompareYear && hasCompareSeries && (
                    <Area
                      type="monotone"
                      dataKey="compareKg"
                      name={`${report.compareYear} (kg)`}
                      stroke="#8F3E14"
                      strokeWidth={1.8}
                      strokeDasharray="4 4"
                      fill="transparent"
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Ranked Per-Bed Performance Ledger */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--kulv-border,#C9BFA9)]/80 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Award
              size={16}
              className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]"
              aria-hidden="true"
            />
            <h2 className="m-0 text-sm font-bold font-serif-display text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Per-Bed Yield Leaderboard' : 'Peenarde saagikuse tabel'}
            </h2>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {filteredBeds.length} {isEn ? 'beds' : 'peenart'}
              {report.unassignedHarvests > 0
                ? isEn
                  ? ` · ${report.unassignedWeightKg.toFixed(2)} kg unassigned`
                  : ` · ${report.unassignedWeightKg.toFixed(2)} kg määramata peenrata`
                : ''}
            </span>
            <select
              aria-label={isEn ? 'Sort beds by' : 'Sorteeri peenrad'}
              data-testid="yield_sort_select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'weight' | 'efficiency' | 'progress')}
              className="min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
            >
              <option value="weight">{isEn ? 'Sort: Total kg' : 'Järjesta: kogukaal (kg)'}</option>
              <option value="efficiency">{isEn ? 'Sort: kg/m²' : 'Järjesta: saagikus (kg/m²)'}</option>
              <option value="progress">{isEn ? 'Sort: Target %' : 'Järjesta: sihi täitumus (%)'}</option>
            </select>
          </div>
        </div>

        {filteredBeds.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? 'Add garden beds or clear your filter to compare bed yields.'
              : 'Lisa aiapeenrad või tühjenda filter, et võrrelda peenarde saagikust.'}
          </div>
        ) : (
          <div className="divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
            {filteredBeds.map((bedSummary) => {
              const barPct =
                bedSummary.targetProgressPct !== null ? Math.min(100, bedSummary.targetProgressPct) : 0;
              const qualitySummary = QUALITY_ORDER.filter(
                (q) => bedSummary.qualityBreakdown[q.key] > 0
              )
                .map((q) => `${isEn ? q.en : q.et} (${bedSummary.qualityBreakdown[q.key]})`)
                .join(' · ');

              return (
                <div
                  key={bedSummary.bedId}
                  data-testid={`yield_bed_row_${bedSummary.bedId}`}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] truncate">
                        {bedSummary.bedName}
                      </span>
                      <span className="text-xs font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                        {bedSummary.totalWeightKg.toFixed(2)} kg
                        {bedSummary.expectedYieldKg > 0 && (
                          <span className="font-normal text-[var(--kulv-text-muted,#5F675A)]">
                            {' '}
                            / {bedSummary.expectedYieldKg.toFixed(1)} kg
                          </span>
                        )}
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div
                      role="progressbar"
                      aria-valuenow={Math.round(barPct)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={
                        bedSummary.targetProgressPct !== null
                          ? isEn
                            ? `${bedSummary.bedName} yield target progress: ${bedSummary.targetProgressPct}%`
                            : `${bedSummary.bedName} sihtsaagi täitumus: ${bedSummary.targetProgressPct}%`
                          : isEn
                            ? `${bedSummary.bedName} yield target not set`
                            : `${bedSummary.bedName} sihtsaak määramata`
                      }
                      className="w-full h-2 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden"
                    >
                      <div
                        className="h-full rounded-full bg-[var(--kulv-primary,#4F6B45)] transition-all duration-200"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>

                    {/* Quiet unboxed metadata line */}
                    <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                      <span>{bedSummary.bedAreaSqm.toFixed(2)} m²</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                        {bedSummary.yieldPerSqmKg.toFixed(2)} kg/m²
                      </span>
                      {bedSummary.targetProgressPct !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{bedSummary.targetProgressPct}%</span>
                        </>
                      )}
                      {bedSummary.totalPieces > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {bedSummary.totalPieces} {isEn ? 'pcs' : 'tk'}
                          </span>
                        </>
                      )}
                      {bedSummary.byPlant.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">
                            {bedSummary.byPlant
                              .slice(0, 3)
                              .map((p) => p.plantName)
                              .join(', ')}
                          </span>
                        </>
                      )}
                      {qualitySummary && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">{qualitySummary}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`yield_log_bed_${bedSummary.bedId}`}
                    onClick={() => onOpenQuickHarvest(bedSummary.bedId)}
                    className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] hover:text-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>{isEn ? 'Log Harvest' : 'Lisa saak'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Transparent Calculation Assumptions */}
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 px-4 py-3 text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex items-start gap-2">
        <Info size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="m-0 leading-relaxed">
          {isEn
            ? 'Yield efficiency (kg/m²) uses each bed’s true net soil area after deducting inner cutouts. Expected seasonal targets are conservative Nordic benchmarks derived from each bed’s planted crops and square-foot spacing (+20% for greenhouse beds).'
            : 'Saagikuse efektiivsus (kg/m²) arvutatakse peenra tegeliku neto kasvupinna järgi (sisemised avad maha arvatud). Hooaja sihtsaak on konservatiivne põhjamaine hinnang peenra istutuste ja vahekauguste põhjal (kasvuhoones +20%).'}
        </p>
      </div>
    </section>
  );
};

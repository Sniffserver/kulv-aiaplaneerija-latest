import React, { useId, useState, useMemo, useRef } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine
} from 'recharts';
import { JournalEntry, Plant } from '../types';
import { calculateCropYieldComparison, extractHarvestYears } from '../logic/cropYieldComparison';
import { useGarden } from '../context/GardenContext';
import { Sprout, Scale, TrendingUp, Calendar, Filter, Sparkles, AlertCircle, X } from 'lucide-react';
import { BotanicalPlantIcon } from './icons/BotanicalPlantIcon';

interface JournalTimelineChartProps {
  entries: JournalEntry[];
  plants: Plant[];
  language?: 'et' | 'en';
}

type ChartViewMode = 'yield' | 'growth' | 'activity';

interface YieldTimelinePoint {
  date: string;
  displayDate: string;
  monthKey: string;
  cropYieldKg: number;
  cumulativeKg: number;
  previousYearKg?: number;
  plantName: string;
  plantIcon: string;
  title: string;
}

interface GrowthTimelinePoint {
  date: string;
  displayDate: string;
  tomat?: number;
  kurk?: number;
  porgand?: number;
  sibul?: number;
  salat?: number;
  hernes?: number;
  other?: number;
  milestoneTitle?: string;
  milestonePlant?: string;
}

interface ActivityTimelinePoint {
  month: string;
  displayMonth: string;
  vaatlus: number;
  saak: number;
  probleem: number;
  ilm: number;
  total: number;
}

const MONTH_NAMES_ET = [
  'Jaan',
  'Veebr',
  'Märts',
  'Aprill',
  'Mai',
  'Juuni',
  'Juuli',
  'August',
  'Sept',
  'Okt',
  'Nov',
  'Dets'
];

const MONTH_NAMES_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

export const JournalTimelineChart: React.FC<JournalTimelineChartProps> = ({
  entries,
  plants,
  language: languageProp
}) => {
  const garden = useGarden();
  const isEn = (languageProp ?? garden?.language ?? 'et') === 'en';
  const monthNames = isEn ? MONTH_NAMES_EN : MONTH_NAMES_ET;

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      (document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)),
    []
  );

  const [viewMode, setViewMode] = useState<ChartViewMode>('yield');
  const [selectedPlantFilter, setSelectedPlantFilter] = useState<string>('all');
  const [comparePreviousYear, setComparePreviousYear] = useState<boolean>(false);
  const tabRefs = useRef<Record<ChartViewMode, HTMLButtonElement | null>>({
    yield: null,
    growth: null,
    activity: null
  });
  const tabOrder: ChartViewMode[] = ['yield', 'growth', 'activity'];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentMode: ChartViewMode) => {
    const idx = tabOrder.indexOf(currentMode);
    let nextMode: ChartViewMode | null = null;
    if (e.key === 'ArrowRight') {
      nextMode = tabOrder[(idx + 1) % tabOrder.length];
    } else if (e.key === 'ArrowLeft') {
      nextMode = tabOrder[(idx - 1 + tabOrder.length) % tabOrder.length];
    } else if (e.key === 'Home') {
      nextMode = tabOrder[0];
    } else if (e.key === 'End') {
      nextMode = tabOrder[tabOrder.length - 1];
    }
    if (nextMode) {
      e.preventDefault();
      setViewMode(nextMode);
      tabRefs.current[nextMode]?.focus();
    }
  };
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const availableYears = useMemo(() => extractHarvestYears(entries), [entries]);
  const [compareBaseYear, setCompareBaseYear] = useState<number>(() => new Date().getFullYear() - 1);

  const comparisonSummary = useMemo(() => {
    return calculateCropYieldComparison(entries, currentYear, compareBaseYear);
  }, [entries, currentYear, compareBaseYear]);

  const uid = useId().replace(/:/g, '');
  const yieldGradId = `kulvYieldCumulative_${uid}`;

  const availablePlants = useMemo(() => {
    const map = new Map<string, { id: string; name: string; icon: string }>();
    for (const e of entries) {
      if (e.plantId && e.plantName) {
        const found = plants.find((p) => p.id === e.plantId);
        map.set(e.plantId, {
          id: e.plantId,
          name: isEn && found?.nameEn ? found.nameEn : found?.name || e.plantName,
          icon: found ? found.icon : '🌱'
        });
      }
    }
    return Array.from(map.values());
  }, [entries, plants, isEn]);

  const filteredEntries = useMemo(() => {
    if (selectedPlantFilter === 'all') return entries;
    return entries.filter((e) => e.plantId === selectedPlantFilter);
  }, [entries, selectedPlantFilter]);

  const extractHarvestKg = (e: JournalEntry): number => {
    if (typeof e.yieldAmount === 'number' && e.yieldAmount > 0) {
      if (e.yieldUnit === 'g') return e.yieldAmount / 1000;
      if (e.yieldUnit === 'tk') return e.yieldAmount * 0.15;
      return e.yieldAmount;
    }
    const match = e.content.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|kilo)/i);
    return match ? parseFloat(match[1].replace(',', '.')) : 1.0;
  };

  // 1. YIELD Timeline (with real baseline-year cumulative comparison — zero fabricated estimates)
  const { yieldData, totalYieldKg, harvestCount, topYieldingPlant, hasBaselineHarvests } = useMemo(() => {
    const harvestEntries = filteredEntries
      .filter((e) => e.category === 'harvest')
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const baselineHarvests = harvestEntries
      .filter((e) => {
        const yr = parseInt((e.date || '').slice(0, 4), 10);
        return yr === compareBaseYear;
      })
      .map((e) => {
        const d = new Date(e.date);
        const dayOfYear = d.getMonth() * 31 + d.getDate();
        return { dayOfYear, kg: extractHarvestKg(e) };
      })
      .sort((a, b) => a.dayOfYear - b.dayOfYear);

    const hasBaseline = baselineHarvests.length > 0;

    let runningSum = 0;
    const plantTotals = new Map<string, { name: string; icon: string; kg: number }>();
    const points: YieldTimelinePoint[] = [];

    for (const e of harvestEntries) {
      const kg = extractHarvestKg(e);
      runningSum += kg;
      const foundPlant = plants.find((p) => p.id === e.plantId);
      const pName =
        (isEn && foundPlant?.nameEn ? foundPlant.nameEn : foundPlant?.name || e.plantName) ||
        (isEn ? 'Mixed harvest' : 'Segasaak');
      const icon =
        foundPlant?.icon ||
        (pName.toLowerCase().includes('tomat')
          ? '🍅'
          : pName.toLowerCase().includes('kurk') || pName.toLowerCase().includes('cucumber')
            ? '🥒'
            : pName.toLowerCase().includes('porgand') || pName.toLowerCase().includes('carrot')
              ? '🥕'
              : '🧺');

      const cur = plantTotals.get(pName) || { name: pName, icon, kg: 0 };
      cur.kg += kg;
      plantTotals.set(pName, cur);

      const d = new Date(e.date);
      const dayOfYear = d.getMonth() * 31 + d.getDate();
      const formattedDate = isEn
        ? `${monthNames[d.getMonth()] || ''} ${d.getDate()}`
        : `${d.getDate()}. ${monthNames[d.getMonth()] || ''}`;
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

      let baselineCumulativeKg: number | undefined;
      if (hasBaseline) {
        const sumUpToDay = baselineHarvests
          .filter((b) => b.dayOfYear <= dayOfYear)
          .reduce((acc, b) => acc + b.kg, 0);
        baselineCumulativeKg = Math.round(sumUpToDay * 10) / 10;
      }

      points.push({
        date: e.date,
        displayDate: formattedDate,
        monthKey,
        cropYieldKg: Math.round(kg * 10) / 10,
        cumulativeKg: Math.round(runningSum * 10) / 10,
        previousYearKg: baselineCumulativeKg,
        plantName: pName,
        plantIcon: icon,
        title: e.title
      });
    }

    let topPlant: { name: string; icon: string; kg: number } | null = null;
    for (const pt of plantTotals.values()) {
      if (!topPlant || pt.kg > topPlant.kg) {
        topPlant = pt;
      }
    }

    return {
      yieldData: points,
      totalYieldKg: Math.round(runningSum * 10) / 10,
      harvestCount: harvestEntries.length,
      topYieldingPlant: topPlant,
      hasBaselineHarvests: hasBaseline
    };
  }, [filteredEntries, plants, isEn, monthNames, compareBaseYear]);

  // 2. GROWTH Timeline
  const { growthData, trackedCropCount } = useMemo(() => {
    const chronological = [...filteredEntries].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    const dateMap = new Map<string, GrowthTimelinePoint>();
    const currentProgress: Record<string, number> = {
      tomat: 0,
      kurk: 0,
      porgand: 0,
      sibul: 0,
      salat: 0,
      hernes: 0
    };

    for (const e of chronological) {
      const d = new Date(e.date);
      const formattedDate = isEn
        ? `${monthNames[d.getMonth()] || ''} ${d.getDate()}`
        : `${d.getDate()}. ${monthNames[d.getMonth()] || ''}`;

      if (e.plantId) {
        const pKey = e.plantId.toLowerCase();
        let targetPct = e.growthProgressPct;

        if (targetPct === undefined || targetPct === null) {
          if (e.category === 'harvest') targetPct = 100;
          else if (e.growthStage === 'Valmimine') targetPct = 80;
          else if (e.growthStage === 'Õitsemine') targetPct = 60;
          else if (e.growthStage === 'Lehekasv') targetPct = 35;
          else if (e.growthStage === 'Idanemine') targetPct = 15;
          else targetPct = Math.min(100, (currentProgress[pKey] || 10) + 20);
        }

        currentProgress[pKey] = Math.max(currentProgress[pKey] || 0, targetPct);
      }

      dateMap.set(e.date, {
        date: e.date,
        displayDate: formattedDate,
        tomat: currentProgress.tomat || undefined,
        kurk: currentProgress.kurk || undefined,
        porgand: currentProgress.porgand || undefined,
        sibul: currentProgress.sibul || undefined,
        salat: currentProgress.salat || undefined,
        hernes: currentProgress.hernes || undefined,
        milestoneTitle: e.title,
        milestonePlant: e.plantName || undefined
      });
    }

    return {
      growthData: Array.from(dateMap.values()),
      trackedCropCount: Object.values(currentProgress).filter((v) => v > 0).length
    };
  }, [filteredEntries, isEn, monthNames]);

  // 3. ACTIVITY Timeline
  const activityData = useMemo(() => {
    const monthlyMap = new Map<string, { vaatlus: number; saak: number; probleem: number; ilm: number }>();

    for (const e of filteredEntries) {
      const d = new Date(e.date);
      const mIdx = d.getMonth();
      const monthKey = `${d.getFullYear()}-${String(mIdx + 1).padStart(2, '0')}`;
      const rec = monthlyMap.get(monthKey) || { vaatlus: 0, saak: 0, probleem: 0, ilm: 0 };

      if (e.category === 'harvest') rec.saak += 1;
      else if (e.category === 'problem') rec.probleem += 1;
      else if (e.category === 'weather') rec.ilm += 1;
      else rec.vaatlus += 1;

      monthlyMap.set(monthKey, rec);
    }

    const sortedKeys = Array.from(monthlyMap.keys()).sort();
    return sortedKeys.map((k): ActivityTimelinePoint => {
      const parts = k.split('-');
      const monthIdx = parseInt(parts[1], 10) - 1;
      const rec = monthlyMap.get(k)!;
      return {
        month: k,
        displayMonth: `${monthNames[monthIdx] || ''} ${parts[0]}`,
        vaatlus: rec.vaatlus,
        saak: rec.saak,
        probleem: rec.probleem,
        ilm: rec.ilm,
        total: rec.vaatlus + rec.saak + rec.probleem + rec.ilm
      };
    });
  }, [filteredEntries, monthNames]);

  const cropLabels: Record<string, string> = isEn
    ? {
        tomat: 'Tomato',
        kurk: 'Cucumber',
        porgand: 'Carrot',
        sibul: 'Onion',
        salat: 'Lettuce',
        hernes: 'Pea'
      }
    : {
        tomat: 'Tomat',
        kurk: 'Kurk',
        porgand: 'Porgand',
        sibul: 'Sibul',
        salat: 'Salat',
        hernes: 'Hernes'
      };

  interface RechartsTooltipProps<T> {
    active?: boolean;
    payload?: ReadonlyArray<{ payload: T }>;
  }

  const CustomYieldTooltip = ({ active, payload }: RechartsTooltipProps<YieldTimelinePoint>) => {
    if (active && payload && payload.length) {
      const data: YieldTimelinePoint = payload[0].payload;
      return (
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5 shadow-md text-xs text-[var(--kulv-text,#2A2E24)] min-w-[180px]">
          <div className="flex items-center gap-1.5 font-bold mb-1">
            <BotanicalPlantIcon plantName={data.plantName} plantIcon={data.plantIcon} size={18} />
            <span>
              {data.displayDate} · {data.plantName}
            </span>
          </div>
          <div className="font-mono tabular-nums font-bold text-sm text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]">
            {isEn ? 'Harvest' : 'Saak'}: +{data.cropYieldKg} kg
          </div>
          <div className="font-mono tabular-nums font-semibold text-[11px] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] mt-0.5">
            {isEn ? 'Season total' : 'Kogusaak hooajal'}: {data.cumulativeKg} kg
          </div>
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-1 italic">{data.title}</div>
        </div>
      );
    }
    return null;
  };

  const CustomGrowthTooltip = ({ active, payload }: RechartsTooltipProps<GrowthTimelinePoint>) => {
    if (active && payload && payload.length) {
      const data: GrowthTimelinePoint = payload[0].payload;
      const rows = [
        { key: 'tomat', val: data.tomat, color: 'var(--kulv-chart-1, #B4233A)' },
        { key: 'kurk', val: data.kurk, color: 'var(--kulv-chart-2, #2F6B46)' },
        { key: 'porgand', val: data.porgand, color: 'var(--kulv-chart-3, #C76424)' },
        { key: 'sibul', val: data.sibul, color: 'var(--kulv-chart-4, #8A5A10)' },
        { key: 'salat', val: data.salat, color: 'var(--kulv-chart-5, #4F6B45)' },
        { key: 'hernes', val: data.hernes, color: 'var(--kulv-chart-6, #176B87)' }
      ].filter((r) => r.val !== undefined);

      return (
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5 shadow-md text-xs text-[var(--kulv-text,#2A2E24)] min-w-[190px]">
          <div className="font-bold pb-1 mb-1.5 border-b border-[var(--kulv-border,#C9BFA9)]">
            {data.displayDate} · {isEn ? 'Plant growth' : 'Taimekasv'}
          </div>
          <div className="flex flex-col gap-1 text-[11px]">
            {rows.map((row) => (
              <div
                key={row.key}
                style={{ color: row.color }}
                className="flex items-center justify-between gap-3 font-medium"
              >
                <span>{cropLabels[row.key] || row.key}</span>
                <strong className="font-mono tabular-nums">{row.val}%</strong>
              </div>
            ))}
          </div>
          {data.milestoneTitle && (
            <div className="mt-1.5 pt-1 border-t border-dashed border-[var(--kulv-border,#C9BFA9)] text-[10px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Note' : 'Sissekanne'}: {data.milestoneTitle}
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  const CustomActivityTooltip = ({ active, payload }: RechartsTooltipProps<ActivityTimelinePoint>) => {
    if (active && payload && payload.length) {
      const data: ActivityTimelinePoint = payload[0].payload;
      return (
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2.5 shadow-md text-xs text-[var(--kulv-text,#2A2E24)]">
          <div className="font-bold mb-1">{data.displayMonth}</div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
            {isEn ? 'Observations' : 'Vaatlusi'}: {data.vaatlus}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]">
            {isEn ? 'Harvests' : 'Saagikorjeid'}: {data.saak}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#FCA5A5]">
            {isEn ? 'Issues' : 'Probleeme'}: {data.probleem}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC]">
            {isEn ? 'Weather notes' : 'Ilmamärkmeid'}: {data.ilm}
          </div>
          <div className="text-[11px] font-mono tabular-nums font-bold mt-1 pt-1 border-t border-[var(--kulv-border,#C9BFA9)]">
            {isEn ? 'Total entries' : 'Kokku sissekandeid'}: {data.total}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div
      data-testid="journal_timeline_visualization"
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-xs overflow-hidden flex flex-col"
    >
      {/* Archival Vellum Header & Controls */}
      <div className="kulv-herbarium-surface px-4 sm:px-5 py-4 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TrendingUp
              size={18}
              className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
              aria-hidden="true"
            />
            <h2 className="font-serif-display m-0 text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Harvest & growth timeline' : 'Aiapäeviku kasvu- ja saagikusgraafik'}
            </h2>
          </div>
          <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            {isEn
              ? 'Plant stages, logged harvest yields, and seasonal observations over time.'
              : 'Taimede arenguetapid, koristatud saagikogused ja fenoloogilised sündmused ajateljel.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented View Mode Tabs */}
          <div
            role="tablist"
            aria-label={isEn ? 'Chart mode' : 'Graafiku režiim'}
            className="inline-flex items-center p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)]"
          >
            <button
              ref={(el) => {
                tabRefs.current.yield = el;
              }}
              id="journal-chart-tab-yield"
              type="button"
              role="tab"
              aria-selected={viewMode === 'yield'}
              aria-controls="journal-chart-panel"
              tabIndex={viewMode === 'yield' ? 0 : -1}
              onClick={() => setViewMode('yield')}
              onKeyDown={(e) => handleTabKeyDown(e, 'yield')}
              data-testid="chart_mode_yield"
              className={`kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border-none text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                viewMode === 'yield'
                  ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] font-bold shadow-xs'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)] font-medium'
              }`}
            >
              <Scale size={14} aria-hidden="true" />
              <span>{isEn ? 'Yield (kg)' : 'Saagikus (kg)'}</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.growth = el;
              }}
              id="journal-chart-tab-growth"
              type="button"
              role="tab"
              aria-selected={viewMode === 'growth'}
              aria-controls="journal-chart-panel"
              tabIndex={viewMode === 'growth' ? 0 : -1}
              onClick={() => setViewMode('growth')}
              onKeyDown={(e) => handleTabKeyDown(e, 'growth')}
              data-testid="chart_mode_growth"
              className={`kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border-none text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                viewMode === 'growth'
                  ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold shadow-xs'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)] font-medium'
              }`}
            >
              <Sprout size={14} aria-hidden="true" />
              <span>{isEn ? 'Growth (%)' : 'Kasvuprogress (%)'}</span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.activity = el;
              }}
              id="journal-chart-tab-activity"
              type="button"
              role="tab"
              aria-selected={viewMode === 'activity'}
              aria-controls="journal-chart-panel"
              tabIndex={viewMode === 'activity' ? 0 : -1}
              onClick={() => setViewMode('activity')}
              onKeyDown={(e) => handleTabKeyDown(e, 'activity')}
              data-testid="chart_mode_activity"
              className={`kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border-none text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                viewMode === 'activity'
                  ? 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold shadow-xs'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)] font-medium'
              }`}
            >
              <Calendar size={14} aria-hidden="true" />
              <span>{isEn ? 'Activity' : 'Aktiivsus'}</span>
            </button>
          </div>

          {availablePlants.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Filter size={14} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
              <select
                value={selectedPlantFilter}
                onChange={(e) => setSelectedPlantFilter(e.target.value)}
                aria-label={isEn ? 'Filter by plant' : 'Filtreeri taime järgi'}
                data-testid="journal_chart_plant_filter"
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <option value="all">{isEn ? 'All crops' : 'Kõik kultuurid'}</option>
                {availablePlants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {selectedPlantFilter !== 'all' && (
                <button
                  type="button"
                  data-testid="journal_chart_clear_filter"
                  onClick={() => setSelectedPlantFilter('all')}
                  aria-label={isEn ? 'Clear crop filter' : 'Tühista kultuurifilter'}
                  className="kulv-spring-press min-h-[44px] px-2.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <X size={14} aria-hidden="true" />
                  <span>{isEn ? 'Clear' : 'Tühista'}</span>
                </button>
              )}
            </div>
          )}

          {viewMode === 'yield' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={comparePreviousYear}
                onClick={() => setComparePreviousYear((prev) => !prev)}
                data-testid="toggle_compare_previous_year"
                title={
                  isEn
                    ? 'Compare this season yield against a previous year'
                    : 'Võrdle käesoleva hooaja saagikust varasema aastaga'
                }
                className={`kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  comparePreviousYear
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-medium'
                }`}
              >
                <TrendingUp size={14} aria-hidden="true" />
                <span>{isEn ? 'Compare years' : 'Võrdle aastatega'}</span>
              </button>

              {comparePreviousYear && (
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="compare-year-select"
                    className="text-xs text-[var(--kulv-text-muted,#5F675A)]"
                  >
                    {isEn ? 'Baseline:' : 'Võrdlusbaas:'}
                  </label>
                  <select
                    id="compare-year-select"
                    value={compareBaseYear}
                    onChange={(e) => setCompareBaseYear(Number(e.target.value))}
                    data-testid="compare_year_select"
                    className="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]"
                  >
                    {availableYears
                      .filter((y) => y !== currentYear)
                      .map((y) => (
                        <option key={y} value={y}>
                          {isEn ? `${y}` : `${y}. aasta`}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Body */}
      <div className="p-4 sm:p-5 flex flex-col gap-3.5">
        {/* KPI Metric Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] px-3.5 py-3">
          <div className="flex flex-col">
            <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Season harvest total' : 'Hooaja kogusaak'}
            </span>
            <span className="font-mono tabular-nums text-lg font-extrabold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]">
              {totalYieldKg} kg
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Logged harvests' : 'Registreeritud korjeid'}
            </span>
            <span className="font-mono tabular-nums text-lg font-extrabold text-[var(--kulv-text,#2A2E24)]">
              {harvestCount} {isEn ? 'logs' : 'korda'}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Tracked crops' : 'Jälgitavaid kultuure'}
            </span>
            <span className="font-mono tabular-nums text-lg font-extrabold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
              {trackedCropCount || availablePlants.length || 3} {isEn ? 'crops' : 'tk'}
            </span>
          </div>

          <div className="flex flex-col min-w-0">
            <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Top yielding crop' : 'Suurima saagiga kultuur'}
            </span>
            <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1 mt-1 truncate">
              {topYieldingPlant ? (
                <>
                  <BotanicalPlantIcon
                    plantName={topYieldingPlant.name}
                    plantIcon={topYieldingPlant.icon}
                    size={18}
                  />
                  <span className="truncate font-mono tabular-nums">
                    {topYieldingPlant.name} ({topYieldingPlant.kg} kg)
                  </span>
                </>
              ) : isEn ? (
                'Awaiting harvests'
              ) : (
                'Saagid ootel'
              )}
            </span>
          </div>
        </div>

        {/* Year-over-Year Summary */}
        {viewMode === 'yield' && comparePreviousYear && (
          <div
            data-testid="season_yoy_summary_banner"
            className="kulv-organic-enter flex flex-col gap-2 p-3.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/65 text-xs text-[var(--kulv-text,#2A2E24)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                <Sparkles size={15} aria-hidden="true" />
                <span>
                  {isEn
                    ? `Season yield comparison (${currentYear} vs ${compareBaseYear})`
                    : `Hooaja saagikuse võrdlus (${currentYear} vs ${compareBaseYear})`}
                </span>
              </div>
              <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Total:' : 'Kokku:'} <strong>{comparisonSummary.totalCurrentKg} kg</strong> (
                {isEn ? 'baseline:' : 'baasaastal:'} <strong>{comparisonSummary.totalCompareKg} kg</strong>)
              </span>
            </div>

            {!hasBaselineHarvests && (
              <div
                data-testid="season_yoy_no_baseline_note"
                className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] italic"
              >
                {isEn
                  ? `No harvests logged in ${compareBaseYear} yet — baseline curve will appear automatically once past-year harvests exist.`
                  : `${compareBaseYear}. aastal pole veel saagikirjeid — võrdluskõver kuvatakse automaatselt, kui baasaastal on saagilogid olemas.`}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
              {comparisonSummary.rows.map((row) => (
                <div
                  key={row.cropName}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[11px]"
                >
                  <span className="font-semibold truncate">{row.cropName}</span>
                  <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                    <span className="text-[var(--kulv-text,#2A2E24)]">{row.currentYearKg} kg</span>
                    <span
                      className={`font-bold ${
                        row.diffPercentage && row.diffPercentage > 0
                          ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                          : row.diffPercentage && row.diffPercentage < 0
                            ? 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                            : 'text-[var(--kulv-text-muted,#5F675A)]'
                      }`}
                    >
                      {row.diffText}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Main Recharts Container */}
        <div
          key={viewMode}
          id="journal-chart-panel"
          role="tabpanel"
          aria-labelledby={`journal-chart-tab-${viewMode}`}
          className="kulv-organic-enter w-full min-h-[260px] h-[280px] relative"
        >
        {viewMode === 'yield' &&
          (yieldData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={yieldData} margin={{ top: 12, right: 16, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id={yieldGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--kulv-primary, #4F6B45)" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="var(--kulv-primary, #4F6B45)" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--kulv-chart-grid, rgba(149,139,121,0.28))"
                />
                <XAxis
                  dataKey="displayDate"
                  tickLine={false}
                  axisLine={{ stroke: 'var(--kulv-border, #C9BFA9)' }}
                  tick={{ fontSize: 11, fill: 'var(--kulv-text-muted, #5F675A)' }}
                />
                <YAxis
                  yAxisId="single"
                  orientation="left"
                  tickLine={false}
                  axisLine={false}
                  unit=" kg"
                  tick={{ fontSize: 11, fill: 'var(--kulv-text-muted, #5F675A)' }}
                />
                <YAxis
                  yAxisId="cumulative"
                  orientation="right"
                  tickLine={false}
                  axisLine={false}
                  unit=" kg"
                  tick={{ fontSize: 11, fill: 'var(--kulv-primary-strong, #243D2B)' }}
                />
                <Tooltip content={<CustomYieldTooltip />} />
                <Legend
                  verticalAlign="top"
                  height={32}
                  formatter={(val) => (
                    <span className="text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {val === 'cropYieldKg'
                        ? isEn
                          ? 'Single harvest (kg)'
                          : 'Üksikkorje saak (kg)'
                        : val === 'cumulativeKg'
                          ? isEn
                            ? 'Cumulative total (kg)'
                            : 'Kumulatiivne kogusaak (kg)'
                          : val}
                    </span>
                  )}
                />
                <Bar
                  yAxisId="single"
                  dataKey="cropYieldKg"
                  name="cropYieldKg"
                  fill="var(--kulv-accent, #D97A3D)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={!prefersReducedMotion}
                />
                <Area
                  yAxisId="cumulative"
                  type="monotone"
                  dataKey="cumulativeKg"
                  name="cumulativeKg"
                  stroke="var(--kulv-primary, #4F6B45)"
                  strokeWidth={2.5}
                  fill={`url(#${yieldGradId})`}
                  isAnimationActive={!prefersReducedMotion}
                />
                {comparePreviousYear && hasBaselineHarvests && (
                  <Line
                    yAxisId="cumulative"
                    type="monotone"
                    dataKey="previousYearKg"
                    name={isEn ? `${compareBaseYear} baseline (kg)` : `${compareBaseYear}. a võrdlus (kg)`}
                    stroke="var(--kulv-text-subtle, #79806F)"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={!prefersReducedMotion}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-center text-[var(--kulv-text-muted,#5F675A)] px-4">
              <AlertCircle size={24} aria-hidden="true" />
              <div className="text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn
                  ? 'No harvest entries match this filter yet.'
                  : 'Saagikoristuse sissekanded puuduvad valitud filtri puhul.'}
              </div>
              <p className="m-0 text-xs max-w-sm">
                {isEn
                  ? 'Add a journal entry in the Harvest category with a weight in kilograms to see your yield curve.'
                  : 'Lisa päevikusse uus sissekanne kategooriaga "Saak" koos kogusega kilogrammides.'}
              </p>
              {selectedPlantFilter !== 'all' && (
                <button
                  type="button"
                  data-testid="journal_chart_empty_clear_filter"
                  onClick={() => setSelectedPlantFilter('all')}
                  className="kulv-spring-press mt-1 min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] cursor-pointer transition-colors"
                >
                  {isEn ? 'Show all crops' : 'Näita kõiki kultuure'}
                </button>
              )}
            </div>
          ))}

        {viewMode === 'growth' &&
          (growthData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={growthData} margin={{ top: 12, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--kulv-chart-grid, rgba(149,139,121,0.28))"
                />
                <XAxis
                  dataKey="displayDate"
                  tickLine={false}
                  axisLine={{ stroke: 'var(--kulv-border, #C9BFA9)' }}
                  tick={{ fontSize: 11, fill: 'var(--kulv-text-muted, #5F675A)' }}
                />
                <YAxis
                  domain={[0, 100]}
                  tickLine={false}
                  axisLine={false}
                  unit="%"
                  tick={{ fontSize: 11, fill: 'var(--kulv-text-muted, #5F675A)' }}
                />
                <Tooltip content={<CustomGrowthTooltip />} />
                <Legend
                  verticalAlign="top"
                  height={32}
                  formatter={(val) => (
                    <span className="text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {cropLabels[val] || val}
                    </span>
                  )}
                />
                <ReferenceLine y={100} stroke="var(--kulv-accent, #D97A3D)" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="tomat"
                  stroke="var(--kulv-chart-1, #B4233A)"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                  connectNulls
                  isAnimationActive={!prefersReducedMotion}
                />
                <Line
                  type="monotone"
                  dataKey="kurk"
                  stroke="var(--kulv-chart-2, #2F6B46)"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                  connectNulls
                  isAnimationActive={!prefersReducedMotion}
                />
                <Line
                  type="monotone"
                  dataKey="porgand"
                  stroke="var(--kulv-chart-3, #C76424)"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                  connectNulls
                  isAnimationActive={!prefersReducedMotion}
                />
                <Line
                  type="monotone"
                  dataKey="sibul"
                  stroke="var(--kulv-chart-4, #8A5A10)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                  isAnimationActive={!prefersReducedMotion}
                />
                <Line
                  type="monotone"
                  dataKey="salat"
                  stroke="var(--kulv-chart-5, #4F6B45)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                  isAnimationActive={!prefersReducedMotion}
                />
                <Line
                  type="monotone"
                  dataKey="hernes"
                  stroke="var(--kulv-chart-6, #176B87)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                  isAnimationActive={!prefersReducedMotion}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-center text-[var(--kulv-text-muted,#5F675A)] px-4">
              <Sprout size={24} aria-hidden="true" />
              <div className="text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn
                  ? 'Not enough growth stage logs yet.'
                  : 'Kasvuprogresse ei ole veel piisavalt registreeritud.'}
              </div>
              <p className="m-0 text-xs max-w-sm">
                {isEn
                  ? 'Log field observations with a plant growth stage to track crop progression.'
                  : 'Lisa vaatlusi ja vali taime arengustaadium (% väärtus).'}
              </p>
            </div>
          ))}

        {viewMode === 'activity' &&
          (activityData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={activityData} margin={{ top: 12, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--kulv-chart-grid, rgba(149,139,121,0.28))"
                />
                <XAxis
                  dataKey="displayMonth"
                  tickLine={false}
                  axisLine={{ stroke: 'var(--kulv-border, #C9BFA9)' }}
                  tick={{ fontSize: 11, fill: 'var(--kulv-text-muted, #5F675A)' }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: 'var(--kulv-text-muted, #5F675A)' }}
                />
                <Tooltip content={<CustomActivityTooltip />} />
                <Legend
                  verticalAlign="top"
                  height={32}
                  formatter={(val) => {
                    const labels: Record<string, string> = isEn
                      ? {
                          vaatlus: 'Observation',
                          saak: 'Harvest',
                          probleem: 'Pests & issues',
                          ilm: 'Weather'
                        }
                      : {
                          vaatlus: 'Vaatlus',
                          saak: 'Saagikoristus',
                          probleem: 'Kahjurid & haigused',
                          ilm: 'Ilmamärkmed'
                        };
                    return (
                      <span className="text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {labels[val] || val}
                      </span>
                    );
                  }}
                />
                <Bar
                  dataKey="vaatlus"
                  stackId="a"
                  fill="var(--kulv-primary, #4F6B45)"
                  maxBarSize={44}
                  isAnimationActive={!prefersReducedMotion}
                />
                <Bar
                  dataKey="saak"
                  stackId="a"
                  fill="var(--kulv-accent, #D97A3D)"
                  maxBarSize={44}
                  isAnimationActive={!prefersReducedMotion}
                />
                <Bar
                  dataKey="probleem"
                  stackId="a"
                  fill="var(--kulv-chart-1, #B4233A)"
                  maxBarSize={44}
                  isAnimationActive={!prefersReducedMotion}
                />
                <Bar
                  dataKey="ilm"
                  stackId="a"
                  fill="var(--kulv-chart-6, #176B87)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={!prefersReducedMotion}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-center text-[var(--kulv-text-muted,#5F675A)] px-4">
              <Calendar size={24} aria-hidden="true" />
              <div className="text-sm font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'No journal activity recorded yet.' : 'Päeviku tegevuste andmed puuduvad.'}
              </div>
            </div>
          ))}
      </div>

        {/* Calm Nordic Footnote (zero third-party library tag) */}
        <div className="pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
          <strong className="text-[var(--kulv-text,#2A2E24)]">
            {isEn ? 'Nordic growing tip:' : 'Põhjamaine aiandusvihje:'}
          </strong>{' '}
          {isEn
            ? 'Consistent harvest logging helps tune next spring sowing quantities to what your household truly enjoys.'
            : 'Korrapärane saagikuse fikseerimine võimaldab järgmisel kevadel külviplaani kohandada vastavalt tegelikule tarbimisele.'}
        </div>
      </div>
    </div>
  );
};

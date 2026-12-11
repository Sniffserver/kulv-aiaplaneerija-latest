import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid
} from 'recharts';
import { BedPlantingCell, Plant } from '../types';
import { CheckCircle2, Clock, Info, RotateCcw } from 'lucide-react';
import { useGarden } from '../context/GardenContext';
import { BotanicalPlantIcon } from './icons/BotanicalPlantIcon';

export interface PlantGrowthProgressChartProps {
  planting: BedPlantingCell;
  plant: Plant;
  referenceDate?: string;
  language?: 'et' | 'en';
}

interface StageMilestone {
  key: string;
  name: string;
  pctRange: [number, number];
  dayRange: [number, number];
  dateRange: [string, string];
  tip: string;
}

function addDaysToDate(baseDateStr: string, days: number): Date {
  const parts = baseDateStr.split('-');
  const y = parseInt(parts[0], 10) || new Date().getFullYear();
  const m = (parseInt(parts[1], 10) || 5) - 1;
  const d = parseInt(parts[2], 10) || 1;
  const date = new Date(y, m, d);
  date.setDate(date.getDate() + days);
  return date;
}

function formatDateEst(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${d}.${m}`;
}

export const PlantGrowthProgressChart: React.FC<PlantGrowthProgressChartProps> = ({
  planting,
  plant,
  referenceDate,
  language: languageProp
}) => {
  const garden = useGarden();
  const isEn = (languageProp ?? garden?.language ?? 'et') === 'en';
  const displayPlantName = isEn && plant.nameEn ? plant.nameEn : plant.name;
  const uid = useId().replace(/:/g, '');
  const growthGradId = `kulvGrowthGrad_${uid}`;
  const stageRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const totalDays = Math.max(20, plant.daysToMaturity || 70);
  const plantDateStr = planting.dateAdded || '2026-05-15';

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      (document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)),
    []
  );

  const { chartData, daysElapsed, progressPct, daysRemaining, currentStage, stages, todayLabel } = useMemo(() => {
    const today = referenceDate ? new Date(referenceDate) : new Date();
    const parts = plantDateStr.split('-');
    const pYear = parseInt(parts[0], 10) || today.getFullYear();
    const pMonth = (parseInt(parts[1], 10) || 5) - 1;
    const pDay = parseInt(parts[2], 10) || 1;
    const plantDate = new Date(pYear, pMonth, pDay);

    const diffMs = today.getTime() - plantDate.getTime();
    const elapsed = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    const pct = Math.min(100, Math.round((elapsed / totalDays) * 100));
    const remaining = Math.max(0, totalDays - elapsed);

    const stageDefs: StageMilestone[] = [
      {
        key: 'germination',
        name: isEn ? 'Germination' : 'Idanemine',
        pctRange: [0, 15],
        dayRange: [0, Math.round(totalDays * 0.15)],
        dateRange: [
          formatDateEst(plantDate),
          formatDateEst(addDaysToDate(plantDateStr, Math.round(totalDays * 0.15)))
        ],
        tip: isEn
          ? 'Keep soil evenly moist and protect young shoots from night frost.'
          : 'Hoia muld pidevalt niiske ja kaitse öökülma eest.'
      },
      {
        key: 'vegetative',
        name: isEn ? 'Leaf growth' : 'Taimetõus & lehemass',
        pctRange: [15, 45],
        dayRange: [Math.round(totalDays * 0.15), Math.round(totalDays * 0.45)],
        dateRange: [
          formatDateEst(addDaysToDate(plantDateStr, Math.round(totalDays * 0.15))),
          formatDateEst(addDaysToDate(plantDateStr, Math.round(totalDays * 0.45)))
        ],
        tip: isEn
          ? 'Water deeply and ensure at least 6 hours of sunlight.'
          : 'Kasta sügavalt ja taga vähemalt 6h päikest.'
      },
      {
        key: 'flowering',
        name: isEn ? 'Flowering & fruiting' : 'Õitsemine & viljumine',
        pctRange: [45, 75],
        dayRange: [Math.round(totalDays * 0.45), Math.round(totalDays * 0.75)],
        dateRange: [
          formatDateEst(addDaysToDate(plantDateStr, Math.round(totalDays * 0.45))),
          formatDateEst(addDaysToDate(plantDateStr, Math.round(totalDays * 0.75)))
        ],
        tip: isEn
          ? 'Top-dress with potassium-rich compost and welcome pollinators.'
          : 'Suurenda kaaliumirikka komposti/väetise lisamist, tolmeldajad!'
      },
      {
        key: 'ripening',
        name: isEn ? 'Ripening' : 'Valmimine',
        pctRange: [75, 100],
        dayRange: [Math.round(totalDays * 0.75), totalDays],
        dateRange: [
          formatDateEst(addDaysToDate(plantDateStr, Math.round(totalDays * 0.75))),
          formatDateEst(addDaysToDate(plantDateStr, totalDays))
        ],
        tip: isEn
          ? 'Ease off heavy watering slightly so fruit flavor concentrates.'
          : 'Vähenda liigset kastmist, et maitsed kontsentreeruksid.'
      },
      {
        key: 'harvest',
        name: isEn ? 'Harvest' : 'Saagikoristus',
        pctRange: [100, 115],
        dayRange: [totalDays, Math.round(totalDays * 1.15)],
        dateRange: [
          formatDateEst(addDaysToDate(plantDateStr, totalDays)),
          formatDateEst(addDaysToDate(plantDateStr, Math.round(totalDays * 1.15)))
        ],
        tip: isEn
          ? 'Harvest in the morning once dew dries for peak crispness and flavor.'
          : 'Korista hommikul pärast kaste kuivamist parima maitse tagamiseks.'
      }
    ];

    let activeStage = stageDefs[0];
    for (const s of stageDefs) {
      if (pct >= s.pctRange[0]) {
        activeStage = s;
      }
    }

    const numPoints = 14;
    const maxDay = Math.round(totalDays * 1.12);
    const step = maxDay / (numPoints - 1);
    const clampedElapsed = Math.min(maxDay, elapsed);

    const dayPoints = new Set<number>();
    for (let i = 0; i < numPoints; i++) {
      dayPoints.add(Math.round(i * step));
    }
    dayPoints.add(clampedElapsed);
    const sortedDays = Array.from(dayPoints).sort((a, b) => a - b);

    const dayPrefix = isEn ? 'D' : 'P';
    const data = sortedDays.map((d) => {
      const curDate = addDaysToDate(plantDateStr, d);
      const xNorm = (d / totalDays) * 6 - 3;
      const sigmoid = 1 / (1 + Math.exp(-xNorm));
      const calculatedPct = Math.min(100, Math.max(0, Math.round(sigmoid * 100)));

      let stageName = isEn ? 'Germination' : 'Idanemine';
      if (d >= totalDays) stageName = isEn ? 'Harvest' : 'Saak';
      else if (d >= totalDays * 0.75) stageName = isEn ? 'Ripening' : 'Valmimine';
      else if (d >= totalDays * 0.45) stageName = isEn ? 'Flowering' : 'Õitsemine';
      else if (d >= totalDays * 0.15) stageName = isEn ? 'Leaf growth' : 'Lehekasv';

      return {
        day: d,
        displayLabel: `${dayPrefix}${d}`,
        dateStr: formatDateEst(curDate),
        maturityPct: calculatedPct,
        stage: stageName
      };
    });

    return {
      chartData: data,
      daysElapsed: elapsed,
      progressPct: pct,
      daysRemaining: remaining,
      currentStage: activeStage,
      stages: stageDefs,
      todayLabel: `${dayPrefix}${clampedElapsed}`
    };
  }, [plantDateStr, totalDays, referenceDate, isEn]);

  const [inspectedStageKey, setInspectedStageKey] = useState<string>(currentStage.key);

  useEffect(() => {
    setInspectedStageKey(currentStage.key);
  }, [planting.id, plant.id, currentStage.key]);

  const inspectedStage =
    stages.find((s) => s.key === inspectedStageKey) || currentStage;
  const isPreviewingOtherStage = inspectedStage.key !== currentStage.key;

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % stages.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + stages.length) % stages.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = stages.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      setInspectedStageKey(stages[nextIdx].key);
      stageRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div
      data-testid="plant_growth_progress_chart"
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-xs overflow-hidden flex flex-col"
    >
      {/* Archival Herbarium Header Info */}
      <div className="kulv-herbarium-surface px-3.5 py-3 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <BotanicalPlantIcon plantId={plant.id} plantName={displayPlantName} size={22} ariaHidden />
            <span className="font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)]">
              {displayPlantName} · {isEn ? 'Growth curve' : 'Kasvu edenemine'}
            </span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5 flex flex-wrap items-center gap-1.5">
            <span>
              {isEn ? 'Planted:' : 'Istutatud:'} <strong>{plantDateStr}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isEn ? 'Maturity:' : 'Täisküpsus:'}{' '}
              <strong>
                {totalDays} {isEn ? 'days' : 'päeva'}
              </strong>
            </span>
          </div>
        </div>

        <div
          className={`px-2.5 py-1.5 rounded-xl border text-xs ${
            progressPct >= 100
              ? 'border-[var(--kulv-accent,#D97A3D)] bg-[var(--kulv-accent-soft,#F3D8C2)]/65 dark:bg-[#3A2518]/70 text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
              : 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 dark:bg-[var(--kulv-primary-soft,#1E3024)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
          }`}
        >
          <div className="text-[10px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Current stage' : 'Hetkestaadium'}
          </div>
          <div className="font-bold font-mono tabular-nums">
            {currentStage.name} ({progressPct}%)
          </div>
        </div>
      </div>

      {/* Body Stack */}
      <div className="p-3.5 flex flex-col gap-3">
        {/* Progress Metrics Row */}
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] px-3 py-2.5">
          <div className="flex flex-col">
            <span className="text-[10px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Elapsed' : 'Möödunud'}
            </span>
            <span className="text-xs sm:text-sm font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
              {daysElapsed} {isEn ? 'd' : 'p'}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Until harvest' : 'Saagikoristuseni'}
            </span>
            <span
              className={`text-xs sm:text-sm font-mono tabular-nums font-bold ${
                daysRemaining === 0
                  ? 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                  : 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
              }`}
            >
              {daysRemaining === 0
                ? isEn
                  ? 'Ready now!'
                  : 'Valmis korjamiseks!'
                : `~${daysRemaining} ${isEn ? 'd' : 'p'}`}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Maturity' : 'Küpsusaste'}
            </span>
            <span className="text-xs sm:text-sm font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
              {progressPct}%
            </span>
          </div>
        </div>

        {/* Recharts Area Chart */}
        <div
          role="img"
          aria-label={
            isEn
              ? `${displayPlantName} growth curve: ${progressPct}% maturity, current stage ${currentStage.name}, ${daysRemaining} days until harvest.`
              : `${displayPlantName} kasvugraafik: küpsusaste ${progressPct}%, hetkestaadium ${currentStage.name}, saagikoristuseni ${daysRemaining} päeva.`
          }
          className="w-full h-[180px] relative"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id={growthGradId} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--kulv-primary, #4F6B45)" stopOpacity={0.55} />
                  <stop offset="70%" stopColor="var(--kulv-chart-5, #70856A)" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="var(--kulv-accent, #D97A3D)" stopOpacity={0.65} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--kulv-chart-grid, rgba(201,191,169,0.4))"
              />
              <XAxis
                dataKey="displayLabel"
                tickLine={false}
                axisLine={{ stroke: 'var(--kulv-border, #C9BFA9)' }}
                tick={{ fontSize: 10, fill: 'var(--kulv-text-muted, #5F675A)' }}
              />
              <YAxis
                domain={[0, 100]}
                tickLine={false}
                axisLine={false}
                unit="%"
                tick={{ fontSize: 10, fill: 'var(--kulv-text-muted, #5F675A)' }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-3 py-2 shadow-md text-xs text-[var(--kulv-text,#2A2E24)]">
                        <div className="font-bold font-mono tabular-nums">
                          {isEn ? 'Day' : 'Päev'} {data.day} · {data.dateStr}
                        </div>
                        <div className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-semibold mt-0.5">
                          {isEn ? 'Stage:' : 'Staadium:'} {data.stage}
                        </div>
                        <div className="font-mono tabular-nums text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] font-bold mt-0.5">
                          {isEn ? 'Maturity:' : 'Küpsus:'} {data.maturityPct}%
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area
                type="monotone"
                dataKey="maturityPct"
                stroke="var(--kulv-primary, #4F6B45)"
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#${growthGradId})`}
                isAnimationActive={!prefersReducedMotion}
              />
              <ReferenceLine
                x={todayLabel}
                stroke="var(--kulv-accent, #D97A3D)"
                strokeWidth={2}
                strokeDasharray="4 4"
                label={{
                  value: isEn ? `Today (${progressPct}%)` : `Täna (${progressPct}%)`,
                  position: 'top',
                  fill: 'var(--kulv-accent-strong, #8F3E14)',
                  fontSize: 10,
                  fontWeight: 700
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Interactive Stage Milestones */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Growth milestones (tap to preview)' : 'Taime arenguetapid (vali etapp)'}
            </span>
            {isPreviewingOtherStage && (
              <button
                type="button"
                data-testid="growth_stage_reset_current"
                onClick={() => setInspectedStageKey(currentStage.key)}
                className="kulv-spring-press min-h-[44px] px-2.5 py-1 rounded-lg border-0 bg-transparent text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline inline-flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>{isEn ? 'Current stage' : 'Hetkestaadium'}</span>
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label={isEn ? 'Growth stage milestones' : 'Taime arenguetapid'}
            className="grid grid-cols-2 sm:grid-cols-3 gap-1.5"
          >
            {stages.map((stg, idx) => {
              const isCurrent = stg.key === currentStage.key;
              const isPast = progressPct > stg.pctRange[1];
              const isSelected = stg.key === inspectedStage.key;

              return (
                <button
                  key={stg.key}
                  ref={(el) => {
                    stageRefs.current[idx] = el;
                  }}
                  type="button"
                  data-testid={`growth_stage_tile_${stg.key}`}
                  aria-pressed={isSelected}
                  onClick={() => setInspectedStageKey(stg.key)}
                  onKeyDown={(e) => handleStageKeyDown(e, idx)}
                  className={`kulv-spring-press min-h-[52px] rounded-xl px-2.5 py-2 flex flex-col items-start justify-center gap-0.5 text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    isSelected
                      ? 'border-2 border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-accent-soft,#F3D8C2)]/70 dark:bg-[var(--kulv-primary-soft,#24382A)] shadow-xs'
                      : isCurrent
                        ? 'border border-[var(--kulv-accent,#D97A3D)] bg-[var(--kulv-accent-soft,#F3D8C2)]/55 dark:bg-[#3A2518]/65'
                        : isPast
                          ? 'border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-primary-soft,#E2ECE3)]/55 dark:bg-[var(--kulv-primary-soft,#1E3024)]'
                          : 'border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-bold text-[var(--kulv-text,#2A2E24)] truncate">{stg.name}</span>
                    {isPast && (
                      <CheckCircle2
                        size={12}
                        className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {isCurrent && (
                      <Clock
                        size={12}
                        className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                    {stg.dateRange[0]} – {stg.dateRange[1]}
                  </div>
                </button>
              );
            })}
          </div>

          <div
            key={inspectedStage.key}
            aria-live="polite"
            data-testid="growth_stage_tip_panel"
            className="kulv-organic-enter rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-3 py-2.5 flex items-start gap-2 text-xs text-[var(--kulv-text,#2A2E24)]"
          >
            <Info
              size={14}
              className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="leading-relaxed">
              <strong>
                {isPreviewingOtherStage
                  ? isEn
                    ? `${inspectedStage.name} (${inspectedStage.dateRange[0]}–${inspectedStage.dateRange[1]}):`
                    : `${inspectedStage.name} (${inspectedStage.dateRange[0]}–${inspectedStage.dateRange[1]}):`
                  : isEn
                    ? 'Current stage tip:'
                    : 'Soovitus praeguseks etapiks:'}
              </strong>{' '}
              {inspectedStage.tip}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

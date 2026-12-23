import React, { useMemo, useState } from 'react';
import { CalendarPlus, Check, Sprout, Warehouse, Sun } from 'lucide-react';
import type { Plant, Task } from '../../types';
import {
  buildVarietyMilestoneTaskDrafts,
  computeVarietySchedule,
  getEstonianVarietiesForPlant,
  type EstonianVarietyHabit,
  type EstonianVarietyRecord,
  type GrowingEnvironment,
  type VarietyTaskDraft
} from '../../data/estonianVarieties';

interface EstonianVarietyRegistrySectionProps {
  plant: Plant;
  springFrostDate: string;
  countyName?: string;
  todayIso: string;
  language: 'et' | 'en';
  existingTasks: Task[];
  onAddVarietyTasks: (drafts: VarietyTaskDraft[], varietyName: string) => void;
}

type VarietyFilterMode = 'all' | 'metk' | 'tall' | 'compact';

function formatEstonianShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}`;
}

function getHabitLabel(habit: EstonianVarietyHabit, isEn: boolean): string {
  switch (habit) {
    case 'indeterminate':
      return isEn ? 'Indeterminate (tall)' : 'Kõrgekasvuline';
    case 'semi-determinate':
      return isEn ? 'Semi-determinate' : 'Poolkõrge';
    case 'determinate':
      return isEn ? 'Determinate (bush)' : 'Madalakasvuline';
    case 'dwarf':
      return isEn ? 'Dwarf / Balcony' : 'Kääbus / Rõdusort';
    default:
      return isEn ? 'Standard' : 'Standard';
  }
}

export const EstonianVarietyRegistrySection: React.FC<EstonianVarietyRegistrySectionProps> = ({
  plant,
  springFrostDate,
  countyName,
  todayIso,
  language,
  existingTasks,
  onAddVarietyTasks
}) => {
  const isEn = language === 'en';
  const varieties = useMemo(() => getEstonianVarietiesForPlant(plant.id), [plant.id]);

  const [filterMode, setFilterMode] = useState<VarietyFilterMode>('all');
  const [environment, setEnvironment] = useState<GrowingEnvironment>('greenhouse');
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  if (varieties.length === 0) return null;

  const hasMetk = varieties.some((v) => v.origin === 'metk_jogeva');
  const hasTall = varieties.some((v) => v.habit === 'indeterminate' || v.habit === 'semi-determinate');
  const hasCompact = varieties.some((v) => v.habit === 'determinate' || v.habit === 'dwarf' || v.balconySuitable);
  const hasOpenGroundOption = varieties.some((v) => v.openGroundPlantOutOffsetDays !== null);

  const filteredVarieties = varieties.filter((v) => {
    if (filterMode === 'metk') return v.origin === 'metk_jogeva';
    if (filterMode === 'tall') return v.habit === 'indeterminate' || v.habit === 'semi-determinate';
    if (filterMode === 'compact') return v.habit === 'determinate' || v.habit === 'dwarf' || v.balconySuitable;
    return true;
  });

  const safeExistingTasks = existingTasks || [];
  const existingTitleSet = new Set(safeExistingTasks.map((t) => t.title.trim().toLowerCase()));
  const plantLabel = isEn && plant.nameEn ? plant.nameEn : plant.name;

  const handleScheduleVariety = (variety: EstonianVarietyRecord) => {
    const drafts = buildVarietyMilestoneTaskDrafts({
      variety,
      plantName: plantLabel,
      springFrostDate,
      todayIso,
      targetEnvironment: environment,
      language,
      existingTasks: safeExistingTasks
    });
    onAddVarietyTasks(drafts, variety.name);
    setAddedIds((prev) => ({ ...prev, [variety.id]: true }));
  };

  return (
    <section
      data-testid="estonian_variety_registry"
      aria-labelledby="estonian-variety-registry-heading"
      className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]/75 p-3.5 sm:p-4 flex flex-col gap-3"
    >
      {/* Header & Frost Calibration Context */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Sprout size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <h3
              id="estonian-variety-registry-heading"
              className="m-0 font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Estonian Variety Registry & Schedule' : 'Eesti sordileht ja kasvukalender'}
            </h3>
            <span className="font-mono text-xs tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              · {varieties.length} {isEn ? 'varieties' : 'sorti'}
            </span>
          </div>
          <p className="m-0 mt-1 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {isEn
              ? `Indoor sowing, pricking out, and planting out calculated for ${countyName || 'your county'} (spring frost ${springFrostDate}).`
              : `Ettekülvi, pikeerimise ja mahapaneku ajad ${countyName ? `${countyName} ` : ''}öökülma (${springFrostDate}) järgi.`}
          </p>
        </div>

        {/* Environment Switcher */}
        {hasOpenGroundOption && (
          <div
            role="group"
            aria-label={isEn ? 'Growing environment' : 'Kasvukeskkond'}
            className="inline-flex items-center gap-1 shrink-0"
          >
            <button
              type="button"
              data-testid="variety_env_greenhouse"
              aria-pressed={environment === 'greenhouse'}
              onClick={() => setEnvironment('greenhouse')}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                environment === 'greenhouse'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Warehouse size={13} aria-hidden="true" />
              <span>{isEn ? 'Greenhouse' : 'Kasvuhoone'}</span>
            </button>
            <button
              type="button"
              data-testid="variety_env_open"
              aria-pressed={environment === 'openGround'}
              onClick={() => setEnvironment('openGround')}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                environment === 'openGround'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <Sun size={13} aria-hidden="true" />
              <span>{isEn ? 'Open ground' : 'Avamaa'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Origin & Habit Filter Buttons */}
      {(hasMetk || (hasTall && hasCompact)) && (
        <div
          role="group"
          aria-label={isEn ? 'Filter varieties' : 'Filtreeri sorte'}
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            data-testid="variety_filter_all"
            aria-pressed={filterMode === 'all'}
            onClick={() => setFilterMode('all')}
            className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              filterMode === 'all'
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
            }`}
          >
            {isEn ? 'All' : 'Kõik'} <span className="font-mono tabular-nums">{varieties.length}</span>
          </button>

          {hasMetk && (
            <button
              type="button"
              data-testid="variety_filter_metk"
              aria-pressed={filterMode === 'metk'}
              onClick={() => setFilterMode('metk')}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                filterMode === 'metk'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              METK / Jõgeva{' '}
              <span className="font-mono tabular-nums">
                {varieties.filter((v) => v.origin === 'metk_jogeva').length}
              </span>
            </button>
          )}

          {hasTall && (
            <button
              type="button"
              data-testid="variety_filter_tall"
              aria-pressed={filterMode === 'tall'}
              onClick={() => setFilterMode('tall')}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                filterMode === 'tall'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {isEn ? 'Tall / Greenhouse' : 'Kõrgekasvuline'}
            </button>
          )}

          {hasCompact && (
            <button
              type="button"
              data-testid="variety_filter_compact"
              aria-pressed={filterMode === 'compact'}
              onClick={() => setFilterMode('compact')}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                filterMode === 'compact'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {isEn ? 'Low / Balcony' : 'Madal / Rõdu'}
            </button>
          )}
        </div>
      )}

      {/* Unified Responsive Variety Rows (clean hairline list on desktop, single-elevation cards on mobile) */}
      <ul className="m-0 p-0 list-none flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/65 border-t border-[var(--kulv-border,#C9BFA9)]/70">
        {filteredVarieties.map((variety) => {
          const schedule = computeVarietySchedule({
            variety,
            springFrostDate,
            todayIso,
            targetEnvironment: environment
          });
          const expectedSowTitle = (
            isEn
              ? `Indoor sow: ${variety.name} (${plantLabel})`
              : `Ettekülv: ${variety.name} (${plantLabel})`
          ).toLowerCase();
          const alreadyScheduled = Boolean(addedIds[variety.id]) || existingTitleSet.has(expectedSowTitle);

          return (
            <li
              key={variety.id}
              data-testid={`variety_row_${variety.id}`}
              className="py-3 first:pt-2.5 flex flex-col gap-2"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-bold text-sm text-[var(--kulv-text,#2A2E24)]">
                      {variety.name}
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                      {isEn ? variety.breederEn : variety.breederEt}
                    </span>
                    <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      · {getHabitLabel(variety.habit, isEn)}
                      {variety.fruitWeightGrams ? ` · ${variety.fruitWeightGrams}` : ''}
                      {variety.scovilleShu ? ` · ${variety.scovilleShu}` : ''}
                    </span>
                  </div>
                  <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text,#2A2E24)]/90 leading-snug">
                    {isEn ? variety.traitsEn : variety.traitsEt}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid={`variety_add_tasks_btn_${variety.id}`}
                  onClick={() => handleScheduleVariety(variety)}
                  disabled={alreadyScheduled}
                  className={`kulv-spring-press min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] disabled:cursor-default ${
                    alreadyScheduled
                      ? 'border-[var(--kulv-primary,#4F6B45)]/40 bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                      : 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                  }`}
                >
                  {alreadyScheduled ? (
                    <>
                      <Check size={14} aria-hidden="true" />
                      <span>{isEn ? 'Tasks added' : 'Tööd lisatud'}</span>
                    </>
                  ) : (
                    <>
                      <CalendarPlus size={14} aria-hidden="true" />
                      <span>{isEn ? 'Add variety tasks' : 'Lisa sordi tööd'}</span>
                    </>
                  )}
                </button>
              </div>

              {/* 4-Stage Frost-Anchored Timing Strip */}
              <dl className="m-0 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 text-xs pt-0.5">
                <div className="min-w-0">
                  <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Indoor sow' : 'Ettekülv'}
                  </dt>
                  <dd className="m-0 font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                    {formatEstonianShortDate(schedule.sowDateIso)}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'Prick out' : 'Pikeerimine'}
                  </dt>
                  <dd className="m-0 font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    {formatEstonianShortDate(schedule.prickOutDateIso)}{' '}
                    <span className="font-sans font-normal text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      (+{variety.prickOutDaysAfterSow} p)
                    </span>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {schedule.environment === 'greenhouse'
                      ? isEn
                        ? 'Greenhouse plant'
                        : 'Kasvuhoonesse'
                      : isEn
                        ? 'Open plant out'
                        : 'Avamaale'}
                  </dt>
                  <dd className="m-0 font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                    {formatEstonianShortDate(schedule.plantOutDateIso)}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {isEn ? 'First harvest' : 'Saagi algus'}
                  </dt>
                  <dd className="m-0 font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    ~{formatEstonianShortDate(schedule.harvestStartIso)} ({variety.daysToMaturity} p)
                  </dd>
                </div>
              </dl>

              <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? variety.prickingNoteEn : variety.prickingNoteEt}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

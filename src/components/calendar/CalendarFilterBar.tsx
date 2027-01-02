import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Filter,
  Search,
  Snowflake,
  X
} from 'lucide-react';

export interface CalendarMonthlySummary {
  totalActiveCount: number;
  indoorCount: number;
  outdoorCount: number;
  harvestCount: number;
}

export interface CalendarFilterBarProps {
  isEn: boolean;
  activeFocusMonthFull: string;
  thisMonthShort: string;
  nextMonthShort: string;
  monthlySummary: CalendarMonthlySummary;
  monthWindow: 'all' | 'this_month' | 'next_month';
  onMonthWindowChange: (window: 'all' | 'this_month' | 'next_month') => void;
  ganttScope: 'all' | 'beds';
  onGanttScopeChange: (scope: 'all' | 'beds') => void;
  plantedBedRowsCount: number;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  selectedFrostFilter: 'all' | 'safe_now' | 'fleece_needed' | 'warm_only';
  onSelectedFrostFilterChange: (
    filter: 'all' | 'safe_now' | 'fleece_needed' | 'warm_only'
  ) => void;
  ganttScheduleNotice: string | null;
  onOpenWeeklyTasks: () => void;
  springFrostDate: string;
  autumnFrostDate: string;
}

export const CalendarFilterBar: React.FC<CalendarFilterBarProps> = ({
  isEn,
  activeFocusMonthFull,
  thisMonthShort,
  nextMonthShort,
  monthlySummary,
  monthWindow,
  onMonthWindowChange,
  ganttScope,
  onGanttScopeChange,
  plantedBedRowsCount,
  searchQuery,
  onSearchQueryChange,
  selectedFrostFilter,
  onSelectedFrostFilterChange,
  ganttScheduleNotice,
  onOpenWeeklyTasks,
  springFrostDate,
  autumnFrostDate
}) => {
  const [showLegend, setShowLegend] = useState(false);

  return (
    <>
      <section
        data-testid="calendar_monthly_focus_strip"
        aria-label={isEn ? 'Monthly sowing focus' : 'Kuu külvifookus'}
        className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="min-w-0 flex flex-col gap-0.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5">
              <CalendarIcon size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? `Active in ${activeFocusMonthFull}`
                  : `Aktiivne: ${activeFocusMonthFull}`}
              </span>
            </h2>
            <span className="font-mono text-xs font-semibold tabular-nums text-[var(--kulv-primary-strong,#243D2B)]">
              · {monthlySummary.totalActiveCount}{' '}
              {isEn
                ? monthlySummary.totalActiveCount === 1
                  ? 'crop'
                  : 'crops'
                : monthlySummary.totalActiveCount === 1
                  ? 'taim'
                  : 'taime'}
            </span>
          </div>
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] tabular-nums">
            {monthlySummary.totalActiveCount === 0 ? (
              <span data-testid="calendar_quiet_season_note">
                {isEn
                  ? 'Quiet rest season — indoor sowing picks up in February.'
                  : 'Praegu on rahulik puhkeaeg — järgmine ettekülv algab veebruaris.'}
              </span>
            ) : (
              <>
                <span>
                  {isEn ? 'Indoor start' : 'Ettekülv'}{' '}
                  <strong className="font-mono text-[var(--kulv-text,#2A2E24)]">{monthlySummary.indoorCount}</strong>
                </span>
                <span aria-hidden="true"> · </span>
                <span>
                  {isEn ? 'Outdoor / greenhouse' : 'Istutus / otsekülv'}{' '}
                  <strong className="font-mono text-[var(--kulv-text,#2A2E24)]">{monthlySummary.outdoorCount}</strong>
                </span>
                <span aria-hidden="true"> · </span>
                <span>
                  {isEn ? 'Harvest' : 'Saak'}{' '}
                  <strong className="font-mono text-[var(--kulv-text,#2A2E24)]">{monthlySummary.harvestCount}</strong>
                </span>
              </>
            )}
          </p>
        </div>

        <div
          role="group"
          aria-label={isEn ? 'Filter calendar by month window' : 'Filtreeri kalendrit kuu järgi'}
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)] self-start lg:self-auto"
        >
          <button
            type="button"
            data-testid="calendar_window_all"
            aria-pressed={monthWindow === 'all'}
            onClick={() => onMonthWindowChange('all')}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              monthWindow === 'all'
                ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            {isEn ? 'Full year' : 'Terve aasta'}
          </button>
          <button
            type="button"
            data-testid="calendar_window_this_month"
            aria-pressed={monthWindow === 'this_month'}
            onClick={() => onMonthWindowChange('this_month')}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              monthWindow === 'this_month'
                ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            {isEn ? `This month (${thisMonthShort})` : `See kuu (${thisMonthShort})`}
          </button>
          <button
            type="button"
            data-testid="calendar_window_next_month"
            aria-pressed={monthWindow === 'next_month'}
            onClick={() => onMonthWindowChange('next_month')}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              monthWindow === 'next_month'
                ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            {isEn ? `Next month (${nextMonthShort})` : `Järgmine kuu (${nextMonthShort})`}
          </button>
        </div>
      </section>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-3">
        {/* Scope Switcher: All Catalog vs My Planted Beds */}
        <div
          role="group"
          aria-label={isEn ? 'Timeline crop scope' : 'Ajatelje taimede ulatus'}
          className="inline-flex items-center p-0.5 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)] self-start"
        >
          <button
            type="button"
            data-testid="gantt_scope_all_btn"
            aria-pressed={ganttScope === 'all'}
            onClick={() => onGanttScopeChange('all')}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              ganttScope === 'all'
                ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            {isEn ? 'All Catalog' : 'Kogu kataloog'}
          </button>
          <button
            type="button"
            data-testid="gantt_scope_beds_btn"
            aria-pressed={ganttScope === 'beds'}
            onClick={() => onGanttScopeChange('beds')}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              ganttScope === 'beds'
                ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            {isEn
              ? `My Planted Beds (${plantedBedRowsCount})`
              : `Minu peenrad (${plantedBedRowsCount})`}
          </button>
        </div>

        {/* Search + Quiet Frost Hardiness Select */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 md:justify-end">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              size={15}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
            />
            <input
              type="text"
              data-testid="calendar_search_input"
              aria-label={isEn ? 'Search crop or family' : 'Otsi taime või sugukonda'}
              placeholder={isEn ? 'Search crop or family...' : 'Otsi taime või sugukonda...'}
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-11 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                data-testid="calendar_search_clear_btn"
                onClick={() => onSearchQueryChange('')}
                aria-label={isEn ? 'Clear search' : 'Tühjenda otsing'}
                className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-transparent border-0 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-3 min-h-[44px] focus-within:ring-2 focus-within:ring-[var(--kulv-focus,#4F6B45)]">
            <Filter
              size={14}
              className="text-[var(--kulv-text-muted,#5F675A)] shrink-0"
              aria-hidden="true"
            />
            <select
              aria-label={isEn ? 'Filter by frost hardiness' : 'Filtreeri külmakindluse järgi'}
              value={selectedFrostFilter}
              onChange={(e) =>
                onSelectedFrostFilterChange(
                  e.target.value as 'all' | 'safe_now' | 'fleece_needed' | 'warm_only'
                )
              }
              className="bg-transparent border-0 outline-none text-base sm:text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer min-h-[44px] py-2"
            >
              <option value="all">{isEn ? 'All hardiness' : 'Kõik taimed'}</option>
              <option value="safe_now">
                {isEn ? 'Hardy (safe now)' : 'Külmakindlad (ohutu külvata)'}
              </option>
              <option value="fleece_needed">
                {isEn ? 'Greenhouse / Fleece' : 'Kasvuhoone / katteloor'}
              </option>
              <option value="warm_only">
                {isEn ? 'Frost-tender' : 'Öökülmatundlikud'}
              </option>
            </select>
          </div>
        </div>
      </div>

      {ganttScheduleNotice && (
        <div
          role="status"
          aria-live="polite"
          data-testid="gantt_schedule_notice"
          className="rounded-xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-primary,#4F6B45)] p-3 px-4 flex flex-wrap justify-between items-center gap-2.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2
              size={16}
              className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
              aria-hidden="true"
            />
            <span>{ganttScheduleNotice}</span>
          </span>
          <button
            type="button"
            onClick={onOpenWeeklyTasks}
            className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap hover:border-[var(--kulv-primary,#4F6B45)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {isEn ? 'Open Weekly Tasks' : 'Ava nädala tööd'}
          </button>
        </div>
      )}

      {/* Collapsible Legend & Frost Threshold Details (hidden by default for calmer scanning) */}
      <div className="flex flex-col gap-2 px-1">
        <button
          type="button"
          data-testid="calendar_legend_toggle"
          aria-expanded={showLegend}
          onClick={() => setShowLegend((prev) => !prev)}
          className="self-start min-h-[44px] px-2.5 rounded-lg border border-transparent bg-transparent text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>{isEn ? 'Legend & frost dates' : 'Legend ja külmakuupäevad'}</span>
          {showLegend ? (
            <ChevronUp size={14} aria-hidden="true" />
          ) : (
            <ChevronDown size={14} aria-hidden="true" />
          )}
        </button>

        {showLegend && (
          <div
            data-testid="calendar_legend_panel"
            className="flex flex-wrap justify-between items-center gap-3 text-xs text-[var(--kulv-text-muted,#5F675A)]"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#2E5A36] dark:bg-[#6E9C6B]" aria-hidden="true" />
                <span>{isEn ? 'Indoor start' : 'Külv toas'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#70856A] dark:bg-[#95AE8D]" aria-hidden="true" />
                <span>{isEn ? 'Greenhouse' : 'Kasvuhoone'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-[var(--kulv-primary,#4F6B45)]"
                  aria-hidden="true"
                />
                <span>{isEn ? 'Outdoor planting' : 'Avamaale istutus'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-text,#2A2E24)]">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-[var(--kulv-accent,#D97A3D)]"
                  aria-hidden="true"
                />
                <span>{isEn ? 'Harvest' : 'Saagikoristus'}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[11px]">
              <span className="inline-flex items-center gap-1">
                <Snowflake size={12} className="text-[#2A6F97] dark:text-[#7ECAE0]" aria-hidden="true" />
                <span className="font-sans">{isEn ? 'Frost-free:' : 'Öökülmavaba:'}</span>
                <strong className="text-[var(--kulv-text,#2A2E24)]">{springFrostDate}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Snowflake size={12} className="text-[var(--kulv-accent,#D97A3D)]" aria-hidden="true" />
                <span className="font-sans">{isEn ? 'Autumn frost:' : 'Sügiskülm:'}</span>
                <strong className="text-[var(--kulv-text,#2A2E24)]">{autumnFrostDate}</strong>
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

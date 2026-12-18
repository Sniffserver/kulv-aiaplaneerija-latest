import React, { useMemo, useState } from 'react';
import { History, Trash2 } from 'lucide-react';
import type {
  AutomationResult,
  AutomationStatus,
  TaskReconciliationSummary
} from '../../types/automation';

export interface AutomationActivityLogPanelProps {
  entries: AutomationResult[];
  language: 'et' | 'en';
  startupReconciliation?: TaskReconciliationSummary | null;
  onClearLog?: () => void;
}

type LogFilter = 'all' | 'applied' | 'suggested' | 'skipped';

const STATUS_LABELS: Record<AutomationStatus, { et: string; en: string; toneClass: string }> = {
  applied: {
    et: 'Rakendatud',
    en: 'Applied',
    toneClass: 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#A7C080]'
  },
  suggested: {
    et: 'Soovitus',
    en: 'Suggestion',
    toneClass: 'text-[#8F5210] dark:text-[#E5B06B]'
  },
  skipped: {
    et: 'Vahele jäetud',
    en: 'Skipped',
    toneClass: 'text-[var(--kulv-text-muted,#5F675A)]'
  },
  failed: {
    et: 'Ebaõnnestus',
    en: 'Failed',
    toneClass: 'text-[#8C1D18] dark:text-[#FCA5A5]'
  }
};

const RULE_LABELS: Record<string, { et: string; en: string }> = {
  cycle_sowing_sync: { et: 'Külvi ja ajakava sünkroon', en: 'Sowing & schedule sync' },
  cycle_germination_sync: { et: 'Tärkamise vaatlus', en: 'Germination observation' },
  cycle_transplant_sync: { et: 'Ümberistutus ja asukoht', en: 'Transplant & location' },
  harvest_cycle_summary_sync: { et: 'Saagi sidumine tsükliga', en: 'Harvest cycle rollup' },
  cycle_closed_retire_tasks: { et: 'Tsükli sulgemise korrastus', en: 'Closed cycle cleanup' },
  bed_dimensions_recalculate: { et: 'Peenra mõõtude ja paigutuse kontroll', en: 'Bed resize & layout check' },
  startup_task_reconcile: { et: 'Tööde avamise ülevaatus', en: 'Startup task review' },
  weather_frost_risk_eval: { et: 'Öökülmariski hindamine', en: 'Frost risk check' },
  watering_check_schedule: { et: 'Kastmise kontroll', en: 'Watering check' }
};

function formatTimestamp(iso: string, isEn: boolean): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 16);
  try {
    return new Intl.DateTimeFormat(isEn ? 'en-GB' : 'et-EE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }).format(parsed);
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export const AutomationActivityLogPanel: React.FC<AutomationActivityLogPanelProps> = ({
  entries,
  language,
  startupReconciliation = null,
  onClearLog
}) => {
  const isEn = language === 'en';
  const [filter, setFilter] = useState<LogFilter>('all');

  const safeEntries = useMemo(() => (Array.isArray(entries) ? entries : []), [entries]);

  const counts = useMemo(() => {
    let applied = 0;
    let suggested = 0;
    let skipped = 0;
    for (const item of safeEntries) {
      if (item.status === 'applied') applied += 1;
      else if (item.status === 'suggested') suggested += 1;
      else skipped += 1;
    }
    return {
      all: safeEntries.length,
      applied,
      suggested,
      skipped
    };
  }, [safeEntries]);

  const visibleEntries = useMemo(() => {
    if (filter === 'all') return safeEntries;
    if (filter === 'skipped') {
      return safeEntries.filter((e) => e.status === 'skipped' || e.status === 'failed');
    }
    return safeEntries.filter((e) => e.status === filter);
  }, [safeEntries, filter]);

  const retiredTotal =
    (startupReconciliation?.retiredExpiredWeatherCount || 0) +
    (startupReconciliation?.retiredClosedCycleCount || 0) +
    (startupReconciliation?.mergedDuplicatesCount || 0);

  return (
    <section
      data-testid="automation_activity_log_panel"
      aria-labelledby="automation-log-heading"
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <History
              size={17}
              className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
              aria-hidden="true"
            />
            <h3
              id="automation-log-heading"
              className="m-0 font-serif-display text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Automation Activity Log' : 'Automaatika tegevuslogi'}
            </h3>
          </div>
          <p className="m-0 mt-1 text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {isEn
              ? 'Why tasks, journal events, or alerts were created, updated, or skipped — without silent changes.'
              : 'Miks ülesanded, päevikusündmused ja hoiatused tekkisid, uuenesid või vahele jäeti — ilma varjatud muudatusteta.'}
          </p>
        </div>

        {safeEntries.length > 0 && onClearLog && (
          <button
            type="button"
            data-testid="automation_log_clear_btn"
            onClick={onClearLog}
            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>{isEn ? 'Clear log' : 'Tühjenda logi'}</span>
          </button>
        )}
      </div>

      {retiredTotal > 0 && (
        <div
          data-testid="automation_log_reconciliation_note"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 px-3.5 py-2.5 text-xs text-[var(--kulv-text,#2A2E24)] font-mono tabular-nums"
        >
          {isEn
            ? `App startup review: ${retiredTotal} outdated or duplicate automated recommendations cleaned up · ${startupReconciliation?.overdueUserTasksCount || 0} open earlier tasks left untouched.`
            : `Avamise ülevaatus: ${retiredTotal} aegunud või korduvat soovitust korrastatud · ${startupReconciliation?.overdueUserTasksCount || 0} varasemat avatud tööd jäeti puutumata.`}
        </div>
      )}

      {/* Filter Bar */}
      <div
        role="group"
        aria-label={isEn ? 'Filter automation log' : 'Filtreeri automaatika logi'}
        className="flex flex-wrap items-center gap-1.5"
      >
        {(
          [
            { id: 'all', et: 'Kõik', en: 'All', count: counts.all },
            { id: 'applied', et: 'Rakendatud', en: 'Applied', count: counts.applied },
            { id: 'suggested', et: 'Soovitus', en: 'Suggestions', count: counts.suggested },
            { id: 'skipped', et: 'Vahele jäetud', en: 'Skipped', count: counts.skipped }
          ] as const
        ).map((tab) => {
          const isActive = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={isActive}
              data-testid={`automation_log_filter_${tab.id}`}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                isActive
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <span>{isEn ? tab.en : tab.et}</span>
              <span className="font-mono tabular-nums opacity-85">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Log Feed */}
      {visibleEntries.length === 0 ? (
        <div
          data-testid="automation_log_empty"
          className="rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/30 p-5 text-center text-sm text-[var(--kulv-text-muted,#5F675A)]"
        >
          {safeEntries.length === 0
            ? isEn
              ? 'No automations have run yet. As you record sowings, harvests, bed dimensions, or receive frost forecasts, each decision will be explained here.'
              : 'Automaatseid toiminguid pole veel toimunud. Kui märgid külvi, saagi, muudad peenra mõõte või saabub öökülmaprognoos, näed siin iga sammu selgitust.'
            : isEn
              ? 'No log entries match this filter.'
              : 'Selle filtriga kirjeid ei leitud.'}
        </div>
      ) : (
        <ol className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/65 border border-[var(--kulv-border,#C9BFA9)]/70 rounded-xl overflow-hidden bg-[var(--kulv-surface,#FFFDF8)]">
          {visibleEntries.map((entry) => {
            const statusMeta = STATUS_LABELS[entry.status] || STATUS_LABELS.applied;
            const ruleMeta = RULE_LABELS[entry.ruleId];
            const ruleTitle = ruleMeta ? (isEn ? ruleMeta.en : ruleMeta.et) : entry.ruleId;
            const explanationText = isEn && entry.explanationEn ? entry.explanationEn : entry.explanation;

            return (
              <li
                key={entry.id}
                data-testid={`automation_log_item_${entry.id}`}
                className="px-3.5 py-3 flex flex-col gap-1"
              >
                <p className="m-0 text-sm text-[var(--kulv-text,#2A2E24)] leading-snug">
                  {explanationText}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  <span className={`font-semibold ${statusMeta.toneClass}`}>
                    {isEn ? statusMeta.en : statusMeta.et}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{ruleTitle}</span>
                  {entry.entityLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{entry.entityLabel}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>v{entry.ruleVersion}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTimestamp(entry.occurredAt, isEn)}</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};

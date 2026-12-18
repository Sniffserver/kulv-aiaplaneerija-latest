import React, { useMemo } from 'react';
import { History, Trash2 } from 'lucide-react';
import type {
  AutomationResult,
  TaskReconciliationSummary
} from '../../types/automation';

export interface AutomationActivityLogPanelProps {
  entries: AutomationResult[];
  language: 'et' | 'en';
  startupReconciliation?: TaskReconciliationSummary | null;
  onClearLog?: () => void;
}

function formatChronologicalTime(iso: string, isEn: boolean): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso.slice(0, 16).replace('T', ' · ');
  }
  try {
    const datePart = new Intl.DateTimeFormat(isEn ? 'en-GB' : 'et-EE', {
      day: '2-digit',
      month: '2-digit'
    }).format(parsed);
    const timePart = new Intl.DateTimeFormat(isEn ? 'en-GB' : 'et-EE', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(parsed);
    return `${datePart} · ${timePart}`;
  } catch {
    return iso.slice(5, 16).replace('T', ' · ');
  }
}

export const AutomationActivityLogPanel: React.FC<AutomationActivityLogPanelProps> = ({
  entries,
  language,
  startupReconciliation = null,
  onClearLog
}) => {
  const isEn = language === 'en';

  const chronologicalEntries = useMemo(() => {
    if (!Array.isArray(entries)) return [];
    return [...entries].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }, [entries]);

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
              className="text-[var(--kulv-primary,#4F6B45)] dark:text-[#A7C080] shrink-0"
              aria-hidden="true"
            />
            <h3
              id="automation-log-heading"
              className="m-0 font-serif-display text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)] text-balance"
            >
              {isEn ? 'Automation Activity Log' : 'Automaatika tegevuslogi'}
            </h3>
          </div>
          <p className="m-0 mt-1 text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {isEn
              ? 'Chronological explanations of automatic rules and why each update occurred.'
              : 'Ajaliselt järjestatud selgitused rakendatud automaatikareeglite ja nende põhjuste kohta.'}
          </p>
        </div>

        {chronologicalEntries.length > 0 && onClearLog && (
          <button
            type="button"
            data-testid="automation_log_clear_btn"
            onClick={onClearLog}
            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>{isEn ? 'Clear log' : 'Tühjenda logi'}</span>
          </button>
        )}
      </div>

      {retiredTotal > 0 && (
        <p
          data-testid="automation_log_reconciliation_note"
          className="m-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 px-3.5 py-2.5 text-xs text-[var(--kulv-text,#2A2E24)] leading-relaxed"
        >
          {isEn
            ? `Startup review cleaned up ${retiredTotal} outdated or duplicate automated alerts; ${startupReconciliation?.overdueUserTasksCount || 0} open earlier tasks were left untouched.`
            : `Avamise ülevaatus korrastas ${retiredTotal} aegunud või korduvat automaatset soovitust · ${startupReconciliation?.overdueUserTasksCount || 0} sinu varasemat tööd jäid puutumata.`}
        </p>
      )}

      {chronologicalEntries.length === 0 ? (
        <div
          data-testid="automation_log_empty"
          className="rounded-xl border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/30 p-5 text-center text-sm text-[var(--kulv-text-muted,#5F675A)] leading-relaxed"
        >
          {isEn
            ? 'No automations have run yet. Explanations will appear here chronologically when you record sowings, harvests, resize beds, or receive frost forecasts.'
            : 'Automaatseid toiminguid pole veel toimunud. Kui märgid külvi, saagi, muudad peenra mõõte või saabub öökülmaprognoos, ilmuvad siia nende selgitused ja kellaajad.'}
        </div>
      ) : (
        <ol
          data-testid="automation_log_list"
          className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/65 border border-[var(--kulv-border,#C9BFA9)]/70 rounded-xl overflow-hidden bg-[var(--kulv-surface,#FFFDF8)]"
        >
          {chronologicalEntries.map((entry) => {
            const explanationText =
              isEn && entry.explanationEn ? entry.explanationEn : entry.explanation;

            return (
              <li
                key={entry.id}
                data-testid={`automation_log_item_${entry.id}`}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4"
              >
                <p className="m-0 text-sm text-[var(--kulv-text,#2A2E24)] leading-snug min-w-0">
                  {explanationText}
                </p>
                <time
                  dateTime={entry.occurredAt}
                  className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap shrink-0"
                >
                  {formatChronologicalTime(entry.occurredAt, isEn)}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};

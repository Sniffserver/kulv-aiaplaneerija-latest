import React, { useState } from 'react';
import { ChevronDown, ChevronUp, CloudRain, RotateCcw, Snowflake, X } from 'lucide-react';
import {
  formatWeatherAutoShiftSummary,
  type WeatherAutoShiftBannerState
} from '../../logic/weatherTaskAutoShiftEngine';
import { formatEstonianTaskDate } from '../../logic/taskReminders';

export interface WeatherAutoShiftBannerProps {
  banner: WeatherAutoShiftBannerState;
  language: 'et' | 'en';
  testIdPrefix?: string;
  onUndo: () => void;
  onDismiss: () => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]';

export const WeatherAutoShiftBanner: React.FC<WeatherAutoShiftBannerProps> = ({
  banner,
  language,
  testIdPrefix = 'weather_autoshift',
  onUndo,
  onDismiss
}) => {
  const isEn = language === 'en';
  const [showDetails, setShowDetails] = useState(false);

  const summary = formatWeatherAutoShiftSummary(
    banner.rainSkippedCount,
    banner.frostShiftedCount,
    language
  );

  if (!summary) return null;

  const hasFrost = banner.frostShiftedCount > 0;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid={`${testIdPrefix}_banner`}
      className={`rounded-2xl border p-3.5 flex flex-col gap-2.5 text-xs ${
        hasFrost
          ? 'border-[var(--kulv-accent-strong,#8F3E14)]/55 bg-[var(--kulv-accent-soft,#F3D8C2)]/65 text-[var(--kulv-text,#2A2E24)]'
          : 'border-[var(--kulv-primary,#4F6B45)]/55 bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-text,#2A2E24)]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {hasFrost ? (
            <Snowflake
              size={16}
              className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <CloudRain
              size={16}
              className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          )}
          <span className="font-semibold leading-relaxed">{summary}</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <button
            type="button"
            data-testid={`${testIdPrefix}_details_btn`}
            aria-expanded={showDetails}
            onClick={() => setShowDetails((prev) => !prev)}
            className={`min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/85 text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${FOCUS_RING}`}
          >
            <span>{isEn ? 'Details' : 'Üksikasjad'}</span>
            {showDetails ? (
              <ChevronUp size={14} aria-hidden="true" />
            ) : (
              <ChevronDown size={14} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            data-testid={`${testIdPrefix}_undo_btn`}
            onClick={onUndo}
            className={`min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${FOCUS_RING}`}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>{isEn ? 'Undo' : 'Võta tagasi'}</span>
          </button>

          <button
            type="button"
            data-testid={`${testIdPrefix}_dismiss_btn`}
            onClick={onDismiss}
            aria-label={isEn ? 'Dismiss weather update notice' : 'Sulge ilmateate muudatus'}
            className={`min-h-[44px] min-w-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING}`}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {showDetails && (
        <ul
          data-testid={`${testIdPrefix}_details_list`}
          className="m-0 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60 p-0 list-none flex flex-col gap-1.5"
        >
          {banner.actions.map((action) => (
            <li
              key={`${action.taskId}:${action.fromDate}:${action.reason}`}
              className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--kulv-text,#2A2E24)]"
            >
              <span className="font-medium truncate">{action.taskTitle}</span>
              <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)] shrink-0">
                {action.reason === 'skip_rain'
                  ? isEn
                    ? `Skipped (${action.precipitationMm ?? 5} mm rain · ${formatEstonianTaskDate(action.fromDate, language)})`
                    : `Vahele jäetud (${action.precipitationMm ?? 5} mm vihma · ${formatEstonianTaskDate(action.fromDate, language)})`
                  : isEn
                    ? `${formatEstonianTaskDate(action.fromDate, language)} → ${formatEstonianTaskDate(action.toDate || action.fromDate, language)} (${action.nightMinC ?? 0}°C night)`
                    : `${formatEstonianTaskDate(action.fromDate, language)} → ${formatEstonianTaskDate(action.toDate || action.fromDate, language)} (${action.nightMinC ?? 0}°C öökülm)`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Check, Clock, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import type { Task } from '../../types';
import type { SprintDurationMinutes } from '../../logic/comfortPreferences';
import { formatSprintClock } from '../../logic/adhdTaskFlowEngine';

export interface OneStepFocusCardProps {
  task: Task;
  remainingCount: number;
  language: 'et' | 'en';
  defaultSprintMinutes: SprintDurationMinutes;
  onSprintMinutesChange?: (minutes: SprintDurationMinutes) => void;
  onComplete: (taskId: string) => void;
  onDeferTomorrow: (taskId: string) => void;
  onSkipNext: (taskId: string) => void;
}

const SPRINT_OPTIONS: readonly SprintDurationMinutes[] = [5, 10, 15];

const CATEGORY_META: Record<Task['category'], { et: string; en: string }> = {
  sow: { et: 'Külvamine', en: 'Sow' },
  water: { et: 'Kastmine', en: 'Water' },
  feed: { et: 'Väetamine', en: 'Feed' },
  plant: { et: 'Istutamine', en: 'Plant' },
  harvest: { et: 'Koristus', en: 'Harvest' },
  general: { et: 'Aiatöö', en: 'Garden care' }
};

export const OneStepFocusCard: React.FC<OneStepFocusCardProps> = ({
  task,
  remainingCount,
  language,
  defaultSprintMinutes,
  onSprintMinutesChange,
  onComplete,
  onDeferTomorrow,
  onSkipNext
}) => {
  const isEn = language === 'en';
  const [durationMinutes, setDurationMinutes] = useState<SprintDurationMinutes>(defaultSprintMinutes);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(defaultSprintMinutes * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [endTimestampMs, setEndTimestampMs] = useState<number | null>(null);
  const [sprintFinished, setSprintFinished] = useState<boolean>(false);

  // Sync when default duration changes externally while timer is idle
  useEffect(() => {
    if (!isRunning && !sprintFinished) {
      setDurationMinutes(defaultSprintMinutes);
      setRemainingSeconds(defaultSprintMinutes * 60);
    }
  }, [defaultSprintMinutes, isRunning, sprintFinished]);

  // Reset sprint gently when switching to a different spotlight task
  useEffect(() => {
    setIsRunning(false);
    setEndTimestampMs(null);
    setSprintFinished(false);
    setRemainingSeconds(durationMinutes * 60);
  }, [task.id, durationMinutes]);

  // Drift-corrected silent countdown
  useEffect(() => {
    if (!isRunning || endTimestampMs === null) return;

    const tick = () => {
      const nextSeconds = Math.max(0, Math.ceil((endTimestampMs - Date.now()) / 1000));
      setRemainingSeconds(nextSeconds);
      if (nextSeconds <= 0) {
        setIsRunning(false);
        setEndTimestampMs(null);
        setSprintFinished(true);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [isRunning, endTimestampMs]);

  const handleSelectDuration = (mins: SprintDurationMinutes) => {
    setDurationMinutes(mins);
    setIsRunning(false);
    setEndTimestampMs(null);
    setSprintFinished(false);
    setRemainingSeconds(mins * 60);
    onSprintMinutesChange?.(mins);
  };

  const handleToggleRun = () => {
    if (isRunning) {
      setIsRunning(false);
      setEndTimestampMs(null);
      return;
    }
    const baseSeconds = remainingSeconds > 0 ? remainingSeconds : durationMinutes * 60;
    setRemainingSeconds(baseSeconds);
    setSprintFinished(false);
    setEndTimestampMs(Date.now() + baseSeconds * 1000);
    setIsRunning(true);
  };

  const handleResetTimer = () => {
    setIsRunning(false);
    setEndTimestampMs(null);
    setSprintFinished(false);
    setRemainingSeconds(durationMinutes * 60);
  };

  const totalSeconds = durationMinutes * 60;
  const elapsedPct =
    totalSeconds > 0
      ? Math.min(100, Math.max(0, Math.round(((totalSeconds - remainingSeconds) / totalSeconds) * 100)))
      : 0;

  const categoryLabel = isEn
    ? (CATEGORY_META[task.category]?.en ?? 'Garden care')
    : (CATEGORY_META[task.category]?.et ?? 'Aiatöö');

  return (
    <article
      data-testid="one_step_focus_card"
      aria-labelledby="one-step-focus-title"
      className="p-5 sm:p-6 rounded-2xl border border-[var(--kulv-primary,#4F6B45)]/55 bg-[var(--kulv-surface-muted,#EFE6D4)]/40 flex flex-col gap-5"
    >
      {/* Quiet Unboxed Metadata Line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
            {isEn ? 'Just this one step' : 'Ainult see üks samm'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{categoryLabel}</span>
          {task.dueDate && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{task.dueDate}</span>
            </>
          )}
          {task.bedName && (
            <>
              <span aria-hidden="true">·</span>
              <span>{task.bedName}</span>
            </>
          )}
        </div>
        {remainingCount > 0 && (
          <span className="font-mono tabular-nums">
            {isEn ? `${remainingCount} waiting calmly` : `${remainingCount} ootab rahulikult`}
          </span>
        )}
      </div>

      {/* Dominant Task Headline */}
      <h3
        id="one-step-focus-title"
        className="font-serif-display text-xl sm:text-2xl font-bold text-[var(--kulv-text,#2A2E24)] m-0 leading-snug text-balance"
      >
        {task.title}
      </h3>

      {/* Silent Gentle Sprint Timer */}
      <div
        data-testid="one_step_sprint_timer"
        className="pt-4 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock
              size={15}
              className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
              aria-hidden="true"
            />
            <span
              data-testid="one_step_timer_clock"
              className="font-mono tabular-nums text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {formatSprintClock(remainingSeconds)}
            </span>
            <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Silent garden sprint' : 'Vaikne aiasprint'}
            </span>
          </div>

          <div
            role="group"
            aria-label={isEn ? 'Sprint duration' : 'Sprindi pikkus'}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)]"
          >
            {SPRINT_OPTIONS.map((mins) => {
              const active = durationMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  data-testid={`sprint_duration_${mins}`}
                  aria-pressed={active}
                  onClick={() => handleSelectDuration(mins)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-mono tabular-nums font-semibold cursor-pointer border-0 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  {mins}m
                </button>
              );
            })}
          </div>
        </div>

        <div
          role="progressbar"
          aria-label={isEn ? 'Sprint progress' : 'Sprindi edenemine'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={elapsedPct}
          className="w-full h-1.5 rounded-full bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-[var(--kulv-primary,#4F6B45)] transition-[width] duration-200 ease-out"
            style={{ width: `${elapsedPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="one_step_timer_toggle_btn"
            onClick={handleToggleRun}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {isRunning ? (
              <>
                <Pause size={14} aria-hidden="true" />
                <span>{isEn ? 'Pause timer' : 'Peata taimer'}</span>
              </>
            ) : (
              <>
                <Play size={14} aria-hidden="true" />
                <span>
                  {isEn
                    ? `Start ${durationMinutes} min`
                    : `Alusta ${durationMinutes} min`}
                </span>
              </>
            )}
          </button>

          {(isRunning || remainingSeconds < totalSeconds || sprintFinished) && (
            <button
              type="button"
              data-testid="one_step_timer_reset_btn"
              onClick={handleResetTimer}
              className="min-h-[44px] px-3 py-2 rounded-xl border-0 bg-transparent text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{isEn ? 'Reset' : 'Lähtesta'}</span>
            </button>
          )}

          {sprintFinished && (
            <span
              role="status"
              aria-live="polite"
              data-testid="one_step_sprint_complete_notice"
              className="text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
            >
              {isEn
                ? 'Time is up — great focus! Mark done or take a breather.'
                : 'Aeg täis — tubli fookus! Märgi tehtuks või tee väike paus.'}
            </span>
          )}
        </div>
      </div>

      {/* Guilt-Free Single-Step Actions */}
      <div className="pt-4 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          data-testid="one_step_done_btn"
          onClick={() => onComplete(task.id)}
          className="min-h-[44px] px-5 py-2.5 rounded-xl border-0 bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <Check size={16} aria-hidden="true" />
          <span>{isEn ? 'Mark Done' : 'Märgi tehtuks'}</span>
        </button>

        <button
          type="button"
          data-testid="one_step_defer_btn"
          onClick={() => onDeferTomorrow(task.id)}
          className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs sm:text-sm font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <span>{isEn ? 'Tomorrow (+1d)' : 'Homme (+1p)'}</span>
        </button>

        {remainingCount > 0 && (
          <button
            type="button"
            data-testid="one_step_skip_btn"
            onClick={() => onSkipNext(task.id)}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl border-0 bg-transparent text-xs sm:text-sm font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <SkipForward size={15} aria-hidden="true" />
            <span>{isEn ? 'Try another step' : 'Vaata järgmist'}</span>
          </button>
        )}
      </div>
    </article>
  );
};

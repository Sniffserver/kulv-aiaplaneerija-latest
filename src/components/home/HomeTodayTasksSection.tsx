import React from 'react';
import {
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Focus,
  Plus,
  RotateCcw
} from 'lucide-react';
import type { Task, TaskReconciliationSummary } from '../../types';
import type { BulkDeferPresetDays, TaskBatchSnapshot } from '../../logic/taskBatchEngine';
import type { SprintDurationMinutes } from '../../logic/comfortPreferences';
import { formatCount } from '../../logic/pluralize';
import { formatEtCount } from '../../i18n/estonianGrammar';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { TaskCard } from '../TaskCard';
import { TaskBulkActionBar } from '../tasks/TaskBulkActionBar';
import { QuickTaskCaptureBar } from './QuickTaskCaptureBar';
import { WeatherAutoShiftBanner } from '../calendar/WeatherAutoShiftBanner';
import type { WeatherAutoShiftBannerState } from '../../logic/weatherTaskAutoShiftEngine';
import {
  BotanicalBloomBurst,
  BotanicalSprigAccent,
  BotanicalVignetteImage
} from '../common/BotanicalOrnaments';

const OneStepFocusCard = lazyWithRetry(() =>
  import('./OneStepFocusCard').then((m) => ({
    default: m.OneStepFocusCard
  }))
);

export interface HomeTodayTasksSectionProps {
  isEn: boolean;
  langCode: 'et' | 'en';
  tasks: Task[];
  activeTasks: Task[];
  completedTasks: Task[];
  earlierOpenTasks: Task[];
  canRescheduleTask: boolean;
  startupReconciliation: TaskReconciliationSummary | null;
  isBulkMode: boolean;
  selectedTaskIds: Set<string>;
  allPendingSelected: boolean;
  bulkUndoState: {
    message: string;
    snapshots: TaskBatchSnapshot[];
  } | null;
  weatherShiftBanner?: WeatherAutoShiftBannerState | null;
  onUndoWeatherShift?: () => void;
  onDismissWeatherShift?: () => void;
  calmFocusMode: boolean;
  defaultSprintMinutes: SprintDurationMinutes;
  focusQueue: {
    focusTask: Task | null;
    remainingTasks: Task[];
  };
  nextFocusTask: Task | null;
  remainingActiveTasks: Task[];
  visibleRemainingTasks: Task[];
  calmRemainingPreviewLimit: number;
  hiddenRemainingCount: number;
  showAllRemainingTasks: boolean;
  showFocusRemainingList: boolean;
  showCompletedList: boolean;
  shouldCollapseCompleted: boolean;
  onToggleBulkMode: () => void;
  onBulkUndo: () => void;
  onDismissBulkUndo: () => void;
  onQuickCaptureAdd: (title: string, category: Task['category']) => void;
  onReviewEarlierTasks: () => void;
  onMoveEarlierTasksToToday: () => void;
  onToggleSelectAllPending: () => void;
  onBulkComplete: () => void;
  onBulkDefer: (days: BulkDeferPresetDays) => void;
  onCancelBulkMode: () => void;
  onOpenAddTask: () => void;
  onSprintMinutesChange: (minutes: SprintDurationMinutes) => void;
  onToggleTaskWithFeedback: (taskId: string) => void;
  onDeleteTaskWithUndo: (taskId: string) => void;
  onDeferSingleTaskTomorrow: (taskId: string) => void;
  onSkipFocusTask: (taskId: string) => void;
  onToggleFocusRemainingList: () => void;
  onLaunchTaskFocus: (taskId: string) => void;
  onToggleSelectTask: (taskId: string) => void;
  onToggleShowAllRemainingTasks: () => void;
  onToggleShowCompletedList: () => void;
}

export const HomeTodayTasksSection: React.FC<HomeTodayTasksSectionProps> = ({
  isEn,
  langCode,
  tasks,
  activeTasks,
  completedTasks,
  earlierOpenTasks,
  canRescheduleTask,
  startupReconciliation,
  isBulkMode,
  selectedTaskIds,
  allPendingSelected,
  bulkUndoState,
  weatherShiftBanner = null,
  onUndoWeatherShift,
  onDismissWeatherShift,
  calmFocusMode,
  defaultSprintMinutes,
  focusQueue,
  nextFocusTask,
  remainingActiveTasks,
  visibleRemainingTasks,
  calmRemainingPreviewLimit,
  hiddenRemainingCount,
  showAllRemainingTasks,
  showFocusRemainingList,
  showCompletedList,
  shouldCollapseCompleted,
  onToggleBulkMode,
  onBulkUndo,
  onDismissBulkUndo,
  onQuickCaptureAdd,
  onReviewEarlierTasks,
  onMoveEarlierTasksToToday,
  onToggleSelectAllPending,
  onBulkComplete,
  onBulkDefer,
  onCancelBulkMode,
  onOpenAddTask,
  onSprintMinutesChange,
  onToggleTaskWithFeedback,
  onDeleteTaskWithUndo,
  onDeferSingleTaskTomorrow,
  onSkipFocusTask,
  onToggleFocusRemainingList,
  onLaunchTaskFocus,
  onToggleSelectTask,
  onToggleShowAllRemainingTasks,
  onToggleShowCompletedList
}) => {
  return (
    <section
      id="today-tasks-section"
      className="p-3.5 sm:p-5 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3.5 sm:gap-4"
      aria-labelledby="tasks-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="tasks-heading"
            className="text-lg font-bold text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display"
          >
            {isEn ? "Today's Focus" : 'Tänane fookus'}
          </h2>
          <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5 font-mono tabular-nums">
            {activeTasks.length > 0
              ? isEn
                ? `${activeTasks.length} open · ${completedTasks.length} done`
                : `${activeTasks.length} tegemisel · ${completedTasks.length} tehtud`
              : isEn
                ? 'All tasks completed'
                : 'Kõik ülesanded tehtud'}
          </p>
        </div>

        {(activeTasks.length > 1 || isBulkMode) && (
          <button
            type="button"
            data-testid="home_bulk_toggle_btn"
            aria-pressed={isBulkMode}
            onClick={onToggleBulkMode}
            className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              isBulkMode
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            <CheckSquare size={14} aria-hidden="true" />
            <span>{isEn ? 'Select multiple' : 'Vali mitu'}</span>
          </button>
        )}
      </div>

      {bulkUndoState && (
        <div
          role="status"
          aria-live="polite"
          data-testid="home_bulk_notice"
          className="rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5">
            <CheckCircle2
              className="w-4 h-4 text-[var(--kulv-primary,#4F6B45)] shrink-0"
              aria-hidden="true"
            />
            <span>{bulkUndoState.message}</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="home_bulk_undo_btn"
              onClick={onBulkUndo}
              className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'Undo' : 'Võta tagasi'}</span>
            </button>
            <button
              type="button"
              onClick={onDismissBulkUndo}
              className="min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-0 cursor-pointer"
            >
              {isEn ? 'Dismiss' : 'Sulge'}
            </button>
          </div>
        </div>
      )}

      {weatherShiftBanner && onUndoWeatherShift && onDismissWeatherShift && (
        <WeatherAutoShiftBanner
          banner={weatherShiftBanner}
          language={langCode}
          testIdPrefix="home_weather_autoshift"
          onUndo={onUndoWeatherShift}
          onDismiss={onDismissWeatherShift}
        />
      )}

      {!isBulkMode && (
        <QuickTaskCaptureBar
          language={langCode}
          showStarterPrompts={activeTasks.length === 0}
          onQuickAdd={onQuickCaptureAdd}
        />
      )}

      {!isBulkMode && earlierOpenTasks.length > 0 && canRescheduleTask && (
        <div
          data-testid="home_overdue_fresh_start_bar"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="text-[var(--kulv-text,#2A2E24)] font-semibold">
              {isEn
                ? `${formatCount(
                    earlierOpenTasks.length,
                    {
                      one: 'You have {count} task left from earlier. Review it.',
                      other: 'You have {count} tasks left from earlier. Review them.'
                    },
                    'en'
                  )}`
                : `Sul on ${formatEtCount(
                    earlierOpenTasks.length,
                    'varasemast jäänud töö',
                    'varasemast jäänud tööd'
                  )}. Vaata üle.`}
            </span>
            {startupReconciliation &&
              startupReconciliation.retiredExpiredWeatherCount +
                startupReconciliation.retiredClosedCycleCount +
                startupReconciliation.mergedDuplicatesCount >
                0 && (
                <span className="text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                  {isEn
                    ? `${
                        startupReconciliation.retiredExpiredWeatherCount +
                        startupReconciliation.retiredClosedCycleCount +
                        startupReconciliation.mergedDuplicatesCount
                      } expired or duplicate auto alerts cleared`
                    : `${
                        startupReconciliation.retiredExpiredWeatherCount +
                        startupReconciliation.retiredClosedCycleCount +
                        startupReconciliation.mergedDuplicatesCount
                      } aegunud või korduvat soovitust korrastatud`}
                </span>
              )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            {!showAllRemainingTasks && (
              <button
                type="button"
                data-testid="home_review_earlier_tasks_btn"
                onClick={onReviewEarlierTasks}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Review' : 'Vaata üle'}
              </button>
            )}
            <button
              type="button"
              data-testid="home_move_earlier_today_btn"
              onClick={onMoveEarlierTasksToToday}
              className="min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {isEn ? 'Move all to today' : 'Tõsta kõik tänaseks'}
            </button>
          </div>
        </div>
      )}

      {isBulkMode && activeTasks.length > 0 && (
        <TaskBulkActionBar
          selectedCount={selectedTaskIds.size}
          totalPendingCount={activeTasks.length}
          allPendingSelected={allPendingSelected}
          language={langCode}
          testIdPrefix="home"
          onToggleSelectAll={onToggleSelectAllPending}
          onBulkComplete={onBulkComplete}
          onBulkDefer={onBulkDefer}
          onCancel={onCancelBulkMode}
        />
      )}

      {tasks.length === 0 ? (
        <div className="relative overflow-hidden p-5 sm:p-6 rounded-2xl border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface-muted,#EFE6D4)]/45 text-center text-sm text-[var(--kulv-text-muted,#5F675A)] flex flex-col items-center justify-center gap-3 kulv-organic-enter">
          <BotanicalSprigAccent variant="sprout" position="top-right" className="opacity-[0.1]" />
          <div className="relative w-40 sm:w-48 aspect-[4/3] flex items-center justify-center">
            <BotanicalVignetteImage
              artKey="dailyWreath"
              language={langCode}
              sway={true}
              testId="home_all_done_artwork"
              className="w-full h-full aspect-[4/3] shadow-xs"
              imageClassName="object-contain p-1"
            />
          </div>
          <p className="font-medium text-sm text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display">
            {isEn
              ? 'All tasks complete. Enjoy the calm of the garden.'
              : 'Kõik tööd on tehtud. Naudi aiarahu.'}
          </p>
          <button
            type="button"
            onClick={onOpenAddTask}
            className="kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold flex items-center gap-1.5 hover:bg-[var(--kulv-primary-hover,#3D5636)] transition-colors cursor-pointer border-0"
          >
            <Plus size={14} aria-hidden="true" />
            <span>{isEn ? 'Plan next garden task' : 'Lisa järgmine aiatöö'}</span>
          </button>
        </div>
      ) : calmFocusMode && !isBulkMode && focusQueue.focusTask ? (
        <div className="flex flex-col gap-3.5">
          <React.Suspense
            fallback={
              <div className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-5 animate-pulse motion-reduce:animate-none min-h-[140px]" />
            }
          >
            <OneStepFocusCard
              task={focusQueue.focusTask}
              remainingCount={focusQueue.remainingTasks.length}
              language={langCode}
              defaultSprintMinutes={defaultSprintMinutes}
              onSprintMinutesChange={onSprintMinutesChange}
              onComplete={onToggleTaskWithFeedback}
              onDeferTomorrow={onDeferSingleTaskTomorrow}
              onSkipNext={onSkipFocusTask}
            />
          </React.Suspense>

          {focusQueue.remainingTasks.length > 0 && (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-testid="home_focus_toggle_remaining_btn"
                aria-expanded={showFocusRemainingList}
                onClick={onToggleFocusRemainingList}
                className="min-h-[44px] px-2 self-start text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 bg-transparent border-0 cursor-pointer"
              >
                <span>
                  {showFocusRemainingList
                    ? isEn
                      ? 'Hide other open tasks'
                      : 'Peida ülejäänud ülesanded'
                    : isEn
                      ? formatCount(
                          focusQueue.remainingTasks.length,
                          {
                            one: 'Peek at {count} other open task',
                            other: 'Peek at {count} other open tasks'
                          },
                          'en'
                        )
                      : `Vaata veel ${formatEtCount(focusQueue.remainingTasks.length, 'avatud tööd', 'avatud tööd')}`}
                </span>
                {showFocusRemainingList ? (
                  <ChevronUp size={14} aria-hidden="true" />
                ) : (
                  <ChevronDown size={14} aria-hidden="true" />
                )}
              </button>

              {showFocusRemainingList && (
                <div className="flex flex-col gap-2">
                  {focusQueue.remainingTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onToggle={onToggleTaskWithFeedback}
                      onDelete={onDeleteTaskWithUndo}
                      onDeferTomorrow={onDeferSingleTaskTomorrow}
                      language={langCode}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {/* Gentle "Up Next" Highlight to reduce ADHD starting friction */}
          {nextFocusTask && (
            <div className="flex flex-col gap-2">
              {!isBulkMode && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)]">
                    {isEn ? 'Up next · Start here' : 'Järgmine samm · Alusta siit'}
                  </div>
                  <button
                    type="button"
                    data-testid="home_up_next_focus_btn"
                    onClick={() => onLaunchTaskFocus(nextFocusTask.id)}
                    className="kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-primary-soft,#E2ECE3)]/75 hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <Focus size={13} aria-hidden="true" />
                    <span>
                      {isEn
                        ? `Focus ${defaultSprintMinutes} min`
                        : `Fookus ${defaultSprintMinutes} min`}
                    </span>
                  </button>
                </div>
              )}
              <div
                className={
                  !isBulkMode
                    ? 'rounded-xl p-1 bg-[var(--kulv-primary-soft,#E2ECE3)]/55'
                    : undefined
                }
              >
                <TaskCard
                  task={nextFocusTask}
                  onToggle={onToggleTaskWithFeedback}
                  onDelete={onDeleteTaskWithUndo}
                  onDeferTomorrow={onDeferSingleTaskTomorrow}
                  language={langCode}
                  isBulkMode={isBulkMode}
                  isSelected={selectedTaskIds.has(nextFocusTask.id)}
                  onToggleSelect={onToggleSelectTask}
                />
              </div>
            </div>
          )}

          {/* Calmly Paced Remaining Open Tasks */}
          {visibleRemainingTasks.length > 0 && (
            <div className="flex flex-col gap-2">
              {!isBulkMode && (
                <div className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? `Also on your list (${remainingActiveTasks.length})`
                    : `Veel täna (${remainingActiveTasks.length})`}
                </div>
              )}
              {visibleRemainingTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onToggle={onToggleTaskWithFeedback}
                  onDelete={onDeleteTaskWithUndo}
                  onDeferTomorrow={onDeferSingleTaskTomorrow}
                  language={langCode}
                  isBulkMode={isBulkMode}
                  isSelected={selectedTaskIds.has(task.id)}
                  onToggleSelect={onToggleSelectTask}
                />
              ))}

              {!isBulkMode && remainingActiveTasks.length > calmRemainingPreviewLimit && (
                <button
                  type="button"
                  data-testid="home_show_more_tasks_btn"
                  aria-expanded={showAllRemainingTasks}
                  onClick={onToggleShowAllRemainingTasks}
                  className="min-h-[44px] px-3 self-start rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/55 hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <span>
                    {showAllRemainingTasks
                      ? isEn
                        ? 'Show fewer tasks'
                        : 'Näita vähem ülesandeid'
                      : isEn
                        ? formatCount(
                            hiddenRemainingCount,
                            {
                              one: 'Show {count} more task',
                              other: 'Show {count} more tasks'
                            },
                            'en'
                          )
                        : `Näita veel ${formatEtCount(hiddenRemainingCount, 'ülesannet', 'ülesannet')}`}
                  </span>
                  {showAllRemainingTasks ? (
                    <ChevronUp size={14} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={14} aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          )}

          {/* Calm Daily Completion Celebration Vignette (when every active task is finished) */}
          {activeTasks.length === 0 && completedTasks.length > 0 && (
            <div
              data-testid="home_daily_celebration_card"
              className="relative overflow-hidden p-4 sm:p-5 rounded-2xl border border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-primary-soft,#E2ECE3)]/40 text-center flex flex-col items-center justify-center gap-2.5 kulv-organic-enter"
            >
              <div className="relative w-36 sm:w-44 aspect-[4/3] flex items-center justify-center">
                <BotanicalVignetteImage
                  artKey="dailyWreath"
                  language={langCode}
                  sway={true}
                  testId="home_daily_celebration_wreath"
                  className="w-full h-full aspect-[4/3] shadow-xs"
                  imageClassName="object-contain p-1"
                />
                <BotanicalBloomBurst active={true} size="md" />
              </div>
              <p className="font-serif-display font-bold text-base text-[var(--kulv-text,#2A2E24)] m-0">
                {isEn ? 'Today’s garden care is complete' : 'Tänased aiatööd on kõik tehtud'}
              </p>
              <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 max-w-md leading-relaxed">
                {isEn
                  ? 'Take a quiet breath and enjoy what is growing. Your completed steps are safely tucked below.'
                  : 'Hinga rahulikult ja naudi aia kasvamist. Tehtud sammud on vaikselt allpool tallel.'}
              </p>
            </div>
          )}

          {/* Completed Tasks (collapsed quietly by default so finished wins never add clutter) */}
          {completedTasks.length > 0 && (
            <div className="pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                  {isEn
                    ? `Completed (${completedTasks.length})`
                    : `Tehtud (${completedTasks.length})`}
                </span>
                {!isBulkMode && (
                  <button
                    type="button"
                    data-testid="home_toggle_completed_btn"
                    aria-expanded={showCompletedList}
                    onClick={onToggleShowCompletedList}
                    className="min-h-[44px] px-2 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] hover:underline inline-flex items-center gap-1 bg-transparent border-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] rounded-lg"
                  >
                    <span>
                      {showCompletedList
                        ? isEn
                          ? 'Hide'
                          : 'Peida'
                        : isEn
                          ? 'Show'
                          : 'Näita'}
                    </span>
                    {showCompletedList ? (
                      <ChevronUp size={13} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={13} aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>

              {!shouldCollapseCompleted &&
                completedTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggle={onToggleTaskWithFeedback}
                    onDelete={onDeleteTaskWithUndo}
                    language={langCode}
                    isBulkMode={isBulkMode}
                    isSelected={selectedTaskIds.has(task.id)}
                    onToggleSelect={onToggleSelectTask}
                  />
                ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

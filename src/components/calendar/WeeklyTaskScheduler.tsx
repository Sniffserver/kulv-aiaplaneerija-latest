import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  RotateCcw,
  Snowflake,
  Sparkles,
  Trash2
} from 'lucide-react';
import { DailyForecastItem, GardenBed, Plant, Task } from '../../types';
import {
  buildWeeklySchedule,
  CropMilestone,
  formatShortWeekRange,
  getCoverLabel,
  matchesScheduleCategoryFilter,
  milestoneToTaskPayload,
  ScheduleCategoryFilter,
  ScheduleScope
} from '../../logic/plantingTimelineScheduler';
import {
  BulkDeferPresetDays,
  pruneSelectedTaskIds,
  TaskBatchSnapshot
} from '../../logic/taskBatchEngine';
import { addCalendarDays } from '../../logic/dateTime';
import { TaskBulkActionBar } from '../tasks/TaskBulkActionBar';
import { formatEtCount } from '../../i18n/estonianGrammar';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

export interface WeeklyTaskSchedulerProps {
  beds: GardenBed[];
  allPlants: Plant[];
  tasks: Task[];
  springFrostDate: string;
  autumnFrostDate: string;
  todayIso: string;
  dailyForecast?: DailyForecastItem[];
  localNightOffsetC?: number;
  language: 'et' | 'en';
  onAddTask: (
    title: string,
    dueDate: string,
    category: Task['category'],
    meta?: {
      plantId?: string | null;
      bedId?: string | null;
      bedName?: string | null;
      milestoneKey?: string | null;
      source?: 'manual' | 'milestone';
    }
  ) => string;
  onAddTasksBatch: (
    items: Array<{
      title: string;
      dueDate: string;
      category: Task['category'];
      plantId?: string | null;
      bedId?: string | null;
      bedName?: string | null;
      milestoneKey?: string | null;
      source?: 'manual' | 'milestone';
    }>
  ) => string[];
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onRescheduleTask: (taskId: string, newDueDate: string) => void;
  onRemoveTasksByIds: (taskIds: string[]) => void;
  onCompleteTasksBatch?: (taskIds: string[]) => TaskBatchSnapshot[];
  onDeferTasksBatch?: (taskIds: string[], days: number) => TaskBatchSnapshot[];
  onRestoreTasksSnapshot?: (snapshots: TaskBatchSnapshot[]) => void;
}

type SchedulerUndoAction =
  | {
      kind: 'remove_tasks';
      taskIds: string[];
      message: string;
    }
  | {
      kind: 'restore_date';
      taskId: string;
      previousDate: string;
      message: string;
    }
  | {
      kind: 'restore_snapshots';
      snapshots: TaskBatchSnapshot[];
      message: string;
    };

const CATEGORY_LABELS: Record<Task['category'], { et: string; en: string }> = {
  sow: { et: 'Külv', en: 'Sow' },
  plant: { et: 'Istutus', en: 'Plant' },
  water: { et: 'Kastmine', en: 'Water' },
  feed: { et: 'Väetamine', en: 'Feed' },
  harvest: { et: 'Saak', en: 'Harvest' },
  general: { et: 'Hooldus', en: 'Care' }
};

export const WeeklyTaskScheduler: React.FC<WeeklyTaskSchedulerProps> = ({
  beds,
  allPlants,
  tasks,
  springFrostDate,
  autumnFrostDate,
  todayIso,
  dailyForecast = [],
  localNightOffsetC = 0,
  language,
  onAddTask,
  onAddTasksBatch,
  onToggleTask,
  onDeleteTask,
  onRescheduleTask,
  onRemoveTasksByIds,
  onCompleteTasksBatch,
  onDeferTasksBatch,
  onRestoreTasksSnapshot
}) => {
  const isEn = language === 'en';

  const hasPlantedBeds = useMemo(
    () => beds.some((b) => Array.isArray(b.plantings) && b.plantings.length > 0),
    [beds]
  );

  const [scope, setScope] = useState<ScheduleScope>(() => (hasPlantedBeds ? 'beds' : 'catalog'));
  const [categoryFilter, setCategoryFilter] = useState<ScheduleCategoryFilter>('all');
  const [undoAction, setUndoAction] = useState<SchedulerUndoAction | null>(null);
  const [isBulkMode, setIsBulkMode] = useState<boolean>(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());

  const schedule = useMemo(
    () =>
      buildWeeklySchedule({
        beds,
        allPlants,
        tasks,
        springFrostDate,
        autumnFrostDate,
        todayIso,
        scope,
        dailyForecast,
        localNightOffsetC
      }),
    [beds, allPlants, tasks, springFrostDate, autumnFrostDate, todayIso, scope, dailyForecast, localNightOffsetC]
  );

  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(schedule.currentWeekKey);

  // Keep selectedWeekKey valid if year/schedule changes
  const activeWeek = useMemo(() => {
    return (
      schedule.weeks.find((w) => w.weekKey === selectedWeekKey) ||
      schedule.weeks.find((w) => w.weekKey === schedule.currentWeekKey) ||
      schedule.weeks[0]
    );
  }, [schedule, selectedWeekKey]);

  const activeWeekIndex = useMemo(
    () => schedule.weeks.findIndex((w) => w.weekKey === activeWeek?.weekKey),
    [schedule.weeks, activeWeek]
  );

  // Quick-add form state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState<Task['category']>('sow');
  const [quickDueDate, setQuickDueDate] = useState<string>(todayIso);

  // Sync default quick-add due date when switching weeks
  useEffect(() => {
    if (!activeWeek) return;
    if (activeWeek.isCurrentWeek) {
      setQuickDueDate(todayIso);
    } else {
      setQuickDueDate(activeWeek.startDate);
    }
  }, [activeWeek?.weekKey, activeWeek?.isCurrentWeek, activeWeek?.startDate, todayIso]);

  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollToWeekButton = (weekKey: string) => {
    const container = scrollerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-week-key="${weekKey}"]`);
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  const handleSelectWeek = (weekKey: string) => {
    setSelectedWeekKey(weekKey);
    scrollToWeekButton(weekKey);
  };

  const handleStepWeek = (delta: number) => {
    if (activeWeekIndex < 0) return;
    const nextIdx = Math.max(0, Math.min(schedule.weeks.length - 1, activeWeekIndex + delta));
    const nextWeek = schedule.weeks[nextIdx];
    if (nextWeek) {
      handleSelectWeek(nextWeek.weekKey);
    }
  };

  const filteredTasks = useMemo(() => {
    if (!activeWeek) return [];
    return activeWeek.tasks.filter((item) => matchesScheduleCategoryFilter(item.task.category, categoryFilter));
  }, [activeWeek, categoryFilter]);

  const filteredPendingTasks = useMemo(
    () => filteredTasks.filter((item) => !item.task.completed),
    [filteredTasks]
  );

  // Clear selection when switching week or category filter
  useEffect(() => {
    setSelectedTaskIds(new Set());
  }, [activeWeek?.weekKey, categoryFilter]);

  // Prune stale selections and exit bulk mode if no pending tasks remain in view
  useEffect(() => {
    setSelectedTaskIds((prev) =>
      pruneSelectedTaskIds(
        prev,
        filteredPendingTasks.map((item) => item.task.id)
      )
    );
    if (filteredPendingTasks.length === 0) {
      setIsBulkMode(false);
    }
  }, [filteredPendingTasks]);

  const allPendingSelected =
    filteredPendingTasks.length > 0 &&
    filteredPendingTasks.every((item) => selectedTaskIds.has(item.task.id));

  const handleToggleBulkMode = useCallback(() => {
    setIsBulkMode((prev) => {
      if (prev) {
        setSelectedTaskIds(new Set());
      }
      return !prev;
    });
  }, []);

  const handleCancelBulkMode = useCallback(() => {
    setIsBulkMode(false);
    setSelectedTaskIds(new Set());
  }, []);

  const handleToggleSelectTask = useCallback((taskId: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  }, []);

  const handleToggleSelectAllPending = useCallback(() => {
    setSelectedTaskIds((prev) => {
      const everySelected =
        filteredPendingTasks.length > 0 &&
        filteredPendingTasks.every((item) => prev.has(item.task.id));
      if (everySelected) {
        return new Set();
      }
      return new Set(filteredPendingTasks.map((item) => item.task.id));
    });
  }, [filteredPendingTasks]);

  const handleBulkComplete = useCallback(() => {
    const ids = Array.from(selectedTaskIds);
    if (ids.length === 0) return;

    let snapshots: TaskBatchSnapshot[] = [];
    if (onCompleteTasksBatch) {
      snapshots = onCompleteTasksBatch(ids);
    } else {
      const idSet = new Set(ids);
      const targets = filteredPendingTasks.filter((item) => idSet.has(item.task.id));
      snapshots = targets.map((item) => ({
        id: item.task.id,
        completed: item.task.completed,
        dueDate: item.task.dueDate
      }));
      targets.forEach((item) => onToggleTask(item.task.id));
    }

    if (snapshots.length > 0) {
      setUndoAction({
        kind: 'restore_snapshots',
        snapshots,
        message: isEn
          ? `Marked ${snapshots.length} task${snapshots.length === 1 ? '' : 's'} complete.`
          : `Märgiti ${snapshots.length} ülesanne${snapshots.length === 1 ? '' : 't'} tehtuks.`
      });
    }
    setSelectedTaskIds(new Set());
    setIsBulkMode(false);
  }, [selectedTaskIds, onCompleteTasksBatch, filteredPendingTasks, onToggleTask, isEn]);

  const handleBulkDefer = useCallback(
    (days: BulkDeferPresetDays) => {
      const ids = Array.from(selectedTaskIds);
      if (ids.length === 0) return;

      let snapshots: TaskBatchSnapshot[] = [];
      if (onDeferTasksBatch) {
        snapshots = onDeferTasksBatch(ids, days);
      } else {
        const idSet = new Set(ids);
        const targets = filteredPendingTasks.filter((item) => idSet.has(item.task.id));
        snapshots = targets.map((item) => ({
          id: item.task.id,
          completed: item.task.completed,
          dueDate: item.task.dueDate
        }));
        targets.forEach((item) => {
          const base = item.task.dueDate || todayIso;
          onRescheduleTask(item.task.id, addCalendarDays(base, days));
        });
      }

      if (snapshots.length > 0) {
        setUndoAction({
          kind: 'restore_snapshots',
          snapshots,
          message: isEn
            ? `Deferred ${snapshots.length} task${snapshots.length === 1 ? '' : 's'} by +${days}d.`
            : `Lükati ${snapshots.length} ülesanne${snapshots.length === 1 ? '' : 't'} edasi +${days}p.`
        });
      }
      setSelectedTaskIds(new Set());
      setIsBulkMode(false);
    },
    [selectedTaskIds, onDeferTasksBatch, filteredPendingTasks, onRescheduleTask, todayIso, isEn]
  );

  const filteredUnsyncedMilestones = useMemo(() => {
    if (!activeWeek) return [];
    return activeWeek.milestones.filter(
      (m) => !m.isSynced && matchesScheduleCategoryFilter(m.category, categoryFilter)
    );
  }, [activeWeek, categoryFilter]);

  // Prioritize weeks that have crop milestones ready to sync (future weeks first; in off-season wrap to spring sowing peaks)
  const upcomingBusyWeeks = useMemo(() => {
    const current = schedule.weeks.find((w) => w.weekKey === schedule.currentWeekKey);
    const minStart = current?.startDate || schedule.todayIso;
    const forwardWithMilestones = schedule.weeks.filter(
      (w) => w.startDate >= minStart && w.unsyncedCount > 0
    );
    if (forwardWithMilestones.length > 0) {
      return forwardWithMilestones.slice(0, 5);
    }
    const seasonWithMilestones = schedule.weeks.filter((w) => w.unsyncedCount > 0);
    if (seasonWithMilestones.length > 0) {
      return seasonWithMilestones.slice(0, 5);
    }
    const anyActivity = schedule.weeks.filter((w) => w.pendingTaskCount > 0 || w.unsyncedCount > 0);
    return anyActivity.slice(0, 5);
  }, [schedule]);

  const nextMilestoneWeekKey = useMemo(() => {
    const firstPeak = upcomingBusyWeeks.find((w) => w.weekKey !== activeWeek?.weekKey);
    return firstPeak?.weekKey ?? schedule.nextBusyWeekKey;
  }, [upcomingBusyWeeks, activeWeek?.weekKey, schedule.nextBusyWeekKey]);

  const handleAddMilestone = (milestone: CropMilestone, overrideDate?: string) => {
    const payload = milestoneToTaskPayload(milestone, language, overrideDate);
    const createdId = onAddTask(payload.title, payload.dueDate, payload.category, {
      plantId: payload.plantId,
      bedId: payload.bedId,
      bedName: payload.bedName,
      milestoneKey: payload.milestoneKey,
      source: 'milestone'
    });
    const label = isEn ? milestone.titleEn : milestone.titleEt;
    setUndoAction({
      kind: 'remove_tasks',
      taskIds: [createdId],
      message: overrideDate
        ? isEn
          ? `Scheduled "${label}" frost-safe on ${overrideDate}.`
          : `Planeeritud öökülmakindlalt kuupäevale ${overrideDate}: ${label}.`
        : isEn
          ? `Added "${label}" to tasks.`
          : `Lisatud tööde nimekirja: ${label}.`
    });
  };

  const handleSyncWeekMilestones = () => {
    if (!activeWeek) return;
    const unsynced = activeWeek.milestones.filter((m) => !m.isSynced);
    if (unsynced.length === 0) return;

    const payloads = unsynced.map((m) => milestoneToTaskPayload(m, language));
    const addedIds = onAddTasksBatch(payloads);
    if (addedIds.length > 0) {
      setUndoAction({
        kind: 'remove_tasks',
        taskIds: addedIds,
        message: isEn
          ? `Synced ${addedIds.length} crop milestone${addedIds.length === 1 ? '' : 's'} from W${activeWeek.weekNumber} into your tasks.`
          : `Lisati ${addedIds.length} nädala N${activeWeek.weekNumber} tegevust sinu tööde nimekirja.`
      });
    }
  };

  const handleDelayTask = (task: Task, newDate: string) => {
    const previousDate = task.dueDate;
    onRescheduleTask(task.id, newDate);
    setUndoAction({
      kind: 'restore_date',
      taskId: task.id,
      previousDate,
      message: isEn
        ? `Delayed "${task.title}" to ${newDate} to avoid frost risk.`
        : `Töö "${task.title}" nihutati öökülma vältimiseks kuupäevale ${newDate}.`
    });
  };

  const handleUndo = () => {
    if (!undoAction) return;
    if (undoAction.kind === 'remove_tasks') {
      onRemoveTasksByIds(undoAction.taskIds);
    } else if (undoAction.kind === 'restore_date') {
      onRescheduleTask(undoAction.taskId, undoAction.previousDate);
    } else if (undoAction.kind === 'restore_snapshots') {
      if (onRestoreTasksSnapshot) {
        onRestoreTasksSnapshot(undoAction.snapshots);
      } else {
        const taskById = new Map(tasks.map((t) => [t.id, t]));
        undoAction.snapshots.forEach((snap) => {
          const current = taskById.get(snap.id);
          if (!current) return;
          if (current.dueDate !== snap.dueDate) {
            onRescheduleTask(snap.id, snap.dueDate);
          }
          if (current.completed !== snap.completed) {
            onToggleTask(snap.id);
          }
        });
      }
    }
    setUndoAction(null);
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    const due = quickDueDate || activeWeek?.startDate || todayIso;
    const createdId = onAddTask(trimmed, due, quickCategory, { source: 'manual' });
    setQuickTitle('');
    setUndoAction({
      kind: 'remove_tasks',
      taskIds: [createdId],
      message: isEn ? `Added task "${trimmed}" for ${due}.` : `Lisatud töö "${trimmed}" (${due}).`
    });
  };

  const totalSeasonFrostAlerts = useMemo(
    () => schedule.weeks.reduce((sum, w) => sum + w.frostAlertCount, 0),
    [schedule.weeks]
  );

  if (!activeWeek) return null;

  const weekLabelPrefix = isEn ? 'W' : 'N';
  const activeRangeText = formatShortWeekRange(activeWeek.startDate, activeWeek.endDate, language);

  return (
    <section
      aria-label={isEn ? 'Weekly task scheduler' : 'Nädala tööde planeerija'}
      className="space-y-4 min-w-0"
      data-testid="weekly_task_scheduler"
    >
      {/* Top Controls & Scope Bar */}
      <div className="bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-[var(--kulv-text,#2A2E24)] tracking-tight">
              {isEn ? 'Weekly Planting & Task Scheduler' : 'Nädala külvi- ja tööde planeerija'}
            </h2>
            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5 font-mono tabular-nums">
              {isEn
                ? `Season ${schedule.year} · ${schedule.plantedCropCount} bed crop${schedule.plantedCropCount === 1 ? '' : 's'} · ${schedule.allMilestones.length} seasonal sowing steps`
                : `Hooaeg ${schedule.year} · ${formatEtCount(schedule.plantedCropCount, 'peenrataim', 'peenrataime')} · ${formatEtCount(schedule.allMilestones.length, 'hooaja külvisamm', 'hooaja külvisammu')}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Segmented Toggle */}
            <div
              role="group"
              aria-label={isEn ? 'Sowing steps source scope' : 'Külvisammude ulatus'}
              className="inline-flex items-center p-1 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] border border-[var(--kulv-border,#C9BFA9)]"
            >
              <button
                type="button"
                data-testid="weekly_scope_beds_btn"
                aria-pressed={scope === 'beds'}
                onClick={() => setScope('beds')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  scope === 'beds'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] shadow-sm'
                    : 'text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)]'
                }`}
              >
                {isEn ? `My Planted Beds (${schedule.plantedCropCount})` : `Minu peenrad (${schedule.plantedCropCount})`}
              </button>
              <button
                type="button"
                data-testid="weekly_scope_catalog_btn"
                aria-pressed={scope === 'catalog'}
                onClick={() => setScope('catalog')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  scope === 'catalog'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] shadow-sm'
                    : 'text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)]'
                }`}
              >
                {isEn ? 'Full Catalog' : 'Kogu kataloog'}
              </button>
            </div>

            <button
              type="button"
              data-testid="weekly_jump_today_btn"
              onClick={() => handleSelectWeek(schedule.currentWeekKey)}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                !activeWeek.isCurrentWeek
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <CalendarDays className="w-4 h-4 text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]" aria-hidden="true" />
              {!activeWeek.isCurrentWeek
                ? isEn
                  ? 'Back to This Week'
                  : 'Tagasi praegusesse nädalasse'
                : isEn
                  ? 'This Week'
                  : 'See nädal'}
            </button>

            <button
              type="button"
              data-testid="weekly_sync_all_btn"
              disabled={activeWeek.unsyncedCount === 0}
              onClick={handleSyncWeekMilestones}
              className="min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold whitespace-nowrap cursor-pointer transition-opacity inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              {isEn
                ? `Sync Week (${activeWeek.unsyncedCount})`
                : `Lisa nädala tööd (${activeWeek.unsyncedCount})`}
            </button>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div
          role="group"
          aria-label={isEn ? 'Filter by task category' : 'Filtreeri kategooria järgi'}
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          {(
            [
              { id: 'all', et: 'Kõik', en: 'All' },
              { id: 'sow', et: 'Külv', en: 'Sow' },
              { id: 'plant', et: 'Istutus', en: 'Plant' },
              { id: 'care', et: 'Hooldus', en: 'Care' },
              { id: 'harvest', et: 'Saak', en: 'Harvest' }
            ] as const
          ).map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`weekly_filter_${cat.id}`}
                aria-pressed={active}
                onClick={() => setCategoryFilter(cat.id)}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--kulv-text,#2A2E24)] text-[var(--kulv-bg,#F7F1E8)] border-transparent'
                    : 'bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] border-[var(--kulv-border,#C9BFA9)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)]'
                }`}
              >
                {isEn ? cat.en : cat.et}
              </button>
            );
          })}
        </div>

        {/* Horizontal ISO-Week Scroller */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            aria-label={isEn ? 'Previous week' : 'Eelmine nädal'}
            onClick={() => handleStepWeek(-1)}
            disabled={activeWeekIndex <= 0}
            className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] disabled:opacity-40 flex items-center justify-center text-[var(--kulv-text,#2A2E24)] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div
            ref={scrollerRef}
            role="group"
            aria-label={isEn ? 'Season weeks' : 'Hooaja nädalad'}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                handleStepWeek(-1);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                handleStepWeek(1);
              }
            }}
            className="flex-1 min-w-0 flex items-stretch gap-2 overflow-x-auto py-1 scroll-smooth"
          >
            {schedule.weeks.map((w) => {
              const isSelected = w.weekKey === activeWeek.weekKey;
              const rangeLabel = formatShortWeekRange(w.startDate, w.endDate, language);
              return (
                <button
                  key={w.weekKey}
                  type="button"
                  aria-pressed={isSelected}
                  data-week-key={w.weekKey}
                  data-testid={`week_btn_${w.weekKey}`}
                  onClick={() => handleSelectWeek(w.weekKey)}
                  className={`min-h-[60px] min-w-[116px] shrink-0 px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-[var(--kulv-primary,#4F6B45)]'
                      : 'bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] border-[var(--kulv-border,#C9BFA9)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-extrabold font-mono tabular-nums whitespace-nowrap">
                      {weekLabelPrefix}
                      {w.weekNumber}
                      {w.isCurrentWeek ? (isEn ? ' · Now' : ' · Praegu') : ''}
                    </span>
                    {w.frostAlertCount > 0 && (
                      <Snowflake
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected
                            ? 'text-[var(--kulv-button-text,#FFFFFF)]'
                            : 'text-[var(--kulv-info-text,#0F556D)] dark:text-sky-300'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div
                    className={`text-[11px] truncate ${
                      isSelected
                        ? 'text-[var(--kulv-button-text,#FFFFFF)] opacity-90'
                        : 'text-[var(--kulv-text-muted,#5F675A)]'
                    }`}
                  >
                    {rangeLabel}
                  </div>
                  <div
                    className={`text-[11px] font-mono tabular-nums ${
                      isSelected
                        ? 'text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                        : 'text-[var(--kulv-text-muted,#5F675A)]'
                    }`}
                  >
                    {w.totalCount > 0
                      ? isEn
                        ? `${w.totalCount} item${w.totalCount === 1 ? '' : 's'}`
                        : formatEtCount(w.totalCount, 'tegevus', 'tegevust')
                      : '—'}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label={isEn ? 'Next week' : 'Järgmine nädal'}
            onClick={() => handleStepWeek(1)}
            disabled={activeWeekIndex < 0 || activeWeekIndex >= schedule.weeks.length - 1}
            className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] disabled:opacity-40 flex items-center justify-center text-[var(--kulv-text,#2A2E24)] transition-colors"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Non-blocking Status / Undo Banner */}
      {undoAction && (
        <div
          role="status"
          aria-live="polite"
          data-testid="weekly_scheduler_notice"
          className="bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-primary,#4F6B45)] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-xs sm:text-sm font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span>{undoAction.message}</span>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="weekly_scheduler_undo_btn"
              onClick={handleUndo}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:bg-[var(--kulv-border,#C9BFA9)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              {isEn ? 'Undo' : 'Võta tagasi'}
            </button>
            <button
              type="button"
              aria-label={isEn ? 'Dismiss notification' : 'Sulge teade'}
              onClick={() => setUndoAction(null)}
              className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer"
            >
              {isEn ? 'Dismiss' : 'Sulge'}
            </button>
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Selected Week Action Queue */}
        <div className="lg:col-span-7 bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] rounded-2xl p-4 sm:p-5 space-y-5 min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--kulv-border,#C9BFA9)] pb-3">
            <div>
              <h3 className="text-base font-extrabold text-[var(--kulv-text,#2A2E24)] font-mono tabular-nums">
                {weekLabelPrefix}
                {activeWeek.weekNumber} · {activeRangeText}
              </h3>
              <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5 font-mono tabular-nums">
                {isEn
                  ? `${activeWeek.pendingTaskCount} open task${activeWeek.pendingTaskCount === 1 ? '' : 's'} · ${activeWeek.completedCount} done · ${activeWeek.unsyncedCount} sowing step${activeWeek.unsyncedCount === 1 ? '' : 's'} ready`
                  : `${formatEtCount(activeWeek.pendingTaskCount, 'avatud töö', 'avatud tööd')} · ${activeWeek.completedCount} tehtud · ${formatEtCount(activeWeek.unsyncedCount, 'külvisamm', 'külvisammu')} ootel`}
              </p>
            </div>
            {activeWeek.frostAlertCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-warning-text,#7A4B00)] dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                {isEn
                  ? `${activeWeek.frostAlertCount} frost caution${activeWeek.frostAlertCount === 1 ? '' : 's'}`
                  : formatEtCount(activeWeek.frostAlertCount, 'öökülma hoiatus', 'öökülma hoiatust')}
              </span>
            )}
          </div>

          {/* Persisted Tasks for this week */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Scheduled Garden Tasks' : 'Planeeritud aiatööd'}
              </h4>
              {filteredPendingTasks.length > 0 && (
                <button
                  type="button"
                  data-testid="weekly_bulk_toggle_btn"
                  aria-pressed={isBulkMode}
                  onClick={handleToggleBulkMode}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    isBulkMode
                      ? 'bg-[var(--kulv-primary,#4F6B45)] border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'bg-[var(--kulv-surface-muted,#EFE6D4)] border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Select' : 'Vali'}</span>
                </button>
              )}
            </div>

            {isBulkMode && filteredPendingTasks.length > 0 && (
              <TaskBulkActionBar
                selectedCount={selectedTaskIds.size}
                totalPendingCount={filteredPendingTasks.length}
                allPendingSelected={allPendingSelected}
                language={language}
                testIdPrefix="weekly"
                onToggleSelectAll={handleToggleSelectAllPending}
                onBulkComplete={handleBulkComplete}
                onBulkDefer={handleBulkDefer}
                onCancel={handleCancelBulkMode}
              />
            )}

            {filteredTasks.length > 0 ? (
              <ul className="divide-y divide-[var(--kulv-border,#C9BFA9)] border border-[var(--kulv-border,#C9BFA9)] rounded-xl overflow-hidden">
                {filteredTasks.map((item) => {
                  const { task } = item;
                  const catLabel = CATEGORY_LABELS[task.category]?.[language] ?? task.category;
                  const frostReason = isEn ? item.frostReasonEn : item.frostReasonEt;
                  const isSelectableInBulk = isBulkMode && !task.completed;
                  const isSelected = selectedTaskIds.has(task.id);

                  return (
                    <li
                      key={task.id}
                      data-testid={`weekly_task_row_${task.id}`}
                      className={`p-3 flex flex-col gap-2 transition-colors ${
                        isSelectableInBulk && isSelected
                          ? 'bg-[var(--kulv-primary-soft,#E2ECE3)]/45'
                          : isBulkMode && task.completed
                            ? 'bg-[var(--kulv-surface-muted,#EFE6D4)]/55'
                            : 'bg-[var(--kulv-surface,#FFFDF8)]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {isBulkMode ? (
                          isSelectableInBulk ? (
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={isSelected}
                              data-testid={`weekly_bulk_select_${task.id}`}
                              aria-label={
                                isSelected
                                  ? isEn
                                    ? `Deselect "${task.title}"`
                                    : `Tühista "${task.title}" valik`
                                  : isEn
                                    ? `Select "${task.title}"`
                                    : `Vali "${task.title}"`
                              }
                              onClick={() => handleToggleSelectTask(task.id)}
                              className={`min-h-[44px] min-w-[44px] shrink-0 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[var(--kulv-primary,#4F6B45)] border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                                  : 'bg-[var(--kulv-surface-muted,#EFE6D4)] border-[var(--kulv-border,#C9BFA9)] text-transparent hover:border-[var(--kulv-primary,#4F6B45)]'
                              }`}
                            >
                              <Check className="w-4 h-4" aria-hidden="true" />
                            </button>
                          ) : (
                            <div
                              aria-hidden="true"
                              className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] flex items-center justify-center"
                            >
                              <Check className="w-4 h-4" />
                            </div>
                          )
                        ) : (
                          <button
                            type="button"
                            data-testid={`weekly_task_toggle_${task.id}`}
                            aria-label={
                              task.completed
                                ? isEn
                                  ? `Mark "${task.title}" incomplete`
                                  : `Märgi "${task.title}" tegemata`
                                : isEn
                                  ? `Complete "${task.title}"`
                                  : `Märgi "${task.title}" tehtuks`
                            }
                            aria-pressed={task.completed}
                            onClick={() => onToggleTask(task.id)}
                            className={`min-h-[44px] min-w-[44px] shrink-0 rounded-xl border flex items-center justify-center transition-colors ${
                              task.completed
                                ? 'bg-[var(--kulv-primary,#4F6B45)] border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                                : 'bg-[var(--kulv-surface-muted,#EFE6D4)] border-[var(--kulv-border,#C9BFA9)] text-transparent hover:border-[var(--kulv-primary,#4F6B45)]'
                            }`}
                          >
                            <Check className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}

                        <div className="flex-1 min-w-0 pt-1">
                          <p
                            className={`text-sm font-bold leading-snug break-words ${
                              task.completed
                                ? 'line-through text-[var(--kulv-text-muted,#5F675A)]'
                                : 'text-[var(--kulv-text,#2A2E24)]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5 font-mono tabular-nums">
                            {task.dueDate} · {catLabel}
                            {task.bedName ? ` · ${task.bedName}` : ''}
                          </p>
                        </div>

                        {!isBulkMode && (
                          <button
                            type="button"
                            data-testid={`weekly_task_delete_${task.id}`}
                            aria-label={isEn ? `Delete "${task.title}"` : `Kustuta "${task.title}"`}
                            onClick={() => onDeleteTask(task.id)}
                            className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {!isBulkMode && item.frostRisk !== 'none' && frostReason && item.suggestedDelayDate && (
                        <div className="pl-12 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold ${
                              item.frostRisk === 'danger'
                                ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
                                : 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-amber-300'
                            }`}
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            {frostReason}
                          </span>
                          <button
                            type="button"
                            data-testid={`task_delay_btn_${task.id}`}
                            onClick={() => handleDelayTask(task, item.suggestedDelayDate!)}
                            className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-accent,#E08A3C)] bg-[var(--kulv-accent-soft,#F3D8C2)] dark:bg-amber-950/50 text-[var(--kulv-warning-text,#7A4B00)] dark:text-amber-200 font-bold whitespace-nowrap hover:opacity-90 cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            {isEn ? 'Delay +7d' : 'Lükka +7p'}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] py-2">
                {isEn
                  ? 'No scheduled tasks in this week for the selected filter.'
                  : 'Valitud filtriga pole selleks nädalaks planeeritud töid.'}
              </p>
            )}
          </div>

          {/* Unsynced Crop Milestones due this week */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Sowing & Planting Steps Ready to Add' : 'Selle nädala külvi- ja istutussammud'}
            </h4>

            {filteredUnsyncedMilestones.length > 0 ? (
              <ul className="divide-y divide-[var(--kulv-border,#C9BFA9)] border border-[var(--kulv-border,#C9BFA9)] rounded-xl overflow-hidden">
                {filteredUnsyncedMilestones.map((m) => {
                  const title = isEn ? m.titleEn : m.titleEt;
                  const subtitle = isEn ? m.subtitleEn : m.subtitleEt;
                  const frostReason = isEn ? m.frostReasonEn : m.frostReasonEt;
                  const coverText = getCoverLabel(m.coverType, language);

                  return (
                    <li
                      key={m.milestoneKey}
                      data-testid={`weekly_milestone_row_${m.milestoneKey}`}
                      className="p-3 bg-[var(--kulv-surface,#FFFDF8)] space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="pt-0.5 shrink-0 inline-flex items-center justify-center" aria-hidden="true">
                            <BotanicalPlantIcon
                              plantId={m.plantId}
                              plantName={m.titleEt}
                              plantIcon={m.plantIcon}
                              size={24}
                              ariaHidden
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] leading-snug break-words">
                              {title}
                            </p>
                            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5 font-mono tabular-nums">
                              {m.date} · {subtitle}
                              {m.bedName ? '' : ` · ${coverText}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {m.frostRisk !== 'none' && m.suggestedDelayDate && (
                            <button
                              type="button"
                              data-testid={`milestone_delay_add_btn_${m.milestoneKey}`}
                              onClick={() => handleAddMilestone(m, m.suggestedDelayDate!)}
                              className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-accent,#E08A3C)] bg-[var(--kulv-accent-soft,#F3D8C2)] dark:bg-amber-950/50 text-[var(--kulv-warning-text,#7A4B00)] dark:text-amber-200 text-xs font-bold whitespace-nowrap hover:opacity-90 cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              {isEn ? 'Schedule +7d' : 'Planeeri +7p'}
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid={`milestone_add_btn_${m.milestoneKey}`}
                            onClick={() => handleAddMilestone(m)}
                            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] hover:bg-[var(--kulv-primary,#4F6B45)] hover:text-[var(--kulv-button-text,#FFFFFF)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap cursor-pointer transition-colors inline-flex items-center gap-1.5"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            {isEn ? 'Add to Tasks' : 'Lisa töödesse'}
                          </button>
                        </div>
                      </div>

                      {m.frostRisk !== 'none' && frostReason && (
                        <p
                          className={`text-xs font-semibold flex items-center gap-1.5 pl-8 ${
                            m.frostRisk === 'danger'
                              ? 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
                              : 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-amber-300'
                          }`}
                        >
                          <Snowflake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{frostReason}</span>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="border border-dashed border-[var(--kulv-border,#C9BFA9)] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {scope === 'beds' && schedule.plantedCropCount === 0
                    ? isEn
                      ? 'No crops are placed in your garden beds yet. Switch to Full Catalog to preview seasonal sowing steps.'
                      : 'Peenardesse pole veel taimi istutatud. Lülitu kogu kataloogile, et näha hooaja külvisamme.'
                    : isEn
                      ? 'All sowing steps for this week are added, or none fall in this window.'
                      : 'Kõik selle nädala külvisammud on lisatud või selles nädalas neid pole.'}
                </p>
                {nextMilestoneWeekKey !== activeWeek.weekKey && (
                  <button
                    type="button"
                    data-testid="weekly_jump_next_busy_btn"
                    onClick={() => handleSelectWeek(nextMilestoneWeekKey)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)] hover:bg-[var(--kulv-border,#C9BFA9)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap shrink-0"
                  >
                    {isEn ? 'Jump to Next Peak Week' : 'Järgmise aktiivse nädala juurde'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Inline Quick-Add + Upcoming Busy Weeks */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          {/* Quick-Add Form */}
          <form
            onSubmit={handleQuickAddSubmit}
            data-testid="weekly_quick_add_form"
            className="bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] rounded-2xl p-4 sm:p-5 space-y-3"
          >
            <h3 className="text-sm font-extrabold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Quick-Add Task to Week' : 'Lisa kiire aiatöö'}
            </h3>

            <div className="space-y-1">
              <label
                htmlFor="weekly-quick-add-title"
                className="block text-xs font-bold text-[var(--kulv-text-muted,#5F675A)]"
              >
                {isEn ? 'Task title' : 'Töö nimetus'}
              </label>
              <input
                id="weekly-quick-add-title"
                data-testid="weekly_quick_add_title"
                type="text"
                required
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder={isEn ? 'e.g. Water tomato seedlings' : 'nt Kasta tomatiistikuid'}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-sm text-[var(--kulv-text,#2A2E24)] placeholder:text-[var(--kulv-text-muted,#5F675A)] focus:outline-none focus:ring-2 focus:ring-[var(--kulv-focus,#4F6B45)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="weekly-quick-add-category"
                  className="block text-xs font-bold text-[var(--kulv-text-muted,#5F675A)]"
                >
                  {isEn ? 'Category' : 'Kategooria'}
                </label>
                <select
                  id="weekly-quick-add-category"
                  data-testid="weekly_quick_add_category"
                  value={quickCategory}
                  onChange={(e) => setQuickCategory(e.target.value as Task['category'])}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-sm text-[var(--kulv-text,#2A2E24)] focus:outline-none focus:ring-2 focus:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {(['sow', 'plant', 'water', 'feed', 'harvest', 'general'] as const).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat][language]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="weekly-quick-add-date"
                  className="block text-xs font-bold text-[var(--kulv-text-muted,#5F675A)]"
                >
                  {isEn ? 'Due date' : 'Tähtaeg'}
                </label>
                <input
                  id="weekly-quick-add-date"
                  data-testid="weekly_quick_add_date"
                  type="date"
                  value={quickDueDate}
                  onChange={(e) => setQuickDueDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] focus:outline-none focus:ring-2 focus:ring-[var(--kulv-focus,#4F6B45)]"
                />
              </div>
            </div>

            <button
              type="submit"
              data-testid="weekly_quick_add_submit"
              className="w-full min-h-[44px] px-4 rounded-xl bg-[var(--kulv-primary,#4F6B45)] hover:opacity-95 text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-opacity"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {isEn ? 'Add Task' : 'Lisa töö'}
            </button>
          </form>

          {/* Upcoming Busy Weeks & Season Totals */}
          <div className="bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] rounded-2xl p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Upcoming Peak Weeks' : 'Hooaja tihedamad nädalad'}
              </h3>
              <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5 font-mono tabular-nums">
                {isEn
                  ? `${schedule.stageCounts.indoor_sow} indoor · ${schedule.stageCounts.transplant + schedule.stageCounts.direct_sow} plant out · ${schedule.stageCounts.harvest_start} harvest · ${totalSeasonFrostAlerts} frost alert${totalSeasonFrostAlerts === 1 ? '' : 's'}`
                  : `${schedule.stageCounts.indoor_sow} ettekülv · ${schedule.stageCounts.transplant + schedule.stageCounts.direct_sow} istutus · ${schedule.stageCounts.harvest_start} saak · ${totalSeasonFrostAlerts} öökülma`}
              </p>
            </div>

            {upcomingBusyWeeks.length > 0 ? (
              <div className="divide-y divide-[var(--kulv-border,#C9BFA9)] border border-[var(--kulv-border,#C9BFA9)] rounded-xl overflow-hidden">
                {upcomingBusyWeeks.map((w) => {
                  const isCurrentSelected = w.weekKey === activeWeek.weekKey;
                  return (
                    <button
                      key={w.weekKey}
                      type="button"
                      data-testid={`upcoming_week_jump_${w.weekKey}`}
                      onClick={() => handleSelectWeek(w.weekKey)}
                      className={`w-full min-h-[48px] px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                        isCurrentSelected
                          ? 'bg-[var(--kulv-surface-muted,#EFE6D4)] font-bold'
                          : 'bg-[var(--kulv-surface,#FFFDF8)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[var(--kulv-text,#2A2E24)] font-mono tabular-nums">
                          {weekLabelPrefix}
                          {w.weekNumber} · {formatShortWeekRange(w.startDate, w.endDate, language)}
                        </p>
                        <p className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                          {isEn
                            ? `${w.pendingTaskCount} task${w.pendingTaskCount === 1 ? '' : 's'} · ${w.unsyncedCount} sowing step${w.unsyncedCount === 1 ? '' : 's'}`
                            : `${formatEtCount(w.pendingTaskCount, 'töö', 'tööd')} · ${formatEtCount(w.unsyncedCount, 'külvisamm', 'külvisammu')}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {w.frostAlertCount > 0 && (
                          <Snowflake
                            className="w-3.5 h-3.5 text-[var(--kulv-info-text,#0F556D)]"
                            aria-hidden="true"
                          />
                        )}
                        <ChevronRight className="w-4 h-4 text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true" />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'No upcoming sowing steps scheduled yet.'
                  : 'Tulevasi külvisamme pole veel planeeritud.'}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

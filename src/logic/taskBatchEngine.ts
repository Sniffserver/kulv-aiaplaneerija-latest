import { Task } from '../types';
import { addCalendarDays } from './dateTime';

export const BULK_DEFER_PRESETS = [1, 3, 7] as const;
export type BulkDeferPresetDays = (typeof BULK_DEFER_PRESETS)[number];

export interface TaskBatchSnapshot {
  id: string;
  completed: boolean;
  dueDate: string;
}

export interface TaskBatchMutationResult {
  nextTasks: Task[];
  snapshots: TaskBatchSnapshot[];
}

/**
 * Atomically marks matching pending tasks as completed and returns pre-mutation snapshots for 1-tap Undo.
 */
export function applyBatchComplete(tasks: Task[], taskIds: string[]): TaskBatchMutationResult {
  if (taskIds.length === 0) {
    return { nextTasks: tasks, snapshots: [] };
  }

  const idSet = new Set(taskIds);
  const snapshots: TaskBatchSnapshot[] = [];

  const nextTasks = tasks.map((task) => {
    if (!idSet.has(task.id) || task.completed) {
      return task;
    }
    snapshots.push({
      id: task.id,
      completed: task.completed,
      dueDate: task.dueDate
    });
    return {
      ...task,
      completed: true
    };
  });

  return {
    nextTasks: snapshots.length > 0 ? nextTasks : tasks,
    snapshots
  };
}

/**
 * Atomically defers matching pending tasks forward by N UTC calendar days and returns snapshots for 1-tap Undo.
 */
export function applyBatchDefer(
  tasks: Task[],
  taskIds: string[],
  days: number,
  fallbackBaseDate: string = '2026-05-20'
): TaskBatchMutationResult {
  const safeDays = Math.trunc(days);
  if (taskIds.length === 0 || !Number.isFinite(safeDays) || safeDays === 0) {
    return { nextTasks: tasks, snapshots: [] };
  }

  const idSet = new Set(taskIds);
  const snapshots: TaskBatchSnapshot[] = [];

  const nextTasks = tasks.map((task) => {
    if (!idSet.has(task.id) || task.completed) {
      return task;
    }
    const baseDate = task.dueDate || fallbackBaseDate;
    const nextDueDate = addCalendarDays(baseDate, safeDays);
    snapshots.push({
      id: task.id,
      completed: task.completed,
      dueDate: task.dueDate
    });
    return {
      ...task,
      dueDate: nextDueDate
    };
  });

  return {
    nextTasks: snapshots.length > 0 ? nextTasks : tasks,
    snapshots
  };
}

/**
 * Atomically restores exact prior completed status and dueDate values for Undo rollback.
 */
export function applyTasksSnapshotRestore(tasks: Task[], snapshots: TaskBatchSnapshot[]): Task[] {
  if (snapshots.length === 0) return tasks;

  const snapById = new Map<string, TaskBatchSnapshot>();
  for (const snap of snapshots) {
    snapById.set(snap.id, snap);
  }

  let changed = false;
  const nextTasks = tasks.map((task) => {
    const snap = snapById.get(task.id);
    if (!snap) return task;
    if (task.completed === snap.completed && task.dueDate === snap.dueDate) {
      return task;
    }
    changed = true;
    return {
      ...task,
      completed: snap.completed,
      dueDate: snap.dueDate
    };
  });

  return changed ? nextTasks : tasks;
}

/**
 * Removes task IDs that are no longer present in the currently selectable pending task list.
 */
export function pruneSelectedTaskIds(selectedIds: Set<string>, pendingTaskIds: Iterable<string>): Set<string> {
  if (selectedIds.size === 0) return selectedIds;
  const validIds = new Set(pendingTaskIds);
  let removedAny = false;
  for (const id of selectedIds) {
    if (!validIds.has(id)) {
      removedAny = true;
      break;
    }
  }
  if (!removedAny) return selectedIds;

  const next = new Set<string>();
  for (const id of selectedIds) {
    if (validIds.has(id)) {
      next.add(id);
    }
  }
  return next;
}

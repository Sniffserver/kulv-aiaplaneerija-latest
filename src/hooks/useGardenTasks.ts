import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { ScheduleSource, Task } from '../types';
import { getTodayInTimeZone } from '../logic/dateTime';
import {
  applyBatchComplete,
  applyBatchDefer,
  applyTasksSnapshotRestore,
  type TaskBatchSnapshot
} from '../logic/taskBatchEngine';

export interface AddTaskMeta {
  plantId?: string | null;
  bedId?: string | null;
  bedName?: string | null;
  milestoneKey?: string | null;
  source?: 'manual' | 'milestone';
  scheduleSource?: ScheduleSource;
}

export interface AddTaskBatchItem {
  title: string;
  dueDate: string;
  category: Task['category'];
  plantId?: string | null;
  bedId?: string | null;
  bedName?: string | null;
  milestoneKey?: string | null;
  source?: 'manual' | 'milestone';
}

export interface UseGardenTasksParams {
  tasksRef: MutableRefObject<Task[]>;
  setTasks: Dispatch<SetStateAction<Task[]>>;
  timezone?: string;
  createId: (prefix: string) => string;
}

export function useGardenTasks({
  tasksRef,
  setTasks,
  timezone,
  createId
}: UseGardenTasksParams) {
  const addTask = useCallback(
    (
      title: string,
      dueDate: string,
      category: Task['category'],
      meta?: AddTaskMeta
    ): string => {
      const currentTasks = tasksRef.current;
      const existingByKey = meta?.milestoneKey
        ? currentTasks.find((t) => t.milestoneKey === meta.milestoneKey)
        : undefined;
      if (existingByKey) {
        return existingByKey.id;
      }

      const id = createId('task');
      const resolvedSource = meta?.source ?? 'manual';
      const newTask: Task = {
        id,
        title,
        completed: false,
        dueDate,
        category,
        plantId: meta?.plantId ?? null,
        bedId: meta?.bedId ?? null,
        bedName: meta?.bedName ?? null,
        milestoneKey: meta?.milestoneKey ?? null,
        source: resolvedSource,
        scheduleSource:
          meta?.scheduleSource ??
          (resolvedSource === 'milestone' ? 'relative_to_event' : 'user_fixed'),
        createdAt: getTodayInTimeZone(timezone)
      };

      const next = [newTask, ...currentTasks];
      tasksRef.current = next;
      setTasks(next);
      return id;
    },
    [tasksRef, setTasks, timezone, createId]
  );

  const addTasksBatch = useCallback(
    (items: AddTaskBatchItem[]): string[] => {
      if (items.length === 0) return [];
      const currentTasks = tasksRef.current;
      const createdAt = getTodayInTimeZone(timezone);
      const existingKeys = new Set(
        currentTasks.map((t) => t.milestoneKey).filter(Boolean) as string[]
      );
      const newTasks: Task[] = [];

      for (const item of items) {
        if (item.milestoneKey && existingKeys.has(item.milestoneKey)) continue;
        if (item.milestoneKey) existingKeys.add(item.milestoneKey);
        const resolvedSource = item.source ?? 'milestone';
        newTasks.push({
          id: createId('task'),
          title: item.title,
          completed: false,
          dueDate: item.dueDate,
          category: item.category,
          plantId: item.plantId ?? null,
          bedId: item.bedId ?? null,
          bedName: item.bedName ?? null,
          milestoneKey: item.milestoneKey ?? null,
          source: resolvedSource,
          scheduleSource:
            resolvedSource === 'milestone' ? 'relative_to_event' : 'user_fixed',
          createdAt
        });
      }

      if (newTasks.length > 0) {
        const next = [...newTasks, ...currentTasks];
        tasksRef.current = next;
        setTasks(next);
      }
      return newTasks.map((t) => t.id);
    },
    [tasksRef, setTasks, timezone, createId]
  );

  const rescheduleTask = useCallback(
    (taskId: string, newDueDate: string) => {
      // User explicitly chose a date -> lock as user_fixed so automation never overrides it
      setTasks((prev) => {
        const next = prev.map((t) =>
          t.id === taskId
            ? { ...t, dueDate: newDueDate, scheduleSource: 'user_fixed' as const, userEdited: true }
            : t
        );
        tasksRef.current = next;
        return next;
      });
    },
    [setTasks, tasksRef]
  );

  const updateTaskReminder = useCallback(
    (taskId: string, enabled: boolean, time: string | null) => {
      setTasks((prev) => {
        const next = prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                reminderEnabled: enabled,
                reminderTime: enabled ? time : null
              }
            : t
        );
        tasksRef.current = next;
        return next;
      });
    },
    [setTasks, tasksRef]
  );

  const removeTasksByIds = useCallback(
    (taskIds: string[]) => {
      if (taskIds.length === 0) return;
      const idSet = new Set(taskIds);
      setTasks((prev) => {
        const next = prev.filter((t) => !idSet.has(t.id));
        tasksRef.current = next;
        return next;
      });
    },
    [setTasks, tasksRef]
  );

  const completeTasksBatch = useCallback(
    (taskIds: string[]): TaskBatchSnapshot[] => {
      const { nextTasks, snapshots } = applyBatchComplete(tasksRef.current, taskIds);
      if (snapshots.length > 0) {
        tasksRef.current = nextTasks;
        setTasks(nextTasks);
      }
      return snapshots;
    },
    [tasksRef, setTasks]
  );

  const deferTasksBatch = useCallback(
    (taskIds: string[], days: number): TaskBatchSnapshot[] => {
      const fallbackDate = getTodayInTimeZone(timezone);
      const { nextTasks, snapshots } = applyBatchDefer(
        tasksRef.current,
        taskIds,
        days,
        fallbackDate
      );
      if (snapshots.length > 0) {
        tasksRef.current = nextTasks;
        setTasks(nextTasks);
      }
      return snapshots;
    },
    [tasksRef, setTasks, timezone]
  );

  const restoreTasksSnapshot = useCallback(
    (snapshots: TaskBatchSnapshot[]) => {
      if (snapshots.length === 0) return;
      setTasks((prev) => {
        const next = applyTasksSnapshotRestore(prev, snapshots);
        tasksRef.current = next;
        return next;
      });
    },
    [setTasks, tasksRef]
  );

  const toggleTask = useCallback(
    (taskId: string) => {
      setTasks((prev) => {
        const next = prev.map((t) =>
          t.id === taskId ? { ...t, completed: !t.completed } : t
        );
        tasksRef.current = next;
        return next;
      });
    },
    [setTasks, tasksRef]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      setTasks((prev) => {
        const next = prev.filter((t) => t.id !== taskId);
        tasksRef.current = next;
        return next;
      });
    },
    [setTasks, tasksRef]
  );

  return {
    addTask,
    addTasksBatch,
    rescheduleTask,
    updateTaskReminder,
    removeTasksByIds,
    completeTasksBatch,
    deferTasksBatch,
    restoreTasksSnapshot,
    toggleTask,
    deleteTask
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DailyForecastItem, GardenBed, Task } from '../types';
import type { TaskBatchSnapshot } from '../logic/taskBatchEngine';
import {
  loadDismissedWeatherShiftKeys,
  loadWeatherAutoShiftBanner,
  makeWeatherShiftDismissKey,
  planWeatherTaskAutoShifts,
  saveDismissedWeatherShiftKeys,
  saveWeatherAutoShiftBanner,
  type WeatherAutoShiftBannerState
} from '../logic/weatherTaskAutoShiftEngine';

export interface UseWeatherTaskAutoShiftParams {
  tasks: Task[];
  beds: GardenBed[];
  dailyForecast: DailyForecastItem[];
  localNightOffsetC?: number;
  completeTasksBatch?: (taskIds: string[]) => TaskBatchSnapshot[];
  rescheduleTask?: (taskId: string, newDueDate: string) => void;
  restoreTasksSnapshot?: (snapshots: TaskBatchSnapshot[]) => void;
  enabled?: boolean;
}

export function useWeatherTaskAutoShift({
  tasks,
  beds,
  dailyForecast,
  localNightOffsetC = 0,
  completeTasksBatch,
  rescheduleTask,
  restoreTasksSnapshot,
  enabled = true
}: UseWeatherTaskAutoShiftParams) {
  const [banner, setBanner] = useState<WeatherAutoShiftBannerState | null>(() =>
    loadWeatherAutoShiftBanner()
  );
  const processedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!enabled) return;
    if (!dailyForecast || dailyForecast.length === 0 || tasks.length === 0) return;

    const dismissedKeys = loadDismissedWeatherShiftKeys();
    const skipKeys = new Set<string>(dismissedKeys);
    for (const k of processedKeysRef.current) {
      skipKeys.add(k);
    }

    const plan = planWeatherTaskAutoShifts({
      tasks,
      beds,
      dailyForecast,
      localNightOffsetC,
      dismissedKeys: skipKeys
    });

    if (plan.actions.length === 0) return;

    // Mark keys immediately before state dispatch to stay idempotent under StrictMode double effects
    for (const action of plan.actions) {
      processedKeysRef.current.add(makeWeatherShiftDismissKey(action.taskId, action.fromDate));
    }

    let appliedRain = 0;
    let appliedFrost = 0;

    if (plan.rainSkippedIds.length > 0 && completeTasksBatch) {
      completeTasksBatch(plan.rainSkippedIds);
      appliedRain = plan.rainSkippedIds.length;
    }

    if (plan.frostShifts.length > 0 && rescheduleTask) {
      for (const shift of plan.frostShifts) {
        rescheduleTask(shift.taskId, shift.newDueDate);
      }
      appliedFrost = plan.frostShifts.length;
    }

    if (appliedRain === 0 && appliedFrost === 0) return;

    const appliedActions = plan.actions.filter((a) =>
      a.reason === 'skip_rain' ? Boolean(completeTasksBatch) : Boolean(rescheduleTask)
    );
    const appliedIds = new Set(appliedActions.map((a) => a.taskId));
    const appliedSnapshots = plan.snapshots.filter((s) => appliedIds.has(s.id));

    const prev = loadWeatherAutoShiftBanner();
    const mergedSnapshotsById = new Map<string, TaskBatchSnapshot>();
    if (prev) {
      for (const snap of prev.snapshots) mergedSnapshotsById.set(snap.id, snap);
    }
    for (const snap of appliedSnapshots) {
      if (!mergedSnapshotsById.has(snap.id)) {
        mergedSnapshotsById.set(snap.id, snap);
      }
    }

    const mergedActionsByKey = new Map<string, WeatherAutoShiftBannerState['actions'][number]>();
    for (const action of [...(prev?.actions ?? []), ...appliedActions]) {
      mergedActionsByKey.set(`${action.taskId}:${action.fromDate}:${action.reason}`, action);
    }
    const mergedActions = Array.from(mergedActionsByKey.values());
    const nextBanner: WeatherAutoShiftBannerState = {
      id: `weather_shift_${Date.now()}`,
      actions: mergedActions,
      rainSkippedCount: mergedActions.filter((a) => a.reason === 'skip_rain').length,
      frostShiftedCount: mergedActions.filter((a) => a.reason === 'shift_frost').length,
      snapshots: Array.from(mergedSnapshotsById.values()),
      createdAt: new Date().toISOString()
    };

    saveWeatherAutoShiftBanner(nextBanner);
    setBanner(nextBanner);
  }, [
    enabled,
    tasks,
    beds,
    dailyForecast,
    localNightOffsetC,
    completeTasksBatch,
    rescheduleTask
  ]);

  const undoAll = useCallback(() => {
    if (!banner) return;

    const dismissed = loadDismissedWeatherShiftKeys();
    for (const action of banner.actions) {
      dismissed.add(makeWeatherShiftDismissKey(action.taskId, action.fromDate));
    }
    saveDismissedWeatherShiftKeys(dismissed);

    if (restoreTasksSnapshot && banner.snapshots.length > 0) {
      restoreTasksSnapshot(banner.snapshots);
    }

    saveWeatherAutoShiftBanner(null);
    setBanner(null);
  }, [banner, restoreTasksSnapshot]);

  const dismissBanner = useCallback(() => {
    saveWeatherAutoShiftBanner(null);
    setBanner(null);
  }, []);

  return {
    weatherShiftBanner: banner,
    undoWeatherShift: undoAll,
    dismissWeatherShiftBanner: dismissBanner
  };
}

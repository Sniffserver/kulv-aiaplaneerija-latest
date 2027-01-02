import { useEffect, useMemo, useRef, useState } from 'react';
import {
  computeGrowthStageTransitions,
  computePlantGrowthStage,
  summarizeGrowthStages,
  type GrowthStageId,
  type GrowthTransitionKind,
  type PlantGrowthStageInfo
} from '../logic/plantGrowthStage';

export interface ActiveGrowthTransition {
  kind: GrowthTransitionKind;
  seq: number;
}

export interface CompactGrowthEntry {
  plantId: string;
  stage: GrowthStageId;
}

export interface GrowthPlantingItem {
  id: string;
  plantId: string;
  dateAdded?: string | null;
}

export interface PlantGrowthSnapshot {
  infoById: Map<string, PlantGrowthStageInfo>;
  compactById: Map<string, CompactGrowthEntry>;
  counts: Record<GrowthStageId, number>;
}

/**
 * Computes memoized botanical growth stage metadata, compact transition keys,
 * and per-stage counts for a list of plantings in either Grid or Free mode.
 */
export function usePlantGrowthSnapshot(
  plantings: readonly GrowthPlantingItem[],
  plantsById: ReadonlyMap<string, { daysToMaturity?: number }>,
  dayOffset: number,
  language: 'et' | 'en'
): PlantGrowthSnapshot {
  return useMemo(() => {
    const nowMs = Date.now();
    const infoById = new Map<string, PlantGrowthStageInfo>();
    const compactById = new Map<string, CompactGrowthEntry>();

    for (const planting of plantings) {
      const plantMeta = plantsById.get(planting.plantId);
      const info = computePlantGrowthStage({
        dateAdded: planting.dateAdded,
        daysToMaturity: plantMeta?.daysToMaturity,
        nowMs,
        dayOffset,
        language
      });
      infoById.set(planting.id, info);
      compactById.set(planting.id, { plantId: planting.plantId, stage: info.stage });
    }

    return {
      infoById,
      compactById,
      counts: summarizeGrowthStages(infoById.values())
    };
  }, [plantings, plantsById, dayOffset, language]);
}

/**
 * Duration (ms) a single-shot sprout / bloom burst remains mounted.
 * Slightly exceeds the longest CSS petal drift (640ms + 70ms delay = 710ms).
 */
export const GROWTH_TRANSITION_SETTLE_MS = 900;

export function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  if (document.documentElement.getAttribute('data-reduced-motion') === 'true') {
    return true;
  }
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Tracks single-shot sprout / bloom / harvest transitions per planting ID.
 * Uses per-ID timer handles so overlapping transitions never cancel an earlier
 * planting's cleanup timeout and leave stale burst elements mounted.
 */
export function useGrowthStageTransitions(
  compactById: ReadonlyMap<string, CompactGrowthEntry>,
  enabled: boolean,
  resetKey?: string
): Map<string, ActiveGrowthTransition> {
  const [activeTransitions, setActiveTransitions] = useState<Map<string, ActiveGrowthTransition>>(
    () => new Map()
  );

  const seqRef = useRef(0);
  const prevSnapshotRef = useRef<ReadonlyMap<string, CompactGrowthEntry> | null>(null);
  const prevResetKeyRef = useRef<string | undefined>(resetKey);
  const timersRef = useRef<Map<string, number>>(new Map());

  const clearAllTimers = () => {
    timersRef.current.forEach((timerId) => {
      window.clearTimeout(timerId);
    });
    timersRef.current.clear();
  };

  // Clear all pending timers strictly on unmount
  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, []);

  // Reset transitions and timers when disabled
  useEffect(() => {
    if (!enabled) {
      clearAllTimers();
      setActiveTransitions((prev) => (prev.size === 0 ? prev : new Map()));
    }
  }, [enabled]);

  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      clearAllTimers();
      prevSnapshotRef.current = compactById;
      setActiveTransitions((prev) => (prev.size === 0 ? prev : new Map()));
      return;
    }

    if (!prevSnapshotRef.current) {
      prevSnapshotRef.current = compactById;
      return;
    }

    const detected = computeGrowthStageTransitions(prevSnapshotRef.current, compactById);
    prevSnapshotRef.current = compactById;

    if (!enabled || detected.size === 0) return;

    seqRef.current += 1;
    const seq = seqRef.current;

    setActiveTransitions((prev) => {
      const next = new Map(prev);
      detected.forEach((kind, id) => {
        next.set(id, { kind, seq });
      });
      return next;
    });

    detected.forEach((_kind, id) => {
      const existingTimer = timersRef.current.get(id);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }

      const timerId = window.setTimeout(() => {
        timersRef.current.delete(id);
        setActiveTransitions((prev) => {
          if (prev.get(id)?.seq !== seq) {
            return prev;
          }
          const next = new Map(prev);
          next.delete(id);
          return next;
        });
      }, GROWTH_TRANSITION_SETTLE_MS);

      timersRef.current.set(id, timerId);
    });
  }, [compactById, enabled, resetKey]);

  return activeTransitions;
}

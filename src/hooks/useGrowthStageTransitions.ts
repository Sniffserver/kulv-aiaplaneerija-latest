import { useEffect, useRef, useState } from 'react';
import {
  computeGrowthStageTransitions,
  type GrowthStageId,
  type GrowthTransitionKind
} from '../logic/plantGrowthStage';

export interface ActiveGrowthTransition {
  kind: GrowthTransitionKind;
  seq: number;
}

export interface CompactGrowthEntry {
  plantId: string;
  stage: GrowthStageId;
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

/**
 * Pure deterministic helpers for KÜLV's ADHD-friendly task flow:
 * - Smart Estonian & English keyword category inference for zero-modal quick capture
 * - Zero-shame detection of earlier-than-today tasks for one-tap fresh start
 * - Single-step focus queue selection and gentle sprint clock formatting
 */

import type { Task } from '../types';

export interface QuickStarterPrompt {
  id: string;
  titleEt: string;
  titleEn: string;
  category: Task['category'];
}

export const QUICK_STARTER_PROMPTS: readonly QuickStarterPrompt[] = [
  {
    id: 'water_beds',
    titleEt: 'Kasta peenrad ja taimed',
    titleEn: 'Water beds and seedlings',
    category: 'water'
  },
  {
    id: 'sow_seeds',
    titleEt: 'Külva järgmised seemned',
    titleEn: 'Sow next seed tray',
    category: 'sow'
  },
  {
    id: 'check_greenhouse',
    titleEt: 'Kontrolli taimi ja kasvuhoonet',
    titleEn: 'Check plants and greenhouse',
    category: 'general'
  }
];

function foldDiacritics(input: string): string {
  return input
    .toLowerCase()
    .replace(/õ/g, 'o')
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const KEYWORD_RULES: Array<{ category: Task['category']; patterns: RegExp[] }> = [
  {
    category: 'water',
    patterns: [/\bkast/, /\bniisut/, /\bvesi\b/, /\bvett\b/, /\bwater/, /\birrigat/, /\bmist\b/]
  },
  {
    category: 'sow',
    patterns: [/\bkulv/, /\bseeme/, /\bseemne/, /\bettekulv/, /\bsow/, /\bseed/]
  },
  {
    category: 'plant',
    patterns: [/\bistut/, /\bpikeer/, /\bümberist/, /\bumberist/, /\btransplant/, /\bplant\b/, /\bpot up/]
  },
  {
    category: 'feed',
    patterns: [/\bvaet/, /\bkompost/, /\bmults/, /\bfeed/, /\bfertil/, /\bcompost/, /\bmulch/]
  },
  {
    category: 'harvest',
    patterns: [/\bkorj/, /\bsaak/, /\bkorist/, /\bharves/, /\bpick\b/, /\bgather/]
  }
];

/**
 * Infers a garden task category from natural Estonian or English free text.
 */
export function inferTaskCategoryFromText(rawText: string): Task['category'] {
  const folded = foldDiacritics(rawText.trim());
  if (!folded) return 'general';

  for (const rule of KEYWORD_RULES) {
    if (rule.patterns.some((re) => re.test(folded))) {
      return rule.category;
    }
  }

  return 'general';
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns open tasks whose dueDate is strictly before todayIso (YYYY-MM-DD).
 * Used for the zero-shame "Ready when you are · Move all to today" fresh-start bar.
 */
export function getEarlierOpenTasks(tasks: Task[], todayIso: string): Task[] {
  if (!ISO_DATE_RE.test(todayIso)) return [];
  return tasks.filter(
    (task) => !task.completed && ISO_DATE_RE.test(task.dueDate || '') && task.dueDate < todayIso
  );
}

/**
 * Selects the single active spotlight task for Calm Focus mode, calmly cycling past
 * skipped IDs and falling back to the first task if all have been cycled through.
 */
export function pickActiveFocusTask(
  activeTasks: Task[],
  skippedIds: ReadonlySet<string>
): {
  focusTask: Task | null;
  remainingTasks: Task[];
  effectiveSkippedCount: number;
} {
  if (activeTasks.length === 0) {
    return { focusTask: null, remainingTasks: [], effectiveSkippedCount: 0 };
  }

  const firstUnskipped = activeTasks.find((t) => !skippedIds.has(t.id));
  const chosen = firstUnskipped ?? activeTasks[0];
  const remainingTasks = activeTasks.filter((t) => t.id !== chosen.id);
  const effectiveSkippedCount = firstUnskipped
    ? activeTasks.filter((t) => skippedIds.has(t.id)).length
    : 0;

  return {
    focusTask: chosen,
    remainingTasks,
    effectiveSkippedCount
  };
}

/**
 * Formats seconds into crisp MM:SS tabular clock output.
 */
export function formatSprintClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

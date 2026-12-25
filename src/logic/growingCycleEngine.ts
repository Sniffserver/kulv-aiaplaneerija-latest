import type {
  GrowingCycle,
  GrowingCycleMethod,
  GrowingCycleOutcome,
  GrowingCycleStage,
  GrowingCycleStageDates,
  Plant,
  Task
} from '../types';

export const ALL_GROWING_CYCLE_STAGES: readonly GrowingCycleStage[] = [
  'planned',
  'sown',
  'germinated',
  'transplanted',
  'harvesting',
  'completed'
] as const;

export const GROWING_CYCLE_OUTCOMES: readonly GrowingCycleOutcome[] = [
  'harvested',
  'did_not_germinate',
  'weather',
  'pests',
  'other'
] as const;

export const GROWING_CYCLE_METHODS: readonly GrowingCycleMethod[] = [
  'indoor_start',
  'direct_sow',
  'purchased_seedling'
] as const;

export function getApplicableStages(method: GrowingCycleMethod): GrowingCycleStage[] {
  switch (method) {
    case 'direct_sow':
      return ['planned', 'sown', 'germinated', 'harvesting', 'completed'];
    case 'purchased_seedling':
      return ['planned', 'transplanted', 'harvesting', 'completed'];
    case 'indoor_start':
    default:
      return ['planned', 'sown', 'germinated', 'transplanted', 'harvesting', 'completed'];
  }
}

export function getStageLabel(stage: GrowingCycleStage, language: 'et' | 'en' = 'et'): string {
  const isEn = language === 'en';
  switch (stage) {
    case 'planned':
      return isEn ? 'Planned' : 'Planeeritud';
    case 'sown':
      return isEn ? 'Sown' : 'Külvatud';
    case 'germinated':
      return isEn ? 'Germinated' : 'Tärganud';
    case 'transplanted':
      return isEn ? 'Transplanted' : 'Ümber istutatud';
    case 'harvesting':
      return isEn ? 'Harvesting' : 'Saaki annab';
    case 'completed':
      return isEn ? 'Completed' : 'Lõpetatud';
  }
}

export function getStageActionLabel(stage: GrowingCycleStage, language: 'et' | 'en' = 'et'): string {
  const isEn = language === 'en';
  switch (stage) {
    case 'planned':
      return isEn ? 'Set as planned' : 'Märgi planeerituks';
    case 'sown':
      return isEn ? 'Mark as sown' : 'Märgi külvatuks';
    case 'germinated':
      return isEn ? 'Mark as germinated' : 'Märgi tärganuks';
    case 'transplanted':
      return isEn ? 'Mark as transplanted' : 'Märgi ümber istutatuks';
    case 'harvesting':
      return isEn ? 'Mark as harvesting' : 'Märgi saaki andvaks';
    case 'completed':
      return isEn ? 'Close cycle' : 'Lõpeta tsükkel';
  }
}

export function getMethodLabel(method: GrowingCycleMethod, language: 'et' | 'en' = 'et'): string {
  const isEn = language === 'en';
  switch (method) {
    case 'indoor_start':
      return isEn ? 'Indoor start + transplant' : 'Ettekasvatus + ümberistutus';
    case 'direct_sow':
      return isEn ? 'Direct sow' : 'Otsekülv';
    case 'purchased_seedling':
      return isEn ? 'Purchased seedling' : 'Ostetud istik';
  }
}

export function getOutcomeLabel(outcome: GrowingCycleOutcome, language: 'et' | 'en' = 'et'): string {
  const isEn = language === 'en';
  switch (outcome) {
    case 'harvested':
      return isEn ? 'Harvested' : 'Saak korjatud';
    case 'did_not_germinate':
      return isEn ? 'Did not germinate' : 'Ei tärganud';
    case 'weather':
      return isEn ? 'Weather' : 'Ilm';
    case 'pests':
      return isEn ? 'Pests' : 'Kahjurid';
    case 'other':
      return isEn ? 'Other' : 'Muu';
  }
}

export function getNextStage(
  currentStage: GrowingCycleStage,
  method: GrowingCycleMethod
): GrowingCycleStage | null {
  if (currentStage === 'completed') return null;
  const stages = getApplicableStages(method);
  const idx = stages.indexOf(currentStage);
  if (idx >= 0 && idx < stages.length - 1) {
    return stages[idx + 1];
  }
  // Fallback if currentStage wasn't in applicable stages (e.g. method edited later)
  const globalIdx = ALL_GROWING_CYCLE_STAGES.indexOf(currentStage);
  const nextApplicable = stages.find((st) => ALL_GROWING_CYCLE_STAGES.indexOf(st) > globalIdx);
  return nextApplicable ?? 'completed';
}

export function normalizeIsoDate(raw: string | undefined | null, fallbackIso: string): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallbackIso;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month, day));
  dt.setUTCDate(dt.getUTCDate() + days);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftIsoDateByYears(isoDate: string, deltaYears: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const targetYear = Number(match[1]) + deltaYears;
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Guard leap day (Feb 29 -> Feb 28 in non-leap years)
  const maxDayInMonth = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();
  const safeDay = Math.min(day, maxDayInMonth);
  return `${targetYear}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function formatEstonianShortDate(isoDate: string | undefined | null): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[3]}.${match[2]}.${match[1]}`;
}

function normalizeIdentityKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function computeNextSowingNumber(
  existingCycles: GrowingCycle[],
  plantName: string,
  variety: string,
  seasonYear: number
): number {
  const targetPlant = normalizeIdentityKey(plantName);
  const targetVariety = normalizeIdentityKey(variety);
  let maxNumber = 0;
  for (const cycle of existingCycles) {
    if (
      cycle.seasonYear === seasonYear &&
      normalizeIdentityKey(cycle.plantName) === targetPlant &&
      normalizeIdentityKey(cycle.variety) === targetVariety
    ) {
      if (cycle.sowingNumber > maxNumber) {
        maxNumber = cycle.sowingNumber;
      }
    }
  }
  return maxNumber + 1;
}

export interface CreateGrowingCycleInput {
  id: string;
  plantId?: string | null;
  plantName: string;
  plantIcon?: string;
  variety?: string;
  seasonYear?: number;
  method: GrowingCycleMethod;
  initialStage?: Exclude<GrowingCycleStage, 'completed'>;
  bedId?: string | null;
  bedName?: string | null;
  locationNote?: string;
  plannedDate: string;
  actualStageDate?: string;
  notes?: string;
  seedPacketId?: string | null;
  seedlingCount?: number;
  resownFromCycleId?: string | null;
  copiedFromCycleId?: string | null;
  nowIso?: string;
}

export function createGrowingCycle(
  existingCycles: GrowingCycle[],
  input: CreateGrowingCycleInput
): GrowingCycle {
  const nowIso = input.nowIso || new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);
  const plannedDate = normalizeIsoDate(input.plannedDate, todayIso);
  const parsedYear = Number(plannedDate.slice(0, 4));
  const seasonYear =
    typeof input.seasonYear === 'number' && Number.isFinite(input.seasonYear)
      ? input.seasonYear
      : Number.isFinite(parsedYear)
        ? parsedYear
        : new Date().getFullYear();

  const plantName = input.plantName.trim() || 'Kultuur';
  const variety = (input.variety || '').trim();
  const sowingNumber = computeNextSowingNumber(existingCycles, plantName, variety, seasonYear);

  const applicable = getApplicableStages(input.method);
  const requestedStage = input.initialStage ?? 'planned';
  const stage: GrowingCycleStage = applicable.includes(requestedStage) ? requestedStage : 'planned';

  const actualDates: GrowingCycleStageDates = {};
  if (stage !== 'planned') {
    actualDates[stage] = normalizeIsoDate(input.actualStageDate, todayIso);
  }

  return {
    id: input.id,
    plantId: input.plantId ?? null,
    plantName,
    plantIcon: (input.plantIcon || '🌱').trim() || '🌱',
    variety,
    sowingNumber,
    seasonYear,
    method: input.method,
    stage,
    bedId: input.bedId ?? null,
    bedName: input.bedName ?? null,
    locationNote: input.locationNote?.trim() || undefined,
    plannedDate,
    actualDates,
    outcome: null,
    outcomeNote: undefined,
    notes: input.notes?.trim() || undefined,
    ...(input.seedPacketId ? { seedPacketId: input.seedPacketId } : {}),
    ...(typeof input.seedlingCount === 'number' && Number.isFinite(input.seedlingCount) && input.seedlingCount > 0
      ? { seedlingCount: Math.round(input.seedlingCount) }
      : {}),
    copiedFromCycleId: input.copiedFromCycleId ?? null,
    resownFromCycleId: input.resownFromCycleId ?? null,
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

/**
 * Transitions a cycle to a target active stage (or records an explicit actual date for a stage)
 * WITHOUT ever overwriting `plannedDate`.
 */
export function transitionGrowingCycleStage(
  cycle: GrowingCycle,
  targetStage: Exclude<GrowingCycleStage, 'completed'>,
  actualDate: string,
  nowIso: string = new Date().toISOString()
): GrowingCycle {
  const safeDate = normalizeIsoDate(actualDate, nowIso.slice(0, 10));
  const nextActualDates: GrowingCycleStageDates = { ...cycle.actualDates };
  if (targetStage !== 'planned') {
    nextActualDates[targetStage] = safeDate;
  }

  return {
    ...cycle,
    stage: targetStage,
    actualDates: nextActualDates,
    outcome: null,
    outcomeNote: undefined,
    updatedAt: nowIso
  };
}

/**
 * Closes a growing cycle with an explicit outcome reason while preserving the entire record and history.
 */
export function closeGrowingCycle(
  cycle: GrowingCycle,
  input: {
    outcome: GrowingCycleOutcome;
    closedDate: string;
    outcomeNote?: string;
    nowIso?: string;
  }
): GrowingCycle {
  const nowIso = input.nowIso || new Date().toISOString();
  const safeDate = normalizeIsoDate(input.closedDate, nowIso.slice(0, 10));
  return {
    ...cycle,
    stage: 'completed',
    outcome: input.outcome,
    outcomeNote: input.outcomeNote?.trim() || undefined,
    actualDates: {
      ...cycle.actualDates,
      completed: safeDate
    },
    updatedAt: nowIso
  };
}

/**
 * Creates a brand-new independent cycle from an existing cycle ("Külva uuesti")
 * without modifying or overwriting the source cycle.
 */
export function buildResowCycle(
  existingCycles: GrowingCycle[],
  source: GrowingCycle,
  options: {
    id: string;
    plannedDate: string;
    initialStage?: Exclude<GrowingCycleStage, 'completed'>;
    actualStageDate?: string;
    bedId?: string | null;
    bedName?: string | null;
    notes?: string;
    nowIso?: string;
  }
): GrowingCycle {
  const parsedYear = Number(options.plannedDate.slice(0, 4));
  const seasonYear = Number.isFinite(parsedYear) && parsedYear >= 2000 ? parsedYear : source.seasonYear;
  return createGrowingCycle(existingCycles, {
    id: options.id,
    plantId: source.plantId,
    plantName: source.plantName,
    plantIcon: source.plantIcon,
    variety: source.variety,
    seasonYear,
    method: source.method,
    initialStage: options.initialStage ?? 'planned',
    bedId: options.bedId !== undefined ? options.bedId : source.bedId,
    bedName: options.bedName !== undefined ? options.bedName : source.bedName,
    locationNote: source.locationNote,
    plannedDate: options.plannedDate,
    actualStageDate: options.actualStageDate,
    notes: options.notes,
    seedPacketId: source.seedPacketId ?? null,
    seedlingCount: source.seedlingCount,
    resownFromCycleId: source.id,
    nowIso: options.nowIso
  });
}

/**
 * Copies a season's growing plan into `targetYear` (default `sourceYear + 1`),
 * shifting planned dates forward while resetting stages to `planned` and clearing
 * past actual dates, outcomes, and observations so historical records remain untouched.
 * Idempotent: skips any source cycle already copied into `targetYear`.
 */
export function copySeasonPlanToNextYear(
  existingCycles: GrowingCycle[],
  sourceYear: number,
  targetYear: number,
  createId: () => string,
  nowIso: string = new Date().toISOString()
): { created: GrowingCycle[]; skippedCount: number } {
  const deltaYears = targetYear - sourceYear;
  const sourceCycles = existingCycles.filter((c) => c.seasonYear === sourceYear);
  const alreadyCopiedIds = new Set(
    existingCycles
      .filter((c) => c.seasonYear === targetYear && c.copiedFromCycleId)
      .map((c) => c.copiedFromCycleId as string)
  );

  const created: GrowingCycle[] = [];
  let skippedCount = 0;
  const workingList = [...existingCycles];

  for (const src of sourceCycles) {
    if (alreadyCopiedIds.has(src.id)) {
      skippedCount += 1;
      continue;
    }

    const shiftedPlannedDate = shiftIsoDateByYears(src.plannedDate, deltaYears);
    const nextCycle = createGrowingCycle(workingList, {
      id: createId(),
      plantId: src.plantId,
      plantName: src.plantName,
      plantIcon: src.plantIcon,
      variety: src.variety,
      seasonYear: targetYear,
      method: src.method,
      initialStage: 'planned',
      bedId: src.bedId,
      bedName: src.bedName,
      locationNote: src.locationNote,
      plannedDate: shiftedPlannedDate,
      // Explicitly omit past notes/observations so previous year's observations stay in history
      notes: undefined,
      seedPacketId: src.seedPacketId ?? null,
      seedlingCount: src.seedlingCount,
      copiedFromCycleId: src.id,
      nowIso
    });
    workingList.push(nextCycle);
    created.push(nextCycle);
  }

  return { created, skippedCount };
}

export function formatCycleDisplayTitle(cycle: GrowingCycle, language: 'et' | 'en' = 'et'): string {
  const varietyPart = cycle.variety ? ` (${cycle.variety})` : '';
  const batchPrefix =
    cycle.method === 'purchased_seedling'
      ? language === 'en'
        ? 'Planting'
        : 'Istutus'
      : language === 'en'
        ? 'Sowing'
        : 'Külv';
  return `${cycle.plantName}${varietyPart} · ${batchPrefix} #${cycle.sowingNumber}`;
}

export function getCycleStageMilestoneKey(cycleId: string, stage: GrowingCycleStage): string {
  return `cycle:${cycleId}:stage:${stage}`;
}

export function isCycleStageTask(task: Task, cycleId: string): boolean {
  return Boolean(task.milestoneKey && task.milestoneKey.startsWith(`cycle:${cycleId}:stage:`));
}

export interface NextStageTaskDraft {
  title: string;
  dueDate: string;
  category: Task['category'];
  plantId: string | null;
  bedId: string | null;
  bedName: string | null;
  milestoneKey: string;
  source: 'milestone';
}

/**
 * Generates a deterministic task payload for the cycle's next logical lifecycle stage.
 * Returns null if the cycle is already completed.
 */
export function buildNextStageTaskDraft(
  cycle: GrowingCycle,
  options: {
    language?: 'et' | 'en';
    plant?: Plant | null;
  } = {}
): NextStageTaskDraft | null {
  if (cycle.stage === 'completed') return null;

  const language = options.language || 'et';
  const isEn = language === 'en';
  const nextStage = getNextStage(cycle.stage, cycle.method);
  if (!nextStage) return null;

  const label = formatCycleDisplayTitle(cycle, language);
  const daysToMaturity = options.plant?.daysToMaturity ?? 65;

  const anchorDate =
    (cycle.stage !== 'planned' ? cycle.actualDates[cycle.stage] : undefined) ||
    cycle.actualDates.transplanted ||
    cycle.actualDates.germinated ||
    cycle.actualDates.sown ||
    cycle.plannedDate;

  let title: string;
  let category: Task['category'];
  let dueDate: string;

  switch (nextStage) {
    case 'sown':
      title = isEn ? `Sow: ${label}` : `Külva: ${label}`;
      category = 'sow';
      dueDate = cycle.plannedDate;
      break;
    case 'germinated':
      title = isEn ? `Check germination: ${label}` : `Kontrolli tärkamist: ${label}`;
      category = 'sow';
      dueDate = addDaysToIsoDate(anchorDate, 10);
      break;
    case 'transplanted':
      title = isEn ? `Transplant: ${label}` : `Istuta ümber: ${label}`;
      category = 'plant';
      dueDate =
        cycle.stage === 'planned' ? cycle.plannedDate : addDaysToIsoDate(anchorDate, 28);
      break;
    case 'harvesting': {
      title = isEn ? `Start harvesting: ${label}` : `Alusta saagikoristust: ${label}`;
      category = 'harvest';
      const harvestOffsetDays =
        cycle.method === 'direct_sow'
          ? Math.max(21, Math.min(80, Math.round(daysToMaturity * 0.75)))
          : Math.max(21, Math.min(75, Math.round(daysToMaturity * 0.65)));
      dueDate = addDaysToIsoDate(anchorDate, harvestOffsetDays);
      break;
    }
    case 'completed':
      title = isEn
        ? `Harvest & close cycle: ${label}`
        : `Korja saak ja lõpeta tsükkel: ${label}`;
      category = 'harvest';
      dueDate = addDaysToIsoDate(anchorDate, 21);
      break;
    default:
      return null;
  }

  return {
    title,
    dueDate,
    category,
    plantId: cycle.plantId,
    bedId: cycle.bedId,
    bedName: cycle.bedName,
    milestoneKey: getCycleStageMilestoneKey(cycle.id, nextStage),
    source: 'milestone'
  };
}

/**
 * Computes which existing auto-generated cycle tasks should be marked completed
 * when a cycle transitions to `nextStage` (or `completed`).
 */
export function applyCycleTaskSync(
  prevTasks: Task[],
  cycle: GrowingCycle,
  nextTaskDraft: NextStageTaskDraft | null,
  createTaskId: () => string,
  todayIso: string,
  options: {
    ruleId?: string;
    ruleVersion?: string;
    reason?: string;
  } = {}
): Task[] {
  const reachedIdx = ALL_GROWING_CYCLE_STAGES.indexOf(cycle.stage);
  const prefix = `cycle:${cycle.id}:stage:`;

  let matchedNextDraft = false;

  const updated = prevTasks.map((task) => {
    const isThisCycleTask =
      task.linkedCycleId === cycle.id ||
      Boolean(task.milestoneKey && task.milestoneKey.startsWith(prefix));
    if (!isThisCycleTask) {
      return task;
    }

    if (cycle.stage === 'completed') {
      // Never auto-complete user_fixed tasks unless they are specifically generated stage care recommendations
      if (task.scheduleSource === 'user_fixed' && !task.milestoneKey?.startsWith(prefix)) {
        return task;
      }
      return task.completed ? task : { ...task, completed: true };
    }

    // If this task is the exact next-stage milestone task and still open, recalculate its date ONLY if not user_fixed
    if (nextTaskDraft && task.milestoneKey === nextTaskDraft.milestoneKey) {
      matchedNextDraft = true;
      if (task.completed || task.scheduleSource === 'user_fixed') {
        return task;
      }
      return {
        ...task,
        title: task.userEdited ? task.title : nextTaskDraft.title,
        dueDate: nextTaskDraft.dueDate,
        bedId: nextTaskDraft.bedId,
        bedName: nextTaskDraft.bedName,
        scheduleSource: task.scheduleSource ?? 'relative_to_event',
        linkedCycleId: cycle.id,
        automationRuleId: options.ruleId ?? task.automationRuleId ?? 'cycle_next_stage_task',
        automationRuleVersion: options.ruleVersion ?? task.automationRuleVersion ?? '1.0.0',
        automationReason: options.reason ?? task.automationReason ?? null
      };
    }

    if (task.milestoneKey && task.milestoneKey.startsWith(prefix)) {
      const stagePart = task.milestoneKey.slice(prefix.length) as GrowingCycleStage;
      const taskStageIdx = ALL_GROWING_CYCLE_STAGES.indexOf(stagePart);
      if (taskStageIdx >= 0 && taskStageIdx <= reachedIdx && !task.completed) {
        return { ...task, completed: true };
      }
    }
    return task;
  });

  if (!nextTaskDraft || matchedNextDraft) {
    return updated;
  }

  const newTask: Task = {
    id: createTaskId(),
    title: nextTaskDraft.title,
    completed: false,
    dueDate: nextTaskDraft.dueDate,
    category: nextTaskDraft.category,
    plantId: nextTaskDraft.plantId,
    bedId: nextTaskDraft.bedId,
    bedName: nextTaskDraft.bedName,
    milestoneKey: nextTaskDraft.milestoneKey,
    source: nextTaskDraft.source,
    scheduleSource: 'relative_to_event',
    linkedCycleId: cycle.id,
    automationRuleId: options.ruleId ?? 'cycle_next_stage_task',
    automationRuleVersion: options.ruleVersion ?? '1.0.0',
    automationReason: options.reason ?? null,
    createdAt: todayIso
  };

  return [newTask, ...updated];
}

/**
 * Sample growing cycles shown only in read-only Sample Garden Mode ("Näidisaed").
 */
export function createSampleGrowingCycles(year: number, language: 'et' | 'en' = 'et'): GrowingCycle[] {
  const isEn = language === 'en';
  const greenhouseName = isEn ? 'Greenhouse' : 'Kasvuhoone';
  const raisedBedName = isEn ? 'South Raised Bed' : 'Lõunapoolne kõrgpeenar';

  return [
    {
      id: 'sample_cycle_tomato_1',
      plantId: 'tomat',
      plantName: isEn ? 'Tomato' : 'Tomat',
      plantIcon: '🍅',
      variety: 'Malle',
      sowingNumber: 1,
      seasonYear: year,
      method: 'indoor_start',
      stage: 'harvesting',
      bedId: 'sample_bed_gh',
      bedName: greenhouseName,
      plannedDate: `${year}-03-10`,
      actualDates: {
        sown: `${year}-03-12`,
        germinated: `${year}-03-20`,
        transplanted: `${year}-05-18`,
        harvesting: `${year}-07-24`
      },
      outcome: null,
      notes: isEn
        ? 'First early sowing under grow light; strong stems.'
        : 'Esimene varajane külv taimelambi all; tugevad istikud.',
      createdAt: `${year}-03-01T08:00:00.000Z`,
      updatedAt: `${year}-07-24T08:00:00.000Z`
    },
    {
      id: 'sample_cycle_tomato_2',
      plantId: 'tomat',
      plantName: isEn ? 'Tomato' : 'Tomat',
      plantIcon: '🍅',
      variety: 'Malle',
      sowingNumber: 2,
      seasonYear: year,
      method: 'indoor_start',
      stage: 'transplanted',
      bedId: 'sample_bed_gh',
      bedName: greenhouseName,
      plannedDate: `${year}-04-05`,
      actualDates: {
        sown: `${year}-04-07`,
        germinated: `${year}-04-15`,
        transplanted: `${year}-06-02`
      },
      outcome: null,
      resownFromCycleId: 'sample_cycle_tomato_1',
      notes: isEn
        ? 'Second succession sowing for late August harvest.'
        : 'Teine järjestikune külv hilisemaks augustisaagiks.',
      createdAt: `${year}-04-01T08:00:00.000Z`,
      updatedAt: `${year}-06-02T08:00:00.000Z`
    },
    {
      id: 'sample_cycle_carrot_1',
      plantId: 'porgand',
      plantName: isEn ? 'Carrot' : 'Porgand',
      plantIcon: '🥕',
      variety: 'Nantes 2',
      sowingNumber: 1,
      seasonYear: year,
      method: 'direct_sow',
      stage: 'germinated',
      bedId: 'sample_bed_raised',
      bedName: raisedBedName,
      plannedDate: `${year}-04-28`,
      actualDates: {
        sown: `${year}-05-01`,
        germinated: `${year}-05-16`
      },
      outcome: null,
      notes: isEn ? 'Direct sown in moist rows under fleece.' : 'Otsekülv niiskesse vakku katteloori alla.',
      createdAt: `${year}-04-20T08:00:00.000Z`,
      updatedAt: `${year}-05-16T08:00:00.000Z`
    },
    {
      id: 'sample_cycle_radish_failed',
      plantId: 'redis',
      plantName: isEn ? 'Radish' : 'Redis',
      plantIcon: '🌱',
      variety: 'French Breakfast',
      sowingNumber: 1,
      seasonYear: year,
      method: 'direct_sow',
      stage: 'completed',
      bedId: 'sample_bed_raised',
      bedName: raisedBedName,
      plannedDate: `${year}-04-02`,
      actualDates: {
        sown: `${year}-04-03`,
        completed: `${year}-04-22`
      },
      outcome: 'did_not_germinate',
      outcomeNote: isEn
        ? 'Old seed packet + cold wet week.'
        : 'Vana seemnepakk ja külm vihmane nädal.',
      createdAt: `${year}-04-01T08:00:00.000Z`,
      updatedAt: `${year}-04-22T08:00:00.000Z`
    }
  ];
}

export type GrowthStageId = 'germinating' | 'vegetative' | 'flowering' | 'harvest_ready';

export type GrowthTransitionKind = 'sprout' | 'bloom' | 'harvest';

export interface PlantGrowthStageInfo {
  stage: GrowthStageId;
  stageIndex: 0 | 1 | 2 | 3;
  pct: number;
  elapsedDays: number;
  daysToMaturity: number;
  stageName: string;
  badgeLabel: string;
  scale: number;
  ringColor: string;
  ringTrackColor: string;
  petalColor: string;
  hasBloom: boolean;
  isHarvestReady: boolean;
}

export interface PlantGrowthStageInput {
  dateAdded?: string | null;
  daysToMaturity?: number | null;
  nowMs?: number;
  dayOffset?: number;
  language?: 'et' | 'en';
}

export interface GrowthPreviewStep {
  dayOffset: number;
  labelEt: string;
  labelEn: string;
}

export const GROWTH_PREVIEW_STEPS: readonly GrowthPreviewStep[] = [
  { dayOffset: 0, labelEt: 'Täna', labelEn: 'Today' },
  { dayOffset: 21, labelEt: '+3 näd', labelEn: '+3 wks' },
  { dayOffset: 49, labelEt: '+7 näd', labelEn: '+7 wks' },
  { dayOffset: 77, labelEt: '+11 näd', labelEn: '+11 wks' }
] as const;

const MS_PER_DAY = 1000 * 60 * 60 * 24;

const STAGE_STYLE: Record<
  GrowthStageId,
  {
    stageIndex: 0 | 1 | 2 | 3;
    scale: number;
    ringColor: string;
    ringTrackColor: string;
    petalColor: string;
    labelEt: string;
    labelEn: string;
  }
> = {
  germinating: {
    stageIndex: 0,
    scale: 0.8,
    ringColor: '#A9C495',
    ringTrackColor: 'rgba(169, 196, 149, 0.24)',
    petalColor: '#CFE0BE',
    labelEt: 'Idanemine',
    labelEn: 'Germinating'
  },
  vegetative: {
    stageIndex: 1,
    scale: 0.91,
    ringColor: '#6F9960',
    ringTrackColor: 'rgba(111, 153, 96, 0.24)',
    petalColor: '#A7C080',
    labelEt: 'Lehekasv',
    labelEn: 'Vegetative'
  },
  flowering: {
    stageIndex: 2,
    scale: 1.0,
    ringColor: '#E59B6E',
    ringTrackColor: 'rgba(229, 155, 110, 0.26)',
    petalColor: '#F3C8A8',
    labelEt: 'Õitsemine',
    labelEn: 'Flowering'
  },
  harvest_ready: {
    stageIndex: 3,
    scale: 1.07,
    ringColor: '#E0AA4A',
    ringTrackColor: 'rgba(224, 170, 74, 0.28)',
    petalColor: '#F4D58D',
    labelEt: 'Koristusküps',
    labelEn: 'Harvest Ready'
  }
};

export function parsePlantingTimestamp(dateAdded?: string | null, fallbackMs?: number): number {
  const safeFallback = Number.isFinite(fallbackMs) ? (fallbackMs as number) : Date.now();
  if (!dateAdded || typeof dateAdded !== 'string') {
    return safeFallback;
  }
  const parsed = Date.parse(dateAdded);
  return Number.isFinite(parsed) ? parsed : safeFallback;
}

export function resolveGrowthStageId(pct: number): GrowthStageId {
  if (pct >= 85) return 'harvest_ready';
  if (pct >= 60) return 'flowering';
  if (pct >= 25) return 'vegetative';
  return 'germinating';
}

export function computePlantGrowthStage(input: PlantGrowthStageInput): PlantGrowthStageInfo {
  const isEn = input.language === 'en';
  const nowMs = Number.isFinite(input.nowMs) ? (input.nowMs as number) : Date.now();
  const dayOffset =
    typeof input.dayOffset === 'number' && Number.isFinite(input.dayOffset)
      ? Math.max(0, input.dayOffset)
      : 0;
  const daysToMaturity =
    typeof input.daysToMaturity === 'number' && Number.isFinite(input.daysToMaturity) && input.daysToMaturity > 0
      ? Math.round(input.daysToMaturity)
      : 70;

  const plantedMs = parsePlantingTimestamp(input.dateAdded, nowMs);
  const rawElapsedDays = Math.floor((nowMs - plantedMs) / MS_PER_DAY) + Math.round(dayOffset);
  const elapsedDays = Math.max(1, rawElapsedDays);
  const pct = Math.min(100, Math.max(8, Math.round((elapsedDays / daysToMaturity) * 100)));

  const stage = resolveGrowthStageId(pct);
  const style = STAGE_STYLE[stage];
  const stageName = isEn ? style.labelEn : style.labelEt;

  return {
    stage,
    stageIndex: style.stageIndex,
    pct,
    elapsedDays,
    daysToMaturity,
    stageName,
    badgeLabel: `${stageName} (${pct}%)`,
    scale: style.scale,
    ringColor: style.ringColor,
    ringTrackColor: style.ringTrackColor,
    petalColor: style.petalColor,
    hasBloom: stage === 'flowering' || stage === 'harvest_ready',
    isHarvestReady: stage === 'harvest_ready'
  };
}

export function getStageIndex(stage: GrowthStageId): 0 | 1 | 2 | 3 {
  return STAGE_STYLE[stage].stageIndex;
}

export function hasGrowthStageAdvanced(prevStage: GrowthStageId, nextStage: GrowthStageId): boolean {
  return getStageIndex(nextStage) > getStageIndex(prevStage);
}

export interface GrowthStageLegendItem {
  stage: GrowthStageId;
  stageIndex: 0 | 1 | 2 | 3;
  ringColor: string;
  petalColor: string;
  hasBloom: boolean;
  labelEt: string;
  labelEn: string;
}

const ORDERED_STAGE_IDS: readonly GrowthStageId[] = [
  'germinating',
  'vegetative',
  'flowering',
  'harvest_ready'
] as const;

export const GROWTH_STAGE_LEGEND: readonly GrowthStageLegendItem[] = ORDERED_STAGE_IDS.map((stage) => {
  const s = STAGE_STYLE[stage];
  return {
    stage,
    stageIndex: s.stageIndex,
    ringColor: s.ringColor,
    petalColor: s.petalColor,
    hasBloom: stage === 'flowering' || stage === 'harvest_ready',
    labelEt: s.labelEt,
    labelEn: s.labelEn
  };
});

export function summarizeGrowthStages(
  infos: Iterable<{ stage: GrowthStageId }>
): Record<GrowthStageId, number> {
  const counts: Record<GrowthStageId, number> = {
    germinating: 0,
    vegetative: 0,
    flowering: 0,
    harvest_ready: 0
  };
  for (const info of infos) {
    counts[info.stage] += 1;
  }
  return counts;
}

export function computeGrowthStageTransitions(
  previousMap: ReadonlyMap<string, { plantId: string; stage: GrowthStageId }>,
  nextMap: ReadonlyMap<string, { plantId: string; stage: GrowthStageId }>
): Map<string, GrowthTransitionKind> {
  const transitions = new Map<string, GrowthTransitionKind>();

  nextMap.forEach((nextEntry, id) => {
    const prevEntry = previousMap.get(id);
    if (!prevEntry || prevEntry.plantId !== nextEntry.plantId) {
      transitions.set(id, 'sprout');
      return;
    }
    if (hasGrowthStageAdvanced(prevEntry.stage, nextEntry.stage)) {
      transitions.set(
        id,
        nextEntry.stage === 'harvest_ready' ? 'harvest' : 'bloom'
      );
    }
  });

  return transitions;
}

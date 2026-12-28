import type { BlogArticle } from '../data/blogArticles';
import { getArticleRelatedPlantIds } from '../data/blogArticles';
import type { GardenBed, Plant, Task } from '../types';

export interface GuideCropMatchSummary {
  matchedPlantIds: string[];
  matchedNames: string[];
  hasMatches: boolean;
}

export interface GuideTaskProgress {
  addedCount: number;
  totalCount: number;
  isFullyAdded: boolean;
}

/**
 * Matches a guide's related plants against active crops planted across the user's beds.
 */
export function getGuideCropMatchSummary(
  article: BlogArticle,
  beds: GardenBed[],
  plants: Plant[],
  language: 'et' | 'en'
): GuideCropMatchSummary {
  const plantedIds = new Set<string>();
  const plantedFallbackNames = new Map<string, string>();

  for (const bed of beds) {
    for (const cell of bed.plantings || []) {
      if (!cell.plantId) continue;
      plantedIds.add(cell.plantId);
      if (cell.plantName && !plantedFallbackNames.has(cell.plantId)) {
        plantedFallbackNames.set(cell.plantId, cell.plantName);
      }
    }
  }

  if (plantedIds.size === 0) {
    return { matchedPlantIds: [], matchedNames: [], hasMatches: false };
  }

  const catalogById = new Map<string, Plant>();
  for (const plant of plants) {
    catalogById.set(plant.id, plant);
  }

  const matchedPlantIds: string[] = [];
  const matchedNames: string[] = [];

  for (const relatedId of getArticleRelatedPlantIds(article)) {
    if (!plantedIds.has(relatedId)) continue;
    matchedPlantIds.push(relatedId);
    const catalog = catalogById.get(relatedId);
    const name = catalog
      ? language === 'en' && catalog.nameEn
        ? catalog.nameEn
        : catalog.name
      : plantedFallbackNames.get(relatedId) || relatedId;
    matchedNames.push(name);
  }

  return {
    matchedPlantIds,
    matchedNames,
    hasMatches: matchedPlantIds.length > 0
  };
}

/**
 * Reads persisted garden tasks to calculate how many tips from a guide are already scheduled.
 */
export function getGuideTaskProgress(
  articleId: string,
  totalTips: number,
  tasks: Task[]
): GuideTaskProgress {
  if (totalTips <= 0 || tasks.length === 0) {
    return { addedCount: 0, totalCount: totalTips, isFullyAdded: false };
  }
  const prefix = `guide:${articleId}:tip:`;
  const matchedKeys = new Set<string>();
  for (const task of tasks) {
    if (task.milestoneKey && task.milestoneKey.startsWith(prefix)) {
      matchedKeys.add(task.milestoneKey);
    }
  }
  const addedCount = Math.min(totalTips, matchedKeys.size);
  return {
    addedCount,
    totalCount: totalTips,
    isFullyAdded: addedCount >= totalTips
  };
}

/**
 * Builds a stable milestone key linking a Plant Clinic finding or journal problem entry to a task.
 */
export function buildClinicEntryMilestoneKey(entryId: string): string {
  return `clinic:entry:${entryId}`;
}

export function buildClinicStepMilestoneKey(conditionName: string, stepIndex: number): string {
  const slug = conditionName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'finding';
  return `clinic:step:${slug}:${stepIndex}`;
}

/**
 * Sorts guides so articles matching crops currently in the user's beds appear first (stable).
 */
export function sortGuidesByGardenRelevance(
  articles: BlogArticle[],
  matchMap: Map<string, GuideCropMatchSummary>
): BlogArticle[] {
  return [...articles].sort((a, b) => {
    const aCount = matchMap.get(a.id)?.matchedPlantIds.length ?? 0;
    const bCount = matchMap.get(b.id)?.matchedPlantIds.length ?? 0;
    if (bCount !== aCount) return bCount - aCount;
    return 0;
  });
}

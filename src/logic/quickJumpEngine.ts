/**
 * Diacritic-insensitive Quick Jump search and ranking engine for KÜLV.
 * Lets Estonian and English gardeners jump to any screen, tool, plant, bed,
 * or sensory comfort toggle in one keystroke without hunting through menus.
 */

export type QuickJumpGroup = 'screens' | 'tools' | 'comfort' | 'beds' | 'plants';

export interface QuickJumpItem {
  id: string;
  group: QuickJumpGroup;
  title: string;
  subtitle: string;
  keywords: string[];
  shortcut?: string;
  activeLabel?: string;
}

export function normalizeEstonianSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/õ/g, 'o')
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreQuickJumpMatch(item: QuickJumpItem, queryTokens: string[], fullQuery: string): number {
  const titleNorm = normalizeEstonianSearch(item.title);
  const subtitleNorm = normalizeEstonianSearch(item.subtitle);
  const keywordsNorm = item.keywords.map(normalizeEstonianSearch);
  const combined = `${titleNorm} ${subtitleNorm} ${keywordsNorm.join(' ')}`;

  // Every search token must match somewhere
  for (const token of queryTokens) {
    if (!combined.includes(token)) {
      return -1;
    }
  }

  let score = 0;
  if (titleNorm === fullQuery) score += 120;
  else if (titleNorm.startsWith(fullQuery)) score += 90;
  else if (titleNorm.includes(fullQuery)) score += 65;

  if (keywordsNorm.some((kw) => kw === fullQuery)) score += 55;
  else if (keywordsNorm.some((kw) => kw.startsWith(fullQuery))) score += 40;
  else if (keywordsNorm.some((kw) => kw.includes(fullQuery))) score += 25;

  if (subtitleNorm.includes(fullQuery)) score += 20;

  // Gentle group priority when tie-breaking
  const groupBonus: Record<QuickJumpGroup, number> = {
    screens: 12,
    tools: 10,
    comfort: 9,
    beds: 7,
    plants: 5
  };
  score += groupBonus[item.group] ?? 0;

  return score;
}

export function filterAndRankQuickJumpItems(
  items: QuickJumpItem[],
  rawQuery: string,
  limit: number = 18
): QuickJumpItem[] {
  const normalizedQuery = normalizeEstonianSearch(rawQuery);
  if (!normalizedQuery) {
    // When empty, show screens, key tools, comfort toggles, and top beds (cap plants until searched)
    const nonPlants = items.filter((item) => item.group !== 'plants');
    const featuredPlants = items.filter((item) => item.group === 'plants').slice(0, 4);
    return [...nonPlants, ...featuredPlants].slice(0, limit);
  }

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const scored: Array<{ item: QuickJumpItem; score: number; index: number }> = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const score = scoreQuickJumpMatch(item, tokens, normalizedQuery);
    if (score >= 0) {
      scored.push({ item, score, index: i });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, limit).map((entry) => entry.item);
}

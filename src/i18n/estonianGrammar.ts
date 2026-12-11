/**
 * Pure Estonian grammar, inflection, and unified gardening glossary helpers.
 * Ensures UI counts, verb agreement, and domain terminology read naturally
 * in warm, everyday Estonian rather than literal English translations.
 */

export const ET_GLOSSARY = {
  binder: 'Aiamapp',
  binderPrint: 'Prindi aiamapp',
  rotation: 'Külvikord',
  companions: 'Seltsilistaimed',
  goodNeighbors: 'Head naabrid',
  milestones: 'Külvisammud',
  gdd: 'Soojussumma (GDD)',
  calmFocus: 'Rahulik fookus',
  easyRead: 'Lihtne lugeda',
  reducedMotion: 'Vähem liikumist'
} as const;

/**
 * Formats an Estonian count with correct singular nominative (1) vs partitive (0, 2+).
 * Example: formatEtCount(1, 'töö', 'tööd') => '1 töö'
 *          formatEtCount(3, 'töö', 'tööd') => '3 tööd'
 */
export function formatEtCount(
  count: number,
  singular: string,
  partitive: string
): string {
  const safeCount = Number.isFinite(count) ? count : 0;
  return `${safeCount} ${Math.abs(safeCount) === 1 ? singular : partitive}`;
}

/**
 * Formats an Estonian count with an agreeing adjective/noun phrase and verb.
 * Example:
 *   formatEtEarlierWaiting(1) => '1 varasem töö ootab'
 *   formatEtEarlierWaiting(3) => '3 varasemat tööd ootavad'
 */
export function formatEtEarlierWaiting(count: number): string {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
  if (safeCount === 1) {
    return '1 varasem töö ootab';
  }
  return `${safeCount} varasemat tööd ootavad`;
}

/**
 * Formats an Estonian active-voice summary when moving earlier tasks to today.
 * Example:
 *   formatEtMovedEarlier(1) => 'Tõstsin 1 varasema töö tänaseks.'
 *   formatEtMovedEarlier(4) => 'Tõstsin 4 varasemat tööd tänaseks.'
 */
export function formatEtMovedEarlier(count: number): string {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
  if (safeCount === 1) {
    return 'Tõstsin 1 varasema töö tänaseks.';
  }
  return `Tõstsin ${safeCount} varasemat tööd tänaseks.`;
}

/**
 * Formats Estonian "beds needing water" phrasing naturally.
 * Example:
 *   formatEtBedsNeedWater(1) => '1 peenar vajab vett'
 *   formatEtBedsNeedWater(2) => '2 peenart vajab vett'
 */
export function formatEtBedsNeedWater(count: number): string {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
  return safeCount === 1 ? '1 peenar vajab vett' : `${safeCount} peenart vajab vett`;
}

/**
 * Formats a numeric value using Estonian decimal comma convention.
 */
export function formatEtDecimal(value: number, fractionDigits = 1): string {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(fractionDigits).replace('.', ',');
}

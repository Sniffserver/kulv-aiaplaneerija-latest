import type { Language } from './translations';
import { formatEtCount } from './estonianGrammar';

export interface LocalizedCountForms {
  etSingular: string;
  etPartitive: string;
  enSingular: string;
  enPlural?: string;
}

/**
 * Formats an English count with natural singular (1) vs plural (0, 2+).
 */
export function formatEnCount(count: number, singular: string, plural?: string): string {
  const safeCount = Number.isFinite(count) ? count : 0;
  const resolvedPlural = plural ?? `${singular}s`;
  return `${safeCount} ${Math.abs(safeCount) === 1 ? singular : resolvedPlural}`;
}

/**
 * Formats a count with proper Estonian (nominative/partitive) or English (singular/plural) agreement.
 */
export function formatLocalizedCount(
  count: number,
  language: Language,
  forms: LocalizedCountForms
): string {
  if (language === 'en') {
    return formatEnCount(count, forms.enSingular, forms.enPlural);
  }
  return formatEtCount(count, forms.etSingular, forms.etPartitive);
}

/**
 * Formats a number using locale-appropriate decimal separator (',' in Estonian, '.' in English).
 * When fractionDigits is omitted, trims redundant trailing zeros up to 2 decimals.
 */
export function formatLocaleNumber(
  value: number,
  language: Language,
  fractionDigits?: number
): string {
  if (!Number.isFinite(value)) return '0';
  const raw =
    typeof fractionDigits === 'number'
      ? value.toFixed(fractionDigits)
      : String(Math.round(value * 100) / 100);
  return language === 'en' ? raw : raw.replace('.', ',');
}

/**
 * Formats a metric dimension pair (e.g. "1,2 × 3 m" in Estonian or "1.2 × 3 m" in English).
 */
export function formatDimensionsM(
  width: number,
  length: number,
  language: Language,
  fractionDigits?: number
): string {
  const w = formatLocaleNumber(width, language, fractionDigits);
  const l = formatLocaleNumber(length, language, fractionDigits);
  return `${w} × ${l} m`;
}

/**
 * Formats a Date or ISO date string using et-EE (Estonian) or en-GB (English).
 */
export function formatLocaleDate(
  dateInput: Date | string,
  language: Language,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    return typeof dateInput === 'string' ? dateInput : '';
  }
  const locale = language === 'en' ? 'en-GB' : 'et-EE';
  return date.toLocaleDateString(locale, options);
}

const YARD_SUBTYPE_LABELS: Record<string, { et: string; en: string }> = {
  // Beds & growing structures
  raisedBed: { et: 'Kõrgpeenar', en: 'Raised bed' },
  inGroundBed: { et: 'Avamaapeenar', en: 'In-ground bed' },
  greenhouse: { et: 'Kasvuhoone', en: 'Greenhouse' },
  polytunnel: { et: 'Kiletunnel', en: 'Polytunnel' },
  coldFrame: { et: 'Külmkasvuhoone / lava', en: 'Cold frame' },
  pot: { et: 'Terrassikast / pott', en: 'Planter / pot' },
  mound: { et: 'Soojapeenar (Hügelkultur)', en: 'Hugelkultur mound' },
  tall: { et: 'Jalgadel kõrgpeenar', en: 'Elevated raised bed' },
  vertical: { et: 'Vertikaalpeenar', en: 'Vertical bed' },
  terraced: { et: 'Terrasspeenar', en: 'Terraced bed' },
  perennial: { et: 'Püsipeenar', en: 'Perennial bed' },
  nodig: { et: 'Kaevamisvaba peenar', en: 'No-dig bed' },
  squareFoot: { et: 'Ruutjalapeenar', en: 'Square-foot bed' },
  keyhole: { et: 'Võtmeaugupeenar', en: 'Keyhole bed' },

  // Buildings & yard structures
  dwelling_house: { et: 'Elumaja', en: 'House' },
  house: { et: 'Elumaja', en: 'House' },
  shed: { et: 'Aiatööriistade kuur', en: 'Garden shed' },
  sauna: { et: 'Saun / suvemaja', en: 'Sauna / garden cabin' },
  terrace: { et: 'Puidust terrass', en: 'Wooden terrace' },
  pergola: { et: 'Lehtla / pergola', en: 'Pergola' },
  compost: { et: 'Kompostikast', en: 'Compost bin' },

  // Trees, shrubs & plantings
  apple_tree: { et: 'Õunapuu / viljapuu', en: 'Apple / fruit tree' },
  plum_tree: { et: 'Ploomi- või kirsipuu', en: 'Plum / cherry tree' },
  conifer: { et: 'Okaspuu', en: 'Conifer' },
  berry_bush: { et: 'Marjapõõsas', en: 'Berry bush' },
  raspberry_row: { et: 'Vaarikahekk', en: 'Raspberry row' },
  hedge: { et: 'Piirdehekk', en: 'Hedge' },
  herb_patch: { et: 'Ürdipeenar', en: 'Herb spiral' },
  companion_border: { et: 'Seltsilistaimede ääris', en: 'Companion border' },
  flower_bed: { et: 'Lillepeenar', en: 'Flower border' },

  // Infrastructure & water
  stone_path: { et: 'Kivitee', en: 'Stone path' },
  gravel_path: { et: 'Kruusa- või multšitee', en: 'Gravel / mulch path' },
  fence: { et: 'Lippaed', en: 'Fence' },
  pond: { et: 'Aiatiik', en: 'Garden pond' },
  well: { et: 'Kastmiskaev', en: 'Water well' },
  rain_barrel: { et: 'Vihmaveetünn', en: 'Rain barrel' },

  // Generic fallbacks
  bed: { et: 'Peenar', en: 'Garden bed' },
  tree: { et: 'Puu', en: 'Tree' },
  shrub: { et: 'Põõsas', en: 'Shrub' },
  path: { et: 'Aiarada', en: 'Garden path' },
  structure: { et: 'Ehitis', en: 'Structure' },
  water: { et: 'Veesilm', en: 'Water feature' },
  custom: { et: 'Vabakuju', en: 'Custom shape' }
};

/**
 * Resolves a human-readable localized label for a yard entity subType
 * so internal camelCase / snake_case identifiers never leak into the UI.
 */
export function getYardEntitySubTypeLabel(
  subType: string | undefined,
  language: Language
): string {
  if (!subType) {
    return language === 'en' ? 'Garden object' : 'Aiaobjekt';
  }
  const direct = YARD_SUBTYPE_LABELS[subType];
  if (direct) {
    return direct[language];
  }
  // Convert unknown camelCase / snake_case into readable words
  const cleaned = subType
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  if (!cleaned) {
    return language === 'en' ? 'Garden object' : 'Aiaobjekt';
  }
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

const DEFAULT_YARD_LAYER_LABELS: Record<string, { et: string; en: string }> = {
  structures: { et: 'Ehitised', en: 'Buildings' },
  beds: { et: 'Peenrad', en: 'Beds' },
  plants: { et: 'Taimed (puud ja põõsad)', en: 'Plants (trees & shrubs)' },
  infrastructure: { et: 'Taristu ja vesi', en: 'Infrastructure & Water' },
  furniture: { et: 'Mööbel ja aiakujundus', en: 'Furniture & Decor' }
};

/**
 * Localizes built-in yard layer names while preserving user-renamed custom layers.
 */
export function getYardLayerLabel(
  layer: { id: string; name: string },
  language: Language
): string {
  const builtin = DEFAULT_YARD_LAYER_LABELS[layer.id];
  if (builtin) {
    return builtin[language];
  }
  return layer.name;
}

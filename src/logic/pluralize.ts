export interface PluralForms {
  one: string;
  other: string;
}

const pluralRulesCache: Partial<Record<'et' | 'en', Intl.PluralRules>> = {};

function getPluralRules(locale: 'et' | 'en'): Intl.PluralRules {
  let rules = pluralRulesCache[locale];
  if (!rules) {
    rules = new Intl.PluralRules(locale === 'en' ? 'en-US' : 'et-EE');
    pluralRulesCache[locale] = rules;
  }
  return rules;
}

/**
 * Formats a whole localized string using Intl.PluralRules and `{count}` substitution,
 * avoiding fragmented suffix concatenation across locales.
 */
export function formatCount(count: number, forms: PluralForms, locale: 'et' | 'en'): string {
  const category = getPluralRules(locale).select(count);
  const template = category === 'one' ? forms.one : forms.other;
  return template.replace(/\{count\}/g, String(count));
}

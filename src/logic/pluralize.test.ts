import { describe, expect, it } from 'vitest';
import { formatCount } from './pluralize';

describe('formatCount', () => {
  it('selects singular and plural forms in English and Estonian', () => {
    const enForms = { one: '{count} task left', other: '{count} tasks left' };
    expect(formatCount(1, enForms, 'en')).toBe('1 task left');
    expect(formatCount(0, enForms, 'en')).toBe('0 tasks left');
    expect(formatCount(3, enForms, 'en')).toBe('3 tasks left');

    const etForms = { one: '{count} töö ees', other: '{count} tööd ees' };
    expect(formatCount(1, etForms, 'et')).toBe('1 töö ees');
    expect(formatCount(0, etForms, 'et')).toBe('0 tööd ees');
    expect(formatCount(4, etForms, 'et')).toBe('4 tööd ees');
  });
});

import { describe, it, expect } from 'vitest';
import { TRANSLATIONS, getTranslation } from '../translations';
import {
  formatDimensionsM,
  formatEnCount,
  formatLocaleDate,
  formatLocaleNumber,
  formatLocalizedCount,
  getYardEntitySubTypeLabel,
  getYardLayerLabel
} from '../localeFormat';
import { GARDEN_ENTITY_PRESETS } from '../../data/gardenEntityPresets';
import { DEFAULT_YARD_LAYERS } from '../../types';
import { PROTECTION_OFFSETS } from '../../logic/estonianFrostEngine';
import { compressImageFile } from '../../logic/imageCompressor';
import { replaceGardenState } from '../../services/gardenState';

describe('KÜLV bilingual parity, Estonian orthography, and locale formatting', () => {
  it('ensures every yard entity preset has both Estonian and English names and descriptions without typos', () => {
    const allPresets = Object.values(GARDEN_ENTITY_PRESETS).flat();
    expect(allPresets.length).toBeGreaterThanOrEqual(25);

    for (const preset of allPresets) {
      expect(preset.name.trim().length, `Missing ET name for ${preset.id}`).toBeGreaterThan(0);
      expect(preset.nameEn?.trim().length ?? 0, `Missing EN name for ${preset.id}`).toBeGreaterThan(0);
      expect(preset.description.trim().length, `Missing ET desc for ${preset.id}`).toBeGreaterThan(0);
      expect(
        preset.descriptionEn?.trim().length ?? 0,
        `Missing EN desc for ${preset.id}`
      ).toBeGreaterThan(0);

      // Guard against regressions of fixed typos & ampersands in Estonian labels
      expect(preset.name).not.toContain('&');
      expect(preset.description).not.toMatch(/rehadale|Tugevab|taimekuller|Aia tiik/i);
    }
  });

  it('ensures every translation dictionary entry has both Estonian and English copy', () => {
    for (const [key, entry] of Object.entries(TRANSLATIONS)) {
      expect(entry.et.trim().length, `Empty ET translation for ${key}`).toBeGreaterThan(0);
      expect(entry.en.trim().length, `Empty EN translation for ${key}`).toBeGreaterThan(0);
      expect(getTranslation(key, 'et')).toBe(entry.et);
      expect(getTranslation(key, 'en')).toBe(entry.en);
    }
  });

  it('formats numbers, dimensions, dates, and singular/plural counts per active locale', () => {
    expect(formatLocaleNumber(1.25, 'et', 2)).toBe('1,25');
    expect(formatLocaleNumber(1.25, 'en', 2)).toBe('1.25');
    expect(formatLocaleNumber(2.0, 'et')).toBe('2');

    expect(formatDimensionsM(1.2, 3.5, 'et')).toBe('1,2 × 3,5 m');
    expect(formatDimensionsM(1.2, 3.5, 'en')).toBe('1.2 × 3.5 m');

    expect(formatEnCount(1, 'bed')).toBe('1 bed');
    expect(formatEnCount(0, 'bed')).toBe('0 beds');
    expect(formatEnCount(3, 'bed')).toBe('3 beds');
    expect(formatEnCount(1, 'entry', 'entries')).toBe('1 entry');
    expect(formatEnCount(2, 'entry', 'entries')).toBe('2 entries');

    const plantForms = {
      etSingular: 'taim',
      etPartitive: 'taime',
      enSingular: 'plant',
      enPlural: 'plants'
    };
    expect(formatLocalizedCount(1, 'et', plantForms)).toBe('1 taim');
    expect(formatLocalizedCount(2, 'et', plantForms)).toBe('2 taime');
    expect(formatLocalizedCount(1, 'en', plantForms)).toBe('1 plant');
    expect(formatLocalizedCount(2, 'en', plantForms)).toBe('2 plants');

    const dateEt = formatLocaleDate('2026-05-15T12:00:00Z', 'et');
    const dateEn = formatLocaleDate('2026-05-15T12:00:00Z', 'en');
    expect(dateEt).toContain('2026');
    expect(dateEn).toContain('2026');
    expect(dateEn).toContain('May');
  });

  it('resolves human-readable localized labels for all preset subTypes and default yard layers', () => {
    const allPresets = Object.values(GARDEN_ENTITY_PRESETS).flat();
    for (const preset of allPresets) {
      const etLabel = getYardEntitySubTypeLabel(preset.subType, 'et');
      const enLabel = getYardEntitySubTypeLabel(preset.subType, 'en');
      expect(etLabel).not.toContain('_');
      expect(enLabel).not.toContain('_');
      expect(etLabel).not.toMatch(/^[a-z]+[A-Z]/);
      expect(enLabel).not.toMatch(/^[a-z]+[A-Z]/);
    }

    for (const layer of DEFAULT_YARD_LAYERS) {
      const etName = getYardLayerLabel(layer, 'et');
      const enName = getYardLayerLabel(layer, 'en');
      expect(etName).not.toContain('&');
      expect(etName.toLowerCase()).not.toContain('dekoreer');
      expect(enName.trim().length).toBeGreaterThan(0);
    }

    expect(PROTECTION_OFFSETS.cold_frame.labelEt).toBe('Kiletunnel / lava');
    expect(PROTECTION_OFFSETS.fleece.description).toContain('+1,5…+2,5 °C');
  });

  it('surfaces localized English error messages from imageCompressor and replaceGardenState when language is en', async () => {
    const fakeSvg = new Blob(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], {
      type: 'image/svg+xml'
    });
    await expect(compressImageFile(fakeSvg, 960, 960, 0.78, 'en')).rejects.toThrow(
      /Only JPEG, PNG, and WebP images are supported/
    );
    await expect(compressImageFile(fakeSvg, 960, 960, 0.78, 'et')).rejects.toThrow(
      /Lubatud on ainult JPEG, PNG ja WebP pildid/
    );

    const badJsonEn = await replaceGardenState('{invalid', { source: 'import', language: 'en' });
    expect(badJsonEn.ok).toBe(false);
    if (!badJsonEn.ok) {
      expect(badJsonEn.error.message).toMatch(/^Invalid JSON format:/);
    }

    const badJsonEt = await replaceGardenState('{invalid', { source: 'import', language: 'et' });
    expect(badJsonEt.ok).toBe(false);
    if (!badJsonEt.ok) {
      expect(badJsonEt.error.message).toMatch(/^Vigane JSON-vorming:/);
    }
  });
});

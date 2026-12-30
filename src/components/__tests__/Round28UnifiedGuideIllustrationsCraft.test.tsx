import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  KULV_ILLUSTRATIONS,
  KULV_ILLUSTRATION_DARK_LIFT_CLASS,
  isKulvTransparentCutoutSrc,
  type KulvIllustrationKey
} from '../../data/kulvIllustrations';
import { BLOG_ARTICLES } from '../../data/blogArticles';
import {
  SoilRecipesIllustration,
  GreenhouseIllustration,
  WateringIllustration,
  SeedInventoryIllustration,
  AddBedIllustration,
  HarvestIllustration,
  BerryBushIllustration,
  FruitTreeIllustration,
  WaterBarrelIllustration,
  WinterGardenIllustration
} from '../common/EmptyStateIllustrations';
import { BlogScreen } from '../../screens/BlogScreen';

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => ({
    language: 'et'
  })
}));

describe('Round 28 — Unified 4:3 Nordic Field-Notebook Guide Illustrations', () => {
  it('defines all 16 unified 4:3 transparent PNG entries in KULV_ILLUSTRATIONS and classifies cutout URLs accurately', () => {
    const allKeys: KulvIllustrationKey[] = [
      'emptyGarden',
      'emptyPlants',
      'emptyCalendar',
      'emptyJournal',
      'homeWatering',
      'homeGarden',
      'homeWeather',
      'homeAllDone',
      'guideSoilRecipes',
      'guideGreenhouse',
      'guideHarvest',
      'guideBerryBush',
      'guideFruitTree',
      'guideSeeds',
      'guideWaterBarrel',
      'guideWinterGarden'
    ];

    expect(Object.keys(KULV_ILLUSTRATIONS).length).toBeGreaterThanOrEqual(16);

    for (const key of allKeys) {
      const asset = KULV_ILLUSTRATIONS[key];
      expect(asset).toBeDefined();
      expect(asset.key).toBe(key);
      expect(asset.width).toBe(640);
      expect(asset.height).toBe(480);
      expect(asset.aspectRatio).toBe('4/3');
      expect(asset.src).toMatch(/^\/assets\/kulv-illustrations\/[a-z-]+\.png$/);
      expect(asset.altEt.trim().length).toBeGreaterThan(5);
      expect(asset.altEn.trim().length).toBeGreaterThan(5);
      expect(isKulvTransparentCutoutSrc(asset.src)).toBe(true);
    }

    expect(isKulvTransparentCutoutSrc('/assets/kulv-plates/plate-blog.png')).toBe(true);
    expect(isKulvTransparentCutoutSrc('/assets/editorial-photo.jpg')).toBe(false);
    expect(isKulvTransparentCutoutSrc('https://example.com/photo.webp')).toBe(false);
  });

  it('renders all 8 guide helper illustrations (plus watering & add-bed) as 4:3 transparent cutouts with dark-mode lift, botanical SVG fallback, and zero axe violations', async () => {
    const { container } = render(
      <div>
        <SoilRecipesIllustration />
        <GreenhouseIllustration />
        <HarvestIllustration />
        <BerryBushIllustration />
        <FruitTreeIllustration />
        <SeedInventoryIllustration />
        <WaterBarrelIllustration />
        <WinterGardenIllustration />
        <WateringIllustration />
        <AddBedIllustration />
      </div>
    );

    const cases: { testId: string; fallbackTestId: string; expectedSrc: string }[] = [
      {
        testId: 'illustration_guide_soil_recipes',
        fallbackTestId: 'illustration_guide_soil_recipes_fallback',
        expectedSrc: KULV_ILLUSTRATIONS.guideSoilRecipes.src
      },
      {
        testId: 'illustration_guide_greenhouse',
        fallbackTestId: 'illustration_guide_greenhouse_fallback',
        expectedSrc: KULV_ILLUSTRATIONS.guideGreenhouse.src
      },
      {
        testId: 'illustration_guide_harvest',
        fallbackTestId: 'illustration_guide_harvest_fallback',
        expectedSrc: KULV_ILLUSTRATIONS.guideHarvest.src
      },
      {
        testId: 'illustration_guide_berry_bush',
        fallbackTestId: 'illustration_guide_berry_bush_fallback',
        expectedSrc: KULV_ILLUSTRATIONS.guideBerryBush.src
      },
      {
        testId: 'illustration_guide_fruit_tree',
        fallbackTestId: 'illustration_guide_fruit_tree_fallback',
        expectedSrc: KULV_ILLUSTRATIONS.guideFruitTree.src
      },
      {
        testId: 'illustration_guide_seeds',
        fallbackTestId: 'illustration_guide_seeds_fallback',
        expectedSrc: KULV_ILLUSTRATIONS.guideSeeds.src
      },
      {
        testId: 'illustration_guide_water_barrel',
        fallbackTestId: 'illustration_guide_water_barrel_fallback',
        expectedSrc: KULV_ILLUSTRATIONS.guideWaterBarrel.src
      },
      {
        testId: 'illustration_guide_winter_garden',
        fallbackTestId: 'illustration_guide_winter_garden_fallback',
        expectedSrc: KULV_ILLUSTRATIONS.guideWinterGarden.src
      },
      {
        testId: 'illustration_guide_watering',
        fallbackTestId: 'illustration_guide_watering_fallback',
        expectedSrc: KULV_ILLUSTRATIONS.homeWatering.src
      },
      {
        testId: 'illustration_guide_add_bed',
        fallbackTestId: 'illustration_guide_add_bed_fallback',
        expectedSrc: KULV_ILLUSTRATIONS.homeGarden.src
      }
    ];

    for (const item of cases) {
      const wrapper = screen.getByTestId(item.testId);
      const img = wrapper.querySelector('img') as HTMLImageElement;
      expect(img).not.toBeNull();
      expect(img.getAttribute('src')).toBe(item.expectedSrc);
      expect(img.getAttribute('src')).not.toContain('/assets/aistudio/');
      expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
      expect(img.className).toContain('aspect-[4/3]');
      expect(img.className).toContain('bg-transparent');
      expect(img.className).toContain('kulv-illustration-cutout');
      expect(img.className).toContain('kulv-illustration-cutout');
    }

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);

    // Verify clean Nordic botanical SVG fallback (no legacy emoji box) on image error
    for (const item of cases.slice(0, 3)) {
      const img = screen.getByTestId(item.testId).querySelector('img') as HTMLImageElement;
      fireEvent.error(img);
      const fallbackSvg = screen.getByTestId(item.fallbackTestId);
      expect(fallbackSvg.tagName.toLowerCase()).toBe('svg');
      expect(fallbackSvg.getAttribute('viewBox')).toBe('0 0 240 160');
      expect(fallbackSvg.getAttribute('role')).toBe('presentation');
    }
  });

  it('replaces all legacy /assets/aistudio/ clipart URLs in BLOG_ARTICLES with unified guide cutouts', () => {
    const serialized = JSON.stringify(BLOG_ARTICLES);
    expect(serialized).not.toContain('/assets/aistudio/');

    const allImageSrcs = BLOG_ARTICLES.map((article) => article.illustrationUrl);

    const expectedGuideCutouts = [
      KULV_ILLUSTRATIONS.guideFruitTree.src,
      KULV_ILLUSTRATIONS.guideHarvest.src,
      KULV_ILLUSTRATIONS.guideSoilRecipes.src,
      KULV_ILLUSTRATIONS.guideGreenhouse.src,
      KULV_ILLUSTRATIONS.guideBerryBush.src
    ];

    for (const expectedSrc of expectedGuideCutouts) {
      expect(allImageSrcs).toContain(expectedSrc);
    }
  });

  it('frames transparent cutout guide illustrations in BlogScreen with object-contain, dark-mode lift, and no dark scrim', async () => {
    const { container } = render(<BlogScreen />);

    const cutoutImgs = Array.from(container.querySelectorAll('img')).filter((img) =>
      isKulvTransparentCutoutSrc(img.getAttribute('src') || '')
    );
    expect(cutoutImgs.length).toBeGreaterThanOrEqual(5);

    const guideCardCutouts = cutoutImgs.filter((img) =>
      (img.getAttribute('src') || '').startsWith('/assets/kulv-illustrations/guide-')
    );
    expect(guideCardCutouts.length).toBeGreaterThanOrEqual(3);

    for (const img of guideCardCutouts) {
      expect(img.className).toContain('object-contain');
      expect(img.className).not.toContain('object-cover');
      for (const token of KULV_ILLUSTRATION_DARK_LIFT_CLASS.split(' ')) {
        expect(img.className).toContain(token);
      }
      // Transparent cutouts should not have a dark gradient dimming overlay sibling
      const frameBox = img.parentElement;
      expect(frameBox?.querySelector('.bg-gradient-to-t')).toBeNull();
    }

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });
});

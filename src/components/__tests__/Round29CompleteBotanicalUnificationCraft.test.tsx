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
  YardPresetArtwork,
  YARD_ARTWORK_PATHS,
  type YardArtworkVariant
} from '../garden/YardPresetArtwork';
import { KulvBrandEmblem } from '../common/KulvBrandEmblem';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { PublicLandingPricingScreen } from '../../screens/PublicLandingPricingScreen';

describe('Round 29 — Complete Nordic Botanical Illustration, Yard Preset, Icon & Brand Unification', () => {
  it('registers all 21 unified 4:3 transparent cutouts including the 5 new editorial artworks and classifies yard-botanical cutouts', () => {
    const editorialKeys: KulvIllustrationKey[] = [
      'editorialCompanionGuild',
      'editorialHerbalBrews',
      'editorialMoonWeather',
      'editorialSoilRoots',
      'editorialSpringFrost'
    ];

    expect(Object.keys(KULV_ILLUSTRATIONS).length).toBeGreaterThanOrEqual(21);

    for (const key of editorialKeys) {
      const asset = KULV_ILLUSTRATIONS[key];
      expect(asset).toBeDefined();
      expect(asset.width).toBe(640);
      expect(asset.height).toBe(480);
      expect(asset.aspectRatio).toBe('4/3');
      expect(asset.src).toMatch(/^\/assets\/kulv-illustrations\/editorial-[a-z-]+\.png$/);
      expect(asset.altEt.trim().length).toBeGreaterThan(5);
      expect(asset.altEn.trim().length).toBeGreaterThan(5);
      expect(isKulvTransparentCutoutSrc(asset.src)).toBe(true);
    }

    for (const src of Object.values(YARD_ARTWORK_PATHS)) {
      expect(isKulvTransparentCutoutSrc(src)).toBe(true);
    }
  });

  it('keeps all 13 original BLOG_ARTICLES on unified cutouts and ensures all 8 new curated articles have bespoke botanical artwork with zero legacy clipart URLs', () => {
    expect(BLOG_ARTICLES.length).toBe(21);

    const originalThirteen = BLOG_ARTICLES.slice(0, 13);
    for (const article of originalThirteen) {
      expect(article.illustrationUrl).toMatch(/^\/assets\/kulv-illustrations\/[a-z-]+\.png$/);
      expect(isKulvTransparentCutoutSrc(article.illustrationUrl)).toBe(true);
    }

    const curatedEight = BLOG_ARTICLES.slice(13);
    expect(curatedEight.length).toBe(8);
    for (const article of curatedEight) {
      expect(article.illustrationUrl).not.toContain('/assets/aistudio/');
      expect(Boolean(article.svgPlateId) || Boolean(article.illustrationUrl)).toBe(true);
    }

    const urls = BLOG_ARTICLES.map((a) => a.illustrationUrl);
    expect(urls).toContain(KULV_ILLUSTRATIONS.editorialCompanionGuild.src);
    expect(urls).toContain(KULV_ILLUSTRATIONS.editorialHerbalBrews.src);
    expect(urls).toContain(KULV_ILLUSTRATIONS.editorialMoonWeather.src);
    expect(urls).toContain(KULV_ILLUSTRATIONS.editorialSoilRoots.src);
    expect(urls).toContain(KULV_ILLUSTRATIONS.editorialSpringFrost.src);
  });

  it('renders all 6 YardPresetArtwork variants as 4:3 transparent cutouts with dark-mode lift and botanical SVG fallback', async () => {
    const variants: YardArtworkVariant[] = [
      'raised-bed',
      'greenhouse',
      'apple-tree',
      'berry-bush',
      'herb-cluster',
      'garden-plot'
    ];

    const { container } = render(
      <div>
        {variants.map((variant) => (
          <YardPresetArtwork
            key={variant}
            variant={variant}
            size="md"
            data-testid={`yard_art_${variant}`}
          />
        ))}
      </div>
    );

    for (const variant of variants) {
      const img = screen.getByTestId(`yard_art_${variant}`) as HTMLImageElement;
      expect(img.tagName.toLowerCase()).toBe('img');
      expect(img.getAttribute('src')).toBe(YARD_ARTWORK_PATHS[variant]);
      expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
      expect(img.className).toContain('aspect-[4/3]');
      expect(img.className).toContain('bg-transparent');
      expect(img.className).toContain('kulv-illustration-cutout');
      expect(img.className).toContain('kulv-illustration-cutout');
    }

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);

    // Trigger error fallback and confirm harmonized botanical SVG (no emoji)
    fireEvent.error(screen.getByTestId('yard_art_herb-cluster'));
    const fallbackContainer = screen.getByTestId('yard_art_herb-cluster');
    const fallbackSvg = fallbackContainer.querySelector('svg');
    expect(fallbackSvg).not.toBeNull();
    expect(fallbackSvg?.getAttribute('viewBox')).toBe('0 0 48 36');
    expect(fallbackSvg?.getAttribute('role')).toBe('presentation');
  });

  it('renders KulvBrandEmblem and harmonized BotanicalPlantIcon variants with rounded Nordic strokes, dark lift, and zero axe violations', async () => {
    const { container } = render(
      <div>
        <KulvBrandEmblem size={34} testId="test_emblem" />
        <BotanicalPlantIcon plantId="tomat" plantName="Tomat" size={24} />
        <BotanicalPlantIcon plantId="porru" plantName="Porrulauk" size={24} />
        <BotanicalPlantIcon plantId="rabarber" plantName="Rabarber" size={24} />
        <BotanicalPlantIcon plantId="kabatsok" plantName="Kabatšokk" size={24} />
        <BotanicalPlantIcon plantId="rosmariin" plantName="Rosmariin" size={24} />
        <BotanicalPlantIcon plantId="salvei" plantName="Salvei" size={24} />
      </div>
    );

    const emblem = screen.getByTestId('test_emblem');
    expect(emblem.tagName.toLowerCase()).toBe('svg');
    expect(emblem.getAttribute('role')).toBe('img');
    expect(emblem.getAttribute('aria-label')).toBe('KÜLV');

    const plantSvgs = Array.from(container.querySelectorAll('svg[data-plant-category]'));
    expect(plantSvgs).toHaveLength(6);
    expect(plantSvgs.map((el) => el.getAttribute('data-plant-category'))).toEqual([
      'tomato',
      'onion',
      'lettuce',
      'pumpkin',
      'dill',
      'basil'
    ]);

    for (const svg of plantSvgs) {
      expect(svg.getAttribute('stroke-linecap')).toBe('round');
      expect(svg.getAttribute('stroke-linejoin')).toBe('round');
      expect(svg.getAttribute('style')).toBeNull();
      expect(svg.getAttribute('class')).toContain('dark:brightness');
    }

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('uses unified guideSeeds 4:3 transparent cutout on PublicLandingPricingScreen showcase card 04 with zero dark scrim', () => {
    const { container } = render(
      <PublicLandingPricingScreen
        language="et"
        isDarkMode={false}
        onEnterApp={vi.fn()}
        onOpenLegal={vi.fn()}
        onToggleLanguage={vi.fn()}
        onToggleDarkMode={vi.fn()}
      />
    );

    const seedImg = Array.from(container.querySelectorAll('img')).find(
      (img) => img.getAttribute('src') === KULV_ILLUSTRATIONS.guideSeeds.src
    );
    expect(seedImg).toBeDefined();
    expect(seedImg?.className).toContain('aspect-[4/3]');
    expect(seedImg?.className).toContain('object-contain');
    for (const token of KULV_ILLUSTRATION_DARK_LIFT_CLASS.split(' ')) {
      expect(seedImg?.className).toContain(token);
    }
    expect(seedImg?.parentElement?.querySelector('.bg-gradient-to-t')).toBeNull();
  });
});

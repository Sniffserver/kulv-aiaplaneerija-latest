import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { HERBARIUM_PLATES, type HerbariumPlateId } from '../../data/herbariumPlates';
import {
  KULV_ILLUSTRATIONS,
  KULV_ILLUSTRATION_DARK_LIFT_CLASS,
  isKulvTransparentCutoutSrc
} from '../../data/kulvIllustrations';
import { HerbariumPlateFrame } from '../common/HerbariumPlateFrame';
import { SocialSharePreviewCard } from '../monetization/SocialSharePreviewCard';
import { PlantCard } from '../PlantCard';
import { QuickHarvestSheet } from '../dialogs/QuickHarvestSheet';
import type { GardenBed, Plant } from '../../types';

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => ({
    language: 'et',
    beds: [],
    settings: { springFrostDate: '05-20' }
  })
}));

const SAMPLE_PLANT: Plant = {
  id: 'tomat',
  name: 'Tomat',
  nameEn: 'Tomato',
  scientificName: 'Solanum lycopersicum',
  family: 'Maavitsalised (Solanaceae)',
  icon: '🍅',
  varieties: ['Malle'],
  optimalSowDateStart: '03-20',
  optimalPlantOutDate: '05-25',
  optimalHarvestDate: '08-15',
  spacingCm: 50,
  rowSpacingCm: 60,
  depthCm: 1,
  daysToMaturity: 85,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'high',
  weeksBeforeFrostSowIndoors: 8,
  weeksAfterFrostPlantOut: 1,
  greenhouseShiftWeeks: 3,
  companionsGood: ['basiilik'],
  companionsBad: ['kartul'],
  description: 'Eesti koduaia tomat.',
  isNordicSuitable: true
};

const SAMPLE_BED: GardenBed = {
  id: 'bed-1',
  name: 'Kasvuhoone',
  type: 'greenhouse',
  coverType: 'greenhouse',
  x: 0,
  y: 0,
  width: 1.2,
  length: 3,
  height: 0.4,
  rotation: 0,
  notes: '',
  calculatedSunHours: 7,
  plantings: [
    {
      id: 'pl-1',
      bedId: 'bed-1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-05-01'
    }
  ]
};

describe('Round 30 — Final Polish: Plate VI PNG, Social Share Cutout, PWA Crest & Botanical Crop Icons', () => {
  it('upgrades Plate VI to a 640x480 transparent PNG so all 7 Herbarium Plates are unified PNG cutouts', async () => {
    const ids: HerbariumPlateId[] = [
      'homeHero',
      'plantLibrary',
      'journalFieldbook',
      'plantClinic',
      'sowingAlmanac',
      'blogAlmanac',
      'landingShowcase'
    ];

    for (const id of ids) {
      const plate = HERBARIUM_PLATES[id];
      expect(plate.src).toMatch(/^\/assets\/kulv-plates\/plate-[a-z-]+\.png$/);
      expect(plate.width).toBe(640);
      expect(plate.height).toBe(480);
      expect(plate.aspectRatio).toBe('4/3');
      expect(isKulvTransparentCutoutSrc(plate.src)).toBe(true);
    }

    const { container } = render(
      <HerbariumPlateFrame plateId="blogAlmanac" language="et" priority="high" />
    );
    const img = container.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/assets/kulv-plates/plate-blog-almanac.png');
    expect(img.className).toContain('object-contain');
    expect(img.className).toContain('kulv-illustration-cutout');

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('registers socialShareVignette as the 22nd unified cutout and frames it cleanly in SocialSharePreviewCard with zero dark scrim', async () => {
    expect(Object.keys(KULV_ILLUSTRATIONS)).toHaveLength(22);
    expect(KULV_ILLUSTRATIONS.socialShareVignette.src).toBe(
      '/assets/kulv-illustrations/social-share-vignette.png'
    );

    const { container } = render(<SocialSharePreviewCard language="et" />);
    const img = container.querySelector('img') as HTMLImageElement;
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toBe(KULV_ILLUSTRATIONS.socialShareVignette.src);
    expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(img.className).toContain('aspect-[4/3]');
    expect(img.className).toContain('object-contain');
    for (const token of KULV_ILLUSTRATION_DARK_LIFT_CLASS.split(' ')) {
      expect(img.className).toContain(token);
    }
    expect(img.parentElement?.querySelector('.bg-gradient-to-t')).toBeNull();

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);

    // Verify harmonized botanical SVG fallback on error
    fireEvent.error(img);
    const fallbackSvg = container.querySelector('svg[viewBox="0 0 240 160"]');
    expect(fallbackSvg).not.toBeNull();
  });

  it('renders harmonized BotanicalPlantIcon instead of raw OS crop emojis in PlantCard and QuickHarvestSheet', async () => {
    const { container } = render(
      <div>
        <PlantCard plant={SAMPLE_PLANT} onClick={vi.fn()} />
        <QuickHarvestSheet
          isOpen
          onClose={vi.fn()}
          beds={[SAMPLE_BED]}
          plants={[SAMPLE_PLANT]}
          initialBedId="bed-1"
          language="et"
          onSaveHarvest={vi.fn()}
        />
      </div>
    );

    const card = screen.getByTestId('plant_card_tomat');
    const cardIconSvg = card.querySelector('svg[data-plant-category="tomato"]');
    expect(cardIconSvg).not.toBeNull();
    expect(card.textContent).not.toContain('🍅');

    const harvestChip = screen.getByTestId('quick_harvest_crop_tomat');
    const chipIconSvg = harvestChip.querySelector('svg[data-plant-category="tomato"]');
    expect(chipIconSvg).not.toBeNull();
    expect(harvestChip.textContent).not.toContain('🍅');

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });
});

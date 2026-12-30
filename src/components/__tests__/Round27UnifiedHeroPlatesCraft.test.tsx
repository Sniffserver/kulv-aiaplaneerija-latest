import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { HERBARIUM_PLATES, type HerbariumPlateId } from '../../data/herbariumPlates';
import { HerbariumPlateFrame } from '../common/HerbariumPlateFrame';

const ALL_PLATE_IDS: HerbariumPlateId[] = [
  'homeHero',
  'plantLibrary',
  'journalFieldbook',
  'plantClinic',
  'sowingAlmanac',
  'blogAlmanac',
  'landingShowcase'
];

describe('Round 27 — Unified 4:3 Nordic Field-Notebook Hero Banner Plates', () => {
  it('standardizes all 7 herbarium hero plates to 640x480 4:3 transparent cutout assets', () => {
    for (const id of ALL_PLATE_IDS) {
      const plate = HERBARIUM_PLATES[id];
      expect(plate).toBeDefined();
      expect(plate.width).toBe(640);
      expect(plate.height).toBe(480);
      expect(plate.aspectRatio).toBe('4/3');
      expect(plate.src).toMatch(/^\/assets\/kulv-plates\/plate-[a-z-]+\.(png|svg)$/);
      expect(plate.plateNumberEt).toMatch(/^Tahvel /);
      expect(plate.plateNumberEn).toMatch(/^Plate /);
    }

    // Plate V respects no-packaging rule in caption & alt text
    expect(HERBARIUM_PLATES.sowingAlmanac.captionEn.toLowerCase()).not.toContain('packet');
    expect(HERBARIUM_PLATES.sowingAlmanac.captionEt.toLowerCase()).not.toContain('pakid');
  });

  it('renders HerbariumPlateFrame with transparent 4:3 object-contain cutouts, dark-mode lift, settle transition, fallback, and zero axe violations', async () => {
    const { container } = render(
      <div>
        {ALL_PLATE_IDS.map((plateId) => (
          <HerbariumPlateFrame key={plateId} plateId={plateId} language="et" priority="high" />
        ))}
      </div>
    );

    for (const plateId of ALL_PLATE_IDS) {
      const figure = screen.getByTestId(`herbarium_plate_${plateId}`);
      expect(figure.getAttribute('data-plate-aspect')).toBe('4/3');
      const img = figure.querySelector('img') as HTMLImageElement;
      expect(img).toBeTruthy();
      expect(img.getAttribute('src')).toBe(HERBARIUM_PLATES[plateId].src);
      expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
      expect(img.className).toContain('object-contain');
      expect(img.className).toContain('bg-transparent');
      expect(img.className).toContain('kulv-illustration-cutout');
      expect(img.className).toContain('kulv-illustration-cutout');
      expect(img.className).toContain('kulv-plate-settle--pending');

      fireEvent.load(img);
      expect(img.className).toContain('kulv-plate-settle--loaded');
    }

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);

    // Trigger error fallback on Plate VII (landing showcase)
    const landingImg = screen
      .getByTestId('herbarium_plate_landingShowcase')
      .querySelector('img') as HTMLImageElement;
    fireEvent.error(landingImg);
    expect(screen.getByTestId('herbarium_plate_fallback_landingShowcase')).toBeInTheDocument();
  });
});

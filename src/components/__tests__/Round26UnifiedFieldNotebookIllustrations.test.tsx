import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  KULV_ILLUSTRATIONS,
  KULV_ILLUSTRATION_DARK_LIFT_CLASS,
  type KulvIllustrationKey
} from '../../data/kulvIllustrations';
import { BotanicalImage } from '../common/BotanicalImage';
import { EmptyState } from '../common/EmptyState';
import {
  GardenEmptyIllustration,
  PlantsEmptyIllustration,
  CalendarEmptyIllustration,
  JournalEmptyIllustration,
  OfflineIllustration
} from '../common/EmptyStateIllustrations';
import { HomeOverview } from '../home/HomeOverview';

describe('Round 26 — Unified 4:3 Nordic Field-Notebook Illustrations', () => {
  it('defines all 8 unified 4:3 transparent PNG illustrations in KULV_ILLUSTRATIONS with bilingual labels', () => {
    const keys: KulvIllustrationKey[] = [
      'emptyGarden',
      'emptyPlants',
      'emptyCalendar',
      'emptyJournal',
      'homeWatering',
      'homeGarden',
      'homeWeather',
      'homeAllDone'
    ];

    for (const key of keys) {
      const asset = KULV_ILLUSTRATIONS[key];
      expect(asset).toBeDefined();
      expect(asset.width).toBe(640);
      expect(asset.height).toBe(480);
      expect(asset.aspectRatio).toBe('4/3');
      expect(asset.src).toMatch(/^\/assets\/kulv-illustrations\/[a-z-]+\.png$/);
      expect(asset.altEt.length).toBeGreaterThan(5);
      expect(asset.altEn.length).toBeGreaterThan(5);
    }

    expect(KULV_ILLUSTRATION_DARK_LIFT_CLASS).toContain('bg-transparent');
    expect(KULV_ILLUSTRATION_DARK_LIFT_CLASS).toContain('kulv-illustration-cutout');
    expect(KULV_ILLUSTRATION_DARK_LIFT_CLASS).toContain('kulv-illustration-cutout');
  });

  it('renders all 4 Empty State illustrations with 4:3 transparent cutouts, dark-mode lift, and clean SVG error fallback', async () => {
    const { container } = render(
      <div>
        <EmptyState
          illustration={<GardenEmptyIllustration />}
          title="Aiaplaan on tühi"
          description="Lisa esimene peenar oma aeda."
          actionLabel="Lisa peenar"
          onAction={() => {}}
          testId="empty-garden-state"
        />
        <EmptyState
          illustration={<PlantsEmptyIllustration />}
          title="Taimi ei leitud"
          description="Muuda otsingut või filtrit."
          testId="empty-plants-state"
        />
        <EmptyState
          illustration={<CalendarEmptyIllustration />}
          title="Kalender on tühi"
          description="Külvikava ilmub siia."
          testId="empty-calendar-state"
        />
        <EmptyState
          illustration={<JournalEmptyIllustration />}
          title="Päevik on tühi"
          description="Lisa esimene aiavaatlus."
          testId="empty-journal-state"
        />
        <OfflineIllustration />
      </div>
    );

    const gardenImg = screen
      .getByTestId('illustration_empty_garden')
      .querySelector('img') as HTMLImageElement;
    const plantsImg = screen
      .getByTestId('illustration_empty_plants')
      .querySelector('img') as HTMLImageElement;
    const calendarImg = screen
      .getByTestId('illustration_empty_calendar')
      .querySelector('img') as HTMLImageElement;
    const journalImg = screen
      .getByTestId('illustration_empty_journal')
      .querySelector('img') as HTMLImageElement;

    expect(gardenImg.getAttribute('src')).toBe(KULV_ILLUSTRATIONS.emptyGarden.src);
    expect(plantsImg.getAttribute('src')).toBe(KULV_ILLUSTRATIONS.emptyPlants.src);
    expect(calendarImg.getAttribute('src')).toBe(KULV_ILLUSTRATIONS.emptyCalendar.src);
    expect(journalImg.getAttribute('src')).toBe(KULV_ILLUSTRATIONS.emptyJournal.src);

    for (const img of [gardenImg, plantsImg, calendarImg, journalImg]) {
      expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
      expect(img.className).toContain('aspect-[4/3]');
      expect(img.className).toContain('bg-transparent');
      expect(img.className).toContain('kulv-illustration-cutout');
    }

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);

    // Verify resilient #3E5637 botanical SVG fallback when image fails to load
    fireEvent.error(gardenImg);
    expect(screen.queryByTestId('illustration_empty_garden')).not.toBeInTheDocument();
    const gardenEmptyCard = screen.getByTestId('empty-garden-state');
    const fallbackSvg = gardenEmptyCard.querySelector('svg');
    expect(fallbackSvg).not.toBeNull();
    expect(fallbackSvg?.getAttribute('viewBox')).toBe('0 0 240 160');
  });

  it('renders HomeOverview triad with unified 4:3 transparent cutouts, working actions, and zero axe violations', async () => {
    const onOpenGarden = vi.fn();
    const onOpenTasks = vi.fn();
    const onOpenForecast = vi.fn();

    const { container } = render(
      <HomeOverview
        bedCount={4}
        plantCount={18}
        taskCount={2}
        temperature={14}
        weatherSummary="Vahelduv pilvisus"
        rainRiskPct={30}
        frostRiskDays={1}
        onOpenGarden={onOpenGarden}
        onOpenTasks={onOpenTasks}
        onOpenForecast={onOpenForecast}
        language="et"
      />
    );

    const wateringImg = screen
      .getByTestId('home_overview_art_watering')
      .querySelector('img') as HTMLImageElement;
    const gardenImg = screen
      .getByTestId('home_overview_art_garden')
      .querySelector('img') as HTMLImageElement;
    const weatherImg = screen
      .getByTestId('home_overview_art_weather')
      .querySelector('img') as HTMLImageElement;

    expect(wateringImg.getAttribute('src')).toBe(KULV_ILLUSTRATIONS.homeWatering.src);
    expect(gardenImg.getAttribute('src')).toBe(KULV_ILLUSTRATIONS.homeGarden.src);
    expect(weatherImg.getAttribute('src')).toBe(KULV_ILLUSTRATIONS.homeWeather.src);

    for (const img of [wateringImg, gardenImg, weatherImg]) {
      expect(img.className).toContain('aspect-[4/3]');
      expect(img.className).toContain('bg-transparent');
      expect(img.className).toContain('kulv-illustration-cutout');
    }

    fireEvent.click(screen.getByRole('button', { name: /Ava ülesanded/i }));
    expect(onOpenTasks).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Ava aiaplaan/i }));
    expect(onOpenGarden).toHaveBeenCalledTimes(1);

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('transitions BotanicalImage cleanly on load and renders themed SVG fallback on error', () => {
    render(
      <BotanicalImage
        src={KULV_ILLUSTRATIONS.homeAllDone.src}
        alt="All tasks complete"
        testId="test_botanical_img"
        illustrationKey="homeAllDone"
      />
    );

    const wrapper = screen.getByTestId('test_botanical_img');
    const img = wrapper.querySelector('img') as HTMLImageElement;
    expect(img.className).toContain('aspect-[4/3]');
    expect(img.className).toContain('opacity-0');

    fireEvent.load(img);
    expect(img.className).toContain('opacity-100');

    fireEvent.error(img);
    expect(screen.getByTestId('test_botanical_img_fallback')).toBeInTheDocument();
  });
});

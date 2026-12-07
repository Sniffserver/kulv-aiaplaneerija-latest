import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { MobileCellSheet } from '../MobileCellSheet';
import { GuidedTourModal } from '../onboarding/GuidedTourModal';
import { WeatherChart } from '../WeatherChart';
import { JournalTimelineChart } from '../JournalTimelineChart';
import { PlantGrowthProgressChart } from '../PlantGrowthProgressChart';
import { CloudSyncPanel } from '../account/CloudSyncPanel';
import {
  buildCloudPayloadBundle,
  computeGardenSyncFingerprint,
  mergeLocalInlinePhotos,
  reconstructBackupFromCloudDocs,
  sanitizeFirestoreId,
  stripInlinePhotoForCloud
} from '../../services/cloudSyncService';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import type { GardenBackup, GardenBed, JournalEntry, WeatherInfo } from '../../types';

// Mock Recharts ResponsiveContainer for jsdom
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 260 }}>{children}</div>
    )
  };
});

describe('Round 4 — Cloud Sync Sanitization & Payload Contract', () => {
  it('sanitizes Firestore document IDs to strict ^[a-zA-Z0-9_-]{1,128}$', () => {
    expect(sanitizeFirestoreId('bed/with spaces!@#')).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);
    expect(sanitizeFirestoreId('   ', 'bed')).toMatch(/^bed_[a-z0-9]+$/);
    expect(sanitizeFirestoreId('a'.repeat(200)).length).toBeLessThanOrEqual(128);
  });

  it('strips inline base64 data:image/ blobs for cloud sync while preserving local photos on pull', () => {
    const entryWithDataUri: JournalEntry = {
      id: 'j_1',
      title: 'Tomati esimene saak',
      content: 'Väga magusad viljad.',
      category: 'harvest',
      date: '2026-07-15',
      photoUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD=='
    };
    const entryWithHttps: JournalEntry = {
      id: 'j_2',
      title: 'Kastmine',
      content: 'Hommikune kastmine.',
      category: 'observation',
      date: '2026-07-16',
      photoUrl: 'https://example.com/photo.jpg'
    };

    const stripped1 = stripInlinePhotoForCloud(entryWithDataUri);
    const stripped2 = stripInlinePhotoForCloud(entryWithHttps);

    expect(stripped1.photoUrl).toBeNull();
    expect(stripped2.photoUrl).toBe('https://example.com/photo.jpg');

    const restored = mergeLocalInlinePhotos([stripped1, stripped2], [entryWithDataUri, entryWithHttps]);
    expect(restored[0].photoUrl).toBe(entryWithDataUri.photoUrl);
    expect(restored[1].photoUrl).toBe('https://example.com/photo.jpg');
  });

  it('builds strictly rule-compliant Firestore payloads with bounded lengths and deterministic fingerprints', () => {
    const backup: GardenBackup = {
      version: '2.0.0',
      exportedAt: '2026-06-01T10:00:00.000Z',
      appName: 'KÜLV',
      settings: {
        locationName: 'Tartu',
        lat: 58.378,
        lng: 26.729,
        springFrostDate: '05-20',
        autumnFrostDate: '09-25',
        yardWidthM: 12,
        yardLengthM: 16,
        northAngle: 0,
        themeMode: 'light',
        language: 'et',
        soilType: 'loam'
      },
      beds: [
        {
          id: 'bed/weird id!',
          name: 'P'.repeat(200),
          type: 'raisedBed',
          x: 1,
          y: 2,
          width: 1.2,
          length: 2.4,
          height: 0.35,
          rotation: 0,
          coverType: 'none',
          notes: 'Test',
          plantings: [],
          calculatedSunHours: 8
        }
      ],
      tasks: [
        {
          id: 'task 1',
          title: 'T'.repeat(260),
          completed: true,
          dueDate: '2026-06-15',
          category: 'water',
          createdAt: '2026-06-01'
        }
      ],
      journal: [
        {
          id: 'entry/1',
          title: 'J'.repeat(260),
          content: 'Märge',
          category: 'harvest',
          date: '2026-06-15',
          photoUrl: 'data:image/png;base64,iVBORw0KGgo='
        }
      ],
      customPlants: [
        {
          ...DEFAULT_PLANTS[0],
          id: 'custom/plant 1',
          name: 'C'.repeat(180),
          isCustom: true
        }
      ]
    };

    const bundle = buildCloudPayloadBundle('uid_test_123', backup);
    expect(bundle.core.ownerId).toBe('uid_test_123');
    expect(bundle.beds[0].docId).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);
    expect(bundle.beds[0].data.name.length).toBeLessThanOrEqual(120);
    expect(bundle.tasks[0].data.title.length).toBeLessThanOrEqual(200);
    expect(bundle.journal[0].data.title.length).toBeLessThanOrEqual(200);
    expect((bundle.journal[0].data.payload as { photoUrl: unknown }).photoUrl).toBeNull();
    expect(bundle.customPlants[0].data.name.length).toBeLessThanOrEqual(120);

    const fp1 = computeGardenSyncFingerprint(backup);
    const fp2 = computeGardenSyncFingerprint({ ...backup, exportedAt: '2026-06-02T12:00:00.000Z' });
    expect(fp1).toBe(fp2);

    const reconstructed = reconstructBackupFromCloudDocs(
      bundle.core,
      bundle.beds.map((b) => b.data),
      bundle.tasks.map((t) => t.data),
      bundle.journal.map((j) => j.data),
      bundle.customPlants.map((p) => p.data),
      backup.journal
    );
    expect(reconstructed.beds).toHaveLength(1);
    expect(reconstructed.tasks).toHaveLength(1);
    expect(reconstructed.journal[0].photoUrl).toBe('data:image/png;base64,iVBORw0KGgo=');
  });
});

describe('Round 4 — Polished UI Components, Dark-Safe Charts & Accessibility', () => {
  beforeEach(() => {
    document.documentElement.classList.remove('dark');
  });

  it('MobileCellSheet renders above bottom nav (z-[1150]) with full English localization and zero axe violations', async () => {
    const sampleBed: GardenBed = {
      id: 'bed_1',
      name: 'South Raised Bed',
      type: 'raisedBed',
      x: 1,
      y: 1,
      width: 1.2,
      length: 2.4,
      height: 0.35,
      rotation: 0,
      coverType: 'none',
      notes: '',
      plantings: [
        {
          id: 'cell_1',
          bedId: 'bed_1',
          plantId: DEFAULT_PLANTS[0].id,
          plantName: DEFAULT_PLANTS[0].name,
          plantIcon: DEFAULT_PLANTS[0].icon,
          gridX: 0,
          gridY: 0,
          year: 2026,
          dateAdded: '2026-05-15'
        }
      ],
      calculatedSunHours: 8
    };

    const { container } = render(
      <GardenProvider>
        <MobileCellSheet
          isOpen
          cell={sampleBed.plantings[0]}
          coords={{ x: 0, y: 0 }}
          bed={sampleBed}
          allPlants={DEFAULT_PLANTS}
          language="en"
          onClose={vi.fn()}
          onHarvest={vi.fn()}
          onWater={vi.fn()}
          onAddJournalNote={vi.fn()}
          onRemove={vi.fn()}
        />
      </GardenProvider>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('z-[1150]');
    expect(screen.getByText(/Water/i)).toBeTruthy();
    expect(screen.getByText(/Harvest/i)).toBeTruthy();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('GuidedTourModal navigates cleanly across all 3 steps with zero axe violations', async () => {
    const onComplete = vi.fn();
    const { container } = render(
      <GuidedTourModal isOpen language="en" onClose={vi.fn()} onComplete={onComplete} />
    );

    expect(screen.getByTestId('guided_tour_modal')).toBeTruthy();
    fireEvent.click(screen.getByTestId('guided_tour_next_btn'));
    fireEvent.click(screen.getByTestId('guided_tour_next_btn'));
    fireEvent.click(screen.getByTestId('guided_tour_finish_btn'));
    expect(onComplete).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('WeatherChart, JournalTimelineChart, and PlantGrowthProgressChart support EN localization without Recharts watermark and pass axe', async () => {
    const weather: WeatherInfo = {
      locationName: 'Tallinn',
      lat: 59.437,
      lng: 24.754,
      temperature: 14,
      tempMax: 18,
      tempMin: 6,
      precipitation: 0.4,
      windSpeed: 3.4,
      relativeHumidity: 62,
      weatherCode: 2,
      weatherDescription: 'Partly cloudy',
      icon: 'partly-cloudy',
      alerts: [],
      tips: [],
      timezone: 'Europe/Tallinn',
      dailyForecast: [
        {
          date: '2026-05-20',
          dayName: 'Wed',
          tempMax: 18,
          tempMin: 6,
          weatherCode: 2,
          precipitationSum: 0.4,
          weatherDescription: 'Partly cloudy',
          icon: 'partly-cloudy'
        },
        {
          date: '2026-05-21',
          dayName: 'Thu',
          tempMax: 19,
          tempMin: 7,
          weatherCode: 0,
          precipitationSum: 0,
          weatherDescription: 'Sunny',
          icon: 'sun'
        }
      ],
      hourlyForecast: [
        { time: '2026-05-20T12:00', hour: '12:00', temp: 16 },
        { time: '2026-05-20T15:00', hour: '15:00', temp: 18 }
      ]
    };

    const entries: JournalEntry[] = [
      {
        id: 'j1',
        title: 'First tomato harvest',
        content: 'Sweet red fruits',
        category: 'harvest',
        date: '2026-07-18',
        plantId: DEFAULT_PLANTS[0].id,
        plantName: DEFAULT_PLANTS[0].name,
        yieldAmount: 1.8,
        yieldUnit: 'kg'
      }
    ];

    const { container } = render(
      <GardenProvider>
        <div>
          <WeatherChart weather={weather} language="en" />
          <JournalTimelineChart entries={entries} plants={DEFAULT_PLANTS} language="en" />
          <PlantGrowthProgressChart
            planting={{
              id: 'p1',
              bedId: 'bed_1',
              plantId: DEFAULT_PLANTS[0].id,
              plantName: DEFAULT_PLANTS[0].name,
              plantIcon: DEFAULT_PLANTS[0].icon,
              gridX: 0,
              gridY: 0,
              year: 2026,
              dateAdded: '2026-05-15'
            }}
            plant={DEFAULT_PLANTS[0]}
            referenceDate="2026-06-15"
            language="en"
          />
          <CloudSyncPanel language="en" />
        </div>
      </GardenProvider>
    );

    expect(screen.getByText(/5-day temperature forecast/i)).toBeTruthy();
    expect(screen.getByText(/Harvest & growth timeline/i)).toBeTruthy();
    expect(screen.queryByText(/Recharts v3\.10 Powered/i)).toBeNull();
    expect(screen.getByTestId('cloud_sync_panel')).toBeTruthy();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});

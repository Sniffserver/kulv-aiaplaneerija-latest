import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { AuthProvider } from '../../context/AuthContext';
import { CloudSyncProvider } from '../../context/CloudSyncContext';
import {
  buildFrostRemindersIcs,
  evaluateUpcomingFrost,
  isSnoozedForDate,
  loadFrostReminderPrefs,
  saveFrostReminderPrefs
} from '../../services/reminderService';
import {
  buildHarvestArchiveCsv,
  calculateCropYieldComparison,
  getHarvestSeasonInsights
} from '../../logic/cropYieldComparison';
import {
  extractCloudPhotoMimeType,
  isValidCloudPhotoDataUrl,
  MAX_CLOUD_PHOTO_CHARS
} from '../../logic/imageCompressor';
import {
  buildCloudPayloadBundle,
  computeGardenSyncFingerprint,
  reconstructBackupFromCloudDocs
} from '../../services/cloudSyncService';
import {
  buildSharedGardenSnapshot,
  generateShareId,
  isValidShareId,
  parseShareIdFromHash,
  type SharedGardenRecord
} from '../../services/sharedGardenService';
import { HarvestArchivePanel } from '../journal/HarvestArchivePanel';
import { GardenBinderPrintDialog } from '../dialogs/GardenBinderPrintDialog';
import { ShareGardenModal } from '../garden/ShareGardenModal';
import { SharedGardenViewer } from '../garden/SharedGardenViewer';
import type { GardenBackup, JournalEntry, Plant, WeatherInfo } from '../../types';

const SAMPLE_WEATHER_FROST: WeatherInfo = {
  locationName: 'Tallinn',
  lat: 59.437,
  lng: 24.754,
  temperature: 3,
  tempMax: 12,
  tempMin: 1,
  relativeHumidity: 72,
  windSpeed: 3.1,
  precipitation: 0,
  weatherCode: 1,
  weatherDescription: 'Selge',
  icon: '☀️',
  alerts: [],
  tips: [],
  dailyForecast: [
    {
      date: '2026-05-14',
      dayName: 'Neljapäev',
      tempMin: 1,
      tempMax: 12,
      precipitationSum: 0,
      weatherCode: 1,
      weatherDescription: 'Selge',
      icon: '☀️'
    },
    {
      date: '2026-05-15',
      dayName: 'Reede',
      tempMin: -1,
      tempMax: 11,
      precipitationSum: 0,
      weatherCode: 2,
      weatherDescription: 'Vahelduv pilvisus',
      icon: '⛅'
    }
  ],
  timezone: 'Europe/Tallinn'
};

const SAMPLE_HARVEST_JOURNAL: JournalEntry[] = [
  {
    id: 'h-2026-1',
    date: '2026-07-20',
    title: 'Tomati saak',
    content: 'Mahlased viljad',
    category: 'harvest',
    plantId: 'tomato',
    plantName: 'Tomat',
    yieldAmount: 4.5,
    yieldUnit: 'kg'
  },
  {
    id: 'h-2026-2',
    date: '2026-08-05',
    title: 'Kurgi saak',
    content: 'Krõmpsuvad kurgid',
    category: 'harvest',
    plantId: 'cucumber',
    plantName: 'Kurk',
    yieldAmount: 2.0,
    yieldUnit: 'kg'
  },
  {
    id: 'h-2025-1',
    date: '2025-07-24',
    title: 'Eelmise aasta tomat',
    content: 'Hea hooaeg',
    category: 'harvest',
    plantId: 'tomato',
    plantName: 'Tomat',
    yieldAmount: 3.0,
    yieldUnit: 'kg'
  }
];

const SAMPLE_PLANTS: Plant[] = [
  {
    id: 'tomato',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    icon: '🍅',
    family: 'Solanaceae',
    varieties: ['Malle F1'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '07-25',
    daysToMaturity: 75,
    spacingCm: 50,
    rowSpacingCm: 70,
    depthCm: 1,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -2,
    companionsGood: ['basil'],
    companionsBad: ['potato'],
    description: 'Soojalembene vili',
    isNordicSuitable: true
  }
];

function wrapWithProviders(ui: React.ReactElement) {
  return (
    <AuthProvider>
      <GardenProvider>
        <CloudSyncProvider>{ui}</CloudSyncProvider>
      </GardenProvider>
    </AuthProvider>
  );
}

describe('Round 5 features & QA', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('Calm Frost Alerts & Seasonal Reminders', () => {
    it('evaluates upcoming frost against threshold, supports snooze, and generates valid ICS', () => {
      const alert = evaluateUpcomingFrost(SAMPLE_WEATHER_FROST, 2);
      expect(alert).not.toBeNull();
      expect(alert?.nextFrostDay.date).toBe('2026-05-14');
      expect(alert?.lowestTempC).toBe(-1);
      expect(alert?.days).toHaveLength(2);

      const prefs = loadFrostReminderPrefs();
      const updated = saveFrostReminderPrefs({
        ...prefs,
        frostThresholdC: 4,
        snoozedDate: '2026-05-14'
      });
      expect(updated.frostThresholdC).toBe(4);
      expect(isSnoozedForDate(updated, '2026-05-14')).toBe(true);
      expect(isSnoozedForDate(updated, '2026-05-15')).toBe(false);

      const ics = buildFrostRemindersIcs({
        locationName: 'Tallinn',
        springFrostDate: '05-20',
        autumnFrostDate: '09-25',
        upcomingFrostDays: alert!.days,
        language: 'en'
      });
      expect(ics).toContain('BEGIN:VCALENDAR');
      expect(ics).toContain('END:VCALENDAR');
      expect(ics).toContain('SUMMARY:Frost protection');
      expect(ics).toContain('Tallinn');
    });
  });

  describe('Multi-Season Harvest Archive & CSV Export', () => {
    it('computes bilingual yield comparisons, insights, and CSV export', () => {
      const summaryEn = calculateCropYieldComparison(SAMPLE_HARVEST_JOURNAL, 2026, 2025, 'en');
      expect(summaryEn.totalCurrentKg).toBe(6.5);
      expect(summaryEn.totalCompareKg).toBe(3);

      const tomato = summaryEn.rows.find((r) => r.cropName === 'Tomat');
      expect(tomato?.diffText).toBe('+50% more');
      const cucumber = summaryEn.rows.find((r) => r.cropName === 'Kurk');
      expect(cucumber?.diffText).toBe('—');

      const insights = getHarvestSeasonInsights(SAMPLE_HARVEST_JOURNAL, 2026);
      expect(insights.harvestCount).toBe(2);
      expect(insights.topCropName).toBe('Tomat');
      expect(insights.topCropKg).toBe(4.5);

      const csv = buildHarvestArchiveCsv(summaryEn, 'en');
      expect(csv).toContain('Crop,2026 (kg),2025 (kg),Change');
      expect(csv).toContain('Tomat,4.50,3.00,+50% more');
    });

    it('renders HarvestArchivePanel with zero axe accessibility violations', async () => {
      const { container } = render(
        <HarvestArchivePanel entries={SAMPLE_HARVEST_JOURNAL} language="en" />
      );
      expect(screen.getByTestId('harvest_archive_panel')).toBeInTheDocument();
      expect(screen.getAllByText('Tomat').length).toBeGreaterThanOrEqual(1);
      const results = await axe(container);
      expect(results.violations).toHaveLength(0);
    });
  });

  describe('Waterproof Bed Stake Labels in Print Studio', () => {
    it('switches to Waterproof Bed Labels mode and passes axe checks', async () => {
      const { container } = render(
        wrapWithProviders(
          <GardenBinderPrintDialog isOpen={true} onClose={() => {}} language="en" />
        )
      );

      const labelsTab = screen.getByTestId('print_mode_labels_tab');
      fireEvent.click(labelsTab);
      expect(screen.getByTestId('waterproof_bed_labels_sheet')).toBeInTheDocument();

      const results = await axe(container);
      expect(results.violations).toHaveLength(0);
    });
  });

  describe('Cloud Journal Photo Backup', () => {
    it('validates compressed cloud photo data URLs and rejects invalid/oversized payloads', () => {
      const validWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
      expect(isValidCloudPhotoDataUrl(validWebp)).toBe(true);
      expect(extractCloudPhotoMimeType(validWebp)).toBe('image/webp');

      expect(isValidCloudPhotoDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toBe(false);
      expect(isValidCloudPhotoDataUrl('https://example.com/photo.jpg')).toBe(false);
      expect(
        isValidCloudPhotoDataUrl(`data:image/jpeg;base64,${'A'.repeat(MAX_CLOUD_PHOTO_CHARS)}`)
      ).toBe(false);
    });

    it('extracts valid journal photos into journalPhotos bundle and restores them from cloud docs', () => {
      const validPhoto =
        'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
      const backup: GardenBackup = {
        version: '2.0.0',
        exportedAt: '2026-05-14T10:00:00.000Z',
        appName: 'KÜLV',
        settings: {
          locationName: 'Tallinn',
          lat: 59.437,
          lng: 24.754,
          springFrostDate: '05-20',
          autumnFrostDate: '09-25',
          yardWidthM: 14,
          yardLengthM: 10,
          northAngle: 0,
          themeMode: 'light',
          language: 'et'
        },
        beds: [],
        tasks: [],
        journal: [
          {
            id: 'entry-photo-1',
            date: '2026-05-14',
            title: 'Taimed tärkasid',
            content: 'Ilusad idud',
            category: 'observation',
            photoUrl: validPhoto
          }
        ],
        customPlants: []
      };

      const bundle = buildCloudPayloadBundle('uid_test_1', backup);
      expect(bundle.journalPhotos).toHaveLength(1);
      expect(bundle.journalPhotos[0].docId).toBe('entry-photo-1');
      expect(bundle.journalPhotos[0].data.mimeType).toBe('image/webp');
      // Text doc stays stripped of inline base64
      expect((bundle.journal[0].data.payload as { photoUrl?: string | null }).photoUrl).toBeNull();

      // Fingerprint changes when photo changes
      const fpWithPhoto = computeGardenSyncFingerprint(backup);
      const fpWithoutPhoto = computeGardenSyncFingerprint({
        ...backup,
        journal: [{ ...backup.journal[0], photoUrl: null }]
      });
      expect(fpWithPhoto).not.toBe(fpWithoutPhoto);

      // Reconstruct from cloud docs restores photo cleanly onto another device (empty localJournal)
      const restored = reconstructBackupFromCloudDocs(
        { settings: backup.settings },
        [],
        [],
        bundle.journal.map((j) => j.data),
        [],
        [],
        bundle.journalPhotos.map((p) => p.data)
      );
      expect(restored.journal[0].photoUrl).toBe(validPhoto);
    });
  });

  describe('Shareable Read-Only Garden Plan Snapshot', () => {
    it('generates valid share IDs, parses hash links, and builds strictly PII-free snapshots', () => {
      const id = generateShareId(24);
      expect(id.length).toBe(24);
      expect(isValidShareId(id)).toBe(true);
      expect(isValidShareId('short')).toBe(false);
      expect(parseShareIdFromHash(`#share=${id}`)).toBe(id);
      expect(parseShareIdFromHash('#garden')).toBeNull();

      const backup: GardenBackup = {
        version: '2.0.0',
        exportedAt: '2026-05-14T10:00:00.000Z',
        appName: 'KÜLV',
        settings: {
          locationName: 'Tartu',
          lat: 58.378,
          lng: 26.729,
          springFrostDate: '05-20',
          autumnFrostDate: '09-25',
          yardWidthM: 14,
          yardLengthM: 10,
          northAngle: 0,
          themeMode: 'light',
          language: 'et'
        },
        beds: [
          {
            id: 'bed-1',
            name: 'Kasvuhoone 1',
            type: 'raisedBed',
            width: 1.2,
            length: 3.0,
            height: 0.4,
            x: 1,
            y: 1,
            rotation: 0,
            coverType: 'greenhouse',
            notes: '',
            calculatedSunHours: 8,
            plantings: [
              {
                id: 'p-1',
                bedId: 'bed-1',
                plantId: 'tomato',
                plantName: 'Tomat',
                plantIcon: '🍅',
                gridX: 0,
                gridY: 0,
                year: 2026,
                dateAdded: '2026-05-10',
                count: 6
              }
            ]
          }
        ],
        tasks: [
          {
            id: 'secret-task',
            title: 'Private chore do not share',
            dueDate: '2026-05-14',
            completed: false,
            category: 'general',
            createdAt: '2026-05-01T10:00:00.000Z'
          }
        ],
        journal: [
          {
            id: 'secret-note',
            date: '2026-05-14',
            title: 'Private diary entry',
            content: 'Confidential personal notes',
            category: 'observation',
            photoUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA='
          }
        ],
        customPlants: []
      };

      const draft = buildSharedGardenSnapshot(backup, SAMPLE_PLANTS, 'Minu kevadplaan', 'et');
      expect(draft.title).toBe('Minu kevadplaan');
      expect(draft.regionLabel).toBe('Tartu');
      expect(draft.bedCount).toBe(1);
      expect(draft.plantCount).toBe(6);

      const serialized = JSON.stringify(draft);
      expect(serialized).not.toContain('Private chore');
      expect(serialized).not.toContain('Private diary');
      expect(serialized).not.toContain('data:image/');
      expect(serialized).not.toContain('58.378');
    });

    it('renders ShareGardenModal and SharedGardenViewer with zero axe violations', async () => {
      const { container: modalContainer } = render(
        wrapWithProviders(<ShareGardenModal isOpen={true} onClose={() => {}} />)
      );
      expect(screen.getByTestId('share_garden_modal')).toBeInTheDocument();
      const modalAxe = await axe(modalContainer);
      expect(modalAxe.violations).toHaveLength(0);

      const sampleRecord: SharedGardenRecord = {
        shareId: 'AbCdEfGhJkMnPqRsTuVwXy23',
        title: 'Tartu Spring Garden',
        regionLabel: 'Tartu',
        seasonYear: 2026,
        bedCount: 1,
        plantCount: 6,
        updatedAtIso: '2026-05-14T10:00:00.000Z',
        snapshot: {
          yardWidthM: 12,
          yardLengthM: 10,
          beds: [
            {
              id: 'bed-1',
              name: 'Greenhouse Bed',
              type: 'raised',
              width: 1.2,
              length: 3,
              x: 1,
              y: 1,
              rotation: 0,
              coverType: 'greenhouse',
              crops: [{ plantId: 'tomato', plantName: 'Tomato', plantIcon: '🍅', count: 6 }]
            }
          ]
        }
      };

      const { container: viewerContainer } = render(
        <SharedGardenViewer
          shareId={sampleRecord.shareId}
          language="en"
          onExitShare={() => {}}
          initialRecord={sampleRecord}
        />
      );
      expect(screen.getByTestId('shared_garden_title')).toHaveTextContent('Tartu Spring Garden');
      const viewerAxe = await axe(viewerContainer);
      expect(viewerAxe.violations).toHaveLength(0);
    });
  });
});

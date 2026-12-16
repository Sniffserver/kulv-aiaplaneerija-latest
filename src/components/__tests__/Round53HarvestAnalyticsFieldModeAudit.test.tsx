import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import type { GardenBed, JournalEntry, Plant, Task } from '../../types';
import {
  calculateCropYieldComparison,
  getMultiSeasonCropMatrix,
  resolveHarvestWeightKg
} from '../../logic/cropYieldComparison';
import { HarvestArchivePanel } from '../journal/HarvestArchivePanel';
import { BedYieldProgressDashboard } from '../journal/BedYieldProgressDashboard';
import { QuickHarvestSheet } from '../dialogs/QuickHarvestSheet';
import { MobileFieldModeSheet } from '../dialogs/MobileFieldModeSheet';
import { stripInlinePhotoForCloud } from '../../services/cloudSyncService';

vi.mock('../../logic/imageCompressor', () => ({
  compressImageFile: vi.fn(async () => ({
    dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==',
    width: 640,
    height: 480,
    originalBytes: 120000,
    compressedBytes: 24000,
    compressionRatio: 0.2
  }))
}));

const TEST_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised',
    icon: '🍅',
    varieties: ['Malle F1'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-10',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 85,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -3,
    companionsGood: ['basiilik'],
    companionsBad: ['kartul'],
    description: 'Klassikaline kasvuhoonetomat.',
    isNordicSuitable: true
  },
  {
    id: 'kurk',
    name: 'Kurk',
    nameEn: 'Cucumber',
    scientificName: 'Cucumis sativus',
    family: 'Kõrvitsalised',
    icon: '🥒',
    varieties: ['Adam F1'],
    optimalSowDateStart: '04-15',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '07-20',
    spacingCm: 40,
    rowSpacingCm: 50,
    depthCm: 2,
    daysToMaturity: 55,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 4,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -2,
    companionsGood: ['till'],
    companionsBad: ['kartul'],
    description: 'Saagikas lühiviljaline kurk.',
    isNordicSuitable: true
  },
  {
    id: 'porgand',
    name: 'Porgand',
    nameEn: 'Carrot',
    scientificName: 'Daucus carota',
    family: 'Sarikalised',
    icon: '🥕',
    varieties: ['Nantes 2'],
    optimalSowDateStart: '04-25',
    optimalPlantOutDate: '04-25',
    optimalHarvestDate: '08-25',
    spacingCm: 5,
    rowSpacingCm: 25,
    depthCm: 1,
    daysToMaturity: 90,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: null,
    greenhouseShiftWeeks: null,
    companionsGood: ['sibul'],
    companionsBad: ['till'],
    description: 'Magus põhjamaine juurvili.',
    isNordicSuitable: true
  }
];

const TEST_BEDS: GardenBed[] = [
  {
    id: 'bed-gh-1',
    name: 'Kasvuhoone A',
    x: 0,
    y: 0,
    width: 1.2,
    length: 3,
    height: 2.2,
    rotation: 0,
    type: 'greenhouse',
    coverType: 'greenhouse',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'cell-1',
        bedId: 'bed-gh-1',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-15'
      }
    ]
  },
  {
    id: 'bed-open-2',
    name: 'Avamaa peenar',
    x: 2,
    y: 0,
    width: 1,
    length: 2.5,
    height: 0.35,
    rotation: 0,
    type: 'raisedBed',
    coverType: 'none',
    notes: '',
    calculatedSunHours: 7.5,
    plantings: []
  }
];

const MULTI_SEASON_JOURNAL: JournalEntry[] = [
  // 2023
  {
    id: 'h-23-1',
    title: 'Tomat',
    content: '2023 tomat',
    category: 'harvest',
    date: '2023-08-12',
    plantId: 'tomat',
    plantName: 'Tomat',
    yieldAmount: 6,
    yieldUnit: 'kg',
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone A'
  },
  // 2024
  {
    id: 'h-24-1',
    title: 'Tomat',
    content: '2024 tomat',
    category: 'harvest',
    date: '2024-08-05',
    plantId: 'tomat',
    plantName: 'Tomat',
    yieldAmount: 8,
    yieldUnit: 'kg',
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone A'
  },
  // 2025 — logged in Estonian ("Tomat") + pieces-only cucumber
  {
    id: 'h-25-1',
    title: 'Tomatisaak',
    content: '2025 tomat',
    category: 'harvest',
    date: '2025-07-28',
    plantId: 'tomat',
    plantName: 'Tomat',
    yieldAmount: 10,
    yieldUnit: 'kg',
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone A'
  },
  {
    id: 'h-25-2',
    title: 'Kurk',
    content: '2025 kurk',
    category: 'harvest',
    date: '2025-07-18',
    plantId: 'kurk',
    plantName: 'Kurk',
    yieldAmount: 4,
    yieldUnit: 'kg',
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone A'
  },
  // 2026 — logged in English ("Tomato") sharing plantId: 'tomat', plus grams and piece-only entries
  {
    id: 'h-26-1',
    title: 'Tomato harvest',
    content: '2026 tomato pick 1',
    category: 'harvest',
    date: '2026-07-20',
    plantId: 'tomat',
    plantName: 'Tomato',
    yieldAmount: 12,
    yieldUnit: 'kg',
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone A'
  },
  {
    id: 'h-26-2',
    title: 'Tomato harvest 2',
    content: '2026 tomato pick 2 in grams',
    category: 'harvest',
    date: '2026-09-10',
    plantId: 'tomat',
    plantName: 'Tomato',
    yieldAmount: 3000,
    yieldUnit: 'g',
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone A'
  },
  {
    id: 'h-26-3',
    title: 'Kurgid (tükikaupa)',
    content: 'Unweighed pieces must not inflate kg',
    category: 'harvest',
    date: '2026-07-22',
    plantId: 'kurk',
    plantName: 'Kurk',
    yieldAmount: 8,
    yieldUnit: 'tk',
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone A'
  },
  {
    id: 'h-26-4',
    title: 'Kurk kaaluga',
    content: 'Pieces with explicit harvestWeightKg',
    category: 'harvest',
    date: '2026-08-02',
    plantId: 'kurk',
    plantName: 'Kurk',
    yieldAmount: 5,
    yieldUnit: 'tk',
    harvestWeightKg: 2,
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone A'
  },
  {
    id: 'h-26-5',
    title: 'Porgand',
    content: 'New crop in 2026',
    category: 'harvest',
    date: '2026-09-01',
    plantId: 'porgand',
    plantName: 'Porgand',
    yieldAmount: 5,
    yieldUnit: 'kg',
    bedId: 'bed-open-2',
    bedName: 'Avamaa peenar'
  }
];

describe('Round 53 — Multi-Season Harvest Analytics, Mobile Field Mode & Launch Audit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Pillar 1: Multi-Season Harvest Analytics & Crop Comparisons', () => {
    it('normalizes kg/g/tk accurately and never treats unweighed pieces as kilograms', () => {
      expect(resolveHarvestWeightKg({ yieldAmount: 5, yieldUnit: 'tk' })).toBe(0);
      expect(resolveHarvestWeightKg({ yieldAmount: 5, yieldUnit: 'tk', harvestWeightKg: 1.75 })).toBe(1.75);
      expect(resolveHarvestWeightKg({ yieldAmount: 750, yieldUnit: 'g' })).toBe(0.75);
      expect(resolveHarvestWeightKg({ yieldAmount: 2.5, yieldUnit: 'kg' })).toBe(2.5);
    });

    it('merges bilingual ET/EN crop entries sharing plantId and computes accurate YoY & multi-season matrix', () => {
      const summaryEn = calculateCropYieldComparison(
        MULTI_SEASON_JOURNAL,
        2026,
        2025,
        'en',
        TEST_PLANTS
      );

      // Tomat (2025: 10 kg) + Tomato (2026: 12 kg + 3000 g = 15 kg) -> single canonical row (+50% more)
      const tomatoRows = summaryEn.rows.filter((r) => r.plantId === 'tomat');
      expect(tomatoRows).toHaveLength(1);
      expect(tomatoRows[0].cropName).toBe('Tomato');
      expect(tomatoRows[0].currentYearKg).toBe(15);
      expect(tomatoRows[0].compareYearKg).toBe(10);
      expect(tomatoRows[0].currentYearPicks).toBe(2);
      expect(tomatoRows[0].avgKgPerPick).toBe(7.5);
      expect(tomatoRows[0].diffPercentage).toBe(50);
      expect(tomatoRows[0].diffText).toBe('+50% more');

      // Cucumber (2026: 8 unweighed tk = 0 kg + 5 tk with harvestWeightKg 2 kg = 2 kg total, 13 pcs)
      const cucumberRow = summaryEn.rows.find((r) => r.plantId === 'kurk');
      expect(cucumberRow).toBeDefined();
      expect(cucumberRow?.currentYearKg).toBe(2);
      expect(cucumberRow?.currentYearPieces).toBe(13);
      expect(cucumberRow?.compareYearKg).toBe(4);
      expect(cucumberRow?.diffPercentage).toBe(-50);

      // 4-season matrix covers 2026, 2025, 2024, 2023
      const matrix = getMultiSeasonCropMatrix(MULTI_SEASON_JOURNAL, {
        language: 'et',
        plants: TEST_PLANTS,
        maxYears: 4
      });
      expect(matrix.years).toEqual([2026, 2025, 2024, 2023]);
      const tomatoMatrix = matrix.rows.find((r) => r.plantId === 'tomat');
      expect(tomatoMatrix?.cropName).toBe('Tomat');
      expect(tomatoMatrix?.totalMultiSeasonKg).toBe(39); // 6 + 8 + 10 + 15
      expect(tomatoMatrix?.peakYear).toBe(2026);
      expect(tomatoMatrix?.earliestMmdd).toBe('07-20');
      expect(tomatoMatrix?.latestMmdd).toBe('09-10');
    });

    it('renders HarvestArchivePanel with search, sort, multi-season matrix, 2-crop spotlight, and passes axe', async () => {
      const { container } = render(
        <HarvestArchivePanel entries={MULTI_SEASON_JOURNAL} plants={TEST_PLANTS} language="en" />
      );

      expect(screen.getByTestId('harvest_multi_season_matrix')).toBeInTheDocument();
      expect(screen.getByTestId('harvest_crop_spotlight')).toBeInTheDocument();

      // Search filters crop comparison table
      const searchInput = screen.getByTestId('harvest_archive_search');
      fireEvent.change(searchInput, { target: { value: 'Carrot' } });
      expect(screen.getAllByText('Carrot').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('1 crop')).toBeInTheDocument();

      // Clear search and test sort control + spotlight swap
      fireEvent.change(searchInput, { target: { value: '' } });
      fireEvent.change(screen.getByTestId('harvest_archive_sort'), { target: { value: 'delta' } });
      fireEvent.change(screen.getByTestId('harvest_spotlight_crop_b'), {
        target: { value: 'plant:porgand' }
      });
      expect(screen.getByTestId('harvest_spotlight_card_b')).toHaveTextContent('Carrot');

      const results = await axe(container);
      expect(results.violations).toHaveLength(0);
    });

    it('supports flexible comparison-year selection in BedYieldProgressDashboard', () => {
      render(
        <BedYieldProgressDashboard
          beds={TEST_BEDS}
          journal={MULTI_SEASON_JOURNAL}
          plants={TEST_PLANTS}
          language="en"
          onOpenQuickHarvest={vi.fn()}
        />
      );

      expect(screen.queryByTestId('yield_compare_year_select')).not.toBeInTheDocument();
      fireEvent.click(screen.getByTestId('yield_compare_toggle'));
      const compareSelect = screen.getByTestId('yield_compare_year_select');
      expect(compareSelect).toBeInTheDocument();

      fireEvent.change(compareSelect, { target: { value: '2024' } });
      expect(screen.getByTestId('yield_compare_toggle')).toHaveTextContent('Compare 2024');
    });
  });

  describe('Pillar 2: Mobile Field Mode & Quick Photo Logging', () => {
    it('attaches compressed photo in QuickHarvestSheet and includes photoUrl in onSaveHarvest', async () => {
      const onSaveHarvest = vi.fn();
      const onClose = vi.fn();

      render(
        <QuickHarvestSheet
          isOpen={true}
          onClose={onClose}
          beds={TEST_BEDS}
          plants={TEST_PLANTS}
          language="en"
          onSaveHarvest={onSaveHarvest}
        />
      );

      const cameraInput = screen.getByTestId('quick_harvest_camera_input') as HTMLInputElement;
      const fakeFile = new File(['jpg-bytes'], 'tomato.jpg', { type: 'image/jpeg' });
      fireEvent.change(cameraInput, { target: { files: [fakeFile] } });

      await waitFor(() => {
        expect(screen.getByTestId('quick_harvest_photo_preview')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTestId('quick_harvest_submit_btn'));
      expect(onSaveHarvest).toHaveBeenCalledTimes(1);
      expect(onSaveHarvest.mock.calls[0][0].photoUrl).toMatch(/^data:image\/jpeg;base64,/);
    });

    it('supports zero-typing photo notes, task check-offs, and harvest launch in MobileFieldModeSheet with zero axe issues', async () => {
      const onSavePhotoNote = vi.fn();
      const onToggleTask = vi.fn();
      const onLaunchQuickHarvest = vi.fn();
      const onClose = vi.fn();

      const tasks: Task[] = [
        {
          id: 'task-1',
          title: 'Kasta kasvuhoonet',
          dueDate: '2026-07-20',
          completed: false,
          category: 'water',
          bedId: 'bed-gh-1',
          bedName: 'Kasvuhoone A',
          createdAt: '2026-07-19T08:00:00.000Z'
        }
      ];

      const { container } = render(
        <MobileFieldModeSheet
          isOpen={true}
          onClose={onClose}
          beds={TEST_BEDS}
          plants={TEST_PLANTS}
          tasks={tasks}
          journal={MULTI_SEASON_JOURNAL}
          language="et"
          onSavePhotoNote={onSavePhotoNote}
          onToggleTask={onToggleTask}
          onLaunchQuickHarvest={onLaunchQuickHarvest}
        />
      );

      // Attach camera photo and save without typing a note (auto-title kicks in)
      const camInput = screen.getByTestId('field_mode_camera_input');
      const photoFile = new File(['img'], 'field.jpg', { type: 'image/jpeg' });
      fireEvent.change(camInput, { target: { files: [photoFile] } });

      await waitFor(() => {
        expect(screen.getByTestId('field_mode_photo_preview')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTestId('field_mode_save_photo_note_btn'));
      expect(onSavePhotoNote).toHaveBeenCalledTimes(1);
      expect(onSavePhotoNote.mock.calls[0][0]).toMatchObject({
        title: 'Kasvuhoone A · Vaatlus',
        category: 'observation',
        bedId: 'bed-gh-1',
        bedName: 'Kasvuhoone A'
      });
      expect(onSavePhotoNote.mock.calls[0][0].photoUrl).toMatch(/^data:image\/jpeg;base64,/);
      expect(screen.getByTestId('field_mode_saved_banner')).toBeInTheDocument();

      // Switch to Tasks tab and check off task
      fireEvent.click(screen.getByTestId('field_mode_tab_tasks'));
      fireEvent.click(screen.getByTestId('field_mode_task_task-1'));
      expect(onToggleTask).toHaveBeenCalledWith('task-1');

      // Switch to Harvest tab and launch quick harvest for active bed
      fireEvent.click(screen.getByTestId('field_mode_tab_harvest'));
      fireEvent.click(screen.getByTestId('field_mode_launch_harvest_btn'));
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onLaunchQuickHarvest).toHaveBeenCalledWith('bed-gh-1');

      // Accessibility audit on photo tab
      fireEvent.click(screen.getByTestId('field_mode_tab_photo'));
      const results = await axe(container);
      expect(results.violations).toHaveLength(0);
    });
  });

  describe('Pillar 3: Final Production Launch Audit & Sync Safety', () => {
    it('verifies all manifest.json icons exist in public/', () => {
      const publicDir = path.resolve(process.cwd(), 'public');
      const manifestRaw = fs.readFileSync(path.join(publicDir, 'manifest.json'), 'utf8');
      const manifest = JSON.parse(manifestRaw) as {
        icons: Array<{ src: string }>;
        shortcuts?: Array<{ icons?: Array<{ src: string }> }>;
      };

      expect(manifest.icons.length).toBeGreaterThanOrEqual(4);
      for (const icon of manifest.icons) {
        const rel = icon.src.replace(/^\//, '');
        expect(fs.existsSync(path.join(publicDir, rel))).toBe(true);
      }
      for (const shortcut of manifest.shortcuts || []) {
        for (const icon of shortcut.icons || []) {
          const rel = icon.src.replace(/^\//, '');
          expect(fs.existsSync(path.join(publicDir, rel))).toBe(true);
        }
      }
    });

    it('verifies server.ts permits same-origin camera capture and disables caching on health probes', () => {
      const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
      expect(serverSrc).toContain("Permissions-Policy', 'camera=(self), microphone=(), geolocation=(self)'");
      expect(serverSrc).toMatch(/app\.get\('\/health'[\s\S]*?Cache-Control', 'no-store'/);
      expect(serverSrc).toMatch(/app\.get\('\/readyz'[\s\S]*?Cache-Control', 'no-store'/);
    });

    it('strips inline data:image photo blobs from main journal sync payloads', () => {
      const entryWithInlinePhoto: JournalEntry = {
        id: 'j-photo-1',
        title: 'Kasvuhoone A · Vaatlus',
        content: 'Põllufoto',
        category: 'observation',
        date: '2026-07-21',
        photoUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
      };

      const stripped = stripInlinePhotoForCloud(entryWithInlinePhoto);
      expect(stripped.photoUrl).toBeNull();
    });
  });
});

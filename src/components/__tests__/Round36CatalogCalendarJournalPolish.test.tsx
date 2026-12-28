import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { CompanionMatrixExplorer } from '../plants/CompanionMatrixExplorer';
import { PlantDetailDialog } from '../dialogs/PlantDetailDialog';
import { WeeklyTaskScheduler } from '../calendar/WeeklyTaskScheduler';
import { WateringFeedingPanel } from '../calendar/WateringFeedingPanel';
import { HarvestArchivePanel } from '../journal/HarvestArchivePanel';
import { JournalScreen } from '../../screens/JournalScreen';
import { DEFAULT_PLANTS as INITIAL_PLANTS } from '../../data/defaultPlants';
import type { GardenBed, JournalEntry, Plant } from '../../types';

const mockGardenState: {
  language: 'et' | 'en';
  plants: Plant[];
  beds: GardenBed[];
  journal: JournalEntry[];
  tasks: any[];
  weather: any;
  addTask: ReturnType<typeof vi.fn>;
  addJournalEntry: ReturnType<typeof vi.fn>;
  deleteJournalEntry: ReturnType<typeof vi.fn>;
  exportBackup: ReturnType<typeof vi.fn>;
} = {
  language: 'en',
  plants: INITIAL_PLANTS,
  beds: [
    {
      id: 'bed-gh-1',
      name: 'Kasvuhoone Lõuna',
      type: 'greenhouse',
      coverType: 'greenhouse',
      x: 0,
      y: 0,
      width: 2,
      length: 3,
      height: 2.2,
      rotation: 0,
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
    }
  ],
  journal: [
    {
      id: 'j-1',
      title: 'Kõrvitsa saak',
      content: 'Esimesed suured viljad kasvuhoone kõrvalt',
      category: 'harvest',
      date: '2026-08-18',
      plantId: 'korvits',
      plantName: 'Kõrvits',
      bedId: 'bed-gh-1',
      bedName: 'Kasvuhoone Lõuna',
      yieldAmount: 4.5,
      yieldUnit: 'kg',
      harvestWeightKg: 4.5,
      photoUrl: 'https://example.com/pumpkin.jpg'
    },
    {
      id: 'j-2',
      title: 'Morning dew observation',
      content: 'Checked tomato leaves in greenhouse',
      category: 'observation',
      date: '2026-07-10',
      plantId: 'tomat',
      plantName: 'Tomato',
      bedId: 'bed-gh-1',
      bedName: 'Kasvuhoone Lõuna'
    }
  ],
  tasks: [],
  weather: { timezone: 'Europe/Tallinn' },
  addTask: vi.fn(),
  addJournalEntry: vi.fn(),
  deleteJournalEntry: vi.fn(),
  exportBackup: vi.fn()
};

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => mockGardenState
}));

describe('Round 36 — Catalog, Calendar, Journal & Touch Polish', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGardenState.language = 'en';
  });

  it('CompanionMatrixExplorer supports Estonian diacritic-insensitive neighbor search and direct pair crop inspection', async () => {
    const onSelectPlant = vi.fn();
    const { container } = render(
      <CompanionMatrixExplorer plants={INITIAL_PLANTS} language="et" onSelectPlant={onSelectPlant} />
    );

    // Direct inspect buttons from pair comparison verdict
    const inspectA = screen.getByTestId('companion_inspect_crop_a');
    fireEvent.click(inspectA);
    expect(onSelectPlant).toHaveBeenCalledTimes(1);

    // Diacritic-insensitive neighbor lookup ("kuuslauk" -> "Küüslauk")
    const searchInput = screen.getByTestId('companion_neighbor_search_input');
    fireEvent.change(searchInput, { target: { value: 'kuuslauk' } });
    expect(screen.getByTestId('companion_matrix_row_kuuslauk')).toBeTruthy();

    // Clear search button restores list
    fireEvent.click(screen.getByTestId('companion_neighbor_search_clear'));
    expect((searchInput as HTMLInputElement).value).toBe('');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('PlantDetailDialog restores keyboard focus to the triggering element on Escape dismiss', async () => {
    const samplePlant = INITIAL_PLANTS[0];

    const Harness: React.FC = () => {
      const [selected, setSelected] = useState<Plant | null>(null);
      return (
        <div>
          <button type="button" data-testid="open_plant_trigger" onClick={() => setSelected(samplePlant)}>
            Open Plant
          </button>
          <PlantDetailDialog plant={selected} onDismiss={() => setSelected(null)} />
        </div>
      );
    };

    const { container } = render(<Harness />);
    const trigger = screen.getByTestId('open_plant_trigger');
    trigger.focus();
    fireEvent.click(trigger);

    expect(screen.getByTestId('plant_detail_dialog')).toBeTruthy();
    const results = await axe(container);
    expect(results.violations).toEqual([]);

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('plant_detail_dialog')).toBeNull();
    });
    expect(document.activeElement).toBe(trigger);
  });

  it('WeeklyTaskScheduler supports ArrowRight/ArrowLeft week stepping and shows Back to This Week cue', async () => {
    const { container } = render(
      <WeeklyTaskScheduler
        beds={mockGardenState.beds}
        allPlants={INITIAL_PLANTS}
        tasks={[]}
        springFrostDate="05-20"
        autumnFrostDate="09-25"
        todayIso="2026-05-18"
        dailyForecast={[]}
        language="en"
        onAddTask={vi.fn(() => 't-1')}
        onAddTasksBatch={vi.fn(() => ['t-1'])}
        onToggleTask={vi.fn()}
        onDeleteTask={vi.fn()}
        onRescheduleTask={vi.fn()}
        onRemoveTasksByIds={vi.fn()}
      />
    );

    const todayBtn = screen.getByTestId('weekly_jump_today_btn');
    expect(todayBtn.textContent).toContain('This Week');

    const weekStrip = screen.getByRole('group', { name: 'Season weeks' });
    fireEvent.keyDown(weekStrip, { key: 'ArrowRight' });
    expect(screen.getByTestId('weekly_jump_today_btn').textContent).toContain('Back to This Week');

    fireEvent.keyDown(weekStrip, { key: 'ArrowLeft' });
    expect(screen.getByTestId('weekly_jump_today_btn').textContent).toContain('This Week');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('WateringFeedingPanel schedules single-bed care tasks and passes accessibility audit', async () => {
    const onAddTasksBatch = vi.fn();
    const { container } = render(
      <WateringFeedingPanel
        beds={mockGardenState.beds}
        plants={INITIAL_PLANTS}
        tasks={[]}
        dailyForecast={[
          { date: '2026-07-01', dayName: 'Wed', tempMax: 26, tempMin: 14, precipitationSum: 0, weatherCode: 0, weatherDescription: 'Clear', icon: '☀️' }
        ]}
        soilType="sandy"
        todayIso="2026-07-01"
        language="en"
        onSelectSoilType={vi.fn()}
        onAddTasksBatch={onAddTasksBatch}
      />
    );

    const bedScheduleBtn = screen.getByTestId('care_bed_schedule_btn_bed-gh-1');
    fireEvent.click(bedScheduleBtn);
    expect(onAddTasksBatch).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('care_schedule_feedback').textContent).toContain('Kasvuhoone Lõuna');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('JournalScreen supports diacritic+bed search, category counts, Escape-dismissable export/lightbox with focus restore, and bilingual delete modal', async () => {
    const { container } = render(<JournalScreen onOpenAddEntry={vi.fn()} />);

    // Secondary filters and timeline chart start collapsed for a calm feed-first view
    expect(screen.queryByTestId('journal_secondary_tools_panel')).toBeNull();
    fireEvent.click(screen.getByTestId('journal_secondary_tools_toggle'));

    // Category tabs show inline counts
    expect(screen.getByTestId('journal_category_tab_all').textContent).toContain('2');
    expect(screen.getByTestId('journal_category_tab_harvest').textContent).toContain('1');

    // Diacritic-insensitive search ("korvits" matches "Kõrvitsa saak")
    const searchInput = screen.getByTestId('journal_search_input');
    fireEvent.change(searchInput, { target: { value: 'korvits' } });
    expect(screen.getByTestId('journal_card_j-1')).toBeTruthy();
    expect(screen.queryByTestId('journal_card_j-2')).toBeNull();

    // Bed-name search ("louna" matches "Kasvuhoone Lõuna")
    fireEvent.change(searchInput, { target: { value: 'louna' } });
    expect(screen.getByTestId('journal_card_j-1')).toBeTruthy();
    expect(screen.getByTestId('journal_card_j-2')).toBeTruthy();
    fireEvent.click(screen.getByTestId('journal_search_clear_btn'));

    // Export menu Escape dismissal restores toggle focus
    const exportToggle = screen.getByTestId('journal_export_menu_toggle');
    fireEvent.click(exportToggle);
    expect(screen.getByTestId('export_csv_btn')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('export_csv_btn')).toBeNull();
    expect(document.activeElement).toBe(exportToggle);

    // Photo Lightbox opens with bilingual aria-label, closes on Escape, and restores focus
    const photoBtn = screen.getByTestId('journal_photo_btn_j-1');
    photoBtn.focus();
    fireEvent.click(photoBtn);
    const lightbox = screen.getByTestId('journal_photo_lightbox');
    expect(lightbox.getAttribute('aria-label')).toContain('Enlarged photo');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('journal_photo_lightbox')).toBeNull();
    });
    expect(document.activeElement).toBe(photoBtn);

    // Bilingual English delete confirmation modal
    fireEvent.click(screen.getByRole('button', { name: /Delete entry Kõrvitsa saak/i }));
    expect(screen.getByText('Delete journal entry')).toBeTruthy();
    expect(screen.getByText(/Are you sure you want to delete/i)).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('HarvestArchivePanel syncs years when entries update and passes accessibility audit', async () => {
    const { container, rerender } = render(
      <HarvestArchivePanel
        entries={[
          {
            id: 'h-2022',
            title: 'Tomat 2022',
            content: '',
            category: 'harvest',
            date: '2022-08-12',
            plantName: 'Tomat',
            yieldAmount: 3.2,
            yieldUnit: 'kg',
            harvestWeightKg: 3.2
          }
        ]}
        language="en"
      />
    );

    const yearSelect = screen.getByTestId('harvest_archive_year_select') as HTMLSelectElement;
    fireEvent.change(yearSelect, { target: { value: '2022' } });
    expect(yearSelect.value).toBe('2022');

    rerender(
      <HarvestArchivePanel
        entries={[
          {
            id: 'h-2027',
            title: 'Tomat 2027',
            content: '',
            category: 'harvest',
            date: '2027-08-12',
            plantName: 'Tomat',
            yieldAmount: 5.0,
            yieldUnit: 'kg',
            harvestWeightKg: 5.0
          }
        ]}
        language="en"
      />
    );

    await waitFor(() => {
      expect((screen.getByTestId('harvest_archive_year_select') as HTMLSelectElement).value).toBe('2027');
    });

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});

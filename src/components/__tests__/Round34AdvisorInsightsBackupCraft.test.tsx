import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenAdvisorDialog } from '../dialogs/GardenAdvisorDialog';
import { BedYieldProgressDashboard } from '../journal/BedYieldProgressDashboard';
import { SettingsModal } from '../SettingsModal';
import { GardenProvider } from '../../context/GardenContext';
import { AuthProvider } from '../../context/AuthContext';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import type { AppSettings, GardenBed, JournalEntry, WeatherInfo } from '../../types';

const SAMPLE_SETTINGS: AppSettings = {
  locationName: 'Tallinn',
  lat: 59.437,
  lng: 24.754,
  springFrostDate: '05-20',
  autumnFrostDate: '09-25',
  yardWidthM: 12,
  yardLengthM: 16,
  northAngle: 0,
  themeMode: 'light',
  language: 'et',
  advancedMode: false
};

const SAMPLE_WEATHER: WeatherInfo = {
  locationName: 'Tallinn',
  lat: 59.437,
  lng: 24.754,
  temperature: 13.5,
  tempMax: 15,
  tempMin: 1,
  relativeHumidity: 68,
  precipitation: 0.4,
  windSpeed: 4.2,
  weatherDescription: 'Vahelduv pilvisus',
  icon: 'partly-cloudy',
  alerts: [],
  tips: [],
  timezone: 'Europe/Tallinn',
  dailyForecast: [
    {
      date: '2026-05-14',
      dayName: 'Neljapäev',
      tempMax: 15,
      tempMin: 1,
      weatherCode: 2,
      weatherDescription: 'Vahelduv pilvisus',
      icon: 'partly-cloudy',
      precipitationSum: 0.4,
      precipitationProbability: 20
    }
  ]
};

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed-tomato',
    name: 'Kasvuhoone lõunapeenar',
    type: 'greenhouse',
    coverType: 'greenhouse',
    x: 0,
    y: 0,
    length: 2,
    width: 1,
    height: 0.3,
    rotation: 0,
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'p1',
        bedId: 'bed-tomato',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        count: 4,
        year: 2026,
        dateAdded: '2026-05-01'
      }
    ]
  },
  {
    id: 'bed-herbs',
    name: 'Ürdikast',
    type: 'raisedBed',
    coverType: 'none',
    x: 3,
    y: 0,
    length: 1,
    width: 1,
    height: 0.4,
    rotation: 0,
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      {
        id: 'p2',
        bedId: 'bed-herbs',
        plantId: 'salat',
        plantName: 'Salat',
        plantIcon: '🥬',
        gridX: 0,
        gridY: 0,
        count: 6,
        year: 2026,
        dateAdded: '2026-05-02'
      }
    ]
  }
];

const SAMPLE_JOURNAL: JournalEntry[] = [
  {
    id: 'j-2026-1',
    date: '2026-07-10',
    title: 'Saagikoristus: Tomat',
    content: 'Esimesed küpsed tomatid.',
    category: 'harvest',
    bedId: 'bed-tomato',
    bedName: 'Kasvuhoone lõunapeenar',
    plantId: 'tomat',
    plantName: 'Tomat',
    yieldAmount: 4.0,
    yieldUnit: 'kg',
    harvestWeightKg: 4.0,
    harvestQuality: 'excellent'
  },
  {
    id: 'j-2026-2',
    date: '2026-07-14',
    title: 'Saagikoristus: Salat',
    content: 'Krõbe salat.',
    category: 'harvest',
    bedId: 'bed-herbs',
    bedName: 'Ürdikast',
    plantId: 'salat',
    plantName: 'Salat',
    yieldAmount: 2.5,
    yieldUnit: 'kg',
    harvestWeightKg: 2.5,
    harvestQuality: 'good'
  },
  {
    id: 'j-2025-1',
    date: '2025-07-12',
    title: 'Saagikoristus: Tomat',
    content: 'Eelmise aasta saak.',
    category: 'harvest',
    bedId: 'bed-tomato',
    bedName: 'Kasvuhoone lõunapeenar',
    plantId: 'tomat',
    plantName: 'Tomat',
    yieldAmount: 5.0,
    yieldUnit: 'kg',
    harvestWeightKg: 5.0,
    harvestQuality: 'good'
  }
];

describe('Round 34 — AI Garden Advisor, Harvest Insights, and Backup Safety', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('GardenAdvisorDialog submits garden context, renders actionable steps, adds tasks in one tap, and passes axe', async () => {
    const onAddTask = vi.fn();
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/garden-advisor/quota')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              tier: 'free',
              used: 0,
              limit: 3,
              remaining: 3,
              monthKey: '2026-05'
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            summary:
              'Kuna järgmistel öödel langeb temperatuur 1°C-ni, kata kasvuhoone tomatid ööseks kattelooriga ja kasta hommikuti.',
            actions: [
              {
                title: 'Pane ööseks kasvuhoonesse topelt katteloor',
                rationale: 'Kaitseb noori tomatitaimi varajase öökülma eest.',
                category: 'general',
                dueInDays: 0,
                bedName: 'Kasvuhoone lõunapeenar'
              }
            ],
            cautions: ['Väldi õhtust kastmist enne külma ööd.'],
            followUpSuggestions: ['Millal tomatid kasvuhoones toestada?'],
            analyzedAt: '2026-05-14T08:00:00.000Z'
          }),
          {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'X-Kulv-Advisor-Tier': 'free',
              'X-Kulv-Advisor-Used': '1',
              'X-Kulv-Advisor-Limit': '3',
              'X-Kulv-Advisor-Remaining': '2',
              'X-Kulv-Advisor-Month': '2026-05'
            }
          }
        )
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(
      <GardenAdvisorDialog
        isOpen={true}
        onClose={vi.fn()}
        beds={SAMPLE_BEDS}
        plants={DEFAULT_PLANTS}
        journal={SAMPLE_JOURNAL}
        settings={SAMPLE_SETTINGS}
        weather={SAMPLE_WEATHER}
        language="et"
        onAddTask={onAddTask}
      />
    );

    expect(screen.getByTestId('garden_advisor_context_line').textContent).toContain('Tallinn');
    expect(screen.getByTestId('garden_advisor_context_line').textContent).toContain('2 peenart');

    fireEvent.click(screen.getByTestId('garden_advisor_prompt_frost_water'));

    await waitFor(() => {
      expect(screen.getByTestId('garden_advisor_result')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/garden-advisor',
      expect.objectContaining({ method: 'POST' })
    );
    expect(screen.getByText(/kattelooriga/i)).toBeInTheDocument();
    expect(screen.getByText(/Väldi õhtust kastmist/i)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('garden_advisor_add_task_0'));
    expect(onAddTask).toHaveBeenCalledWith(
      'Pane ööseks kasvuhoonesse topelt katteloor',
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      'general',
      { bedName: 'Kasvuhoone lõunapeenar' }
    );
    expect(screen.getByTestId('garden_advisor_task_notice')).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('GardenAdvisorDialog surfaces real API errors cleanly without fabricated advice', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/garden-advisor/quota')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                tier: 'free',
                used: 2,
                limit: 3,
                remaining: 1,
                monthKey: '2026-05'
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            )
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: 'AI advisor quota was temporarily reached.',
              code: 'QUOTA_EXCEEDED'
            }),
            { status: 429, headers: { 'Content-Type': 'application/json' } }
          )
        );
      })
    );

    render(
      <GardenAdvisorDialog
        isOpen={true}
        onClose={vi.fn()}
        beds={SAMPLE_BEDS}
        plants={DEFAULT_PLANTS}
        journal={SAMPLE_JOURNAL}
        settings={SAMPLE_SETTINGS}
        weather={SAMPLE_WEATHER}
        language="en"
        onAddTask={vi.fn()}
      />
    );

    fireEvent.change(screen.getByTestId('garden_advisor_input'), {
      target: { value: 'How often should I water greenhouse tomatoes?' }
    });
    fireEvent.click(screen.getByTestId('garden_advisor_submit_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('garden_advisor_error')).toBeInTheDocument();
    });
    expect(screen.getByTestId('garden_advisor_error').textContent).toContain('quota');
    expect(screen.queryByTestId('garden_advisor_result')).not.toBeInTheDocument();
  });

  it('BedYieldProgressDashboard supports leaderboard sorting, YoY delta, progressbar ARIA, CSV notice, and passes axe', async () => {
    const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-csv');
    const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const { container } = render(
      <BedYieldProgressDashboard
        beds={SAMPLE_BEDS}
        journal={SAMPLE_JOURNAL}
        plants={DEFAULT_PLANTS}
        language="en"
        onOpenQuickHarvest={vi.fn()}
      />
    );

    // Ensure 2026 season is selected
    fireEvent.change(screen.getByTestId('yield_year_select'), { target: { value: '2026' } });

    // Default sort is total kg: bed-tomato (4.0 kg) before bed-herbs (2.5 kg)
    const getRowOrder = () =>
      Array.from(container.querySelectorAll('[data-testid^="yield_bed_row_"]')).map((el) =>
        el.getAttribute('data-testid')
      );
    expect(getRowOrder()).toEqual(['yield_bed_row_bed-tomato', 'yield_bed_row_bed-herbs']);

    // Switch sort to kg/m² efficiency: bed-herbs (2.5 kg / 1 m² = 2.50) beats bed-tomato (4.0 kg / 2 m² = 2.00)
    fireEvent.change(screen.getByTestId('yield_sort_select'), {
      target: { value: 'efficiency' }
    });
    expect(getRowOrder()).toEqual(['yield_bed_row_bed-herbs', 'yield_bed_row_bed-tomato']);

    // Enable Compare 2025 -> displays +1.50 kg vs 2025 delta (6.50 kg vs 5.00 kg)
    expect(screen.queryByTestId('yield_yoy_delta')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('yield_compare_toggle'));
    expect(screen.getByTestId('yield_yoy_delta').textContent).toContain('+1.50 kg vs 2025');

    // Progress bars expose proper ARIA semantics
    const progressbars = screen.getAllByRole('progressbar');
    expect(progressbars.length).toBe(2);
    expect(progressbars[0]).toHaveAttribute('aria-valuemin', '0');
    expect(progressbars[0]).toHaveAttribute('aria-valuemax', '100');

    // CSV export shows confirmation status notice
    fireEvent.click(screen.getByTestId('yield_export_csv_btn'));
    expect(createObjectURLSpy).toHaveBeenCalled();
    expect(revokeObjectURLSpy).toHaveBeenCalled();
    expect(screen.getByTestId('yield_csv_notice').textContent).toContain('Exported 2026');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('SettingsModal shows two-step backup restore preview before overwriting data and passes axe', async () => {
    const { container } = render(
      <AuthProvider>
        <GardenProvider>
          <SettingsModal isOpen={true} onClose={vi.fn()} initialTab="data" />
        </GardenProvider>
      </AuthProvider>
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();

    const validBackupJson = JSON.stringify({
      version: '2.0.0',
      exportedAt: '2026-05-10T10:00:00.000Z',
      beds: SAMPLE_BEDS,
      journal: SAMPLE_JOURNAL,
      tasks: [],
      settings: SAMPLE_SETTINGS
    });

    const file = new File([validBackupJson], 'kulv-backup-2026.json', {
      type: 'application/json'
    });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByTestId('backup_restore_preview')).toBeInTheDocument();
    });

    const preview = screen.getByTestId('backup_restore_preview');
    expect(preview.textContent).toContain('kulv-backup-2026.json');
    expect(preview.textContent).toContain('2026-05-10');
    expect(preview.textContent).toContain('2 peenart');
    expect(preview.textContent).toContain('3 kirjet');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);

    // Cancel dismisses preview safely
    fireEvent.click(screen.getByTestId('cancel_backup_restore_btn'));
    expect(screen.queryByTestId('backup_restore_preview')).not.toBeInTheDocument();
  });
});

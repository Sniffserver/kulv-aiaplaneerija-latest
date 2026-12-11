import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { ConfirmDeleteDialog } from '../dialogs/ConfirmDeleteDialog';
import { QuickHarvestSheet } from '../dialogs/QuickHarvestSheet';
import { BedHistoryEditorSheet } from '../dialogs/BedHistoryEditorSheet';
import { AddSuccessionDialog } from '../dialogs/AddSuccessionDialog';
import { PlantDetailDialog } from '../dialogs/PlantDetailDialog';
import { WeatherWidget } from '../WeatherWidget';
import { WeatherChart } from '../WeatherChart';
import { JournalTimelineChart } from '../JournalTimelineChart';
import { PlantGrowthProgressChart } from '../PlantGrowthProgressChart';
import { EstonianLegalCenterModal } from '../legal/EstonianLegalCenterModal';
import { PrivacyStorageNoticeBar } from '../legal/PrivacyStorageNoticeBar';
import { GardenAdvisorDialog } from '../dialogs/GardenAdvisorDialog';
import { PlantClinicPanel } from '../journal/PlantClinicPanel';
import { GardenBinderPrintDialog } from '../dialogs/GardenBinderPrintDialog';
import { SeasonalSowingPrintDialog } from '../dialogs/SeasonalSowingPrintDialog';
import { MobileCellSheet } from '../MobileCellSheet';
import type { AppSettings, BedPlantingCell, GardenBed, JournalEntry, Plant, WeatherInfo } from '../../types';

const SAMPLE_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised',
    icon: '🍅',
    varieties: ['Malle F1'],
    daysToMaturity: 75,
    spacingCm: 50,
    rowSpacingCm: 70,
    depthCm: 1,
    sunNeed: 'full',
    sunHoursMin: 7,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -2,
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '07-25',
    companionsGood: ['basiilik'],
    companionsBad: ['kartul'],
    description: 'Päikeseline kasvuhoonetomat.',
    isNordicSuitable: true
  },
  {
    id: 'basiilik',
    name: 'Basiilik',
    nameEn: 'Sweet Basil',
    scientificName: 'Ocimum basilicum',
    family: 'Huulõielised',
    icon: '🌿',
    varieties: ['Genovese'],
    daysToMaturity: 55,
    spacingCm: 25,
    rowSpacingCm: 30,
    depthCm: 0.5,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 6,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -1,
    optimalSowDateStart: '04-01',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '06-25',
    companionsGood: ['tomat'],
    companionsBad: [],
    description: 'Aromaatne ürt tomati kõrvale.',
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
    daysToMaturity: 80,
    spacingCm: 5,
    rowSpacingCm: 25,
    depthCm: 1.5,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: null,
    greenhouseShiftWeeks: null,
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-20',
    optimalHarvestDate: '07-15',
    companionsGood: ['sibul'],
    companionsBad: [],
    description: 'Magus avamaaporgand.',
    isNordicSuitable: true
  }
];

const SAMPLE_CELL: BedPlantingCell = {
  id: 'cell-1',
  bedId: 'bed-1',
  plantId: 'tomat',
  plantName: 'Tomat',
  plantIcon: '🍅',
  gridX: 1,
  gridY: 1,
  year: 2026,
  dateAdded: '2026-05-15'
};

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed-1',
    name: 'Lõunapeenar',
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    plantings: [SAMPLE_CELL]
  }
];

const SAMPLE_SETTINGS: AppSettings = {
  locationName: 'Tartu',
  lat: 58.38,
  lng: 26.72,
  soilType: 'loam',
  springFrostDate: '05-20',
  autumnFrostDate: '09-25',
  yardWidthM: 12,
  yardLengthM: 16,
  northAngle: 0,
  themeMode: 'light',
  language: 'en'
};

const SAMPLE_WEATHER: WeatherInfo = {
  locationName: 'Tartu',
  lat: 58.38,
  lng: 26.72,
  temperature: 14,
  apparentTemperature: 13,
  tempMax: 17,
  tempMin: 1,
  relativeHumidity: 65,
  windSpeed: 3.2,
  precipitation: 0,
  weatherDescription: 'Partly cloudy',
  icon: '⛅',
  isLive: true,
  lastUpdated: '10:30',
  tips: ['Water deeply in the morning.'],
  alerts: [
    {
      id: 'alert-frost-1',
      severity: 'high',
      title: 'Frost alert',
      advice: 'Cover tender crops with frost fleece tonight.',
      affectedCrops: 'Tomato, Basil'
    }
  ],
  dailyForecast: [
    {
      date: '2026-05-18',
      dayName: 'Mon',
      tempMax: 17,
      tempMin: 5,
      weatherCode: 0,
      precipitationSum: 0,
      precipitationProbability: 10,
      weatherDescription: 'Sunny',
      icon: '☀️',
      frostRisk: 'none'
    },
    {
      date: '2026-05-19',
      dayName: 'Tue',
      tempMax: 11,
      tempMin: -1,
      weatherCode: 71,
      precipitationSum: 2.4,
      precipitationProbability: 65,
      weatherDescription: 'Cold clear night',
      icon: '❄️',
      frostRisk: 'moderate'
    }
  ],
  hourlyForecast: [
    { time: '12:00', hour: '12', temp: 14 },
    { time: '15:00', hour: '15', temp: 17 }
  ]
};

const SAMPLE_JOURNAL: JournalEntry[] = [
  {
    id: 'j-1',
    date: '2026-07-18',
    title: 'First tomato harvest',
    content: 'Sweet ripe tomatoes',
    category: 'harvest',
    plantId: 'tomat',
    plantName: 'Tomat',
    bedId: 'bed-1',
    bedName: 'Lõunapeenar',
    yieldAmount: 1.5,
    yieldUnit: 'kg',
    harvestWeightKg: 1.5
  }
];

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => ({
    language: 'en',
    beds: SAMPLE_BEDS,
    plants: SAMPLE_PLANTS,
    journal: SAMPLE_JOURNAL,
    weather: SAMPLE_WEATHER,
    settings: SAMPLE_SETTINGS
  })
}));

vi.mock('../../context/CloudSyncContext', () => ({
  useCloudSync: () => ({
    cloudClinicUsed: 0,
    entitlementsRevision: 0,
    recordClinicUsageToCloud: vi.fn()
  })
}));

vi.mock('recharts', () => {
  const MockContainer = ({ children }: any) => <div data-testid="mock_recharts_container">{children}</div>;
  const MockPassthrough = ({ children }: any) => <svg aria-hidden="true">{children}</svg>;
  const MockLine = ({ dataKey, name }: any) => (
    <g data-testid={`recharts_line_${dataKey}`} data-name={name} />
  );
  const MockNull = () => null;
  return {
    ResponsiveContainer: MockContainer,
    AreaChart: MockPassthrough,
    ComposedChart: MockPassthrough,
    Area: MockNull,
    Bar: MockNull,
    Line: MockLine,
    XAxis: MockNull,
    YAxis: MockNull,
    Tooltip: MockNull,
    CartesianGrid: MockNull,
    Legend: MockNull,
    ReferenceLine: MockNull
  };
});

describe('Round 39 — Sheets, Charts, AI/Legal & Printable Field Sheets Polish', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('ConfirmDeleteDialog uses alertdialog semantics, focuses Cancel safely, and passes axe', async () => {
    const onCancel = vi.fn();
    const { container } = render(
      <ConfirmDeleteDialog
        isOpen
        title="Delete bed?"
        message="This will remove the garden bed permanently."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />
    );

    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toBeTruthy();

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
    });

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('QuickHarvestSheet preserves manual crop selection without snapping back to bed default', async () => {
    const onSaveHarvest = vi.fn();
    const { container } = render(
      <QuickHarvestSheet
        isOpen
        onClose={vi.fn()}
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        initialBedId="bed-1"
        language="en"
        onSaveHarvest={onSaveHarvest}
      />
    );

    const cropSelect = screen.getByTestId('quick_harvest_plant_select') as HTMLSelectElement;
    expect(cropSelect.value).toBe('tomat');

    fireEvent.change(cropSelect, { target: { value: 'porgand' } });
    expect(cropSelect.value).toBe('porgand');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('BedHistoryEditorSheet supports roving keyboard navigation across year tabs', () => {
    render(
      <BedHistoryEditorSheet
        isOpen
        onClose={vi.fn()}
        bed={SAMPLE_BEDS[0]}
        selectedYear={2026}
        historyRecords={[]}
        allPlants={SAMPLE_PLANTS}
        language="en"
        onSaveYearHistory={vi.fn()}
      />
    );

    const year2025Tab = screen.getByTestId('bed_history_year_2025');
    const year2024Tab = screen.getByTestId('bed_history_year_2024');
    const year2022Tab = screen.getByTestId('bed_history_year_2022');

    expect(year2025Tab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(year2025Tab, { key: 'ArrowRight' });
    expect(year2024Tab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(year2024Tab, { key: 'End' });
    expect(year2022Tab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(year2022Tab, { key: 'Home' });
    expect(year2025Tab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel')).toBeTruthy();
  });

  it('AddSuccessionDialog validates MM-DD dates inline, localizes in English, and closes on Escape', async () => {
    const onClose = vi.fn();
    const { container } = render(
      <AddSuccessionDialog
        isOpen
        onClose={onClose}
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        targetYear={2026}
        language="en"
      />
    );

    const sowInput = screen.getByLabelText(/sowing \/ plant out/i) as HTMLInputElement;
    fireEvent.change(sowInput, { target: { value: '99-99' } });

    const submitBtn = screen.getByTestId('add_succession_submit_btn');
    fireEvent.click(submitBtn);

    expect(screen.getByTestId('add_succession_date_error')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('PlantDetailDialog supports roving keyboard tabs and English encyclopedia labels', () => {
    render(
      <PlantDetailDialog
        plant={SAMPLE_PLANTS[0]}
        onDismiss={vi.fn()}
      />
    );

    const cultivationTab = screen.getByTestId('plant_detail_tab_cultivation');
    const habitatTab = screen.getByTestId('plant_detail_tab_habitat');

    expect(cultivationTab.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(cultivationTab, { key: 'ArrowRight' });
    expect(habitatTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel')).toBeTruthy();
  });

  it('WeatherWidget renders spoken day labels, polite day summary, and frost alerts with role=alert', () => {
    render(
      <WeatherWidget
        weather={SAMPLE_WEATHER}
        isLoading={false}
        onRefresh={vi.fn()}
        language="en"
      />
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    const day0 = screen.getByTestId('weather_forecast_day_0');
    expect(day0.getAttribute('aria-label')).toContain('Mon');
    expect(day0.getAttribute('aria-label')).toContain('17°C');

    fireEvent.click(day0);
    const summary = screen.getByTestId('weather_selected_day_summary');
    expect(summary.getAttribute('aria-live')).toBe('polite');
  });

  it('WeatherChart renders accessible chart summary and honest empty state when daily forecast is empty', () => {
    render(
      <WeatherChart
        weather={{ ...SAMPLE_WEATHER, dailyForecast: [] }}
        language="en"
      />
    );

    const dailyTab = screen.getByTestId('weather_chart_mode_daily');
    fireEvent.click(dailyTab);
    expect(screen.getByTestId('weather_chart_daily_empty')).toBeTruthy();
  });

  it('JournalTimelineChart shows honest no-baseline note instead of synthetic 0.88 curve and localizes English crop names', () => {
    render(
      <JournalTimelineChart
        entries={SAMPLE_JOURNAL}
        plants={SAMPLE_PLANTS}
        language="en"
      />
    );

    const compareBtn = screen.getByTestId('toggle_compare_previous_year');
    fireEvent.click(compareBtn);
    expect(screen.getByTestId('season_yoy_no_baseline_note')).toBeTruthy();
    expect(screen.queryByTestId('recharts_line_previousYearKg')).toBeNull();
    expect(screen.getByRole('tabpanel')).toBeTruthy();
  });

  it('PlantGrowthProgressChart localizes title and supports roving keyboard navigation across 5 stages', () => {
    render(
      <PlantGrowthProgressChart
        planting={SAMPLE_CELL}
        plant={SAMPLE_PLANTS[0]}
        language="en"
      />
    );

    expect(screen.getByText(/Tomato/i)).toBeTruthy();
    const firstStage = screen.getByTestId('growth_stage_tile_germination');
    fireEvent.keyDown(firstStage, { key: 'End' });
    expect(screen.getByTestId('growth_stage_tile_harvest').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('growth_stage_tip_panel').getAttribute('aria-live')).toBe('polite');
  });

  it('EstonianLegalCenterModal supports roving tabs, English merchant placeholder, and passes axe', async () => {
    const onSelectTab = vi.fn();
    const { container, rerender } = render(
      <EstonianLegalCenterModal
        isOpen
        activeTab="privacy"
        language="en"
        onSelectTab={onSelectTab}
        onClose={vi.fn()}
      />
    );

    const tablist = screen.getByRole('tablist');
    fireEvent.keyDown(tablist, { key: 'End' });
    expect(onSelectTab).toHaveBeenCalledWith('contact');

    rerender(
      <EstonianLegalCenterModal
        isOpen
        activeTab="contact"
        language="en"
        onSelectTab={onSelectTab}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText(/registration details placeholder/i)).toBeTruthy();
    expect(screen.getByText(/Tallinn \/ Tartu, Estonia/i)).toBeTruthy();
    expect(screen.getByRole('tabpanel')).toBeTruthy();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('PrivacyStorageNoticeBar, GardenAdvisorDialog, and PlantClinicPanel render accessible controls', async () => {
    const { container: noticeContainer } = render(
      <PrivacyStorageNoticeBar language="en" onOpenLegal={vi.fn()} />
    );
    expect((await axe(noticeContainer)).violations).toHaveLength(0);

    const { container: advisorContainer } = render(
      <GardenAdvisorDialog
        isOpen
        onClose={vi.fn()}
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        journal={SAMPLE_JOURNAL}
        settings={SAMPLE_SETTINGS}
        weather={SAMPLE_WEATHER}
        language="en"
        onAddTask={vi.fn()}
      />
    );
    expect((await axe(advisorContainer)).violations).toHaveLength(0);

    render(
      <PlantClinicPanel
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        journal={SAMPLE_JOURNAL}
        language="en"
        onSaveJournalEntry={vi.fn()}
        onScheduleTreatmentTask={vi.fn()}
        onOpenPricing={vi.fn()}
      />
    );
    const upgradeLink = screen.getByTestId('plant_clinic_quota_upgrade_link');
    expect(upgradeLink.className).toContain('min-h-[44px]');
  });

  it('GardenBinderPrintDialog, SeasonalSowingPrintDialog, and MobileCellSheet polish interactions & English localization', async () => {
    render(
      <GardenBinderPrintDialog
        isOpen
        onClose={vi.fn()}
        language="en"
      />
    );

    const printTablist = screen.getByRole('tablist', { name: /Print layout mode/i });
    fireEvent.keyDown(printTablist, { key: 'End' });
    expect(screen.getByTestId('print_mode_seeds_harvest_tab').getAttribute('aria-selected')).toBe('true');

    const onCloseSowing = vi.fn();
    render(
      <SeasonalSowingPrintDialog
        isOpen
        onClose={onCloseSowing}
        plants={SAMPLE_PLANTS}
        beds={SAMPLE_BEDS}
        language="en"
      />
    );

    expect(screen.getByTestId('sowing_print_climate_summary').textContent).not.toContain('Põhja-Eesti');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseSowing).toHaveBeenCalledTimes(1);

    const { container: cellContainer } = render(
      <MobileCellSheet
        isOpen
        cell={SAMPLE_CELL}
        coords={{ x: 1, y: 1 }}
        bed={SAMPLE_BEDS[0]}
        allPlants={SAMPLE_PLANTS}
        language="en"
        onClose={vi.fn()}
        onHarvest={vi.fn()}
        onWater={vi.fn()}
        onAddJournalNote={vi.fn()}
        onRemove={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: 'Tomato' })).toBeTruthy();
    expect((await axe(cellContainer)).violations).toHaveLength(0);
  });
});

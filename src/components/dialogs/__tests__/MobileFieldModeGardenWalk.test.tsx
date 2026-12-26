import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { MobileFieldModeSheet } from '../MobileFieldModeSheet';
import { getTodayInTimeZone } from '../../../logic/dateTime';
import type { GardenBed, JournalEntry, Plant, Task, WeatherInfo } from '../../../types';

const TODAY_ISO = getTodayInTimeZone('Europe/Tallinn');

const WALK_PLANTS: Plant[] = [
  {
    id: 'tomato',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised',
    icon: '🍅',
    varieties: ['Malle F1', 'Koit'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-10',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 75,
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
    id: 'carrot',
    name: 'Porgand',
    nameEn: 'Carrot',
    scientificName: 'Daucus carota',
    family: 'Sarikalised',
    icon: '🥕',
    varieties: ['Nantes 4'],
    optimalSowDateStart: '04-15',
    optimalPlantOutDate: '04-20',
    optimalHarvestDate: '07-25',
    spacingCm: 5,
    rowSpacingCm: 25,
    depthCm: 1.5,
    daysToMaturity: 80,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 0,
    weeksAfterFrostPlantOut: -2,
    greenhouseShiftWeeks: 0,
    companionsGood: ['sibul'],
    companionsBad: ['till'],
    description: 'Magus avamaaporgand.',
    isNordicSuitable: true
  }
];

const WALK_BEDS: GardenBed[] = [
  {
    id: 'bed-gh',
    name: 'Kasvuhoone A',
    type: 'greenhouse',
    coverType: 'greenhouse',
    width: 3,
    length: 4,
    height: 2.2,
    rotation: 0,
    notes: '',
    calculatedSunHours: 8,
    x: 0,
    y: 0,
    plantings: [
      {
        id: 'cell-1',
        bedId: 'bed-gh',
        plantId: 'tomato',
        plantName: 'Tomat',
        plantIcon: '🍅',
        varietyName: 'Malle F1',
        gridX: 0,
        gridY: 0,
        year: Number(TODAY_ISO.slice(0, 4)),
        dateAdded: `${TODAY_ISO.slice(0, 4)}-05-15`,
        count: 2
      }
    ]
  },
  {
    id: 'bed-open',
    name: 'Avamaa peenar',
    type: 'raisedBed',
    coverType: 'none',
    width: 1.2,
    length: 2.5,
    height: 0.3,
    rotation: 0,
    notes: '',
    calculatedSunHours: 7,
    x: 4,
    y: 0,
    plantings: [
      {
        id: 'cell-2',
        bedId: 'bed-open',
        plantId: 'carrot',
        plantName: 'Porgand',
        plantIcon: '🥕',
        varietyName: 'Nantes 4',
        gridX: 0,
        gridY: 0,
        year: Number(TODAY_ISO.slice(0, 4)),
        dateAdded: `${TODAY_ISO.slice(0, 4)}-04-28`,
        count: 16
      }
    ]
  }
];

const WALK_TASKS: Task[] = [
  {
    id: 't-gh-water',
    title: 'Kasta kasvuhoonet',
    dueDate: TODAY_ISO,
    completed: false,
    category: 'water',
    bedId: 'bed-gh',
    bedName: 'Kasvuhoone A',
    createdAt: `${TODAY_ISO}T06:00:00.000Z`
  },
  {
    id: 't-open-weed',
    title: 'Rohi porgandipeenart',
    dueDate: TODAY_ISO,
    completed: false,
    category: 'general',
    bedId: 'bed-open',
    bedName: 'Avamaa peenar',
    createdAt: `${TODAY_ISO}T06:30:00.000Z`
  }
];

const HOT_WEATHER: WeatherInfo = {
  locationName: 'Tartu',
  lat: 58.38,
  lng: 26.72,
  timezone: 'Europe/Tallinn',
  temperature: 25,
  tempMax: 26,
  tempMin: 12,
  relativeHumidity: 48,
  precipitation: 0,
  windSpeed: 3,
  weatherCode: 0,
  weatherDescription: 'Clear',
  icon: 'sun',
  alerts: [],
  tips: [],
  dailyForecast: [
    {
      date: TODAY_ISO,
      dayName: 'Täna',
      tempMin: 12,
      tempMax: 26,
      weatherCode: 0,
      weatherDescription: 'Clear',
      icon: 'sun',
      precipitationSum: 0
    },
    {
      date: '2099-01-01',
      dayName: 'Homme',
      tempMin: 11,
      tempMax: 24,
      weatherCode: 1,
      weatherDescription: 'Partly Cloudy',
      icon: 'cloud',
      precipitationSum: 0
    }
  ]
};

describe('MobileFieldModeSheet — Bed-by-Bed Garden Walk', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('steps bed-by-bed, shows live greenhouse weather cue, and logs 1-tap watering', async () => {
    const onLogBedWatered = vi.fn();
    const onSavePhotoNote = vi.fn();
    const onToggleTask = vi.fn();
    const onLaunchQuickHarvest = vi.fn();
    const onSaveQuickHarvest = vi.fn();

    const { container } = render(
      <MobileFieldModeSheet
        isOpen={true}
        onClose={vi.fn()}
        beds={WALK_BEDS}
        plants={WALK_PLANTS}
        tasks={WALK_TASKS}
        journal={[]}
        weather={HOT_WEATHER}
        soilType="sandy"
        timezone="Europe/Tallinn"
        language="en"
        onSavePhotoNote={onSavePhotoNote}
        onToggleTask={onToggleTask}
        onLaunchQuickHarvest={onLaunchQuickHarvest}
        onLogBedWatered={onLogBedWatered}
        onSaveQuickHarvest={onSaveQuickHarvest}
      />
    );

    expect(screen.getByTestId('field_mode_active_bed_name')).toHaveTextContent('Kasvuhoone A');
    expect(screen.getByTestId('field_mode_weather_signal')).toHaveTextContent(/Ventilate/i);

    const waterBtn = screen.getByTestId('field_mode_water_bed_btn');
    expect(waterBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(waterBtn);
    expect(onLogBedWatered).toHaveBeenCalledTimes(1);
    expect(onLogBedWatered.mock.calls[0][0].id).toBe('bed-gh');
    expect(waterBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('field_mode_saved_banner')).toBeInTheDocument();

    // Advance to next bed
    fireEvent.click(screen.getByTestId('field_mode_next_bed_btn'));
    expect(screen.getByTestId('field_mode_active_bed_name')).toHaveTextContent('Avamaa peenar');
    expect(screen.getByTestId('field_mode_water_bed_btn')).toHaveAttribute('aria-pressed', 'false');

    // Step back to greenhouse
    fireEvent.click(screen.getByTestId('field_mode_prev_bed_btn'));
    expect(screen.getByTestId('field_mode_active_bed_name')).toHaveTextContent('Kasvuhoone A');

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('logs inline quick harvest with auto-detected variety chip and keeps sheet open', async () => {
    const onSaveQuickHarvest = vi.fn();
    const { container } = render(
      <MobileFieldModeSheet
        isOpen={true}
        onClose={vi.fn()}
        initialTab="harvest"
        initialBedId="bed-gh"
        beds={WALK_BEDS}
        plants={WALK_PLANTS}
        tasks={WALK_TASKS}
        journal={[]}
        timezone="Europe/Tallinn"
        language="en"
        onSavePhotoNote={vi.fn()}
        onToggleTask={vi.fn()}
        onLaunchQuickHarvest={vi.fn()}
        onSaveQuickHarvest={onSaveQuickHarvest}
      />
    );

    const harvestPanel = screen.getByTestId('field_mode_harvest_panel');
    expect(within(harvestPanel).getByTestId('field_mode_harvest_crop_tomato')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(within(harvestPanel).getByTestId('field_mode_harvest_variety_malle_f1')).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    fireEvent.click(within(harvestPanel).getByTestId('field_mode_harvest_preset_1'));
    fireEvent.click(screen.getByTestId('field_mode_quick_harvest_save_btn'));

    expect(onSaveQuickHarvest).toHaveBeenCalledTimes(1);
    expect(onSaveQuickHarvest.mock.calls[0][0]).toMatchObject({
      category: 'harvest',
      bedId: 'bed-gh',
      bedName: 'Kasvuhoone A',
      plantId: 'tomato',
      varietyName: 'Malle F1',
      yieldAmount: 1,
      yieldUnit: 'kg',
      harvestWeightKg: 1
    });
    expect(screen.getByTestId('field_mode_saved_banner')).toBeInTheDocument();

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('filters Tasks tab to active bed first and toggles to All tasks', async () => {
    const alreadyWateredJournal: JournalEntry[] = [
      {
        id: 'j-w-1',
        title: 'Kasvuhoone A · Kastetud',
        content: 'Peenar kastetud.',
        category: 'observation',
        date: TODAY_ISO,
        bedId: 'bed-gh',
        bedName: 'Kasvuhoone A'
      }
    ];

    const { container } = render(
      <MobileFieldModeSheet
        isOpen={true}
        onClose={vi.fn()}
        initialTab="tasks"
        initialBedId="bed-gh"
        beds={WALK_BEDS}
        plants={WALK_PLANTS}
        tasks={WALK_TASKS}
        journal={alreadyWateredJournal}
        timezone="Europe/Tallinn"
        language="et"
        onSavePhotoNote={vi.fn()}
        onToggleTask={vi.fn()}
        onLaunchQuickHarvest={vi.fn()}
      />
    );

    expect(screen.getByTestId('field_mode_water_bed_btn')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('field_mode_task_t-gh-water')).toBeInTheDocument();
    expect(screen.queryByTestId('field_mode_task_t-open-weed')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('field_mode_tasks_filter_all'));
    expect(screen.getByTestId('field_mode_task_t-open-weed')).toBeInTheDocument();

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });
});

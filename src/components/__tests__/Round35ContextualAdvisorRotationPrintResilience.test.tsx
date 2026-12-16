import React, { useState } from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { EstonianFrostMicroclimateWidget } from '../home/EstonianFrostMicroclimateWidget';
import { BedInspector } from '../garden/BedInspector';
import { GardenAdvisorDialog } from '../dialogs/GardenAdvisorDialog';
import { MultiYearRotationMatrixPanel } from '../garden/MultiYearRotationMatrixPanel';
import { GardenBinderPrintDialog } from '../dialogs/GardenBinderPrintDialog';
import { buildGardenAdvisorContext } from '../../services/gardenAdvisorClient';
import { GardenProvider } from '../../context/GardenContext';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import type { AppSettings, GardenBed, GardenEntity, WeatherInfo } from '../../types';

const SAMPLE_SETTINGS: AppSettings = {
  locationName: 'Tartu',
  lat: 58.378,
  lng: 26.729,
  springFrostDate: '05-22',
  autumnFrostDate: '09-20',
  yardWidthM: 12,
  yardLengthM: 16,
  northAngle: 0,
  themeMode: 'light',
  language: 'en',
  advancedMode: false
};

const COLD_WEATHER: WeatherInfo = {
  locationName: 'Tartu',
  lat: 58.378,
  lng: 26.729,
  temperature: 8,
  tempMax: 12,
  tempMin: -1.5,
  relativeHumidity: 74,
  precipitation: 0,
  windSpeed: 2.1,
  weatherDescription: 'Clear',
  icon: 'clear',
  alerts: [],
  tips: [],
  timezone: 'Europe/Tallinn',
  dailyForecast: [
    {
      date: '2026-05-14',
      dayName: 'Thu',
      tempMax: 12,
      tempMin: -1.5,
      weatherCode: 0,
      weatherDescription: 'Clear',
      icon: 'clear',
      precipitationSum: 0,
      precipitationProbability: 10
    }
  ]
};

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed-tomato',
    name: 'South Tomato Bed',
    type: 'raisedBed',
    coverType: 'none',
    x: 0,
    y: 0,
    length: 2.4,
    width: 1.2,
    height: 0.4,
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
        seasonWave: 'summer',
        dateAdded: '2026-05-01'
      },
      {
        id: 'p2',
        bedId: 'bed-tomato',
        plantId: 'redis',
        plantName: 'Redis',
        plantIcon: '🌱',
        gridX: 1,
        gridY: 0,
        count: 8,
        year: 2026,
        seasonWave: 'spring',
        dateAdded: '2026-04-12'
      }
    ]
  },
  {
    id: 'bed-herbs',
    name: 'Herb Box',
    type: 'raisedBed',
    coverType: 'none',
    x: 3,
    y: 0,
    length: 1.2,
    width: 1.0,
    height: 0.4,
    rotation: 0,
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      {
        id: 'p3',
        bedId: 'bed-herbs',
        plantId: 'till',
        plantName: 'Till',
        plantIcon: '🌿',
        gridX: 0,
        gridY: 0,
        count: 6,
        year: 2026,
        seasonWave: 'summer',
        dateAdded: '2026-05-02'
      }
    ]
  }
];

const BED_ENTITY: GardenEntity = {
  id: 'bed-tomato',
  name: 'South Tomato Bed',
  category: 'bed',
  subType: 'raisedBed',
  shapeType: 'rectangle',
  shadowCasting: false,
  x: 0,
  y: 0,
  length: 2.4,
  width: 1.2,
  heightM: 0.4,
  rotation: 0,
  layerId: 'beds',
  locked: false,
  visible: true,
  zIndex: 1,
  createdAt: '2026-05-01T00:00:00Z',
  updatedAt: '2026-05-01T00:00:00Z'
};

describe('Round 35 — Contextual Advisor, Rotation Polish, Printable Field Sheets & Focus Resilience', () => {
  const originalOnLineDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');

  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      get: () => true
    });
  });

  afterEach(() => {
    if (originalOnLineDescriptor) {
      Object.defineProperty(window.navigator, 'onLine', originalOnLineDescriptor);
    }
  });

  it('EstonianFrostMicroclimateWidget launches contextual frost advisor prompt and passes axe', async () => {
    const onAskAdvisor = vi.fn();
    const { container } = render(
      <EstonianFrostMicroclimateWidget
        regionId="southeast"
        onChangeRegion={vi.fn()}
        weather={COLD_WEATHER}
        beds={SAMPLE_BEDS}
        plants={DEFAULT_PLANTS}
        tasks={[]}
        settings={SAMPLE_SETTINGS}
        onAddMicroclimateSample={vi.fn()}
        onRemoveMicroclimateSample={vi.fn()}
        onCreateFrostTask={() => 'task-1'}
        onUndoFrostTask={vi.fn()}
        onAskAdvisor={onAskAdvisor}
        language="en"
        now={new Date('2026-05-14T10:00:00Z')}
      />
    );

    const askBtn = screen.getByTestId('frost_ask_advisor_btn');
    fireEvent.click(askBtn);

    expect(onAskAdvisor).toHaveBeenCalledTimes(1);
    const call = onAskAdvisor.mock.calls[0][0];
    expect(call.initialPrompt).toContain('-1.5°C');
    expect(call.initialPrompt).toContain('South Tomato Bed');
    expect(call.focusBedId).toBe('bed-tomato');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('BedInspector shows Ask Garden Advisor for beds with contextual crops and passes axe', async () => {
    const onAskAdvisor = vi.fn();
    const onClose = vi.fn();
    const { container } = render(
      <BedInspector
        isOpen={true}
        onClose={onClose}
        entity={BED_ENTITY}
        bed={SAMPLE_BEDS[0]}
        plants={DEFAULT_PLANTS}
        onAskAdvisor={onAskAdvisor}
        language="en"
      />
    );

    const btn = screen.getByTestId('inspector_ask_advisor_btn');
    fireEvent.click(btn);

    expect(onAskAdvisor).toHaveBeenCalledTimes(1);
    expect(onAskAdvisor.mock.calls[0][0].focusBedId).toBe('bed-tomato');
    expect(onAskAdvisor.mock.calls[0][0].initialPrompt).toContain('South Tomato Bed');
    expect(onAskAdvisor.mock.calls[0][0].initialPrompt).toContain('Tomat');
    expect(onClose).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('GardenAdvisorDialog pre-fills initialPrompt without auto-submitting, prioritizes focusBedId, and handles offline mode calmly', async () => {
    const ctx = buildGardenAdvisorContext({
      beds: SAMPLE_BEDS,
      plants: DEFAULT_PLANTS,
      journal: [],
      settings: SAMPLE_SETTINGS,
      weather: COLD_WEATHER,
      language: 'en',
      focusBedId: 'bed-herbs'
    });
    expect(ctx.beds?.[0]?.name).toBe('Herb Box');

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { container } = render(
      <GardenAdvisorDialog
        isOpen={true}
        onClose={vi.fn()}
        beds={SAMPLE_BEDS}
        plants={DEFAULT_PLANTS}
        journal={[]}
        settings={SAMPLE_SETTINGS}
        weather={COLD_WEATHER}
        language="en"
        initialPrompt="How should I protect Herb Box tonight?"
        focusBedId="bed-herbs"
        onAddTask={vi.fn()}
      />
    );

    const input = screen.getByTestId('garden_advisor_input') as HTMLInputElement;
    expect(input.value).toBe('How should I protect Herb Box tonight?');
    expect(screen.getByTestId('garden_advisor_context_line').textContent).toContain('Focus: Herb Box');
    const advisorPostCalls = fetchSpy.mock.calls.filter(([url]) => String(url) === '/api/garden-advisor');
    expect(advisorPostCalls).toHaveLength(0);

    // Simulate going offline — drafted question stays intact, offline notice renders, submit disabled
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      get: () => false
    });
    fireEvent(window, new Event('offline'));

    await waitFor(() => {
      expect(screen.getByTestId('garden_advisor_offline_notice')).toBeTruthy();
    });
    expect((screen.getByTestId('garden_advisor_submit_btn') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('garden_advisor_input') as HTMLInputElement).value).toBe(
      'How should I protect Herb Box tonight?'
    );

    const results = await axe(container);
    expect(results.violations).toEqual([]);

    // Reconnect — submit re-enables automatically
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      get: () => true
    });
    fireEvent(window, new Event('online'));

    await waitFor(() => {
      expect(screen.queryByTestId('garden_advisor_offline_notice')).toBeNull();
    });
    expect((screen.getByTestId('garden_advisor_submit_btn') as HTMLButtonElement).disabled).toBe(false);
  });

  it('MultiYearRotationMatrixPanel renders succession wave counts, triggers Ask Advisor, and passes axe', async () => {
    const onAskAdvisor = vi.fn();
    const { container } = render(
      <MultiYearRotationMatrixPanel
        beds={SAMPLE_BEDS}
        allPlants={DEFAULT_PLANTS}
        language="en"
        onAskAdvisor={onAskAdvisor}
      />
    );

    expect(screen.getByTestId('rotation_waves_bed-tomato').textContent).toContain('2 waves');

    fireEvent.click(screen.getByTestId('rotation_ask_advisor_bed-tomato'));
    expect(onAskAdvisor).toHaveBeenCalledTimes(1);
    expect(onAskAdvisor.mock.calls[0][0].focusBedId).toBe('bed-tomato');
    expect(onAskAdvisor.mock.calls[0][0].initialPrompt).toContain('South Tomato Bed');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('GardenBinderPrintDialog switches to Seeds & Harvest field sheet, restores focus on close, and passes axe', async () => {
    const Wrapper: React.FC = () => {
      const [open, setOpen] = useState(false);
      return (
        <GardenProvider>
          <button
            type="button"
            data-testid="open_binder_trigger"
            onClick={() => setOpen(true)}
          >
            Open Print Studio
          </button>
          <GardenBinderPrintDialog
            isOpen={open}
            onClose={() => setOpen(false)}
            language="en"
          />
        </GardenProvider>
      );
    };

    const { container } = render(<Wrapper />);
    const trigger = screen.getByTestId('open_binder_trigger');
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);

    const seedsHarvestTab = screen.getByTestId('print_mode_seeds_harvest_tab');
    fireEvent.click(seedsHarvestTab);

    const sheet = screen.getByTestId('seeds_harvest_field_sheet');
    expect(sheet.textContent).toContain('Bed Summary, Seed Checklist & Harvest Sheet');
    expect(sheet.textContent).toContain('1. Bed Layouts & Planted Crops');
    expect(sheet.textContent).toContain('2. Seed List & Nursery Checklist');
    expect(sheet.textContent).toContain('Harvest Yield Ledger');

    const results = await axe(container);
    expect(results.violations).toEqual([]);

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('seeds_harvest_field_sheet')).toBeNull();
    });
    expect(document.activeElement).toBe(trigger);
  });
});

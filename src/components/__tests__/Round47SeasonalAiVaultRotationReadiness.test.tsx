import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { BlogScreen } from '../../screens/BlogScreen';
import {
  BLOG_ARTICLES,
  getArticleRelatedPlantIds,
  getArticleSeasons
} from '../../data/blogArticles';
import { GardenAdvisorDialog } from '../dialogs/GardenAdvisorDialog';
import { PlantClinicPanel } from '../journal/PlantClinicPanel';
import { HarvestArchivePanel } from '../journal/HarvestArchivePanel';
import { SeedTransplantShoppingPanel } from '../garden/bed-designer/SeedTransplantShoppingPanel';
import { EstonianFrostMicroclimateWidget } from '../home/EstonianFrostMicroclimateWidget';
import { MultiYearRotationMatrixPanel } from '../garden/MultiYearRotationMatrixPanel';
import { buildHarvestArchiveCsv, calculateCropYieldComparison } from '../../logic/cropYieldComparison';
import { buildFrostWatchIcs } from '../../logic/homeFrostMicroclimateEngine';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { DEFAULT_PLANTS as PLANTS } from '../../data/defaultPlants';
import { GardenProvider } from '../../context/GardenContext';
import type { AppSettings, GardenBed, JournalEntry, WeatherInfo } from '../../types';

vi.mock('../../services/gardenAdvisorClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/gardenAdvisorClient')>();
  const mockAdvice = {
    summary: 'Kata tomatid öösel kattelooriga ja tuuluta kasvuhoonet hommikul.',
    actions: [
      {
        title: 'Kata tomatipeenar kahekordse kattelooriga',
        rationale: 'Kaitseb õrnu lehti -1,5 °C öökülma eest.',
        category: 'general' as const,
        dueInDays: 0,
        bedName: 'Kasvuhoone'
      },
      {
        title: 'Kasta kasvuhoonet hommikul sooja veega',
        rationale: 'Vähendab öist kondentsi ja lehehaiguste riski.',
        category: 'water' as const,
        dueInDays: 1,
        bedName: 'Kasvuhoone'
      }
    ],
    cautions: ['Öökülmaoht täna öösel (-1,5 °C)'],
    followUpSuggestions: ['Millal on ohutu suvikõrvits avamaale istutada?'],
    analyzedAt: '2026-05-14T10:00:00.000Z'
  };
  return {
    ...actual,
    requestGardenAdvice: vi.fn().mockResolvedValue(mockAdvice),
    requestGardenAdviceWithQuota: vi.fn().mockResolvedValue({ advice: mockAdvice, quota: null })
  };
});

vi.mock('../../context/CloudSyncContext', () => ({
  useCloudSync: () => ({
    user: null,
    status: 'idle',
    lastSyncedAt: null,
    syncNow: vi.fn(),
    signInWithGoogle: vi.fn(),
    signOut: vi.fn(),
    isFirebaseConfigured: false,
    clinicUsage: { monthKey: '2026-05', count: 0, limit: 3 },
    incrementClinicUsage: vi.fn()
  })
}));

const BASE_SETTINGS: AppSettings = {
  locationName: 'Tartu',
  lat: 58.3776,
  lng: 26.729,
  springFrostDate: '05-18',
  autumnFrostDate: '10-03',
  yardWidthM: 20,
  yardLengthM: 25,
  northAngle: 0,
  themeMode: 'light',
  soilType: 'loam',
  microclimateOffset: 0,
  language: 'et',
  nordicRegion: 'southeast'
};

const TOMATO_PLANT = PLANTS.find((p) => p.name.toLowerCase().includes('tomat')) ?? PLANTS[0];

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed-gh',
    name: 'Kasvuhoone',
    type: 'greenhouse',
    x: 2,
    y: 2,
    width: 1.2,
    length: 3,
    height: 2.2,
    rotation: 0,
    coverType: 'greenhouse',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'cell-1',
        bedId: 'bed-gh',
        plantId: TOMATO_PLANT.id,
        plantName: TOMATO_PLANT.name,
        plantIcon: TOMATO_PLANT.icon,
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-02',
        count: 6
      }
    ]
  },
  {
    id: 'bed-open-1',
    name: 'Lõunapeenar',
    type: 'raisedBed',
    x: 6,
    y: 2,
    width: 1.0,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      {
        id: 'cell-2',
        bedId: 'bed-open-1',
        plantId: 'zucchini',
        plantName: 'Suvikõrvits',
        plantIcon: '🥒',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-10',
        count: 3
      }
    ]
  },
  {
    id: 'bed-open-2',
    name: 'Ürdipeenar',
    type: 'inGroundBed',
    x: 9,
    y: 2,
    width: 0.9,
    length: 2.0,
    height: 0.1,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      {
        id: 'cell-3',
        bedId: 'bed-open-2',
        plantId: 'basil',
        plantName: 'Basiilik',
        plantIcon: '🌿',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-12',
        count: 8
      }
    ]
  }
];

const FROST_WEATHER: WeatherInfo = {
  locationName: 'Tartu',
  lat: 58.3776,
  lng: 26.729,
  temperature: 8,
  apparentTemperature: 6,
  tempMax: 13,
  tempMin: -1.5,
  relativeHumidity: 72,
  precipitation: 0,
  windSpeed: 3,
  weatherCode: 0,
  weatherDescription: 'Selge',
  icon: '01d',
  alerts: [],
  tips: [],
  frostRiskDaysCount: 2,
  lowestUpcomingNightTemp: -1.5,
  dailyForecast: [
    {
      date: '2026-05-14',
      dayName: 'N',
      tempMax: 13,
      tempMin: -1.5,
      weatherCode: 0,
      weatherDescription: 'Selge',
      icon: '01d',
      precipitationSum: 0,
      frostRisk: 'moderate'
    },
    {
      date: '2026-05-15',
      dayName: 'R',
      tempMax: 15,
      tempMin: 1.0,
      weatherCode: 2,
      weatherDescription: 'Vahelduv pilvisus',
      icon: '02d',
      precipitationSum: 0,
      frostRisk: 'light'
    }
  ]
};

describe('Round 47 — Seasonal Guides, AI Polish, Seed Vault, Frost/Rotation & Security Readiness', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useSeedInventoryStore.setState({
      packets: [],
      customItems: [],
      shoppingChecks: {}
    });
    useCropRotationStore.setState({
      selectedYear: 2026,
      selectedRegion: 'southeast',
      defaultProtection: 'none',
      successionSlots: [],
      historyRecords: []
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('expands Estonian seasonal guides with season filtering, related botanical crops, JSON-LD sync, and zero axe violations', async () => {
    const newIds = [
      'estonian-greenhouse-microclimate-ventilation',
      'autumn-harvest-garlic-winter-soil-cover',
      'midwinter-seed-planning-nordic-grow-lights'
    ];
    for (const id of newIds) {
      const article = BLOG_ARTICLES.find((item) => item.id === id);
      expect(article).toBeDefined();
      expect(getArticleSeasons(article!).length).toBeGreaterThan(0);
      expect(getArticleRelatedPlantIds(article!).length).toBeGreaterThan(0);
      expect(article!.titleEt).not.toContain('&');
      expect(article!.summaryEt.toLowerCase()).not.toContain('kaaslastaimed');
    }

    const { container } = render(
      <GardenProvider>
        <BlogScreen />
      </GardenProvider>
    );

    // Season & bed-match filters start collapsed
    expect(screen.queryByTestId('blog_secondary_filters_panel')).toBeNull();
    fireEvent.click(screen.getByTestId('blog_secondary_filters_toggle'));

    // Filter to winter guides
    fireEvent.click(screen.getByTestId('blog_season_winter'));
    expect(screen.getByText(/Talvine seemneplaan/i)).toBeInTheDocument();

    // Open the winter guide
    fireEvent.click(screen.getByTestId('blog_card_midwinter-seed-planning-nordic-grow-lights'));
    expect(screen.getByTestId('blog_print_article_btn')).toBeInTheDocument();
    expect(screen.getByTestId('blog_add_tips_to_tasks_btn')).toBeInTheDocument();
    expect(screen.getByTestId('blog_related_crops')).toBeInTheDocument();

    // Verify dynamic Article JSON-LD injection
    const articleLd = document.getElementById('kulv-article-jsonld');
    expect(articleLd).not.toBeNull();
    expect(articleLd?.textContent).toContain('"@type":"Article"');

    // Click a related botanical crop chip to inspect inline sowing preview
    const relatedButtons = screen.getByTestId('blog_related_crops').querySelectorAll('button');
    expect(relatedButtons.length).toBeGreaterThan(0);
    fireEvent.click(relatedButtons[0]);
    expect(screen.getByTestId('blog_related_crop_preview')).toBeInTheDocument();

    // One-tap add checklist steps to tasks
    fireEvent.click(screen.getByTestId('blog_add_tips_to_tasks_btn'));
    expect(screen.getByTestId('blog_add_tips_to_tasks_btn')).toBeDisabled();

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toEqual([]);
  });

  it('upgrades AI Garden Advisor with contextual frost/greenhouse prompts, Q&A history, and bulk Add All Steps', async () => {
    const onAddTask = vi.fn();
    const { container } = render(
      <GardenAdvisorDialog
        isOpen={true}
        onClose={vi.fn()}
        beds={SAMPLE_BEDS}
        plants={PLANTS}
        journal={[]}
        settings={BASE_SETTINGS}
        weather={FROST_WEATHER}
        language="et"
        onAddTask={onAddTask}
      />
    );

    // Contextual frost quick prompt is prioritized when frost is forecast
    expect(screen.getByTestId('garden_advisor_prompt_active_frost')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('garden_advisor_prompt_active_frost'));

    await waitFor(() => {
      expect(screen.getByTestId('garden_advisor_add_all_tasks_btn')).toBeInTheDocument();
    });

    // Bulk add all recommended steps
    fireEvent.click(screen.getByTestId('garden_advisor_add_all_tasks_btn'));
    expect(onAddTask).toHaveBeenCalledTimes(2);

    // Ask a second question so the session history strip appears
    fireEvent.click(screen.getByTestId('garden_advisor_prompt_companions'));
    await waitFor(() => {
      expect(screen.getByTestId('garden_advisor_history')).toBeInTheDocument();
    });

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toEqual([]);
  });

  it('adds Plant Clinic outdoor capture checklist and one-tap symptom chips with zero axe violations', async () => {
    const { container } = render(
      <PlantClinicPanel
        beds={SAMPLE_BEDS}
        plants={PLANTS}
        journal={[]}
        language="et"
        onSaveJournalEntry={vi.fn()}
        onScheduleTreatmentTask={vi.fn()}
      />
    );

    expect(screen.getByTestId('plant_clinic_capture_checklist')).toBeInTheDocument();
    expect(screen.getByTestId('plant_clinic_symptom_chips')).toBeInTheDocument();

    const notesInput = screen.getByTestId('plant_clinic_notes_input') as HTMLTextAreaElement;
    fireEvent.click(screen.getByTestId('plant_clinic_symptom_yellow_leaves'));
    expect(notesInput.value).toContain('Kollased alumised lehed');

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toEqual([]);
  });

  it('upgrades Seed Vault with low-stock filter and one-tap restock to shopping list', () => {
    useSeedInventoryStore.setState({
      packets: [
        {
          id: 'pkt-low',
          plantId: TOMATO_PLANT.id,
          cropName: 'Tomat',
          cropNameEn: 'Tomato',
          variety: 'Malle F1',
          brand: 'Jõgeva',
          packetsRemaining: 1,
          seedsPerPacket: 20,
          purchaseYear: 2025,
          expiryYear: 2028,
          updatedAt: '2026-01-10T08:00:00.000Z'
        },
        {
          id: 'pkt-plenty',
          plantId: 'carrot',
          cropName: 'Porgand',
          cropNameEn: 'Carrot',
          variety: 'Nantes',
          brand: 'Kuriste',
          packetsRemaining: 4,
          seedsPerPacket: 500,
          purchaseYear: 2025,
          expiryYear: 2028,
          updatedAt: '2026-01-10T08:00:00.000Z'
        }
      ],
      customItems: [],
      shoppingChecks: {}
    });

    render(
      <SeedTransplantShoppingPanel
        allBeds={SAMPLE_BEDS}
        allPlants={PLANTS}
        language="et"
      />
    );

    // Switch to Vault tab
    fireEvent.click(screen.getByTestId('seed_tab_vault'));

    // Low-stock filter isolates the 1-packet item
    const lowStockBtn = screen.getByTestId('vault_filter_low_stock');
    fireEvent.click(lowStockBtn);
    expect(screen.getAllByText(/Malle F1/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Nantes/i)).not.toBeInTheDocument();

    // One-tap restock adds a custom shopping item without duplicates
    const restockBtn = screen.getByTestId('vault_restock_shopping_btn');
    fireEvent.click(restockBtn);
    const itemsAfterFirst = useSeedInventoryStore.getState().customItems;
    expect(itemsAfterFirst.length).toBe(1);
    expect(itemsAfterFirst[0].name).toContain('Tomat');

    // Clicking again does not create duplicate items
    fireEvent.click(restockBtn);
    expect(useSeedInventoryStore.getState().customItems.length).toBe(1);
  });

  it('renders Harvest Archive botanical icons, monthly rhythm, bed leaderboard, and neutralizes CSV formula injection', async () => {
    const entries: JournalEntry[] = [
      {
        id: 'h1',
        date: '2026-07-18',
        title: 'Esimesed tomatid',
        content: 'Väga magusad',
        category: 'harvest',
        plantId: 'tomato',
        plantName: 'Tomat',
        bedId: 'bed-gh',
        bedName: 'Kasvuhoone',
        harvestWeightKg: 4.5,
        yieldAmount: 4.5,
        yieldUnit: 'kg'
      },
      {
        id: 'h2',
        date: '2026-08-05',
        title: 'Suvikõrvits',
        content: 'Korralik saak',
        category: 'harvest',
        plantId: 'zucchini',
        plantName: 'Suvikõrvits',
        bedId: 'bed-open-1',
        bedName: 'Lõunapeenar',
        harvestWeightKg: 3.2,
        yieldAmount: 3.2,
        yieldUnit: 'kg'
      },
      {
        id: 'h3',
        date: '2025-07-22',
        title: 'Eelmise aasta tomat',
        content: 'Hea saak',
        category: 'harvest',
        plantId: 'tomato',
        plantName: 'Tomat',
        bedId: 'bed-gh',
        bedName: 'Kasvuhoone',
        harvestWeightKg: 3.0,
        yieldAmount: 3.0,
        yieldUnit: 'kg'
      }
    ];

    const { container } = render(<HarvestArchivePanel entries={entries} language="et" />);
    expect(screen.getByTestId('harvest_monthly_rhythm')).toBeInTheDocument();
    expect(screen.getByTestId('harvest_bed_leaderboard')).toBeInTheDocument();
    expect(screen.getByTestId('harvest_bed_leaderboard').textContent).toContain('Kasvuhoone');

    // Verify CSV formula injection neutralization on malicious user crop name
    const maliciousEntries: JournalEntry[] = [
      {
        id: 'h-evil',
        date: '2026-07-10',
        title: 'Test',
        content: '',
        category: 'harvest',
        plantName: "=CMD|' /C calc'!A0",
        harvestWeightKg: 1.5,
        yieldAmount: 1.5,
        yieldUnit: 'kg'
      }
    ];
    const maliciousSummary = calculateCropYieldComparison(maliciousEntries, 2026, 2025, 'en');
    const csv = buildHarvestArchiveCsv(maliciousSummary, 'en');
    expect(csv).toContain("'=CMD|' /C calc'!A0");
    expect(csv).not.toMatch(/\n"=CMD/);
    expect(csv).not.toMatch(/\n=CMD/);

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toEqual([]);
  });

  it('adds frost regional baseline, batch cover-all-beds action, RFC 5545 .ics export, and rotation conflict batch planner', () => {
    const onCreateFrostTask = vi.fn(() => 'task-id-1');
    render(
      <EstonianFrostMicroclimateWidget
        regionId="southeast"
        onChangeRegion={vi.fn()}
        weather={FROST_WEATHER}
        beds={SAMPLE_BEDS}
        plants={PLANTS}
        tasks={[]}
        settings={BASE_SETTINGS}
        onAddMicroclimateSample={vi.fn()}
        onRemoveMicroclimateSample={vi.fn()}
        onCreateFrostTask={onCreateFrostTask}
        onUndoFrostTask={vi.fn()}
        language="et"
        now={new Date('2026-05-14T09:00:00Z')}
      />
    );

    expect(screen.getByTestId('frost_regional_baseline')).toBeInTheDocument();
    expect(screen.getByTestId('frost_export_ics_btn')).toBeInTheDocument();

    const batchBtn = screen.getByTestId('frost_schedule_all_beds_btn');
    fireEvent.click(batchBtn);
    expect(onCreateFrostTask.mock.calls.length).toBeGreaterThanOrEqual(2);

    // Validate RFC 5545 ICS frost watch builder
    const ics = buildFrostWatchIcs({
      dateIso: '2026-05-14',
      minTempC: -1.5,
      regionName: 'Lõuna- ja Kagu-Eesti',
      bedNames: ['Lõunapeenar', 'Ürdipeenar'],
      language: 'et'
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('DTSTART:20260514T190000');
    expect(ics).toContain('END:VCALENDAR');

    // Multi-year rotation conflict batch planner button
    useCropRotationStore.setState({
      selectedYear: 2026,
      selectedRegion: 'southeast',
      defaultProtection: 'none',
      successionSlots: [],
      historyRecords: [
        {
          bedId: 'bed-gh',
          year: 2025,
          plantings: [
            {
              plantId: TOMATO_PLANT.id,
              plantName: TOMATO_PLANT.name,
              family: 'Solanaceae',
              guild: 'heavy_feeder'
            }
          ]
        }
      ]
    });

    render(
      <MultiYearRotationMatrixPanel
        beds={SAMPLE_BEDS}
        allPlants={PLANTS}
        language="et"
      />
    );
    expect(screen.getByTestId('rotation_plan_all_conflicts_btn')).toBeInTheDocument();
  });
});

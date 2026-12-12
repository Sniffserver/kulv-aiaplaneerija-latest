import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { BotanicalPlantIcon, BOTANICAL_ICON_PRESETS } from '../icons/BotanicalPlantIcon';
import { AddPlantDialog } from '../dialogs/AddPlantDialog';
import { WeatherWidget } from '../WeatherWidget';
import { CompanionLegend } from '../garden/CompanionLegend';
import { YardEntitiesLayer } from '../garden/layers/YardEntitiesLayer';
import { JournalTimelineChart } from '../JournalTimelineChart';
import { GardenProvider } from '../../context/GardenContext';
import type { GardenBed, GardenEntity, JournalEntry, Plant, WeatherInfo } from '../../types';

// Keep ResizeObserver available for Recharts in JSDOM
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

describe('Round 32 — Final Visual Consistency Craft (Botanical Icons, Weather, Yard, Dark-Mode Contrast)', () => {
  it('resolves custom user plant icons via BotanicalPlantIcon plantIcon fallback', () => {
    expect(BOTANICAL_ICON_PRESETS.length).toBeGreaterThanOrEqual(12);
    const { container } = render(
      <BotanicalPlantIcon plantName="My Secret Heirloom" plantIcon="🍓" size={24} />
    );
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute('data-plant-category')).toBe('strawberry');
  });

  it('renders botanical vector symbol picker in AddPlantDialog while preserving compatible saved icon strings', async () => {
    const onConfirm = vi.fn();
    const onDismiss = vi.fn();

    const { container } = render(
      <GardenProvider>
        <AddPlantDialog isOpen onDismiss={onDismiss} onConfirm={onConfirm} />
      </GardenProvider>
    );

    // Picker renders botanical SVG previews rather than raw emojis
    const preview = screen.getByTestId('add_custom_plant_icon_preview');
    expect(preview.querySelector('svg')).toBeTruthy();
    expect(container.textContent).not.toMatch(/[🌱🍅🥒🥕🧅🧄🥬🌿🍓🌸🌻🥔🫑🎃]/);

    // Select Tomato botanical logo and fill name
    fireEvent.click(screen.getByTestId('plant_icon_option_tomat'));
    fireEvent.change(screen.getByTestId('add_custom_plant_name_input'), {
      target: { value: 'Kollane kirsstomat' }
    });
    fireEvent.click(screen.getByTestId('confirm_add_custom_plant_btn'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    const [name, , savedIcon] = onConfirm.mock.calls[0];
    expect(name).toBe('Kollane kirsstomat');
    expect(savedIcon).toBe('logo:tomat');

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('renders WeatherWidget with crisp Lucide meteorological icons and zero raw weather emojis', async () => {
    const weather: WeatherInfo = {
      locationName: 'Tartu',
      lat: 58.38,
      lng: 26.72,
      temperature: 14.2,
      apparentTemperature: 13.5,
      tempMax: 17,
      tempMin: 2,
      relativeHumidity: 68,
      windSpeed: 3.4,
      precipitation: 1.2,
      weatherDescription: 'Vahelduv pilvisus',
      icon: '⛅',
      isLive: true,
      lastUpdated: '10:30',
      dailyForecast: [
        {
          date: '2026-05-12',
          dayName: 'Täna',
          weatherCode: 61,
          tempMax: 17,
          tempMin: 2,
          precipitationSum: 1.2,
          precipitationProbability: 45,
          weatherDescription: 'Hoovihm',
          icon: '🌧️',
          frostRisk: 'light'
        },
        {
          date: '2026-05-13',
          dayName: 'Homme',
          weatherCode: 0,
          tempMax: 12,
          tempMin: -1,
          precipitationSum: 0,
          precipitationProbability: 10,
          weatherDescription: 'Selge ja jahe',
          icon: '☀️',
          frostRisk: 'moderate'
        }
      ],
      alerts: [],
      tips: ['Kata öökülmaohuga taimed kattelooriga.']
    };

    const { container } = render(<WeatherWidget weather={weather} language="et" />);

    expect(container.textContent).not.toMatch(/[☀️⛅🌧️❄️⚠️🌤️⛈️]/);
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(6);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('renders CompanionLegend with Lucide line icons and zero raw status emojis', async () => {
    const { container } = render(<CompanionLegend language="en" visible />);
    expect(container.textContent).not.toMatch(/[🌿⚖️⚠️]/);
    expect(container.textContent).toContain('80%+');
    expect(container.textContent).toMatch(/50[-–]79%/);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('renders YardEntitiesLayer with nested SVG botanical icons and zero raw emoji canvas text', () => {
    const beds = [
      {
        id: 'bed-1',
        name: 'Peenar 1',
        width: 1.2,
        length: 2.4,
        type: 'raisedBed',
        plantings: [
          {
            id: 'p-1',
            bedId: 'bed-1',
            plantId: 'carrot',
            plantName: 'Porgand',
            plantIcon: '🥕',
            gridX: 0,
            gridY: 0,
            year: 2026,
            dateAdded: '2026-05-10'
          }
        ]
      }
    ] as GardenBed[];

    const entities: GardenEntity[] = [
      {
        id: 'bed-1',
        name: 'Peenar 1',
        category: 'bed',
        subType: 'raised_bed',
        shapeType: 'rectangle',
        x: 1,
        y: 1,
        width: 1.2,
        length: 2.4,
        rotation: 0,
        heightM: 0.4,
        shadowCasting: false,
        zIndex: 1,
        color: '#79634F',
        icon: '🌱',
        createdAt: '2026-05-01T00:00:00Z',
        updatedAt: '2026-05-01T00:00:00Z'
      },
      {
        id: 'tree-1',
        name: 'Õunapuu',
        category: 'tree',
        subType: 'fruit_tree',
        shapeType: 'circle',
        x: 4,
        y: 2,
        width: 2,
        length: 2,
        rotation: 0,
        heightM: 3.5,
        shadowCasting: true,
        zIndex: 2,
        color: '#4F6B45',
        icon: '🍎',
        createdAt: '2026-05-01T00:00:00Z',
        updatedAt: '2026-05-01T00:00:00Z'
      }
    ];

    const { container } = render(
      <svg width={400} height={300}>
        <YardEntitiesLayer
          entities={entities}
          beds={beds}
          zoom={24}
          selectedEntityId={null}
          hoveredEntityId={null}
          dragPreviewPos={null}
          overlappingEntityIds={new Set()}
          isLayerVisible={() => true}
          onEntityMouseDown={() => {}}
          onEntityTouchStart={() => {}}
        />
      </svg>
    );

    expect(container.textContent).not.toMatch(/[🌱🪵🍎]/);
    expect(container.querySelectorAll('svg[data-plant-category]').length).toBeGreaterThanOrEqual(2);
  });

  it('renders JournalTimelineChart top-yielding crop KPI with BotanicalPlantIcon and clean option text', () => {
    const plants = [
      {
        id: 'tomato',
        name: 'Tomat',
        nameEn: 'Tomato',
        family: 'Maavitsalised',
        icon: '🍅',
        daysToMaturity: 75,
        spacingCm: 50,
        depthCm: 1,
        description: 'Kasvuhoone tomat'
      }
    ] as Plant[];
    const entries: JournalEntry[] = [
      {
        id: 'j-1',
        date: '2026-08-05',
        category: 'harvest',
        title: 'Esimene tomatisaak',
        content: 'Küpsed viljad 2.4 kg',
        plantId: 'tomato',
        plantName: 'Tomat',
        yieldAmount: 2.4,
        yieldUnit: 'kg'
      }
    ];

    const { container } = render(
      <GardenProvider>
        <JournalTimelineChart entries={entries} plants={plants} language="et" />
      </GardenProvider>
    );

    expect(container.querySelector('svg[data-plant-category="tomato"]')).toBeTruthy();
    const filterSelect = screen.getByTestId('journal_chart_plant_filter');
    expect(filterSelect.textContent).not.toContain('🍅');
    expect(filterSelect.textContent).toContain('Tomat');
  });
});

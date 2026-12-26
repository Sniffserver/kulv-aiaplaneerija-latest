import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  buildPlantCatalogStatus,
  buildQuickSeedPacketDraft
} from '../plantCatalogStatus';
import { PlantCard } from '../../components/PlantCard';
import { MorningGardenBriefingCard } from '../../components/home/MorningGardenBriefingCard';
import { buildMorningGardenBriefing } from '../morningBriefingEngine';
import type { GardenBed, Plant, SeedPacket, WeatherInfo } from '../../types';

const mockGardenState = {
  language: 'en' as 'et' | 'en',
  beds: [] as GardenBed[],
  settings: { springFrostDate: '05-20' }
};

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => mockGardenState
}));

const samplePlant: Plant = {
  id: 'tomat',
  name: 'Tomat',
  nameEn: 'Tomato',
  scientificName: 'Solanum lycopersicum',
  family: 'Solanaceae',
  icon: '🍅',
  varieties: ['Malle F1'],
  optimalSowDateStart: '03-15',
  optimalPlantOutDate: '05-20',
  optimalHarvestDate: '08-10',
  spacingCm: 50,
  rowSpacingCm: 70,
  depthCm: 1,
  daysToMaturity: 75,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'medium',
  weeksBeforeFrostSowIndoors: 8,
  weeksAfterFrostPlantOut: 2,
  greenhouseShiftWeeks: -2,
  companionsGood: [],
  companionsBad: [],
  description: 'Hardy Nordic greenhouse tomato.',
  isNordicSuitable: true
};

const sampleBed: GardenBed = {
  id: 'bed-1',
  name: 'Greenhouse 1',
  type: 'greenhouse',
  coverType: 'greenhouse',
  width: 1.2,
  length: 3,
  height: 2.2,
  x: 0,
  y: 0,
  rotation: 0,
  notes: '',
  calculatedSunHours: 7,
  plantings: [
    {
      id: 'c1',
      bedId: 'bed-1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-05-15',
      count: 4,
      seasonWave: 'summer'
    }
  ]
};

const samplePackets: SeedPacket[] = [
  {
    id: 'pkt-1',
    plantId: 'tomat',
    cropName: 'Tomat',
    cropNameEn: 'Tomato',
    variety: 'Malle F1',
    packetsRemaining: 2,
    seedsPerPacket: 25,
    purchaseYear: 2025,
    expiryYear: 2030,
    updatedAt: '2026-03-01T00:00:00.000Z'
  }
];

const sampleWeather: WeatherInfo = {
  locationName: 'Tartu',
  lat: 58.37,
  lng: 26.72,
  temperature: 21,
  tempMax: 24,
  tempMin: 11,
  relativeHumidity: 50,
  precipitation: 0,
  windSpeed: 3,
  weatherCode: 0,
  weatherDescription: 'Clear',
  icon: 'sun',
  alerts: [],
  tips: [],
  dailyForecast: [
    {
      date: '2026-07-02',
      dayName: 'Thu',
      tempMax: 24,
      tempMin: 11,
      weatherCode: 0,
      weatherDescription: 'Clear',
      icon: 'sun',
      precipitationSum: 0,
      precipitationProbability: 10
    }
  ]
};

describe('Plant Catalog 1-Tap Actions & Unified Home Morning Scan Strip', () => {
  it('computes live bed/vault status and builds valid Seed Vault drafts', () => {
    const status = buildPlantCatalogStatus({
      plant: samplePlant,
      beds: [sampleBed],
      seedPackets: samplePackets,
      referenceYear: 2026,
      isSowOrPlantNow: true
    });
    expect(status.plantedCount).toBe(1);
    expect(status.bedNames).toEqual(['Greenhouse 1']);
    expect(status.usablePackets).toBe(2);
    expect(status.isSowOrPlantNow).toBe(true);

    const draft = buildQuickSeedPacketDraft(samplePlant, 2026);
    expect(draft.plantId).toBe('tomat');
    expect(draft.variety).toBe('Malle F1');
    expect(draft.packetsRemaining).toBe(1);
    expect(draft.expiryYear).toBeGreaterThan(2026);
  });

  it('renders PlantCard live vault status and 1-tap Bed/Vault buttons with zero nested buttons or axe violations', async () => {
    mockGardenState.beds = [];
    const onSelect = vi.fn();
    const onQuickAddToBed = vi.fn();
    const onQuickAddToVault = vi.fn();

    const { container } = render(
      <PlantCard
        plant={samplePlant}
        isSowOrPlantNow
        usablePackets={2}
        onClick={onSelect}
        onQuickAddToBed={onQuickAddToBed}
        onQuickAddToVault={onQuickAddToVault}
      />
    );

    expect(screen.getByTestId('plant_sow_now_badge_tomat')).toBeInTheDocument();
    expect(screen.getByTestId('plant_card_vault_status_tomat')).toHaveTextContent('2 in vault');

    // No nested button elements
    expect(container.querySelector('button button')).toBeNull();

    fireEvent.click(screen.getByTestId('plant_quick_add_bed_tomat'));
    expect(onQuickAddToBed).toHaveBeenCalledWith(samplePlant);

    fireEvent.click(screen.getByTestId('plant_quick_add_vault_tomat'));
    expect(onQuickAddToVault).toHaveBeenCalledWith(samplePlant);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders unified MorningGardenBriefingCard scan strip with sowing picks and health/rotation alerts', async () => {
    const briefing = buildMorningGardenBriefing({
      weather: sampleWeather,
      soilType: 'loam',
      beds: [sampleBed],
      plants: [samplePlant],
      tasks: [],
      journal: [],
      todayDateIso: '2026-07-02',
      language: 'en'
    });

    const onQuickPlantPick = vi.fn();
    const onOpenRotation = vi.fn();
    const onOpenHealthReport = vi.fn();
    const onOpenCatalog = vi.fn();

    const { container } = render(
      <MorningGardenBriefingCard
        briefing={briefing}
        language="en"
        variant="home"
        locationLabel="Tartumaa"
        temperatureC={21}
        sowingPicks={[
          {
            id: 'pick-1',
            plantId: 'tomat',
            name: 'Tomato',
            date: 'Jul 2',
            detail: 'Plant out · Greenhouse 1'
          }
        ]}
        onQuickPlantPick={onQuickPlantPick}
        onOpenCatalog={onOpenCatalog}
        rotationConflictCount={1}
        rotationConflictBedNames={['Greenhouse 1']}
        onOpenRotation={onOpenRotation}
        unresolvedHealthCount={2}
        onOpenHealthReport={onOpenHealthReport}
      />
    );

    expect(screen.getByTestId('home_morning_scan_strip')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('home_scan_sow_pick_tomat'));
    expect(onQuickPlantPick).toHaveBeenCalledWith('tomat');

    fireEvent.click(screen.getByTestId('home_rotation_conflict_btn'));
    expect(onOpenRotation).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('home_health_alert_btn'));
    expect(onOpenHealthReport).toHaveBeenCalledTimes(1);

    expect(await axe(container)).toHaveNoViolations();
  });
});

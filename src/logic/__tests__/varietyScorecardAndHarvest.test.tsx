import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import {
  calculateVarietyScorecard,
  formatShortEstonianDate,
  getPlantedVarietiesForBedCrop
} from '../varietyScorecardEngine';
import { QuickHarvestSheet } from '../../components/dialogs/QuickHarvestSheet';
import { BedHarvestPanel } from '../../components/garden/bed-designer/BedHarvestPanel';
import { VarietyScorecardSection } from '../../components/journal/VarietyScorecardSection';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import type { GardenBed, JournalEntry, SeedPacket } from '../../types';

const tomatoPlant = DEFAULT_PLANTS.find((p) => p.id === 'tomat')!;
const carrotPlant = DEFAULT_PLANTS.find((p) => p.id === 'porgand')!;

const greenhouseBed: GardenBed = {
  id: 'bed-gh-1',
  name: 'Kasvuhoone lõunapeenar',
  type: 'greenhouse',
  width: 120,
  length: 240,
  x: 0,
  y: 0,
  height: 30,
  rotation: 0,
  calculatedSunHours: 8,
  coverType: 'greenhouse',
  notes: '',
  plantings: [
    {
      id: 'cell-1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      varietyName: 'Valve',
      seedPacketId: 'pkt-valve',
      gridX: 0,
      gridY: 0,
      bedId: 'bed-gh-1',
      year: 2026,
      dateAdded: '2026-05-15'
    },
    {
      id: 'cell-2',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      varietyName: 'Valve',
      seedPacketId: 'pkt-valve',
      gridX: 1,
      gridY: 0,
      bedId: 'bed-gh-1',
      year: 2026,
      dateAdded: '2026-05-15'
    },
    {
      id: 'cell-3',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      varietyName: 'Malle F1',
      seedPacketId: 'pkt-malle',
      gridX: 2,
      gridY: 0,
      bedId: 'bed-gh-1',
      year: 2026,
      dateAdded: '2026-05-15'
    }
  ]
};

const singleVarietyBed: GardenBed = {
  id: 'bed-gh-single',
  name: 'Väike kasvuhoone',
  type: 'greenhouse',
  width: 120,
  length: 120,
  x: 0,
  y: 0,
  height: 30,
  rotation: 0,
  calculatedSunHours: 8,
  coverType: 'greenhouse',
  notes: '',
  plantings: [
    {
      id: 'cell-single-1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      varietyName: 'Koit',
      seedPacketId: 'pkt-koit',
      gridX: 0,
      gridY: 0,
      bedId: 'bed-gh-single',
      year: 2026,
      dateAdded: '2026-05-16'
    }
  ]
};

const samplePackets: SeedPacket[] = [
  {
    id: 'pkt-malle',
    plantId: 'tomat',
    cropName: 'Tomat',
    cropNameEn: 'Tomato',
    variety: 'Malle F1',
    brand: 'METK',
    packetsRemaining: 1,
    seedsPerPacket: 20,
    purchaseYear: 2025,
    expiryYear: 2029,
    updatedAt: '2026-03-01T10:00:00.000Z'
  },
  {
    id: 'pkt-sungold',
    plantId: 'tomat',
    cropName: 'Tomat',
    cropNameEn: 'Tomato',
    variety: 'Sungold F1',
    brand: 'Seemnemaailm',
    packetsRemaining: 2,
    seedsPerPacket: 15,
    purchaseYear: 2026,
    expiryYear: 2030,
    updatedAt: '2026-03-02T10:00:00.000Z'
  }
];

describe('varietyScorecardEngine & variety-aware harvest logging', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    useCropRotationStore.setState({ selectedYear: 2026 });
    useSeedInventoryStore.setState({
      packets: samplePackets,
      customItems: [],
      shoppingChecks: {}
    });
  });

  it('prioritizes bed-planted varieties (with slot counts), then vault packets, then Estonian registry without duplicates', () => {
    const options = getPlantedVarietiesForBedCrop(greenhouseBed, tomatoPlant, samplePackets, 2026);
    expect(options[0]).toMatchObject({
      varietyName: 'Valve',
      source: 'bed',
      bedSlotCount: 2,
      seedPacketId: 'pkt-valve'
    });
    expect(options[1]).toMatchObject({
      varietyName: 'Malle F1',
      source: 'bed',
      bedSlotCount: 1,
      seedPacketId: 'pkt-malle'
    });
    // Malle F1 should not be duplicated from vault; Sungold F1 comes next from vault
    expect(options[2]).toMatchObject({
      varietyName: 'Sungold F1',
      source: 'vault',
      seedPacketId: 'pkt-sungold'
    });
    expect(options.filter((o) => o.varietyName.toLowerCase() === 'malle f1')).toHaveLength(1);
  });

  it('aggregates seasonal scorecard metrics: total yield, quality avg, first harvest date, Grow Again verdict, and ranking', () => {
    const journal: JournalEntry[] = [
      {
        id: 'j-1',
        title: 'Saagikoristus: Tomat · Valve',
        content: 'Esimesed küpsed tomatid',
        category: 'harvest',
        date: '2026-07-14',
        plantId: 'tomat',
        plantName: 'Tomat',
        varietyName: 'Valve',
        yieldAmount: 1.4,
        yieldUnit: 'kg',
        harvestWeightKg: 1.4,
        harvestQuality: 'excellent',
        growAgain: 'yes',
        bedId: 'bed-gh-1',
        bedName: 'Kasvuhoone lõunapeenar'
      },
      {
        id: 'j-2',
        title: 'Saagikoristus: Tomat · Valve',
        content: 'Teine korje',
        category: 'harvest',
        date: '2026-07-22',
        plantId: 'tomat',
        plantName: 'Tomat',
        varietyName: 'Valve',
        yieldAmount: 2.1,
        yieldUnit: 'kg',
        harvestWeightKg: 2.1,
        harvestQuality: 'good',
        bedId: 'bed-gh-1',
        bedName: 'Kasvuhoone lõunapeenar'
      },
      {
        id: 'j-3',
        title: 'Saagikoristus: Tomat · Malle F1',
        content: 'Hilisem, väiksem saak',
        category: 'harvest',
        date: '2026-07-25',
        plantId: 'tomat',
        plantName: 'Tomat',
        varietyName: 'Malle F1',
        yieldAmount: 0.9,
        yieldUnit: 'kg',
        harvestWeightKg: 0.9,
        harvestQuality: 'fair',
        growAgain: 'no',
        bedId: 'bed-gh-1',
        bedName: 'Kasvuhoone lõunapeenar'
      },
      {
        id: 'j-old',
        title: 'Saagikoristus: Porgand · Nantes 4',
        content: 'Eelmine aasta',
        category: 'harvest',
        date: '2025-08-10',
        plantId: 'porgand',
        plantName: 'Porgand',
        varietyName: 'Nantes 4',
        yieldAmount: 3.0,
        yieldUnit: 'kg',
        harvestWeightKg: 3.0,
        harvestQuality: 'excellent',
        growAgain: 'yes'
      }
    ];

    const scorecard = calculateVarietyScorecard({
      journal,
      beds: [greenhouseBed],
      allPlants: [tomatoPlant, carrotPlant],
      year: 2026
    });

    expect(scorecard.totalVarieties).toBe(2);
    expect(scorecard.growAgainCount).toBe(1);
    expect(scorecard.totalWeightKg).toBe(4.4);
    expect(scorecard.rows[0]).toMatchObject({
      plantId: 'tomat',
      varietyName: 'Valve',
      totalWeightKg: 3.5,
      harvestCount: 2,
      firstHarvestDate: '2026-07-14',
      lastHarvestDate: '2026-07-22',
      avgQualityScore: 3.5,
      dominantQuality: 'excellent',
      growAgain: 'yes',
      isTopPerformer: true
    });
    expect(scorecard.rows[1]).toMatchObject({
      varietyName: 'Malle F1',
      totalWeightKg: 0.9,
      growAgain: 'no',
      isTopPerformer: false
    });
    expect(formatShortEstonianDate('2026-07-14')).toBe('14.07');
  });

  it('auto-selects a single planted bed variety in QuickHarvestSheet and submits varietyName + growAgain', () => {
    const onSaveHarvest = vi.fn();
    render(
      <QuickHarvestSheet
        isOpen={true}
        onClose={vi.fn()}
        beds={[singleVarietyBed]}
        plants={[tomatoPlant, carrotPlant]}
        initialBedId={singleVarietyBed.id}
        language="et"
        onSaveHarvest={onSaveHarvest}
      />
    );

    const varietyInput = screen.getByTestId('quick_harvest_variety_input') as HTMLInputElement;
    expect(varietyInput.value).toBe('Koit');

    fireEvent.click(screen.getByTestId('quick_harvest_grow_again_yes'));
    fireEvent.click(screen.getByTestId('quick_harvest_submit_btn'));

    expect(onSaveHarvest).toHaveBeenCalledTimes(1);
    expect(onSaveHarvest.mock.calls[0][0]).toMatchObject({
      plantId: 'tomat',
      varietyName: 'Koit',
      seedPacketId: 'pkt-koit',
      growAgain: 'yes'
    });
    expect(onSaveHarvest.mock.calls[0][0].title).toContain('Koit');
  });

  it('lets the gardener pick a planted variety chip and Grow Again verdict in BedHarvestPanel', () => {
    const onLogHarvest = vi.fn();
    render(
      <BedHarvestPanel
        bed={greenhouseBed}
        allPlants={[tomatoPlant, carrotPlant]}
        journal={[]}
        defaultPlantId="tomat"
        language="et"
        onLogHarvest={onLogHarvest}
      />
    );

    expect(screen.getByTestId('bed_harvest_variety_chips')).toBeTruthy();
    fireEvent.click(screen.getByTestId('bed_harvest_variety_chip_valve'));
    fireEvent.click(screen.getByTestId('bed_harvest_grow_again_yes'));
    fireEvent.click(screen.getByTestId('bed_harvest_submit_btn'));

    expect(onLogHarvest).toHaveBeenCalledTimes(1);
    expect(onLogHarvest.mock.calls[0][0]).toMatchObject({
      plantId: 'tomat',
      varietyName: 'Valve',
      seedPacketId: 'pkt-valve',
      growAgain: 'yes'
    });
  });

  it('compares varieties in VarietyScorecardSection, filters Grow Again, and 1-tap restocks to next spring seed list', () => {
    const journal: JournalEntry[] = [
      {
        id: 'j-v1',
        title: 'Saagikoristus: Tomat · Valve',
        content: 'Super maitse',
        category: 'harvest',
        date: '2026-07-12',
        plantId: 'tomat',
        plantName: 'Tomat',
        varietyName: 'Valve',
        yieldAmount: 3.4,
        yieldUnit: 'kg',
        harvestWeightKg: 3.4,
        harvestQuality: 'excellent',
        growAgain: 'yes',
        bedId: 'bed-gh-1',
        bedName: 'Kasvuhoone lõunapeenar'
      },
      {
        id: 'j-v2',
        title: 'Saagikoristus: Tomat · Malle F1',
        content: 'Keskmine saak',
        category: 'harvest',
        date: '2026-07-20',
        plantId: 'tomat',
        plantName: 'Tomat',
        varietyName: 'Malle F1',
        yieldAmount: 1.1,
        yieldUnit: 'kg',
        harvestWeightKg: 1.1,
        harvestQuality: 'fair',
        growAgain: 'no',
        bedId: 'bed-gh-1',
        bedName: 'Kasvuhoone lõunapeenar'
      }
    ];

    render(
      <VarietyScorecardSection
        journal={journal}
        beds={[greenhouseBed]}
        plants={[tomatoPlant, carrotPlant]}
        selectedYear={2026}
        language="et"
      />
    );

    expect(screen.getByTestId('variety_scorecard_section')).toBeTruthy();
    expect(screen.getByTestId('scorecard_row_tomat_valve')).toBeTruthy();
    expect(screen.getByTestId('scorecard_row_tomat_malle_f1')).toBeTruthy();

    // Filter to Grow Again only -> Valve remains, Malle F1 hidden
    fireEvent.click(screen.getByTestId('scorecard_filter_grow_again'));
    expect(screen.getByTestId('scorecard_row_tomat_valve')).toBeTruthy();
    expect(screen.queryByTestId('scorecard_row_tomat_malle_f1')).toBeNull();

    // 1-tap restock Valve for next spring -> adds to seedInventoryStore.customItems
    fireEvent.click(screen.getByTestId('scorecard_restock_tomat_valve'));
    expect(screen.getByTestId('scorecard_restock_notice')).toBeTruthy();
    expect(screen.getByTestId('scorecard_restocked_tomat_valve')).toBeTruthy();

    const customItems = useSeedInventoryStore.getState().customItems;
    expect(customItems).toHaveLength(1);
    expect(customItems[0]).toMatchObject({
      name: 'Tomat (Valve)',
      category: 'seeds',
      quantity: 1
    });
  });
});

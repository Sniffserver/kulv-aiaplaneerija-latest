import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { GardenProvider } from '../../context/GardenContext';
import { CalendarScreen } from '../../screens/CalendarScreen';
import {
  useSeedInventoryStore,
  createInitialSeedInventorySnapshot
} from '../../stores/seedInventoryStore';
import {
  autoMatchCycleSeedPacket,
  buildAutoFillTransplantPlantings,
  getActiveCyclesForSeedPacket,
  getBedSlotCapacitySummary,
  getCycleBedSlotSummary
} from '../cycleToBedEngine';
import { DEFAULT_PLANTS as INITIAL_PLANTS } from '../../data/defaultPlants';
import type { GardenBed, GrowingCycle, SeedPacket } from '../../types';

const makeBed = (overrides: Partial<GardenBed> = {}): GardenBed => ({
  id: 'bed_gh_1',
  name: 'Kasvuhoone',
  type: 'greenhouse',
  x: 0,
  y: 0,
  width: 1.0, // 2 rows (0.5m cell)
  length: 1.5, // 3 cols -> 6 total slots
  height: 0.3,
  rotation: 0,
  coverType: 'greenhouse',
  notes: '',
  plantings: [],
  calculatedSunHours: 8,
  layoutMode: 'grid',
  ...overrides
});

const makePacket = (overrides: Partial<SeedPacket> = {}): SeedPacket => ({
  id: 'pkt_malle_1',
  plantId: 'tomat',
  cropName: 'Tomat',
  cropNameEn: 'Tomato',
  plantIcon: '🍅',
  family: 'Solanaceae',
  variety: 'Malle',
  brand: 'METK / Jõgeva',
  packetsRemaining: 2,
  seedsPerPacket: 20,
  purchaseYear: 2025,
  expiryYear: 2029,
  updatedAt: '2026-03-01T10:00:00.000Z',
  ...overrides
});

const makeCycle = (overrides: Partial<GrowingCycle> = {}): GrowingCycle => ({
  id: 'cycle_tomat_1',
  plantId: 'tomat',
  plantName: 'Tomat',
  plantIcon: '🍅',
  variety: 'Malle',
  sowingNumber: 1,
  seasonYear: 2026,
  method: 'indoor_start',
  stage: 'germinated',
  bedId: null,
  bedName: null,
  plannedDate: '2026-03-10',
  actualDates: {
    sown: '2026-03-12',
    germinated: '2026-03-20'
  },
  outcome: null,
  seedlingCount: 4,
  createdAt: '2026-03-01T09:00:00.000Z',
  updatedAt: '2026-03-20T09:00:00.000Z',
  ...overrides
});

describe('cycleToBedEngine (pure logic)', () => {
  const tomatPlant = INITIAL_PLANTS.find((p) => p.id === 'tomat')!;
  const salatPlant = INITIAL_PLANTS.find((p) => p.id === 'salat' || p.id === 'redis')!;

  it('silently auto-matches owned Seed Vault packet by plant + variety, preferring expiring-soon usable packets', () => {
    const packets: SeedPacket[] = [
      makePacket({ id: 'pkt_fresh', variety: 'Malle', expiryYear: 2030 }),
      makePacket({ id: 'pkt_soon', variety: 'Malle', expiryYear: 2026 }),
      makePacket({ id: 'pkt_other', variety: 'Vilja', expiryYear: 2026 })
    ];

    const match = autoMatchCycleSeedPacket(
      { plantId: 'tomat', plantName: 'Tomat', variety: 'malle' },
      packets,
      INITIAL_PLANTS,
      2026
    );

    expect(match.packet?.id).toBe('pkt_soon');
    expect(match.matchedByVariety).toBe(true);
    expect(match.isUsable).toBe(true);
  });

  it('calculates open bed slots and auto-fills tall crops in northern rows first while skipping occupied cells', () => {
    const bed = makeBed({
      plantings: [
        {
          id: 'existing_0_0',
          bedId: 'bed_gh_1',
          plantId: 'kurk',
          plantName: 'Kurk',
          plantIcon: '🥒',
          gridX: 0,
          gridY: 0,
          year: 2026,
          dateAdded: '2026-05-10',
          seasonWave: 'spring'
        }
      ]
    });

    const cap = getBedSlotCapacitySummary(bed, { plant: tomatPlant, seasonWave: 'spring' });
    expect(cap.totalSlots).toBe(6);
    expect(cap.occupiedSlots).toBe(1);
    expect(cap.openSlots).toBe(5);
    // Tall crop starts from row 0 (north), skipping occupied (0,0)
    expect(cap.openCoords[0]).toEqual({ gridX: 1, gridY: 0 });

    // Low crop starts from row 1 (south)
    const lowCap = getBedSlotCapacitySummary(bed, { plant: salatPlant, seasonWave: 'spring' });
    expect(lowCap.openCoords[0].gridY).toBe(1);

    let seq = 0;
    const cycle = makeCycle({ seedPacketId: 'pkt_malle_1' });
    const result = buildAutoFillTransplantPlantings(bed, cycle, tomatPlant, {
      requestedCount: 4,
      actualDate: '2026-05-18',
      createCellId: () => `cell_${++seq}`
    });

    expect(result.placedCount).toBe(4);
    expect(result.remainingShortfall).toBe(0);
    expect(result.totalOpenAfter).toBe(1);
    expect(result.nextBedPlantings).toHaveLength(5);
    expect(result.newPlantings.every((c) => c.varietyName === 'Malle')).toBe(true);
    expect(result.newPlantings.every((c) => c.seedPacketId === 'pkt_malle_1')).toBe(true);
    expect(result.newPlantings.every((c) => c.growingCycleId === 'cycle_tomat_1')).toBe(true);

    // Cycle bed slot summary reflects the 4 placed slots
    const updatedBed: GardenBed = { ...bed, plantings: result.nextBedPlantings };
    const summary = getCycleBedSlotSummary(
      { ...cycle, stage: 'transplanted', bedId: updatedBed.id, bedName: updatedBed.name },
      [updatedBed]
    );
    expect(summary.placedSlots).toBe(4);
    expect(summary.primaryBedId).toBe('bed_gh_1');
  });

  it('caps auto-fill cleanly when bed has fewer open slots than requested and reports shortfall', () => {
    const bed = makeBed({ width: 1.0, length: 1.5 }); // 6 slots
    let seq = 0;
    const result = buildAutoFillTransplantPlantings(bed, makeCycle(), tomatPlant, {
      requestedCount: 9,
      actualDate: '2026-05-18',
      createCellId: () => `cell_${++seq}`
    });

    expect(result.placedCount).toBe(6);
    expect(result.remainingShortfall).toBe(3);
    expect(result.totalOpenAfter).toBe(0);
  });

  it('links active growing cycles back to their Seed Vault packet', () => {
    const pkt = makePacket();
    const activeCycle = makeCycle({ seedPacketId: pkt.id, stage: 'germinated' });
    const completedCycle = makeCycle({ id: 'done_1', seedPacketId: pkt.id, stage: 'completed' });

    const linked = getActiveCyclesForSeedPacket(pkt, [activeCycle, completedCycle], INITIAL_PLANTS);
    expect(linked).toHaveLength(1);
    expect(linked[0].id).toBe(activeCycle.id);
  });
});

describe('Seed Vault -> Growing Cycle -> Bed Auto-Fill UI integration', () => {
  beforeEach(() => {
    localStorage.clear();
    const snap = createInitialSeedInventorySnapshot();
    snap.packets = [makePacket()];
    useSeedInventoryStore.getState().hydrateSeedInventoryState(snap);
  });

  it('silently links owned seed packet, auto-fills open bed slots on transplant, and updates bed + vault status', async () => {
    let openedBedId: string | null = null;

    render(
      <GardenProvider>
        <CalendarScreen onOpenBed={(bedId) => { openedBedId = bedId; }} />
      </GardenProvider>
    );

    // Open Growing Cycles tab
    const cyclesTab = await screen.findByTestId('calendar_tab_cycles');
    fireEvent.click(cyclesTab);

    // Create indoor_start Tomato cycle for variety "Malle"
    fireEvent.click(screen.getByTestId('add_growing_cycle_btn'));
    fireEvent.change(screen.getByTestId('cycle_crop_select'), { target: { value: 'tomat' } });
    fireEvent.change(screen.getByTestId('cycle_variety_input'), { target: { value: 'Malle' } });

    // Live silent Seed Vault match cue appears in the form
    expect(screen.getByTestId('cycle_form_vault_match').textContent).toContain('Malle');

    fireEvent.change(screen.getByTestId('cycle_seedling_count_input'), { target: { value: '3' } });
    fireEvent.click(screen.getByTestId('save_growing_cycle_btn'));

    const cards = await screen.findAllByTestId(/^growing_cycle_card_/);
    expect(cards).toHaveLength(1);
    const cycleId = cards[0].getAttribute('data-testid')!.replace('growing_cycle_card_', '');

    // Card quietly shows the silently linked Seed Vault packet
    expect(screen.getByTestId(`cycle_vault_match_${cycleId}`).textContent).toContain('Malle');

    // Advance Planned -> Sown -> Germinated
    fireEvent.click(screen.getByTestId(`cycle_advance_btn_${cycleId}`));
    fireEvent.click(screen.getByTestId(`cycle_confirm_stage_btn_${cycleId}`));
    fireEvent.click(screen.getByTestId(`cycle_advance_btn_${cycleId}`));
    fireEvent.click(screen.getByTestId(`cycle_confirm_stage_btn_${cycleId}`));

    // Now ready for bed -> primary CTA is "Istuta peenrasse"
    const transplantBtn = screen.getByTestId(`cycle_advance_btn_${cycleId}`);
    expect(transplantBtn.textContent).toContain('Istuta peenrasse');
    fireEvent.click(transplantBtn);

    // Confirm transplant with auto-fill (pre-loaded with 3 seedlings into recommended bed)
    expect(screen.getByTestId(`cycle_transplant_preview_${cycleId}`)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId(`cycle_confirm_stage_btn_${cycleId}`));

    // Card now displays filled slots in the chosen bed and offers "Ava peenar"
    await waitFor(() => {
      expect(screen.getByTestId(`cycle_bed_status_${cycleId}`).textContent).toContain('3 pesa täidetud');
    });

    // Clicking Open bed from the notice invokes onOpenBed with the transplanted bed ID
    const openBedBtn = screen.getByTestId('cycles_open_transplanted_bed_btn');
    fireEvent.click(openBedBtn);
    expect(openedBedId).toBeTruthy();
  });
});

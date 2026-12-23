import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { getEstonianVarietiesForPlant } from '../../data/estonianVarieties';
import {
  buildSeedPacketDraftFromVariety,
  buildVarietyOptionsForPlant,
  findMatchingPacketsForVariety,
  getPacketBedPlacements
} from '../seedToBedLinker';
import { EstonianVarietyRegistrySection } from '../../components/plants/EstonianVarietyRegistrySection';
import { BedPlantPickerDock } from '../../components/garden/bed-designer/BedPlantPickerDock';
import { SeedVaultTabPanel } from '../../components/garden/bed-designer/SeedVaultTabPanel';
import { evaluatePacketViability } from '../seedInventoryEngine';
import type { GardenBed, SeedPacket } from '../../types';

const tomato = DEFAULT_PLANTS.find((p) => p.id === 'tomat')!;
const basil = DEFAULT_PLANTS.find((p) => p.id === 'basiilik')!;
const carrot = DEFAULT_PLANTS.find((p) => p.id === 'porgand')!;

const sampleValvePacket: SeedPacket = {
  id: 'pkt_valve',
  plantId: 'tomat',
  cropName: 'Tomat',
  cropNameEn: 'Tomato',
  variety: 'Valve',
  brand: 'METK / Jõgeva',
  packetsRemaining: 2,
  seedsPerPacket: 20,
  purchaseYear: 2026,
  expiryYear: 2031,
  updatedAt: '2026-03-01T10:00:00Z'
};

const sampleExpiredMallePacket: SeedPacket = {
  id: 'pkt_malle_old',
  plantId: 'tomat',
  cropName: 'Tomat',
  cropNameEn: 'Tomato',
  variety: 'Malle F1',
  packetsRemaining: 1,
  seedsPerPacket: 15,
  purchaseYear: 2019,
  expiryYear: 2024,
  updatedAt: '2024-03-01T10:00:00Z'
};

const sampleBasilPacket: SeedPacket = {
  id: 'pkt_basil',
  plantId: 'basiilik',
  cropName: 'Basiilik',
  cropNameEn: 'Basil',
  variety: 'Genovese',
  packetsRemaining: 1,
  seedsPerPacket: 100,
  purchaseYear: 2026,
  expiryYear: 2029,
  updatedAt: '2026-03-01T10:00:00Z'
};

const sampleBeds: GardenBed[] = [
  {
    id: 'bed_outdoor',
    name: 'Õuepeenar',
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 1,
    length: 2,
    height: 0.35,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    plantings: []
  },
  {
    id: 'bed_gh',
    name: 'Kasvuhoone',
    type: 'greenhouse',
    x: 3,
    y: 0,
    width: 2,
    length: 3,
    height: 2.2,
    rotation: 0,
    coverType: 'greenhouse',
    notes: '',
    calculatedSunHours: 9,
    plantings: [
      {
        id: 'cell_1',
        bedId: 'bed_gh',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: tomato.icon,
        varietyName: 'Valve',
        seedPacketId: 'pkt_valve',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-04-01'
      },
      {
        id: 'cell_2',
        bedId: 'bed_gh',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: tomato.icon,
        varietyName: 'Valve',
        seedPacketId: 'pkt_valve',
        gridX: 1,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-04-01'
      }
    ]
  }
];

describe('Seed Vault ↔ Estonian Varieties ↔ Bed Planting Flow', () => {
  it('matches usable seed packets to Estonian varieties and ignores expired stock', () => {
    const valveMatch = findMatchingPacketsForVariety(
      tomato,
      'Valve',
      [sampleValvePacket, sampleExpiredMallePacket],
      2026
    );
    expect(valveMatch.isOwned).toBe(true);
    expect(valveMatch.usablePackets).toBe(2);
    expect(valveMatch.primaryPacket?.id).toBe('pkt_valve');

    const expiredMatch = findMatchingPacketsForVariety(
      tomato,
      'Malle F1',
      [sampleValvePacket, sampleExpiredMallePacket],
      2026
    );
    expect(expiredMatch.isOwned).toBe(false);
    expect(expiredMatch.usablePackets).toBe(0);
  });

  it('prioritizes owned vault packets ahead of Estonian Registry options and deduplicates', () => {
    const options = buildVarietyOptionsForPlant(
      tomato,
      [sampleValvePacket, sampleExpiredMallePacket],
      2026
    );
    expect(options[0].source).toBe('vault');
    expect(options[0].varietyName).toBe('Valve');
    expect(options[0].seedPacketId).toBe('pkt_valve');
    // Valve should not be duplicated from Estonian registry
    const valveOccurrences = options.filter((o) => o.varietyName.toLowerCase() === 'valve');
    expect(valveOccurrences).toHaveLength(1);
    expect(options.some((o) => o.source === 'estonian' && o.varietyName === 'Malle F1')).toBe(true);
  });

  it('tracks live bed placements for owned seed packets and builds accurate METK drafts', () => {
    const placements = getPacketBedPlacements(sampleValvePacket, sampleBeds, DEFAULT_PLANTS);
    expect(placements).toEqual([
      { bedId: 'bed_gh', bedName: 'Kasvuhoone', count: 2, matchedByVariety: true }
    ]);

    const basilPlacements = getPacketBedPlacements(sampleBasilPacket, sampleBeds, DEFAULT_PLANTS);
    expect(basilPlacements).toEqual([]);

    const koit = getEstonianVarietiesForPlant('tomat').find((v) => v.name === 'Koit')!;
    const draft = buildSeedPacketDraftFromVariety(tomato, koit, 2026, 'et');
    expect(draft.plantId).toBe('tomat');
    expect(draft.variety).toBe('Koit');
    expect(draft.brand).toBe('METK / Jõgeva');
    expect(draft.purchaseYear).toBe(2026);
    expect(draft.expiryYear).toBe(2031);
    expect(draft.packetsRemaining).toBe(1);
  });

  it('renders owned vault status, bed placement, Add to Vault, and Plant in Bed inside EstonianVarietyRegistrySection', () => {
    const onAddVault = vi.fn();
    const onPlantBed = vi.fn();

    render(
      <EstonianVarietyRegistrySection
        plant={tomato}
        springFrostDate="05-20"
        countyName="Harjumaa"
        todayIso="2026-03-15"
        language="et"
        existingTasks={[]}
        seedPackets={[sampleValvePacket]}
        referenceYear={2026}
        beds={sampleBeds}
        onAddVarietyTasks={vi.fn()}
        onAddVarietyToVault={onAddVault}
        onPlantVarietyInBed={onPlantBed}
      />
    );

    // Owned filter appears with count 1
    expect(screen.getByTestId('variety_filter_owned')).toHaveTextContent('Seemnevarus 1');

    // Valve shows vault + bed status and Plant in Bed CTA
    expect(screen.getByTestId('variety_vault_status_tomat-valve')).toHaveTextContent('Seemnevarus · 2 pk');
    expect(screen.getByTestId('variety_vault_status_tomat-valve')).toHaveTextContent('Kasvuhoone (2)');

    fireEvent.click(screen.getByTestId('variety_plant_bed_btn_tomat-valve'));
    expect(onPlantBed).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tomat-valve', name: 'Valve' }),
      'pkt_valve'
    );

    // Koit (unowned) offers 1-tap Add to Vault
    fireEvent.click(screen.getByTestId('variety_add_vault_btn_tomat-koit'));
    expect(onAddVault).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tomat-koit', name: 'Koit' })
    );
  });

  it('filters BedPlantPickerDock by owned Seed Vault crops and selects variety inline', () => {
    const onSelectVariety = vi.fn();

    render(
      <BedPlantPickerDock
        allPlants={[tomato, basil, carrot]}
        selectedPlant={tomato}
        onSelectPlant={vi.fn()}
        onDragStartPlant={vi.fn()}
        bedPlantings={[]}
        suggestedCompanions={{ good: [], bad: [] }}
        language="et"
        seedPackets={[sampleValvePacket, sampleBasilPacket]}
        referenceYear={2026}
        selectedVarietyName={null}
        selectedSeedPacketId={null}
        onSelectVariety={onSelectVariety}
      />
    );

    // In Vault filter shows 2 crops (Tomato + Basil), hides Carrot when clicked
    const vaultFilter = screen.getByTestId('plant_filter_in_vault');
    expect(vaultFilter).toHaveTextContent('Seemned olemas');
    expect(vaultFilter).toHaveTextContent('2');
    fireEvent.click(vaultFilter);
    expect(screen.getByTestId('dock_plant_tomat')).toBeInTheDocument();
    expect(screen.getByTestId('dock_plant_basiilik')).toBeInTheDocument();
    expect(screen.queryByTestId('dock_plant_porgand')).not.toBeInTheDocument();

    // Inline variety bar shows Valve from vault and passes packetId when clicked
    expect(screen.getByTestId('bed_dock_variety_bar')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('dock_variety_option_valve'));
    expect(onSelectVariety).toHaveBeenCalledWith('Valve', 'pkt_valve');
  });

  it('opens inline bed chooser (greenhouse first) from SeedVaultTabPanel and launches Plant in Bed', () => {
    const onPlantInBed = vi.fn();
    const evaluated = [sampleValvePacket, sampleBasilPacket].map((packet) => ({
      packet,
      viability: evaluatePacketViability(packet, 2026)
    }));

    render(
      <SeedVaultTabPanel
        isEn={false}
        packets={[sampleValvePacket, sampleBasilPacket]}
        filteredVaultPackets={evaluated}
        restockCandidatePackets={[]}
        vaultStatusCounts={{ all: 2, fresh: 2, low_stock: 0, expiring_soon: 0, expired: 0 }}
        vaultViabilityFilter="all"
        onChangeViabilityFilter={vi.fn()}
        vaultQuery=""
        onChangeVaultQuery={vi.fn()}
        customItems={[]}
        onAddCustomItem={vi.fn()}
        onAdjustPacketCount={vi.fn()}
        onDeletePacket={vi.fn()}
        onOpenAddPacket={vi.fn()}
        onOpenEditPacket={vi.fn()}
        viabilityToneClass={() => ''}
        showNotice={vi.fn()}
        beds={sampleBeds}
        allPlants={[tomato, basil]}
        onPlantInBed={onPlantInBed}
      />
    );

    // Unplanted cue highlights basil packet waiting for a bed
    expect(screen.getByTestId('vault_unplanted_cue')).toHaveTextContent('1 kasutusvalmis seemnepakk');
    expect(screen.getByTestId('vault_placement_status_pkt_valve')).toHaveTextContent('Kasvuhoone (2)');
    expect(screen.getByTestId('vault_placement_status_pkt_basil')).toHaveTextContent('Peenrasse määramata');

    // Clicking Plant in Bed on tomato opens inline bed chooser with Kasvuhoone first
    fireEvent.click(screen.getByTestId('vault_plant_bed_pkt_valve'));
    const chooser = screen.getByTestId('vault_bed_chooser_pkt_valve');
    const bedButtons = chooser.querySelectorAll('button[data-testid^="vault_choose_bed_"]');
    expect(bedButtons[0]).toHaveTextContent('Kasvuhoone');

    fireEvent.click(screen.getByTestId('vault_choose_bed_pkt_valve_bed_gh'));
    expect(onPlantInBed).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tomat' }),
      'bed_gh',
      { varietyName: 'Valve', seedPacketId: 'pkt_valve' }
    );
  });
});

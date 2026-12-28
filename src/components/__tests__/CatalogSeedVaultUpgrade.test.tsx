import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { PlantsCatalogScreen } from '../../screens/PlantsCatalogScreen';
import { PlantCard } from '../PlantCard';
import {
  buildPlantCatalogStatus,
  isPlantInShoppingList,
  summarizeSeedVaultForCatalog
} from '../../logic/plantCatalogStatus';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import type { Plant, SeedPacket } from '../../types';

const samplePlant: Plant = {
  id: 'porgand',
  name: 'Porgand',
  nameEn: 'Carrot',
  scientificName: 'Daucus carota',
  family: 'Apiaceae',
  icon: '🥕',
  varieties: ['Nantes 4'],
  optimalSowDateStart: '04-15',
  optimalPlantOutDate: '04-25',
  optimalHarvestDate: '07-20',
  spacingCm: 5,
  rowSpacingCm: 25,
  depthCm: 1,
  daysToMaturity: 75,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'medium',
  weeksBeforeFrostSowIndoors: 0,
  weeksAfterFrostPlantOut: -3,
  greenhouseShiftWeeks: -1,
  companionsGood: [],
  companionsBad: [],
  description: 'Classic Nordic root crop.',
  isNordicSuitable: true
};

const samplePackets: SeedPacket[] = [
  {
    id: 'pkt-exp-soon',
    plantId: 'porgand',
    cropName: 'Porgand',
    cropNameEn: 'Carrot',
    variety: 'Nantes 4',
    brand: 'Seemnemaailm',
    packetsRemaining: 1,
    seedsPerPacket: 200,
    purchaseYear: 2024,
    expiryYear: 2026,
    storageLocation: 'Seed box',
    notes: '',
    updatedAt: '2026-03-01T00:00:00.000Z'
  },
  {
    id: 'pkt-expired',
    plantId: 'till',
    cropName: 'Aedtill',
    cropNameEn: 'Dill',
    variety: 'Mammut',
    brand: 'Baltic Agro',
    packetsRemaining: 1,
    seedsPerPacket: 300,
    purchaseYear: 2022,
    expiryYear: 2025,
    storageLocation: 'Seed box',
    notes: '',
    updatedAt: '2026-03-01T00:00:00.000Z'
  }
];

describe('Plant Catalog Seed Vault tab, expiring-soon cues, and compact switcher', () => {
  beforeEach(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.dataset.palette = 'meadow';
    localStorage.clear();
    useSeedInventoryStore.getState().resetToDemoInventory();
  });

  it('computes expiring-soon counts, shopping list matching, and vault summary accurately', () => {
    const status = buildPlantCatalogStatus({
      plant: samplePlant,
      beds: [],
      seedPackets: samplePackets,
      customShoppingItems: [
        { id: 'c1', name: 'Porgand (Nantes 4)', category: 'seeds', quantity: 1, unit: 'pakk', checked: false }
      ],
      referenceYear: 2026
    });
    expect(status.usablePackets).toBe(1);
    expect(status.expiringSoonPackets).toBe(1);
    expect(status.inShoppingList).toBe(true);
    expect(isPlantInShoppingList({ name: 'Tomat', nameEn: 'Tomato' }, [])).toBe(false);

    const summary = summarizeSeedVaultForCatalog(samplePackets, 2026);
    expect(summary.totalPackets).toBe(2);
    expect(summary.expiringSoonCount).toBe(1);
    expect(summary.expiredCount).toBe(1);
    expect(summary.restockCount).toBe(2);
  });

  it('shows expiring-soon status and 1-tap shopping list button on PlantCard with zero axe violations', async () => {
    const onQuickAddToShoppingList = vi.fn();
    const { container } = render(
      <GardenProvider>
        <PlantCard
          plant={samplePlant}
          usablePackets={1}
          expiringSoonPackets={1}
          onClick={vi.fn()}
          onQuickAddToBed={vi.fn()}
          onQuickAddToVault={vi.fn()}
          onQuickAddToShoppingList={onQuickAddToShoppingList}
        />
      </GardenProvider>
    );

    expect(screen.getByTestId('plant_card_vault_status_porgand')).toHaveTextContent(/aegumas|expiring soon/i);
    const shopBtn = screen.getByTestId('plant_quick_add_shopping_porgand');
    fireEvent.click(shopBtn);
    expect(onQuickAddToShoppingList).toHaveBeenCalledWith(samplePlant);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('renders Seed Vault tab and compact secondary view switcher in PlantsCatalogScreen with zero axe violations', async () => {
    const { container } = render(
      <GardenProvider>
        <PlantsCatalogScreen
          onSelectPlant={vi.fn()}
          onOpenAddCustomPlant={vi.fn()}
          onPlantInBed={vi.fn()}
        />
      </GardenProvider>
    );

    // Secondary views start tucked behind the compact switcher
    const moreToggle = screen.getByTestId('plants_secondary_views_toggle');
    expect(moreToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('plants_tab_companion_matrix')).not.toBeInTheDocument();

    // Filter down to plants already owned in vault
    fireEvent.click(screen.getByTestId('plant_intent_in_vault'));
    expect(screen.getByTestId('plant_intent_in_vault')).toHaveAttribute('aria-pressed', 'true');

    // Switch directly to the Seed Vault tab
    fireEvent.click(screen.getByTestId('plants_tab_vault'));
    expect(screen.getByTestId('plants_catalog_vault_panel')).toBeInTheDocument();
    expect(screen.getByTestId('seed_vault_view')).toBeInTheDocument();
    expect(screen.getByTestId('catalog_vault_add_packet_btn')).toBeInTheDocument();

    const lightAxe = await axe(container);
    expect(lightAxe.violations).toEqual([]);

    // Expand compact switcher and confirm Matrix & Guilds are reachable
    fireEvent.click(moreToggle);
    expect(screen.getByTestId('plants_tab_companion_matrix')).toBeInTheDocument();
    expect(screen.getByTestId('plants_tab_nordic_guilds')).toBeInTheDocument();

    document.documentElement.classList.add('dark');
    const darkAxe = await axe(container);
    expect(darkAxe.violations).toEqual([]);
  });
});

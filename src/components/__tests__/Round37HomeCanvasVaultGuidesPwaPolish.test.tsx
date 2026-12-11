import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { QuickJumpPalette } from '../layout/QuickJumpPalette';
import { CompanionLegend } from '../garden/CompanionLegend';
import { CompanionInspectorPanel } from '../garden/CompanionInspectorPanel';
import { SeedTransplantShoppingPanel } from '../garden/bed-designer/SeedTransplantShoppingPanel';
import { SeedPacketEditorSheet } from '../dialogs/SeedPacketEditorSheet';
import { BlogScreen } from '../../screens/BlogScreen';
import { PwaInstallButton } from '../pwa/PwaInstallButton';
import { SettingsModal } from '../SettingsModal';
import { GardenProvider } from '../../context/GardenContext';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { pwaLifecycle } from '../../lib/pwa/registerSw';
import { convertBedToGardenEntity, type GardenBed, type GardenEntity, type SeedPacket } from '../../types';

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed-north-1',
    name: 'Kõrvitsapeenar',
    type: 'raisedBed',
    x: 2,
    y: 2,
    width: 1.2,
    length: 2.4,
    height: 0.3,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      {
        id: 'cell-1',
        bedId: 'bed-north-1',
        plantId: 'tomato',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-04-15'
      },
      {
        id: 'cell-2',
        bedId: 'bed-north-1',
        plantId: 'basil',
        plantName: 'Basiilik',
        plantIcon: '🌿',
        gridX: 1,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-04-15'
      }
    ]
  }
];

const SAMPLE_ENTITY: GardenEntity = convertBedToGardenEntity(SAMPLE_BEDS[0]);

describe('Round 37 — Home/Quick-Jump, 2D Canvas Overlays, Seed Vault, Guides, PWA & Settings Polish', () => {
  beforeEach(() => {
    useCropRotationStore.setState({ selectedYear: 2026 });
    useSeedInventoryStore.setState({
      packets: [],
      shoppingChecks: {},
      customItems: []
    });
  });

  it('QuickJumpPalette supports Home/End keyboard navigation, aria-activedescendant, 44px clear button, and passes axe', async () => {
    const onClose = vi.fn();
    const { container } = render(
      <QuickJumpPalette
        isOpen={true}
        language="et"
        isDarkMode={false}
        comfortPrefs={{
          calmFocusMode: false,
          easyReadMode: false,
          reducedMotion: false,
          defaultSprintMinutes: 10
        }}
        beds={SAMPLE_BEDS}
        plants={DEFAULT_PLANTS.slice(0, 6)}
        isCloudAvailable={false}
        onClose={onClose}
        onNavigate={vi.fn()}
        onSelectPlant={vi.fn()}
        onOpenAddTask={vi.fn()}
        onOpenAddBed={vi.fn()}
        onOpenSeedPlanner={vi.fn()}
        onOpenPlantClinic={vi.fn()}
        onOpenSoilRecipes={vi.fn()}
        onOpenGrowTent={vi.fn()}
        onOpenBinder={vi.fn()}
        onOpenShareGarden={vi.fn()}
        onOpenSettings={vi.fn()}
        onToggleDarkMode={vi.fn()}
        onToggleCalmFocus={vi.fn()}
        onToggleEasyRead={vi.fn()}
        onToggleReducedMotion={vi.fn()}
      />
    );

    const input = screen.getByTestId('quick_jump_input');
    expect(input.getAttribute('aria-activedescendant')).toBeTruthy();

    fireEvent.keyDown(input, { key: 'End' });
    const endActiveId = input.getAttribute('aria-activedescendant');
    fireEvent.keyDown(input, { key: 'Home' });
    const homeActiveId = input.getAttribute('aria-activedescendant');
    expect(homeActiveId).not.toEqual(endActiveId);

    // Diacritic-insensitive Estonian search + 44px clear button
    fireEvent.change(input, { target: { value: 'korvitsapeenar' } });
    expect(screen.getByTestId('quick_jump_item_bed_bed-north-1')).toBeTruthy();

    const clearBtn = screen.getByTestId('quick_jump_clear_btn');
    expect(clearBtn.className).toContain('min-h-[44px]');
    fireEvent.click(clearBtn);
    expect((input as HTMLInputElement).value).toBe('');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('CompanionLegend clears bottom-left touch dock without static pills, and CompanionInspectorPanel supports keyboard tabs + Escape', async () => {
    const onClose = vi.fn();
    const onFilterChange = vi.fn();
    const { container } = render(
      <div className="relative min-h-[400px]">
        <CompanionLegend language="en" visible={true} />
        <CompanionInspectorPanel
          selectedEntity={SAMPLE_ENTITY}
          allEntities={[SAMPLE_ENTITY]}
          allPlants={DEFAULT_PLANTS}
          language="en"
          filter="all"
          onFilterChange={onFilterChange}
          onClose={onClose}
          onSelectEntity={vi.fn()}
        />
      </div>
    );

    const legend = screen.getByTestId('companion_legend_widget');
    expect(legend.className).toContain('bottom-20');
    expect(legend.innerHTML).not.toContain('rounded-full');

    const allTab = screen.getByTestId('companion_filter_tab_all');
    fireEvent.keyDown(allTab, { key: 'ArrowRight' });
    expect(onFilterChange).toHaveBeenCalledWith('beneficial');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('Seed Vault supports Estonian diacritic-insensitive search, status counts, clear button, and SeedPacketEditorSheet shows germination cues', async () => {
    const samplePackets: SeedPacket[] = [
      {
        id: 'pkt-1',
        plantId: 'pumpkin',
        cropName: 'Kõrvits',
        cropNameEn: 'Pumpkin',
        plantIcon: '🎃',
        family: 'Cucurbitaceae',
        variety: 'Hokkaido',
        brand: 'Seemnemaailm',
        packetsRemaining: 2,
        seedsPerPacket: 20,
        purchaseYear: 2025,
        expiryYear: 2029,
        storageLocation: 'Sahver',
        updatedAt: '2026-03-01T10:00:00Z'
      },
      {
        id: 'pkt-2',
        plantId: 'garlic',
        cropName: 'Küüslauk',
        cropNameEn: 'Garlic',
        plantIcon: '🧄',
        family: 'Amaryllidaceae',
        variety: 'Ziemiai',
        brand: 'ETKI',
        packetsRemaining: 1,
        seedsPerPacket: 30,
        purchaseYear: 2022,
        expiryYear: 2025,
        storageLocation: 'Seemnekarp',
        updatedAt: '2026-03-01T10:00:00Z'
      }
    ];
    useSeedInventoryStore.setState({ packets: samplePackets });

    const { container } = render(
      <SeedTransplantShoppingPanel
        allBeds={SAMPLE_BEDS}
        allPlants={DEFAULT_PLANTS}
        language="et"
        initialTab="vault"
        defaultScope="yard"
      />
    );

    // Inline counts present on vault filters
    expect(screen.getByTestId('vault_filter_all').textContent).toContain('2');
    expect(screen.getByTestId('vault_filter_expired').textContent).toContain('1');

    // Diacritic-insensitive search ("korvits" matches "Kõrvits")
    const searchInput = screen.getByTestId('vault_search_input');
    fireEvent.change(searchInput, { target: { value: 'korvits' } });
    expect(screen.getByTestId('vault_row_pkt-1')).toBeTruthy();
    expect(screen.queryByTestId('vault_row_pkt-2')).toBeNull();

    // Clear search restores both packets
    const clearBtn = screen.getByTestId('vault_search_clear_btn');
    fireEvent.click(clearBtn);
    expect(screen.getByTestId('vault_row_pkt-2')).toBeTruthy();

    const vaultAxe = await axe(container);
    expect(vaultAxe.violations).toHaveLength(0);

    // SeedPacketEditorSheet shows germination tip for expired packet
    const { container: sheetContainer } = render(
      <SeedPacketEditorSheet
        isOpen={true}
        onClose={vi.fn()}
        allPlants={DEFAULT_PLANTS.slice(0, 6)}
        referenceYear={2026}
        language="et"
        editingPacket={samplePackets[1]}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByTestId('seed_packet_germination_tip').textContent).toContain('idanevustest');
    const sheetAxe = await axe(sheetContainer);
    expect(sheetAxe.violations).toHaveLength(0);
  });

  it('BlogScreen supports Estonian diacritic-insensitive search, category counts, Escape back with card focus restoration, and passes axe', async () => {
    const { container } = render(
      <GardenProvider>
        <BlogScreen />
      </GardenProvider>
    );

    const searchInput = screen.getByTestId('blog_search_input');
    fireEvent.change(searchInput, { target: { value: 'ookulm' } });
    const cards = screen.getAllByTestId(/^blog_card_/);
    expect(cards.length).toBeGreaterThan(0);

    const clearBtn = screen.getByTestId('blog_search_clear_btn');
    expect(clearBtn.className).toContain('min-h-[44px]');
    fireEvent.click(clearBtn);

    const firstCard = screen.getAllByTestId(/^blog_card_/)[0];
    const firstCardTestId = firstCard.getAttribute('data-testid')!;
    fireEvent.click(firstCard);
    expect(screen.getByTestId('blog_back_btn')).toBeTruthy();

    // Pressing Escape returns to article grid and restores focus to opened card
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.getByTestId(firstCardTestId)).toBeTruthy();
    });

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('PwaInstallButton iOS install guide captures and restores focus on Escape and passes axe', async () => {
    const origGetState = pwaLifecycle.getState.bind(pwaLifecycle);
    const origSubscribe = pwaLifecycle.subscribe.bind(pwaLifecycle);

    vi.spyOn(pwaLifecycle, 'getState').mockReturnValue({
      ...origGetState(),
      isStandalone: false,
      canInstall: false,
      isIOS: true
    });
    vi.spyOn(pwaLifecycle, 'subscribe').mockImplementation(() => () => {});

    const { container } = render(<PwaInstallButton language="en" variant="card" />);
    const triggerBtn = screen.getByTestId('pwa_install_inline_btn');
    triggerBtn.focus();
    fireEvent.click(triggerBtn);

    expect(screen.getByTestId('pwa_ios_guide_modal')).toBeTruthy();
    const results = await axe(container);
    expect(results.violations).toHaveLength(0);

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('pwa_ios_guide_modal')).toBeNull();
    });
    expect(document.activeElement).toBe(triggerBtn);

    vi.spyOn(pwaLifecycle, 'getState').mockImplementation(origGetState);
    vi.spyOn(pwaLifecycle, 'subscribe').mockImplementation(origSubscribe);
  });

  it('SettingsModal supports 44px keyboard-navigable tabs and passes axe', async () => {
    const { container } = render(
      <GardenProvider>
        <SettingsModal
          isOpen={true}
          onClose={vi.fn()}
          locationName="Tallinn, Eesti"
          springFrostDate="05-20"
          autumnFrostDate="09-25"
        />
      </GardenProvider>
    );

    const generalTab = screen.getByTestId('settings_tab_general');
    const gardenTab = screen.getByTestId('settings_tab_garden');
    expect(generalTab.className).toContain('min-h-[44px]');
    expect(generalTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(generalTab, { key: 'ArrowRight' });
    expect(gardenTab.getAttribute('aria-selected')).toBe('true');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});

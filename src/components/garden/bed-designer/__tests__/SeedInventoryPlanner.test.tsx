import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { SeedTransplantShoppingPanel } from '../SeedTransplantShoppingPanel';
import { PlantDetailDialog } from '../../../dialogs/PlantDetailDialog';
import { GardenProvider } from '../../../../context/GardenContext';
import {
  createInitialSeedInventorySnapshot,
  useSeedInventoryStore
} from '../../../../stores/seedInventoryStore';
import { useCropRotationStore } from '../../../../stores/cropRotationStore';
import { DEFAULT_PLANTS } from '../../../../data/defaultPlants';
import { GardenBed } from '../../../../types';

const TEST_BED: GardenBed = {
  id: 'bed-seed-test-1',
  name: 'Külvipeenar A',
  type: 'raisedBed',
  x: 0,
  y: 0,
  width: 1.2,
  length: 2.4,
  height: 0.4,
  rotation: 0,
  coverType: 'none',
  notes: '',
  calculatedSunHours: 8,
  plantings: [
    {
      id: 'p-1',
      bedId: 'bed-seed-test-1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      year: 2026,
      seasonWave: 'spring',
      dateAdded: '2026-04-01'
    },
    {
      id: 'p-2',
      bedId: 'bed-seed-test-1',
      plantId: 'porgand',
      plantName: 'Porgand',
      plantIcon: '🥕',
      gridX: 1,
      gridY: 0,
      year: 2026,
      seasonWave: 'spring',
      dateAdded: '2026-04-01'
    },
    {
      id: 'p-3',
      bedId: 'bed-seed-test-1',
      plantId: 'basiilik',
      plantName: 'Basiilik',
      plantIcon: '🌿',
      gridX: 2,
      gridY: 0,
      year: 2026,
      seasonWave: 'spring',
      dateAdded: '2026-04-01'
    }
  ]
};

describe('Seed Inventory & Shopping List Planner UI + Accessibility', () => {
  beforeEach(() => {
    useSeedInventoryStore.getState().hydrateSeedInventoryState(createInitialSeedInventorySnapshot());
    useCropRotationStore.getState().setSelectedYear(2026);
  });

  it('reconciles shopping items, allows checking off, adding custom supplies, moving purchased seeds to vault, and passes axe WCAG 2.1 AA', async () => {
    const { container } = render(
      <SeedTransplantShoppingPanel
        allBeds={[TEST_BED]}
        allPlants={DEFAULT_PLANTS}
        language="en"
        defaultScope="yard"
        showScopeToggle={false}
        headingLevel={2}
      />
    );

    expect(screen.getByTestId('seed_transplant_shopping_panel')).toBeInTheDocument();
    expect(screen.getByTestId('seed_shopping_list_view')).toBeInTheDocument();

    // Check off Basil (which is not in starter vault so plannedBuyUnits > 0)
    const basilCheckbox = screen.getByTestId('seed_check_basiilik');
    fireEvent.click(basilCheckbox);
    expect(basilCheckbox).toHaveAttribute('aria-checked', 'true');

    // Add a custom garden supply item
    fireEvent.change(screen.getByTestId('custom_shopping_name_input'), {
      target: { value: 'Organic Seed Compost 20L' }
    });
    fireEvent.click(screen.getByTestId('custom_shopping_add_btn'));
    expect(screen.getByText('Organic Seed Compost 20L')).toBeInTheDocument();

    // Move purchased seeds into Seed Vault
    const moveBtn = screen.getByTestId('seed_move_purchased_to_vault_btn');
    expect(moveBtn).not.toBeDisabled();
    fireEvent.click(moveBtn);

    expect(screen.getByTestId('seed_planner_status_notice')).toHaveTextContent(/Seed Vault/i);
    expect(
      useSeedInventoryStore.getState().packets.some((p) => p.plantId === 'basiilik')
    ).toBe(true);

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('manages My Seed Vault filters, search, packet count steppers, and SeedPacketEditorSheet with 0 axe violations', async () => {
    const { container } = render(
      <SeedTransplantShoppingPanel
        allBeds={[TEST_BED]}
        allPlants={DEFAULT_PLANTS}
        language="en"
        defaultScope="yard"
        showScopeToggle={false}
        initialTab="vault"
        headingLevel={2}
      />
    );

    expect(screen.getByTestId('seed_vault_view')).toBeInTheDocument();

    // Starter vault has 4 packets including 1 expired Dill ('pkt-till-mammut')
    fireEvent.click(screen.getByTestId('vault_filter_expired'));
    expect(screen.getByTestId('vault_row_pkt-till-mammut')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('vault_filter_all'));
    // Increment Tomato packet count
    const qtyEl = screen.getByTestId('vault_qty_pkt-tomat-malle');
    const beforeCount = Number(qtyEl.textContent);
    fireEvent.click(screen.getByTestId('vault_inc_pkt-tomat-malle'));
    expect(Number(screen.getByTestId('vault_qty_pkt-tomat-malle').textContent)).toBe(
      beforeCount + 1
    );

    // Open Add Seed Packet Sheet and save a new packet
    fireEvent.click(screen.getByTestId('seed_add_packet_btn'));
    expect(screen.getByTestId('seed_packet_editor_form')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('seed_packet_crop_input'), {
      target: { value: 'Kurk' }
    });
    fireEvent.change(screen.getByTestId('seed_packet_variety_input'), {
      target: { value: 'Adam F1' }
    });
    fireEvent.click(screen.getByTestId('seed_packet_save_btn'));

    expect(screen.queryByTestId('seed_packet_editor_form')).not.toBeInTheDocument();
    expect(screen.getAllByText(/Adam F1/i).length).toBeGreaterThan(0);

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('shows live Seed Vault stock in PlantDetailDialog and saves a prefilled packet via SeedPacketEditorSheet with 0 axe violations', async () => {
    const basil = DEFAULT_PLANTS.find((p) => p.id === 'basiilik')!;
    const { container } = render(
      <GardenProvider>
        <PlantDetailDialog plant={basil} onDismiss={() => {}} />
      </GardenProvider>
    );

    expect(screen.getByTestId('plant_detail_vault_status')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('plant_detail_add_seed_vault_btn'));
    expect(screen.getByTestId('seed_packet_editor_form')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('seed_packet_variety_input'), {
      target: { value: 'Genovese' }
    });
    fireEvent.click(screen.getByTestId('seed_packet_save_btn'));

    expect(screen.queryByTestId('seed_packet_editor_form')).not.toBeInTheDocument();
    expect(screen.getByTestId('plant_detail_feedback_toast')).toBeInTheDocument();
    expect(screen.getByTestId('plant_detail_vault_status')).toHaveTextContent(/1/);

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});

import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EstonianVatReceiptModal } from '../monetization/EstonianVatReceiptModal';
import { SeedTransplantShoppingPanel } from '../garden/bed-designer/SeedTransplantShoppingPanel';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { DEFAULT_BILLING_SELLER_PROFILE } from '../../services/billingClient';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import type { GardenBed } from '../../types';

const tomato = DEFAULT_PLANTS.find((p) => p.id === 'tomat') || DEFAULT_PLANTS[0];
const carrot = DEFAULT_PLANTS.find((p) => p.id === 'porgand') || DEFAULT_PLANTS[1];
const garlic = DEFAULT_PLANTS.find((p) => p.id === 'kuuslauk') || DEFAULT_PLANTS[2];

const sampleBed: GardenBed = {
  id: 'bed-r12-1',
  name: 'Kevadpeenar',
  type: 'raisedBed',
  width: 1.2,
  length: 2.4,
  height: 0.35,
  x: 1,
  y: 1,
  rotation: 0,
  coverType: 'none',
  notes: '',
  calculatedSunHours: 8,
  plantings: [
    {
      id: 'p-1',
      bedId: 'bed-r12-1',
      plantId: tomato.id,
      plantName: tomato.name,
      plantIcon: tomato.icon,
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-03-01',
      seasonWave: 'spring',
      count: 2
    },
    {
      id: 'p-2',
      bedId: 'bed-r12-1',
      plantId: carrot.id,
      plantName: carrot.name,
      plantIcon: carrot.icon,
      gridX: 1,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-03-01',
      seasonWave: 'spring',
      count: 16
    },
    {
      id: 'p-3',
      bedId: 'bed-r12-1',
      plantId: garlic.id,
      plantName: garlic.name,
      plantIcon: garlic.icon,
      gridX: 2,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-03-01',
      seasonWave: 'spring',
      count: 6
    }
  ]
};

describe('Round 12: Estonian 24% VAT Receipt Modal & Estonian Store Shopping Baskets UI', () => {
  beforeEach(() => {
    useSeedInventoryStore.setState({
      packets: [],
      shoppingChecks: {},
      customItems: [],
      preferredEstonianStore: 'auto'
    });
  });

  it('renders Estonian 24% VAT Receipt modal with net, VAT, gross totals and triggers print', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const onClose = vi.fn();

    render(
      <EstonianVatReceiptModal
        onClose={onClose}
        language="et"
        receipt={{
          merchantReference: 'KULV-2026-R12',
          planId: 'pro_annual',
          currency: 'EUR',
          vatRatePercent: 24,
          originalCents: 2900,
          discountCents: 580,
          netCents: 1871,
          vatCents: 449,
          grossCents: 2320,
          provider: 'montonio',
          paymentMethod: 'swedbank',
          referralCode: 'MAAKODU20',
          issuedAt: '2026-04-12T10:00:00.000Z',
          expiresAt: '2027-04-12T10:00:00.000Z',
          seller: DEFAULT_BILLING_SELLER_PROFILE
        }}
      />
    );

    expect(screen.getByTestId('estonian_vat_receipt_modal')).toBeInTheDocument();
    expect(screen.getByText(/KULV-2026-R12/)).toBeInTheDocument();
    expect(screen.getByText(/18,71 €/)).toBeInTheDocument();
    expect(screen.getByText(/4,49 €/)).toBeInTheDocument();
    expect(screen.getByText(/23,20 €/)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('vat_receipt_print_btn'));
    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });

  it('switches shopping list to By Estonian Store mode, adds recommended starter supplies, and supports store override', async () => {
    render(
      <SeedTransplantShoppingPanel
        activeBed={sampleBed}
        allBeds={[sampleBed]}
        allPlants={DEFAULT_PLANTS}
        language="et"
        defaultScope="yard"
      />
    );

    // Switch to Estonian Store Baskets mode
    fireEvent.click(screen.getByTestId('seed_ledger_mode_stores'));
    expect(await screen.findByTestId('estonian_store_baskets_view')).toBeInTheDocument();
    expect(screen.getByTestId('estonian_store_grand_total')).toBeInTheDocument();

    // Add recommended starter supplies in one click
    const addSuppliesBtn = screen.getByTestId('add_recommended_starter_supplies_btn');
    fireEvent.click(addSuppliesBtn);

    // Banner disappears once recommended supplies are added (idempotent)
    expect(screen.queryByTestId('estonian_starter_supplies_banner')).not.toBeInTheDocument();
    expect(screen.getByTestId('estonian_store_basket_bauhof')).toBeInTheDocument();

    // Consolidate all items into a single preferred store (Gardest)
    fireEvent.change(screen.getByTestId('estonian_store_preference_select'), {
      target: { value: 'gardest' }
    });
    expect(screen.getByTestId('estonian_store_basket_gardest')).toBeInTheDocument();
    expect(screen.queryByTestId('estonian_store_basket_bauhof')).not.toBeInTheDocument();
  });
});

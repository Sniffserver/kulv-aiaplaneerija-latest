import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuickHarvestSheet } from '../QuickHarvestSheet';
import { DEFAULT_PLANTS } from '../../../data/defaultPlants';
import { GardenBed } from '../../../types';

const BEDS: GardenBed[] = [
  {
    id: 'bed-gh',
    name: 'Kasvuhoone',
    type: 'greenhouse',
    x: 0,
    y: 0,
    width: 2,
    length: 3,
    height: 0.35,
    rotation: 0,
    coverType: 'greenhouse',
    notes: '',
    calculatedSunHours: 9,
    plantings: [
      {
        id: 'p1',
        bedId: 'bed-gh',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-15'
      }
    ]
  },
  {
    id: 'bed-root',
    name: 'Juurviljapeenar',
    type: 'raisedBed',
    x: 4,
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
        id: 'p2',
        bedId: 'bed-root',
        plantId: 'porgand',
        plantName: 'Porgand',
        plantIcon: '🥕',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-04-20'
      }
    ]
  }
];

describe('QuickHarvestSheet', () => {
  it('prioritizes planted crops per bed, increments via steppers, and submits structured harvest', async () => {
    const user = userEvent.setup();
    const onSaveHarvest = vi.fn();
    const onClose = vi.fn();

    render(
      <QuickHarvestSheet
        isOpen={true}
        onClose={onClose}
        beds={BEDS}
        plants={DEFAULT_PLANTS}
        initialBedId="bed-gh"
        language="en"
        onSaveHarvest={onSaveHarvest}
      />
    );

    // Planted crop in greenhouse (tomato) is auto-selected
    expect(screen.getByTestId('quick_harvest_crop_tomat')).toHaveAttribute('aria-pressed', 'true');

    // Switch to Juurviljapeenar -> carrot becomes prioritized crop chip
    await user.click(screen.getByTestId('quick_harvest_bed_bed-root'));
    expect(screen.getByTestId('quick_harvest_crop_porgand')).toHaveAttribute('aria-pressed', 'true');

    // Tap +1 stepper (0.5 default + 1.0 = 1.5)
    await user.click(screen.getByTestId('quick_harvest_step_1'));
    expect(screen.getByTestId('quick_harvest_quantity_input')).toHaveValue(1.5);

    // Select 'good' quality and submit via "Save & +1"
    await user.click(screen.getByTestId('quick_harvest_quality_good'));
    await user.click(screen.getByTestId('quick_harvest_save_another_btn'));

    expect(onSaveHarvest).toHaveBeenCalledTimes(1);
    expect(onSaveHarvest).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'harvest',
        bedId: 'bed-root',
        bedName: 'Juurviljapeenar',
        plantId: 'porgand',
        yieldAmount: 1.5,
        yieldUnit: 'kg',
        harvestWeightKg: 1.5,
        harvestQuality: 'good'
      })
    );
    expect(screen.getByTestId('quick_harvest_saved_banner')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Switch unit to pieces (tk) with optional weight and save & close
    await user.click(screen.getByTestId('quick_harvest_unit_tk'));
    const weightInput = screen.getByTestId('quick_harvest_weight_kg_input');
    await user.type(weightInput, '0.8');
    await user.click(screen.getByTestId('quick_harvest_submit_btn'));

    expect(onSaveHarvest).toHaveBeenCalledTimes(2);
    expect(onSaveHarvest).toHaveBeenLastCalledWith(
      expect.objectContaining({
        yieldUnit: 'tk',
        harvestWeightKg: 0.8
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('has no accessibility violations', async () => {
    const { axe } = await import('vitest-axe');
    const { container } = render(
      <QuickHarvestSheet
        isOpen={true}
        onClose={vi.fn()}
        beds={BEDS}
        plants={DEFAULT_PLANTS}
        language="et"
        onSaveHarvest={vi.fn()}
      />
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

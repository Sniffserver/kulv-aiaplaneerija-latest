import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BedYieldProgressDashboard } from '../BedYieldProgressDashboard';
import { DEFAULT_PLANTS } from '../../../data/defaultPlants';
import { GardenBed, JournalEntry } from '../../../types';

const CURRENT_YEAR = new Date().getFullYear();

const BEDS: GardenBed[] = [
  {
    id: 'bed-1',
    name: 'Kasvuhoone lõuna',
    type: 'greenhouse',
    x: 0,
    y: 0,
    width: 1.0,
    length: 3.0,
    height: 0.35,
    rotation: 0,
    coverType: 'greenhouse',
    notes: '',
    calculatedSunHours: 9,
    plantings: [
      {
        id: 'p1',
        bedId: 'bed-1',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: CURRENT_YEAR,
        dateAdded: `${CURRENT_YEAR}-05-15`
      }
    ]
  },
  {
    id: 'bed-2',
    name: 'Avamaa peenar',
    type: 'raisedBed',
    x: 4,
    y: 0,
    width: 1.2,
    length: 2.0,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    plantings: []
  }
];

const JOURNAL: JournalEntry[] = [
  {
    id: 'h1',
    title: 'Saagikoristus: Tomat',
    content: 'Magusad tomatid',
    category: 'harvest',
    date: `${CURRENT_YEAR}-08-05`,
    plantId: 'tomat',
    plantName: 'Tomat',
    yieldAmount: 2.4,
    yieldUnit: 'kg',
    bedId: 'bed-1',
    bedName: 'Kasvuhoone lõuna',
    harvestWeightKg: 2.4,
    harvestQuality: 'excellent'
  }
];

describe('BedYieldProgressDashboard', () => {
  it('displays KPI totals, visual charts, ranked bed rows, and launches Quick Harvest per bed', async () => {
    const user = userEvent.setup();
    const onOpenQuickHarvest = vi.fn();

    render(
      <BedYieldProgressDashboard
        beds={BEDS}
        journal={JOURNAL}
        plants={DEFAULT_PLANTS}
        language="en"
        onOpenQuickHarvest={onOpenQuickHarvest}
      />
    );

    expect(screen.getByTestId('bed_yield_progress_dashboard')).toBeInTheDocument();
    expect(screen.getByTestId('yield_kpi_total_kg')).toHaveTextContent('2.40 kg');
    expect(screen.getByTestId('yield_bar_chart_container')).toBeInTheDocument();
    expect(screen.getByTestId('yield_curve_chart_container')).toBeInTheDocument();
    expect(screen.getByTestId('yield_bed_row_bed-1')).toBeInTheDocument();
    expect(screen.getByTestId('yield_bed_row_bed-2')).toBeInTheDocument();

    // Filter beds by name
    await user.type(screen.getByTestId('yield_bed_search'), 'Kasvuhoone');
    expect(screen.getByTestId('yield_bed_row_bed-1')).toBeInTheDocument();
    expect(screen.queryByTestId('yield_bed_row_bed-2')).toBeNull();

    // Trigger per-bed Quick Harvest
    await user.click(screen.getByTestId('yield_log_bed_bed-1'));
    expect(onOpenQuickHarvest).toHaveBeenCalledWith('bed-1');
  });

  it('has no accessibility violations', async () => {
    const { axe } = await import('vitest-axe');
    const { container } = render(
      <BedYieldProgressDashboard
        beds={BEDS}
        journal={JOURNAL}
        plants={DEFAULT_PLANTS}
        language="et"
        onOpenQuickHarvest={vi.fn()}
      />
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

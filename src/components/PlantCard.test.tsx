import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlantCard } from './PlantCard';
import type { Plant } from '../types';

const mockGardenState: {
  language: 'et' | 'en';
  beds: Array<{
    id: string;
    name: string;
    plantings: Array<{ id: string; plantId: string; plantName: string; dateAdded: string }>;
  }>;
  settings: { springFrostDate: string };
} = {
  language: 'et',
  beds: [],
  settings: { springFrostDate: '05-20' }
};

vi.mock('../context/GardenContext', () => ({
  useGarden: () => mockGardenState
}));

const mockPlant: Plant = {
  id: 'carrot',
  name: 'Porgand',
  nameEn: 'Carrot',
  scientificName: 'Daucus carota',
  family: 'Sarikalised',
  icon: '🥕',
  varieties: ['Nantes', 'Berlicum'],
  optimalSowDateStart: '04-15',
  optimalPlantOutDate: '05-01',
  optimalHarvestDate: '08-15',
  spacingCm: 5,
  rowSpacingCm: 20,
  depthCm: 2,
  daysToMaturity: 75,
  daysToHarvest: 75,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'medium',
  weeksBeforeFrostSowIndoors: null,
  weeksAfterFrostPlantOut: null,
  greenhouseShiftWeeks: null,
  companionsGood: ['Sibul'],
  companionsBad: ['Till'],
  description: 'Maitsev juurvili',
  isNordicSuitable: true
};

describe('PlantCard Component', () => {
  it('renders as an accessible button with keyboard and click support', async () => {
    mockGardenState.beds = [];
    const onClick = vi.fn();
    const user = userEvent.setup();

    render(<PlantCard plant={mockPlant} onClick={onClick} />);

    const cardButton = screen.getByRole('button', { name: /porgand/i });
    expect(cardButton).toBeInTheDocument();
    expect(cardButton.tagName).toBe('BUTTON');
    expect(cardButton).toHaveAttribute('data-testid', 'plant_card_carrot');
    expect(screen.getByText('Porgand')).toBeInTheDocument();
    expect(screen.getByText(/Sarikalised/)).toBeInTheDocument();
    expect(screen.getByText(/75p/)).toBeInTheDocument();

    await user.click(cardButton);
    expect(onClick).toHaveBeenCalledTimes(1);

    cardButton.focus();
    expect(cardButton).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('has no accessibility violations', async () => {
    mockGardenState.beds = [];
    const { axe } = await import('vitest-axe');
    const { container } = render(
      <PlantCard plant={mockPlant} onClick={() => {}} />
    );

    expect(await axe(container)).toHaveNoViolations();
  });

  it('omits synthetic lifecycle progress bar on unplanted catalog cards', () => {
    mockGardenState.beds = [];
    render(<PlantCard plant={mockPlant} onClick={() => {}} />);

    expect(screen.queryByTestId('plant_growth_badge_carrot')).toBeNull();
    expect(screen.queryByTestId('plant_growth_progress_carrot')).toBeNull();
    expect(screen.getByTestId('plant_card_context_carrot')).toBeInTheDocument();
  });

  it('renders calm life cycle status label and visual progress bar for actively planted crops', () => {
    mockGardenState.beds = [
      {
        id: 'bed-1',
        name: 'Peenar 1',
        plantings: [
          {
            id: 'p1',
            plantId: 'carrot',
            plantName: 'Porgand',
            dateAdded: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString()
          }
        ]
      }
    ];
    const { container } = render(<PlantCard plant={mockPlant} onClick={() => {}} />);

    const badge = screen.getByTestId('plant_growth_badge_carrot');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveClass('tabular-nums');
    expect(badge.textContent).toMatch(/%\)$/);
    expect(container.querySelector('.animate-pulse')).toBeNull();

    const progress = screen.getByTestId('plant_growth_progress_carrot');
    expect(progress).toBeInTheDocument();
    expect(screen.getByText('Elutsükkel')).toBeInTheDocument();
  });
});


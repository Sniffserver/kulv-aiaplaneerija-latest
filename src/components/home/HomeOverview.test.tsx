import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HomeOverview } from './HomeOverview';

describe('HomeOverview', () => {
  it('shows garden statistics and opens garden', async () => {
    const onOpenGarden = vi.fn();
    const user = userEvent.setup();

    render(
      <HomeOverview
        bedCount={3}
        plantCount={12}
        taskCount={2}
        temperature={12}
        weatherSummary="Vihmane"
        onOpenGarden={onOpenGarden}
        onOpenTasks={() => {}}
      />
    );

    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('12°C · Vihmane')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /ava aiaplaan/i }));

    expect(onOpenGarden).toHaveBeenCalledTimes(1);
  });

  it('has no accessibility violations', async () => {
    const { axe } = await import('vitest-axe');
    const { container } = render(
      <HomeOverview
        bedCount={1}
        plantCount={2}
        taskCount={0}
        onOpenGarden={() => {}}
        onOpenTasks={() => {}}
      />
    );

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders live normalized SVG mini-map when beds are provided', () => {
    render(
      <HomeOverview
        bedCount={2}
        plantCount={1}
        taskCount={0}
        beds={[
          {
            id: 'b1',
            name: 'Peenar 1',
            type: 'raisedBed',
            x: 1,
            y: 1,
            width: 2,
            length: 2,
            height: 0.4,
            rotation: 0,
            coverType: 'none',
            notes: '',
            calculatedSunHours: 7,
            geometry: {
              type: 'rectangle',
              width: 2,
              length: 2,
              holes: [
                [
                  { x: 0.7, y: 0.7 },
                  { x: 1.3, y: 0.7 },
                  { x: 1.3, y: 1.3 },
                  { x: 0.7, y: 1.3 }
                ]
              ]
            },
            plantings: [
              {
                id: 'p1',
                bedId: 'b1',
                plantId: 'porgand',
                plantName: 'Porgand',
                plantIcon: '🥕',
                gridX: 0,
                gridY: 0,
                year: 2026,
                dateAdded: '2026-04-20'
              }
            ]
          },
          {
            id: 'b2',
            name: 'Kasvuhoone',
            type: 'greenhouse',
            x: 5,
            y: 1,
            width: 3,
            length: 4,
            height: 2.2,
            rotation: 0,
            coverType: 'greenhouse',
            notes: '',
            calculatedSunHours: 9,
            plantings: []
          }
        ]}
        onOpenGarden={() => {}}
        onOpenTasks={() => {}}
      />
    );

    const miniMap = screen.getByTestId('home_live_yard_minimap');
    expect(miniMap).toBeInTheDocument();
    expect(miniMap.querySelectorAll('path')).toHaveLength(2);
  });
});


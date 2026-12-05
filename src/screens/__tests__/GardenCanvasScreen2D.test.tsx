import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GardenCanvasScreen } from '../GardenCanvasScreen';

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => ({
    beds: [
      {
        id: 'bed-1',
        name: 'Kõrgpeenar 1',
        type: 'raisedBed',
        x: 2,
        y: 2,
        width: 1.5,
        length: 3,
        height: 0.4,
        rotation: 0,
        coverType: 'none',
        notes: '',
        calculatedSunHours: 8,
        plantings: []
      }
    ],
    plants: [],
    deleteBed: vi.fn(),
    plantInBed: vi.fn(),
    removePlantFromBed: vi.fn(),
    addYardEntity: vi.fn(),
    yardPlan: {
      id: 'plan-1',
      name: 'Minu krundiplaan',
      widthM: 20,
      lengthM: 30,
      entities: []
    },
    language: 'et',
    settings: {
      enableSunSimulation: true
    },
    updateYardEntity: vi.fn(),
    t: (key: string) => key
  })
}));

describe('GardenCanvasScreen 2D Only', () => {
  it('renders the 2D layout button and excludes any 3D view toggle', () => {
    render(<GardenCanvasScreen onOpenAddBed={vi.fn()} />);

    // 2D layout button should be present and active
    const yardBtn = screen.getByTestId('planner_mode_yard_btn');
    expect(yardBtn).toBeInTheDocument();
    expect(yardBtn).toHaveAttribute('aria-selected', 'true');

    // 3D toggle button must not exist anywhere in the DOM
    expect(screen.queryByTestId('planner_mode_3d_btn')).toBeNull();
    expect(screen.queryByText(/3D/i)).toBeNull();

    // Standard mode hides Ehitised & Taristu & Vesi tabs while exposing Kasvuhoone in unified dock
    expect(screen.queryByTestId('dock_tab_structures')).toBeNull();
    expect(screen.queryByTestId('dock_tab_infrastructure')).toBeNull();
    expect(screen.getByTestId('preset_card_preset_greenhouse')).toBeInTheDocument();
  });

  it('switches between 2D Layout, Crop Rotation timeline, and opens the Bed Detail drawer', async () => {
    const user = userEvent.setup();
    render(<GardenCanvasScreen onOpenAddBed={vi.fn()} />);

    const timelineBtn = screen.getByTestId('planner_mode_timeline_btn');
    await user.click(timelineBtn);
    expect(timelineBtn).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('garden_workspace_title')).toHaveTextContent(/Viljavaheldus/i);

    const yardBtn = screen.getByTestId('planner_mode_yard_btn');
    await user.click(yardBtn);
    expect(yardBtn).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('garden_workspace_title')).toHaveTextContent(/2D Aiakrundiplaan/i);

    const bedBtn = screen.getByTestId('planner_mode_bed_btn');
    await user.click(bedBtn);
    expect(bedBtn).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByTestId('bed_detail_drawer', {}, { timeout: 5000 })).toBeInTheDocument();

    await user.click(screen.getByTestId('close_bed_drawer_btn'));
    expect(screen.queryByTestId('bed_detail_drawer')).toBeNull();
  });

  it('switches to Beds & Tracker mode, toggles table/cards, opens designer, and locates bed on 2D map', async () => {
    const user = userEvent.setup();
    render(<GardenCanvasScreen onOpenAddBed={vi.fn()} />);

    const trackerBtn = screen.getByTestId('planner_mode_tracker_btn');
    await user.click(trackerBtn);
    expect(trackerBtn).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('garden_workspace_title')).toHaveTextContent(/Peenrad ja hooaja ülevaade/i);
    expect(screen.getByTestId('garden_bed_tracker_panel')).toBeInTheDocument();
    expect(screen.getByTestId('tracker_kpi_beds')).toHaveTextContent('0 / 1');
    expect(screen.getByTestId('tracker_bed_card_bed-1')).toBeInTheDocument();

    // Switch to table layout and back to cards
    await user.click(screen.getByTestId('tracker_layout_table_btn'));
    expect(screen.getByTestId('tracker_table_view')).toBeInTheDocument();
    await user.click(screen.getByTestId('tracker_layout_cards_btn'));
    expect(screen.getByTestId('tracker_bed_card_bed-1')).toBeInTheDocument();

    // Open Bed Designer directly from tracker card
    await user.click(screen.getByTestId('tracker_open_designer_bed-1'));
    expect(await screen.findByTestId('bed_detail_drawer', {}, { timeout: 5000 })).toBeInTheDocument();
    await user.click(screen.getByTestId('close_bed_drawer_btn'));

    // Locate bed on 2D yard map returns to Yard mode
    await user.click(screen.getByTestId('tracker_locate_map_bed-1'));
    expect(screen.getByTestId('planner_mode_yard_btn')).toHaveAttribute('aria-selected', 'true');
  });
});


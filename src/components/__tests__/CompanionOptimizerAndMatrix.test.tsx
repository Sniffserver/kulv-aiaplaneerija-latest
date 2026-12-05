import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { BedAutoArrangePanel } from '../garden/bed-designer/BedAutoArrangePanel';
import { CompanionMatrixExplorer } from '../plants/CompanionMatrixExplorer';
import { NordicGuildsExplorer } from '../plants/NordicGuildsExplorer';
import { CompanionInspectorPanel } from '../garden/CompanionInspectorPanel';
import { GardenProvider } from '../../context/GardenContext';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { GardenBed, GardenEntity } from '../../types';

const conflictingBed: GardenBed = {
  id: 'bed_conflict_1',
  name: 'Kasvuhoone peenar',
  type: 'raisedBed',
  x: 1,
  y: 1,
  width: 1.5,
  length: 2.5,
  height: 0.35,
  rotation: 0,
  coverType: 'none',
  notes: '',
  calculatedSunHours: 8,
  layoutMode: 'grid',
  plantings: [
    {
      id: 'p_tomat',
      bedId: 'bed_conflict_1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 1,
      year: 2026,
      dateAdded: '2026-05-01'
    },
    {
      id: 'p_kartul',
      bedId: 'bed_conflict_1',
      plantId: 'kartul',
      plantName: 'Harilik kartul',
      plantIcon: '🥔',
      gridX: 1,
      gridY: 1,
      year: 2026,
      dateAdded: '2026-05-01'
    },
    {
      id: 'p_basiilik',
      bedId: 'bed_conflict_1',
      plantId: 'basiilik',
      plantName: 'Vürtsbasiilik',
      plantIcon: '🌿',
      gridX: 4,
      gridY: 2,
      year: 2026,
      dateAdded: '2026-05-01'
    }
  ]
};

describe('Companion Optimizer, Matrix & Guilds UI + Accessibility', () => {
  beforeEach(() => {
    useSeedInventoryStore.getState().resetToDemoInventory();
    useCropRotationStore.setState({
      selectedYear: 2026,
      historyRecords: [
        {
          bedId: 'bed_conflict_1',
          year: 2025,
          plantings: [
            {
              plantId: 'kartul',
              plantName: 'Kartul',
              family: 'Solanaceae',
              guild: 'heavy_feeder'
            }
          ]
        }
      ]
    });
  });

  it('BedAutoArrangePanel renders Before/After preview, resolves conflicts, supports Apply + Undo, and passes axe', async () => {
    const onApply = vi.fn();
    const { container } = render(
      <BedAutoArrangePanel
        bed={conflictingBed}
        allPlants={DEFAULT_PLANTS}
        mode="grid"
        northAngleDeg={0}
        language="en"
        onApplyArrangement={onApply}
      />
    );

    expect(screen.getByTestId('optimizer_preview_card')).toBeInTheDocument();
    expect(screen.getByTestId('optimizer_harmony_delta')).toBeInTheDocument();
    expect(screen.getByTestId('optimizer_rotation_warnings')).toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();

    // Apply layout
    fireEvent.click(screen.getByTestId('auto_arrange_apply_btn'));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('auto_arrange_explanation')).toBeInTheDocument();
    expect(screen.getByTestId('auto_arrange_undo_btn')).toBeInTheDocument();

    // Undo restores exact prior plantings
    fireEvent.click(screen.getByTestId('auto_arrange_undo_btn'));
    expect(onApply).toHaveBeenCalledTimes(2);
    expect(onApply.mock.calls[1][0]).toHaveLength(3);

    // Switch to Guilds & Crop Mix and select Nordic Greenhouse Classic
    fireEvent.click(screen.getByTestId('optimizer_mode_mix'));
    fireEvent.click(screen.getByTestId('optimizer_guild_nordic-greenhouse-classic'));
    const addSeedsBtn = screen.getByTestId('optimizer_add_missing_seeds_btn');
    fireEvent.click(addSeedsBtn);
    expect(useSeedInventoryStore.getState().customItems.length).toBeGreaterThan(0);

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('CompanionMatrixExplorer compares beneficial & incompatible pairs, filters neighbors, and passes axe', async () => {
    const { container } = render(
      <CompanionMatrixExplorer plants={DEFAULT_PLANTS} language="en" />
    );

    expect(screen.getByTestId('companion_matrix_explorer')).toBeInTheDocument();
    expect(screen.getByTestId('companion_compare_verdict')).toHaveTextContent(/Beneficial Companion/i);

    // Switch Crop B to Potato -> Incompatible
    fireEvent.change(screen.getByTestId('companion_compare_select_b'), { target: { value: 'kartul' } });
    expect(screen.getByTestId('companion_compare_verdict')).toHaveTextContent(/Incompatible/i);

    // Filter Focal Crop directory to Avoid only
    fireEvent.click(screen.getByTestId('companion_verdict_tab_incompatible'));
    expect(screen.getByTestId('companion_matrix_row_kartul')).toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('NordicGuildsExplorer previews and applies a guild to a bed with Undo and passes axe', async () => {
    const { container } = render(
      <GardenProvider>
        <NordicGuildsExplorer plants={DEFAULT_PLANTS} language="en" />
      </GardenProvider>
    );

    expect(screen.getByTestId('nordic_guilds_explorer')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('guild_preview_apply_btn_root-allium-shield'));
    expect(screen.getByTestId('guild_apply_dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('guild_confirm_apply_btn'));
    expect(screen.queryByTestId('guild_apply_dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('guild_status_banner')).toBeInTheDocument();
    expect(screen.getByTestId('guild_undo_apply_btn')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('guild_undo_apply_btn'));
    expect(screen.getByTestId('guild_status_banner')).toHaveTextContent(/Restored/i);

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('CompanionInspectorPanel renders 1-tap Optimize Bed CTA and passes axe', async () => {
    const onOptimizeBed = vi.fn();
    const entity: GardenEntity = {
      id: conflictingBed.id,
      category: 'bed',
      subType: 'raisedBed',
      name: conflictingBed.name,
      x: 1,
      y: 1,
      width: conflictingBed.width,
      length: conflictingBed.length,
      heightM: 0.35,
      rotation: 0,
      shapeType: 'rectangle',
      shadowCasting: false,
      zIndex: 10,
      layerId: 'beds',
      createdAt: '2026-03-01T00:00:00Z',
      updatedAt: '2026-03-01T00:00:00Z',
      bedData: {
        type: 'raisedBed',
        coverType: 'none',
        plantings: conflictingBed.plantings,
        calculatedSunHours: 8
      }
    };

    const { container } = render(
      <CompanionInspectorPanel
        selectedEntity={entity}
        allEntities={[entity]}
        allPlants={DEFAULT_PLANTS}
        language="en"
        filter="all"
        onFilterChange={vi.fn()}
        onClose={vi.fn()}
        onSelectEntity={vi.fn()}
        onOptimizeBed={onOptimizeBed}
      />
    );

    const optBtn = screen.getByTestId('companion_inspector_optimize_btn');
    expect(optBtn).toBeInTheDocument();
    fireEvent.click(optBtn);
    expect(onOptimizeBed).toHaveBeenCalledWith(conflictingBed.id);

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});

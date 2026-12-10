import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { QuickHarvestSheet } from '../dialogs/QuickHarvestSheet';
import { YardCanvasOverlayChrome } from '../garden/YardCanvasHud';
import { TaskCard } from '../TaskCard';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import type { GardenBed, GardenEntity, Task } from '../../types';

const SAMPLE_PLANTS = DEFAULT_PLANTS.slice(0, 6);

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed-1',
    name: 'Kõrgepeenar 1',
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
        bedId: 'bed-1',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-04-01'
      }
    ]
  },
  {
    id: 'bed-2',
    name: 'Juurviljapeenar',
    type: 'raisedBed',
    x: 4,
    y: 0,
    width: 1.2,
    length: 3.0,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'p-2',
        bedId: 'bed-2',
        plantId: 'porgand',
        plantName: 'Porgand',
        plantIcon: '🥕',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-01'
      }
    ]
  }
];

const SAMPLE_ENTITY: GardenEntity = {
  id: 'bed-1',
  name: 'Kõrgepeenar 1',
  category: 'bed',
  subType: 'raisedBed',
  icon: '🌱',
  x: 2,
  y: 3,
  rotation: 0,
  shapeType: 'rectangle',
  width: 1.2,
  length: 2.4,
  heightM: 0.4,
  shadowCasting: true,
  materialType: 'wood',
  color: '#8A5D3B',
  zIndex: 20,
  layerId: 'beds',
  locked: false,
  visible: true,
  createdAt: '2026-04-01T00:00:00Z',
  updatedAt: '2026-04-01T00:00:00Z'
};

const SAMPLE_TASK: Task = {
  id: 'task-1',
  title: 'Kasta kasvuhoone tomateid',
  dueDate: '2026-07-12',
  category: 'water',
  completed: false,
  bedName: 'Kõrgepeenar 1',
  createdAt: '2026-07-01T08:00:00Z'
};

describe('Round 33 Holistic Polish Craft', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('aligns index.html viewport safe-area and synced root PWA icons in public/sw.js', () => {
    const rootDir = path.resolve(__dirname, '../../..');
    const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');

    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('href="./apple-touch-icon.png"');

    expect(sw).toContain('pwa-192x192.png');
    expect(sw).toContain('pwa-512x512.png');
    expect(sw).toContain('pwa-maskable-512x512.png');
    expect(sw).toContain('apple-touch-icon.png');
    expect(sw).not.toContain('icons/icon-192.png');
  });

  it('provides 44x44px one-tap duplicate control in YardCanvasOverlayChrome touch dock with zero axe violations', async () => {
    const onDuplicate = vi.fn();
    const { container } = render(
      <YardCanvasOverlayChrome
        zoom={1}
        zoomPercentage={100}
        activeEntityCount={2}
        selectedEntity={SAMPLE_ENTITY}
        language="en"
        onOpenCadastral={vi.fn()}
        onAddFirstBed={vi.fn()}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onCycleZoom={vi.fn()}
        onFitView={vi.fn()}
        onOpenShortcuts={vi.fn()}
        onRotateSelected={vi.fn()}
        onDuplicateSelected={onDuplicate}
        onDeleteSelected={vi.fn()}
      />
    );

    const dupBtn = screen.getByTestId('canvas_touch_duplicate_btn');
    expect(dupBtn.className).toContain('min-w-[44px]');
    expect(dupBtn.className).toContain('min-h-[44px]');
    fireEvent.click(dupBtn);
    expect(onDuplicate).toHaveBeenCalledTimes(1);

    const axeResults = await axe(container);
    expect(axeResults).toHaveNoViolations();
  });

  it('supports quantity decrement, reset, session memory, and running harvest tally in QuickHarvestSheet', async () => {
    const onSaveHarvest = vi.fn();
    const onClose = vi.fn();

    const { container, rerender } = render(
      <QuickHarvestSheet
        isOpen={true}
        onClose={onClose}
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        language="en"
        onSaveHarvest={onSaveHarvest}
      />
    );

    const qtyInput = screen.getByTestId('quick_harvest_quantity_input') as HTMLInputElement;
    expect(qtyInput.value).toBe('0.5');

    // Tap +1.0 -> 1.5, then tap decrement (-) -> 1.25, then tap reset -> 0.5
    fireEvent.click(screen.getByTestId('quick_harvest_step_1'));
    expect(qtyInput.value).toBe('1.5');

    fireEvent.click(screen.getByTestId('quick_harvest_dec_btn'));
    expect(qtyInput.value).toBe('1.25');

    fireEvent.click(screen.getByTestId('quick_harvest_reset_btn'));
    expect(qtyInput.value).toBe('0.5');

    // Log two harvests via "Save & +1" and confirm running session tally
    fireEvent.click(screen.getByTestId('quick_harvest_save_another_btn'));
    fireEvent.click(screen.getByTestId('quick_harvest_step_0.5'));
    fireEvent.click(screen.getByTestId('quick_harvest_save_another_btn'));

    expect(onSaveHarvest).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('quick_harvest_saved_banner').textContent).toContain('2 logged (1.5 kg)');

    // Switch unit to grams and bed to bed-2, then close and re-open to verify sessionStorage memory
    fireEvent.click(screen.getByTestId('quick_harvest_unit_g'));
    fireEvent.click(screen.getByTestId('quick_harvest_bed_bed-2'));

    rerender(
      <QuickHarvestSheet
        isOpen={false}
        onClose={onClose}
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        language="en"
        onSaveHarvest={onSaveHarvest}
      />
    );
    rerender(
      <QuickHarvestSheet
        isOpen={true}
        onClose={onClose}
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        language="en"
        onSaveHarvest={onSaveHarvest}
      />
    );

    expect(screen.getByTestId('quick_harvest_unit_g')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('quick_harvest_bed_bed-2')).toHaveAttribute('aria-pressed', 'true');

    const axeResults = await axe(container);
    expect(axeResults).toHaveNoViolations();
  });

  it('enforces 44x44px touch targets across all TaskCard actions with zero axe violations', async () => {
    const onToggle = vi.fn();
    const onDelete = vi.fn();
    const onDefer = vi.fn();

    const { container } = render(
      <TaskCard
        task={SAMPLE_TASK}
        onToggle={onToggle}
        onDelete={onDelete}
        onDeferTomorrow={onDefer}
        language="et"
      />
    );

    const checkboxBtn = screen.getByTestId('task_checkbox_task-1');
    const deferBtn = screen.getByTestId('task_defer_tomorrow_task-1');
    const deleteBtn = screen.getByTestId('task_delete_task-1');

    for (const btn of [checkboxBtn, deferBtn, deleteBtn]) {
      expect(btn.className).toContain('min-h-[44px]');
      expect(btn.className).toContain('min-w-[44px]');
    }

    fireEvent.click(deferBtn);
    expect(onDefer).toHaveBeenCalledWith('task-1');

    const axeResults = await axe(container);
    expect(axeResults).toHaveNoViolations();
  });
});

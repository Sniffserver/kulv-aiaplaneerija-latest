import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { AppShell } from '../layout/AppShell';
import { MobileMoreSheet } from '../layout/MobileMoreSheet';
import { QuickJumpPalette } from '../layout/QuickJumpPalette';
import { SettingsModal } from '../SettingsModal';
import { PlantDetailDialog } from '../dialogs/PlantDetailDialog';
import { QuickHarvestSheet } from '../dialogs/QuickHarvestSheet';
import { AddTaskDialog } from '../dialogs/AddTaskDialog';
import { AddBedDialog } from '../dialogs/AddBedDialog';
import { AddJournalDialog } from '../dialogs/AddJournalDialog';
import { AddPlantDialog } from '../dialogs/AddPlantDialog';
import { ConfirmDeleteDialog } from '../dialogs/ConfirmDeleteDialog';
import { markLandingSeen } from '../../lib/entitlements';
import type { GardenBed, Plant } from '../../types';

const samplePlant: Plant = {
  id: 'tomato',
  name: 'Tomat',
  nameEn: 'Tomato',
  scientificName: 'Solanum lycopersicum',
  family: 'Maavitsalised',
  icon: '🍅',
  varieties: ['Malle', 'Mato'],
  optimalSowDateStart: '03-15',
  optimalPlantOutDate: '05-20',
  optimalHarvestDate: '08-01',
  spacingCm: 50,
  rowSpacingCm: 70,
  depthCm: 1,
  daysToMaturity: 75,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'medium',
  weeksBeforeFrostSowIndoors: 8,
  weeksAfterFrostPlantOut: 1,
  greenhouseShiftWeeks: -2,
  companionsGood: ['basil'],
  companionsBad: ['fennel'],
  description: 'Sooja armastav köögivili kasvuhoonesse ja päikselisele peenrale.',
  isNordicSuitable: true
};

const sampleBed: GardenBed = {
  id: 'bed-shell-1',
  name: 'Kasvuhoone lõunapeenar',
  type: 'raisedBed',
  x: 1,
  y: 1,
  width: 1.2,
  length: 3,
  height: 0.4,
  rotation: 0,
  coverType: 'greenhouse',
  notes: '',
  calculatedSunHours: 8,
  plantings: [
    {
      id: 'cell-1',
      bedId: 'bed-shell-1',
      plantId: 'tomato',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-05-20'
    }
  ]
};

describe('Round 20 — Navigation Shell, Modals & Quick-Add Sheets Craft Polish', () => {
  beforeEach(() => {
    window.localStorage.clear();
    markLandingSeen();
    window.location.hash = '#home';
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1280
    });
  });

  it('defines modal and sheet spring entry utilities with strict reduced-motion and Still Mode parity in index.css', () => {
    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const css = fs.readFileSync(cssPath, 'utf8');

    expect(css).toContain('@keyframes kulv-modal-settle');
    expect(css).toContain('@keyframes kulv-sheet-rise');
    expect(css).toContain('.kulv-modal-enter');
    expect(css).toContain('.kulv-sheet-enter');
    expect(css).toContain('@starting-style');

    const mediaReducedIdx = css.indexOf('@media (prefers-reduced-motion: reduce)');
    const stillModeIdx = css.indexOf("html[data-reduced-motion='true']");
    expect(mediaReducedIdx).toBeGreaterThan(-1);
    expect(stillModeIdx).toBeGreaterThan(-1);

    const mediaSection = css.slice(mediaReducedIdx, stillModeIdx);
    const stillModeSection = css.slice(stillModeIdx);

    expect(mediaSection).toContain('.kulv-modal-enter');
    expect(mediaSection).toContain('.kulv-sheet-enter');
    expect(stillModeSection).toContain('.kulv-modal-enter');
    expect(stillModeSection).toContain('.kulv-sheet-enter');
  });

  it('renders AppShell desktop masthead with archival vellum surface and tactile spring actions', async () => {
    const { container } = render(
      <GardenProvider>
        <AppShell />
      </GardenProvider>
    );

    const masthead = screen.getByTestId('desktop_sidebar_masthead');
    expect(masthead.className).toContain('kulv-herbarium-surface');

    expect(screen.getByTestId('sidebar_open_pricing_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('sidebar_open_pricing_btn').className).toContain(
      'dark:text-[var(--kulv-primary,#A7C080)]'
    );
    expect(screen.getByTestId('sidebar_theme_toggle_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('action_quick_jump').className).toContain('kulv-spring-press');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders MobileMoreSheet with bottom-sheet spring entry, archival vellum header, and tactile controls', async () => {
    const { container } = render(
      <MobileMoreSheet
        isOpen={true}
        currentScreen="journal"
        language="et"
        advancedMode={true}
        isDarkMode={false}
        onClose={vi.fn()}
        onNavigate={vi.fn()}
        onOpenPlantClinic={vi.fn()}
        onOpenSoilRecipes={vi.fn()}
        onOpenGrowTent={vi.fn()}
        onOpenBinder={vi.fn()}
        onOpenTour={vi.fn()}
        onOpenShareGarden={vi.fn()}
        onToggleLanguage={vi.fn()}
        onToggleDarkMode={vi.fn()}
        onOpenSettings={vi.fn()}
        onOpenCloudSync={vi.fn()}
        onOpenPricing={vi.fn()}
        onOpenLanding={vi.fn()}
        onOpenLegal={vi.fn()}
        onOpenQuickJump={vi.fn()}
        planTier="free"
      />
    );

    expect(screen.getByTestId('mobile_more_sheet_backdrop').className).toContain('kulv-backdrop-enter');
    const sheet = screen.getByTestId('mobile_more_sheet');
    expect(sheet.className).toContain('kulv-sheet-enter');
    expect(sheet.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    expect(screen.getByTestId('more_nav_journal').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('more_nav_journal').className).toContain(
      'dark:text-[var(--kulv-primary,#A7C080)]'
    );
    expect(screen.getByTestId('more_action_pricing').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('more_action_settings').className).toContain('kulv-spring-press');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders QuickJumpPalette with modal spring entry, archival vellum search bar, and tactile result rows', async () => {
    const { container } = render(
      <QuickJumpPalette
        isOpen={true}
        language="et"
        isDarkMode={false}
        comfortPrefs={{
          calmFocusMode: false,
          easyReadMode: false,
          reducedMotion: false,
          defaultSprintMinutes: 5
        }}
        beds={[sampleBed]}
        plants={[samplePlant]}
        isCloudAvailable={false}
        onClose={vi.fn()}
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

    expect(screen.getByTestId('quick_jump_backdrop').className).toContain('kulv-backdrop-enter');
    const palette = screen.getByTestId('quick_jump_palette');
    expect(palette.className).toContain('kulv-modal-enter');
    expect(palette.querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(screen.getByTestId('quick_jump_close_btn').className).toContain('kulv-spring-press');

    const firstRow = palette.querySelector('[data-testid^="quick_jump_item_"]');
    expect(firstRow?.className).toContain('kulv-spring-press');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders SettingsModal with modal spring entry, archival vellum header, tactile tabs, and passes axe', async () => {
    const { container } = render(
      <GardenProvider>
        <SettingsModal isOpen={true} onClose={vi.fn()} initialTab="general" />
      </GardenProvider>
    );

    expect(screen.getByTestId('settings_modal_backdrop').className).toContain('kulv-backdrop-enter');
    const panel = screen.getByTestId('settings_modal_panel');
    expect(panel.className).toContain('kulv-modal-enter');
    expect(panel.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    expect(screen.getByTestId('settings_tab_general').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('settings_tab_general').className).toContain(
      'dark:text-[var(--kulv-primary,#A7C080)]'
    );
    expect(screen.getByTestId('settings_tab_garden').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('settings_tab_data').className).toContain('kulv-spring-press');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders PlantDetailDialog with modal spring entry, archival vellum header, organic toast feedback, and passes axe', async () => {
    const { container } = render(
      <GardenProvider>
        <PlantDetailDialog plant={samplePlant} onDismiss={vi.fn()} />
      </GardenProvider>
    );

    expect(screen.getByTestId('plant_detail_backdrop').className).toContain('kulv-backdrop-enter');
    const dialog = screen.getByTestId('plant_detail_dialog');
    expect(dialog.className).toContain('kulv-modal-enter');
    expect(dialog.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    expect(screen.getByTestId('plant_detail_add_seed_vault_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('plant_detail_add_seed_vault_btn').className).toContain(
      'dark:text-[var(--kulv-primary,#A7C080)]'
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs.length).toBeGreaterThanOrEqual(10);
    expect(tabs[0].className).toContain('kulv-spring-press');
    expect(tabs[0].className).toContain('dark:text-[var(--kulv-primary,#A7C080)]');

    // Trigger weather-aware quick action to verify organic toast reveal
    fireEvent.click(screen.getByTestId('quick_action_water'));
    const toast = screen.getByTestId('plant_detail_feedback_toast');
    expect(toast.className).toContain('kulv-organic-enter');
    expect(toast.className).toContain('dark:text-[var(--kulv-primary,#A7C080)]');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders QuickHarvestSheet with sheet spring entry, archival vellum header, tactile steppers, and organic saved banner', async () => {
    const onSaveHarvest = vi.fn();
    const { container } = render(
      <QuickHarvestSheet
        isOpen={true}
        onClose={vi.fn()}
        beds={[sampleBed]}
        plants={[samplePlant]}
        initialBedId={sampleBed.id}
        language="et"
        onSaveHarvest={onSaveHarvest}
      />
    );

    expect(screen.getByTestId('quick_harvest_backdrop').className).toContain('kulv-backdrop-enter');
    const sheet = screen.getByTestId('quick_harvest_sheet');
    expect(sheet.className).toContain('kulv-sheet-enter');
    expect(sheet.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    expect(screen.getByTestId('quick_harvest_submit_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('quick_harvest_save_another_btn').className).toContain('kulv-spring-press');

    // Save & +1 reveals organic saved confirmation banner
    fireEvent.click(screen.getByTestId('quick_harvest_save_another_btn'));
    expect(onSaveHarvest).toHaveBeenCalledTimes(1);
    const savedBanner = screen.getByTestId('quick_harvest_saved_banner');
    expect(savedBanner.className).toContain('kulv-organic-enter');
    expect(savedBanner.className).toContain('dark:text-[var(--kulv-primary,#A7C080)]');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders daily quick-add and confirmation dialogs with modal spring entry, archival vellum headers, and passes axe', async () => {
    const { container: taskContainer } = render(
      <GardenProvider>
        <AddTaskDialog isOpen={true} onDismiss={vi.fn()} onConfirm={vi.fn()} />
      </GardenProvider>
    );
    expect(screen.getByTestId('add_task_dialog_backdrop').className).toContain('kulv-backdrop-enter');
    expect(screen.getByTestId('add_task_dialog').className).toContain('kulv-modal-enter');
    expect(screen.getByTestId('add_task_dialog').querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(screen.getByTestId('confirm_add_task_btn').className).toContain('kulv-spring-press');
    expect((await axe(taskContainer)).violations).toHaveLength(0);

    const { container: bedContainer } = render(
      <GardenProvider>
        <AddBedDialog isOpen={true} onDismiss={vi.fn()} onConfirm={vi.fn()} currentBedCount={1} />
      </GardenProvider>
    );
    expect(screen.getByTestId('add_bed_dialog_backdrop').className).toContain('kulv-backdrop-enter');
    expect(screen.getByTestId('add_bed_dialog').className).toContain('kulv-modal-enter');
    expect(screen.getByTestId('add_bed_dialog').querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(screen.getByTestId('confirm_add_bed_btn').className).toContain('kulv-spring-press');
    expect((await axe(bedContainer)).violations).toHaveLength(0);

    const { container: journalContainer } = render(
      <GardenProvider>
        <AddJournalDialog isOpen={true} onDismiss={vi.fn()} onConfirm={vi.fn()} />
      </GardenProvider>
    );
    expect(screen.getByTestId('add_journal_dialog_backdrop').className).toContain('kulv-backdrop-enter');
    expect(screen.getByTestId('add_journal_dialog').className).toContain('kulv-modal-enter');
    expect(screen.getByTestId('add_journal_dialog').querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(screen.getByTestId('confirm_add_journal_btn').className).toContain('kulv-spring-press');
    expect((await axe(journalContainer)).violations).toHaveLength(0);

    const { container: plantContainer } = render(
      <GardenProvider>
        <AddPlantDialog isOpen={true} onDismiss={vi.fn()} onConfirm={vi.fn()} />
      </GardenProvider>
    );
    expect(screen.getByTestId('add_plant_dialog_backdrop').className).toContain('kulv-backdrop-enter');
    expect(screen.getByTestId('add_plant_dialog').className).toContain('kulv-modal-enter');
    expect(screen.getByTestId('add_plant_dialog').querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(screen.getByTestId('confirm_add_custom_plant_btn').className).toContain('kulv-spring-press');
    expect((await axe(plantContainer)).violations).toHaveLength(0);

    const { container: deleteContainer } = render(
      <ConfirmDeleteDialog
        isOpen={true}
        title="Kustuta peenar?"
        message="See toiming eemaldab peenra püsivalt."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByTestId('confirm_delete_backdrop').className).toContain('kulv-backdrop-enter');
    expect(screen.getByTestId('confirm_delete_dialog').className).toContain('kulv-modal-enter');
    expect(screen.getByTestId('confirm_delete_dialog').querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Kustuta' }).className).toContain('kulv-spring-press');
    expect((await axe(deleteContainer)).violations).toHaveLength(0);
  });
});

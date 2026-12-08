import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { YardPlanToolbar } from '../garden/YardPlanToolbar';
import { HomeOnboardingChecklist } from '../onboarding/HomeOnboardingChecklist';
import { GuidedTourModal } from '../onboarding/GuidedTourModal';
import { MobileMoreSheet } from '../layout/MobileMoreSheet';
import { EmptyState } from '../common/EmptyState';
import { GardenEmptyIllustration } from '../common/EmptyStateIllustrations';
import { computeOnboardingMilestones } from '../../logic/onboardingPreferences';
import { AppShell } from '../layout/AppShell';
import { GardenProvider } from '../../context/GardenContext';

const toolbarBaseProps = {
  language: 'en' as const,
  t: (k: string) => k,
  canUndo: true,
  canRedo: false,
  onUndo: vi.fn(),
  onRedo: vi.fn(),
  showShortcutsModal: false,
  onOpenShortcuts: vi.fn(),
  showPresetsModal: false,
  onOpenPresets: vi.fn(),
  onOpenCadastral: vi.fn(),
  onOpenBinder: vi.fn(),
  onZoomIn: vi.fn(),
  onZoomOut: vi.fn(),
  onFitView: vi.fn(),
  snapToGrid: true,
  onToggleSnap: vi.fn(),
  toolMode: 'select' as const,
  onSelectTool: vi.fn(),
  deletedCount: 2,
  showTrashDrawer: false,
  onToggleTrash: vi.fn(),
  showSunHeatmap: false,
  onToggleSunHeatmap: vi.fn(),
  showCompanionOverlay: false,
  onToggleCompanionOverlay: vi.fn(),
  solarHour: 13.5,
  onChangeSolarHour: vi.fn(),
  solarAltitude: 48,
  solarAzimuth: 180,
  solarSeasonId: 'midsummer' as const,
  onChangeSolarSeason: vi.fn()
};

describe('Phase 6 — UX Modernization', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#home';
  });

  it('hides planner pro tools in Simple mode and reveals them in Advanced mode', () => {
    const { rerender } = render(<YardPlanToolbar {...toolbarBaseProps} advancedMode={false} />);

    // Pro tools hidden in Simple mode
    expect(screen.queryByTestId('tool_polygon_btn')).toBeNull();
    expect(screen.queryByTestId('tool_polyline_btn')).toBeNull();
    expect(screen.queryByTestId('yard_open_cadastral_search_btn')).toBeNull();
    expect(screen.queryByTestId('trash_drawer_toggle_btn')).toBeNull();

    // Everyday core tools remain available
    expect(screen.getByTestId('yard_undo_btn')).toBeInTheDocument();
    expect(screen.getByTestId('tool_select_btn')).toBeInTheDocument();
    expect(screen.getByTestId('sun_heatmap_toggle_btn')).toBeInTheDocument();
    expect(screen.getByTestId('companion_overlay_toggle_btn')).toBeInTheDocument();

    // Switching to Advanced mode reveals all pro tools
    rerender(<YardPlanToolbar {...toolbarBaseProps} advancedMode={true} />);
    expect(screen.getByTestId('tool_polygon_btn')).toBeInTheDocument();
    expect(screen.getByTestId('tool_polyline_btn')).toBeInTheDocument();
    expect(screen.getByTestId('yard_open_cadastral_search_btn')).toBeInTheDocument();
    expect(screen.getByTestId('trash_drawer_toggle_btn')).toBeInTheDocument();
  });

  it('computes real onboarding milestones and renders accessible dismissible checklist', async () => {
    const progress = computeOnboardingMilestones({
      settings: { locationName: 'Tallinn', springFrostDate: '05-20' },
      beds: [],
      tasks: [],
      journal: []
    });

    expect(progress.completedCount).toBe(1);
    expect(progress.totalCount).toBe(3);
    expect(progress.isAllComplete).toBe(false);

    const onAction = vi.fn();
    const onStartTour = vi.fn();
    const onDismiss = vi.fn();

    const { container } = render(
      <HomeOnboardingChecklist
        progress={progress}
        language="en"
        onAction={onAction}
        onStartTour={onStartTour}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByTestId('home_onboarding_checklist')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('onboarding_action_bed'));
    expect(onAction).toHaveBeenCalledWith('bed');

    fireEvent.click(screen.getByTestId('onboarding_start_tour_btn'));
    expect(onStartTour).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('onboarding_dismiss_btn'));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('steps through the 3-step GuidedTourModal with click and keyboard navigation', () => {
    const onClose = vi.fn();
    const onComplete = vi.fn();

    render(
      <GuidedTourModal isOpen={true} language="en" onClose={onClose} onComplete={onComplete} />
    );

    expect(screen.getByTestId('guided_tour_step_indicator').textContent).toContain('Step 1 of 3');

    // Keyboard ArrowRight advances to Step 2
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('guided_tour_step_indicator').textContent).toContain('Step 2 of 3');

    // Click Next advances to Step 3
    fireEvent.click(screen.getByTestId('guided_tour_next_btn'));
    expect(screen.getByTestId('guided_tour_step_indicator').textContent).toContain('Step 3 of 3');

    // Click Finish completes the tour
    fireEvent.click(screen.getByTestId('guided_tour_finish_btn'));
    expect(onComplete).toHaveBeenCalledTimes(1);

    // Escape closes the modal
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders MobileMoreSheet with secondary screens, tools, and Escape close', () => {
    const onClose = vi.fn();
    const onNavigate = vi.fn();
    const onOpenTour = vi.fn();
    const onOpenSettings = vi.fn();

    render(
      <MobileMoreSheet
        isOpen={true}
        currentScreen="home"
        language="en"
        advancedMode={false}
        onClose={onClose}
        onNavigate={onNavigate}
        onOpenSoilRecipes={vi.fn()}
        onOpenGrowTent={vi.fn()}
        onOpenBinder={vi.fn()}
        onOpenTour={onOpenTour}
        onToggleLanguage={vi.fn()}
        onOpenSettings={onOpenSettings}
      />
    );

    expect(screen.getByTestId('mobile_more_sheet')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('more_nav_journal'));
    expect(onNavigate).toHaveBeenCalledWith('journal');
    expect(onClose).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('more_action_guided_tour'));
    expect(onOpenTour).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('more_action_settings'));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('provides skip-to-content, 5-tab mobile bar + More sheet, contextual top bar CTA, and Alt+2 keyboard shortcut in AppShell', () => {
    window.location.hash = '#home';
    render(
      <GardenProvider>
        <AppShell />
      </GardenProvider>
    );

    // Skip link & main landmark
    const skipLink = screen.getByTestId('skip_to_main_link');
    expect(skipLink).toHaveAttribute('href', '#main-content');
    expect(document.getElementById('main-content')).not.toBeNull();

    // Exactly 5 tabs in mobile bottom bar (Home, Garden, Plants, Calendar, More)
    const bottomBar = screen.getByTestId('bottom_nav_bar');
    expect(bottomBar.querySelectorAll('button')).toHaveLength(5);
    expect(screen.getByTestId('nav_item_home')).toBeInTheDocument();
    expect(screen.getByTestId('nav_item_garden')).toBeInTheDocument();
    expect(screen.getByTestId('nav_item_plants')).toBeInTheDocument();
    expect(screen.getByTestId('nav_item_calendar')).toBeInTheDocument();
    expect(screen.getByTestId('nav_item_more')).toBeInTheDocument();

    // No mode switch exposed in top bar or sidebar (Settings-only!)
    expect(screen.queryByTestId('settings_advanced_mode_toggle')).toBeNull();

    // Contextual primary action starts on Home ("Lisa ülesanne") and updates via Alt+2 to Garden ("Lisa peenar")
    const primaryBtn = screen.getByTestId('contextual_primary_action');
    expect(primaryBtn.textContent).toMatch(/Lisa ülesanne|Add Task/i);

    fireEvent.keyDown(window, { key: '2', altKey: true });
    expect(screen.getByTestId('contextual_primary_action').textContent).toMatch(/Lisa peenar|Add Bed/i);

    // Open More bottom sheet from the 5th mobile tab
    fireEvent.click(screen.getByTestId('nav_item_more'));
    expect(screen.getByTestId('mobile_more_sheet')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('mobile_more_sheet')).toBeNull();
  });

  it('renders enhanced EmptyState with secondary action and hint with zero accessibility violations', async () => {
    const onPrimary = vi.fn();
    const onSecondary = vi.fn();

    const { container } = render(
      <EmptyState
        illustration={<GardenEmptyIllustration />}
        title="No matching plants"
        description="Try clearing your filters or adding your own variety."
        actionLabel="Reset filters"
        onAction={onPrimary}
        secondaryActionLabel="Add custom plant"
        onSecondaryAction={onSecondary}
        hint="Saved locally on your device."
        testId="phase6-empty-state"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add custom plant' }));
    expect(onPrimary).toHaveBeenCalledTimes(1);
    expect(onSecondary).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Saved locally on your device.')).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});

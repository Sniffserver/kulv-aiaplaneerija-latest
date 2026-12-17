import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  ET_GLOSSARY,
  formatEtBedsNeedWater,
  formatEtCount,
  formatEtDecimal,
  formatEtEarlierWaiting,
  formatEtMovedEarlier
} from '../../i18n/estonianGrammar';
import { TRANSLATIONS } from '../../i18n/translations';
import { ComfortQuickPopover } from '../layout/ComfortQuickPopover';
import { GuidedTourModal } from '../onboarding/GuidedTourModal';
import { HomeScreen } from '../../screens/HomeScreen';
import { GardenProvider } from '../../context/GardenContext';

describe('Round 40 — ADHD-Friendly UX Overhaul & Plain-Estonian Language Polish', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.easyRead;
    delete document.documentElement.dataset.reducedMotion;
    delete document.documentElement.dataset.calmFocus;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('inflects Estonian counts accurately and maintains unified plain-Estonian glossary invariants', () => {
    expect(formatEtCount(1, 'töö', 'tööd')).toBe('1 töö');
    expect(formatEtCount(3, 'töö', 'tööd')).toBe('3 tööd');
    expect(formatEtCount(0, 'peenar', 'peenart')).toBe('0 peenart');
    expect(formatEtCount(1, 'peenar', 'peenart')).toBe('1 peenar');
    expect(formatEtCount(2, 'peenar', 'peenart')).toBe('2 peenart');

    expect(formatEtEarlierWaiting(1)).toBe('1 varasem töö ootab');
    expect(formatEtEarlierWaiting(2)).toBe('2 varasemat tööd ootavad');

    expect(formatEtMovedEarlier(1)).toBe('Tõstsin 1 varasema töö tänaseks.');
    expect(formatEtMovedEarlier(4)).toBe('Tõstsin 4 varasemat tööd tänaseks.');

    expect(formatEtBedsNeedWater(1)).toBe('1 peenar vajab vett');
    expect(formatEtBedsNeedWater(3)).toBe('3 peenart vajab vett');

    expect(formatEtDecimal(0.5)).toBe('0,5');
    expect(formatEtDecimal(6.25, 1)).toBe('6,3');

    // Glossary & translation invariants
    expect(ET_GLOSSARY.binder).toBe('Aiamapp');
    expect(TRANSLATIONS.settings_title.et).toBe('Seaded');
    expect(TRANSLATIONS.settings_title.en).toBe('Settings');
    expect(TRANSLATIONS.action_binder.et).toBe('Aiamapp');
    expect(TRANSLATIONS.nav_garden.et).toBe('Aed ja peenrad');
    expect(TRANSLATIONS.action_polygon_tool.et).toBe('Vabakuju (P)');
    expect(TRANSLATIONS.action_snap.et).toBe('Ruudustik (0,5 m)');
    expect(TRANSLATIONS.gdd_title.et).toContain('Soojussumma');

    // No bureaucratic "antud " kantseliit in Estonian translations
    const etValues = Object.values(TRANSLATIONS).map((entry) => entry.et);
    expect(etValues.some((v) => /\bantud\b/i.test(v))).toBe(false);
  });

  it('ComfortQuickPopover toggles all 3 comfort switches, closes on Escape with focus restoration, and passes axe', async () => {
    const onToggle = vi.fn();
    const { container, rerender } = render(
      <ComfortQuickPopover
        language="et"
        comfortPrefs={{
          calmFocusMode: false,
          easyReadMode: false,
          reducedMotion: false,
          defaultSprintMinutes: 5
        }}
        onToggle={onToggle}
      />
    );

    const trigger = screen.getByTestId('sidebar_comfort_trigger_btn');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('sidebar_comfort_popover')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('sidebar_comfort_popover')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('comfort_popover_calm_focus'));
    expect(onToggle).toHaveBeenCalledWith('calmFocusMode');

    fireEvent.click(screen.getByTestId('comfort_popover_easy_read'));
    expect(onToggle).toHaveBeenCalledWith('easyReadMode');

    fireEvent.click(screen.getByTestId('comfort_popover_reduced_motion'));
    expect(onToggle).toHaveBeenCalledWith('reducedMotion');

    rerender(
      <ComfortQuickPopover
        language="et"
        comfortPrefs={{
          calmFocusMode: true,
          easyReadMode: true,
          reducedMotion: false,
          defaultSprintMinutes: 5
        }}
        onToggle={onToggle}
      />
    );

    expect(screen.getByTestId('sidebar_comfort_active_count')).toHaveTextContent('2');
    expect(screen.getByTestId('comfort_popover_calm_focus')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('comfort_popover_easy_read')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('comfort_popover_reduced_motion')).toHaveAttribute('aria-checked', 'false');

    expect((await axe(container)).violations).toHaveLength(0);

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('sidebar_comfort_popover')).not.toBeInTheDocument();
    });
    expect(document.activeElement).toBe(trigger);
  });

  it('HomeScreen consolidates Season Overview with collapsible toggle and launches 1-tap focus sprint without render warnings', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <GardenProvider>
        <HomeScreen
          onNavigateToGarden={vi.fn()}
          onNavigateToPlants={vi.fn()}
          onNavigateToJournal={vi.fn()}
          onNavigateToCalendar={vi.fn()}
          onOpenAddTask={vi.fn()}
          onOpenAddJournal={vi.fn()}
          onOpenQuickHarvest={vi.fn()}
          onOpenSoilRecipes={vi.fn()}
          onOpenSettings={vi.fn()}
          onStartTour={vi.fn()}
        />
      </GardenProvider>
    );

    // Quiet bottom More drawer keeps Season Overview tucked away until opened
    const moreToggle = screen.getByTestId('home_more_drawer_toggle');
    expect(moreToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(moreToggle);
    fireEvent.click(screen.getByTestId('home_more_tab_season'));

    // Unified collapsible Season Overview card inside Sowing & Season tab
    expect(screen.getByTestId('home_season_overview_card')).toBeInTheDocument();
    const overviewToggle = screen.getByTestId('home_season_overview_toggle');
    expect(overviewToggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(overviewToggle);
    expect(overviewToggle).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('kulv_home_season_overview_open')).toBe('false');

    fireEvent.click(overviewToggle);
    expect(overviewToggle).toHaveAttribute('aria-expanded', 'true');

    // Quick-add a task so "Up next · Start here" shows 1-tap focus button
    const quickInput = screen.getByTestId('home_quick_capture_input');
    fireEvent.change(quickInput, { target: { value: 'Kasta kasvuhoone basiilik' } });
    fireEvent.submit(quickInput.closest('form')!);

    const launchFocusBtn = await screen.findByTestId('home_up_next_focus_btn');
    fireEvent.click(launchFocusBtn);

    expect(await screen.findByTestId('one_step_focus_card')).toBeInTheDocument();

    // Ensure no React setState-in-render warning was logged
    const renderWarnings = errorSpy.mock.calls.filter((call) =>
      String(call[0] ?? '').includes('Cannot update a component')
    );
    expect(renderWarnings).toHaveLength(0);
  });

  it('GuidedTourModal renders warm plain-Estonian copy without technical jargon and passes axe', async () => {
    const { container } = render(
      <GuidedTourModal isOpen language="et" onClose={vi.fn()} onComplete={vi.fn()} />
    );

    const dialog = screen.getByTestId('guided_tour_modal');
    expect(dialog.textContent).toContain('öökülmaoht');
    expect(dialog.textContent).not.toContain('kalibreeringut');

    fireEvent.click(screen.getByTestId('guided_tour_next_btn'));
    expect(dialog.textContent).toContain('seltsilistaimedele');
    expect(dialog.textContent).not.toContain('polügoonide');

    expect((await axe(container)).violations).toHaveLength(0);
  });
});

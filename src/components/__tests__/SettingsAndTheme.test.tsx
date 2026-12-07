import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { SettingsModal } from '../SettingsModal';
import { MobileMoreSheet } from '../layout/MobileMoreSheet';
import { ConfirmDeleteDialog } from '../dialogs/ConfirmDeleteDialog';

describe('Round 3 — Tabbed Settings, Dark Mode Toggle & Mobile Ergonomics', () => {
  beforeEach(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.dataset.palette = 'meadow';
    localStorage.clear();
  });

  it('renders SettingsModal with 3 calm tabs, toggles dark mode, and passes axe in light and dark modes', async () => {
    const onClose = vi.fn();
    const onSaveSettings = vi.fn();

    const { container } = render(
      <GardenProvider>
        <SettingsModal
          isOpen
          onClose={onClose}
          onSaveSettings={onSaveSettings}
          onLaunchTour={vi.fn()}
          onboardingChecklistDismissed
          onRestoreChecklist={vi.fn()}
        />
      </GardenProvider>
    );

    // Default tab keeps primary controls immediately reachable
    expect(screen.getByTestId('settings_tab_general')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('palette-select')).toBeInTheDocument();
    expect(screen.getByTestId('settings_advanced_mode_toggle')).toBeInTheDocument();
    expect(screen.getByTestId('settings_restore_checklist_btn')).toBeInTheDocument();

    // Light mode axe check
    const lightResults = await axe(container);
    expect(lightResults.violations).toEqual([]);

    // Toggle dark mode directly from Settings Tab 1
    fireEvent.click(screen.getByTestId('settings_theme_dark_btn'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('kulv-theme')).toBe('dark');

    // Switch to Garden & Frost tab and Data & Backup tab
    fireEvent.click(screen.getByTestId('settings_tab_garden'));
    expect(screen.getByTestId('settings_tab_garden')).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByTestId('settings_tab_data'));
    expect(screen.getByTestId('export_backup_btn')).toBeInTheDocument();
    expect(screen.getByTestId('reset_data_defaults_btn')).toBeInTheDocument();

    // Dark mode axe check
    const darkResults = await axe(container);
    expect(darkResults.violations).toEqual([]);
  });

  it('renders MobileMoreSheet with 1-tap dark mode toggle and passes axe', async () => {
    const onToggleDarkMode = vi.fn();
    const { container } = render(
      <MobileMoreSheet
        isOpen
        currentScreen="home"
        language="en"
        advancedMode={false}
        isDarkMode={false}
        onClose={vi.fn()}
        onNavigate={vi.fn()}
        onOpenSoilRecipes={vi.fn()}
        onOpenGrowTent={vi.fn()}
        onOpenBinder={vi.fn()}
        onOpenTour={vi.fn()}
        onToggleLanguage={vi.fn()}
        onToggleDarkMode={onToggleDarkMode}
        onOpenSettings={vi.fn()}
      />
    );

    const themeBtn = screen.getByTestId('more_action_theme_toggle');
    expect(themeBtn).toBeInTheDocument();
    fireEvent.click(themeBtn);
    expect(onToggleDarkMode).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('renders ConfirmDeleteDialog with accessible structure and passes axe', async () => {
    const onConfirm = vi.fn();
    const { container } = render(
      <ConfirmDeleteDialog
        isOpen
        title="Delete entry?"
        message="This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});

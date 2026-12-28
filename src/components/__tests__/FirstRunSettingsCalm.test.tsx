import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { PublicLandingPricingScreen } from '../../screens/PublicLandingPricingScreen';
import { HomeOnboardingChecklist } from '../onboarding/HomeOnboardingChecklist';
import { SettingsModal } from '../SettingsModal';
import type { OnboardingProgressSummary } from '../../logic/onboardingPreferences';

const sampleProgress: OnboardingProgressSummary = {
  completedCount: 1,
  totalCount: 3,
  isAllComplete: false,
  milestones: [
    {
      id: 'location',
      titleEt: 'Kinnita maakond',
      titleEn: 'Confirm county',
      descriptionEt: 'Sea öökülmaaken.',
      descriptionEn: 'Set frost window.',
      actionEt: 'Muuda',
      actionEn: 'Change',
      completed: true
    },
    {
      id: 'bed',
      titleEt: 'Loo esimene peenar',
      titleEn: 'Create first bed',
      descriptionEt: 'Planeeri seltsilistaimed.',
      descriptionEn: 'Plan companion crops.',
      actionEt: 'Loo peenar',
      actionEn: 'Create bed',
      completed: false
    },
    {
      id: 'activity',
      titleEt: 'Lisa esimene märge',
      titleEn: 'Add first journal note',
      descriptionEt: 'Salvesta kevadine vaatlus.',
      descriptionEn: 'Save a spring observation.',
      actionEt: 'Ava päevik',
      actionEn: 'Open journal',
      completed: false
    }
  ]
};

describe('Streamlined first-run setup and calm Settings expanders', () => {
  beforeEach(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.dataset.palette = 'meadow';
    localStorage.clear();
  });

  it('shows the 3-step quick setup flow right in the landing hero', () => {
    render(
      <PublicLandingPricingScreen
        language="en"
        isDarkMode={false}
        onEnterApp={vi.fn()}
        onOpenLegal={vi.fn()}
        onToggleLanguage={vi.fn()}
        onToggleDarkMode={vi.fn()}
      />
    );

    expect(screen.getByTestId('landing_hero_quick_setup_promise')).toBeInTheDocument();
    const stepsList = screen.getByTestId('landing_hero_setup_steps');
    expect(stepsList).toBeInTheDocument();
    expect(stepsList.querySelectorAll('li')).toHaveLength(3);
  });

  it('collapses duplicate starter preset cards in HomeOnboardingChecklist once beds exist and passes axe', async () => {
    const onApplyStarterPreset = vi.fn();

    const { container } = render(
      <HomeOnboardingChecklist
        progress={sampleProgress}
        language="en"
        existingBedCount={1}
        onAction={vi.fn()}
        onStartTour={vi.fn()}
        onDismiss={vi.fn()}
        onApplyStarterPreset={onApplyStarterPreset}
      />
    );

    const toggleBtn = screen.getByTestId('onboarding_toggle_presets_btn');
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('onboarding_preset_btn_family_raised_beds')).not.toBeInTheDocument();

    const collapsedAxe = await axe(container);
    expect(collapsedAxe.violations).toEqual([]);

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    const presetBtn = screen.getByTestId('onboarding_preset_btn_family_raised_beds');
    expect(presetBtn).toBeInTheDocument();
    fireEvent.click(presetBtn);
    expect(onApplyStarterPreset).toHaveBeenCalledWith('family_raised_beds');
  });

  it('keeps secondary Settings sections collapsed by default and expands them smoothly with zero axe violations', async () => {
    const { container } = render(
      <GardenProvider>
        <SettingsModal
          isOpen
          onClose={vi.fn()}
          onSaveSettings={vi.fn()}
          onLaunchTour={vi.fn()}
          onOpenShareGarden={vi.fn()}
          onboardingChecklistDismissed
          onRestoreChecklist={vi.fn()}
        />
      </GardenProvider>
    );

    // Tab 1: comfort expander starts collapsed
    const comfortToggle = screen.getByTestId('settings_comfort_expander_toggle');
    expect(comfortToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('settings_toggle_calm_focus')).not.toBeInTheDocument();

    const lightCollapsedAxe = await axe(container);
    expect(lightCollapsedAxe.violations).toEqual([]);

    fireEvent.click(comfortToggle);
    expect(comfortToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('settings_toggle_calm_focus')).toBeInTheDocument();

    // Tab 2: frost reminders expander starts collapsed
    fireEvent.click(screen.getByTestId('settings_tab_garden'));
    const frostToggle = screen.getByTestId('settings_frost_reminders_expander_toggle');
    expect(frostToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('settings_frost_alerts_switch')).not.toBeInTheDocument();
    fireEvent.click(frostToggle);
    expect(frostToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('settings_frost_alerts_switch')).toBeInTheDocument();

    // Tab 3: share and storage expanders start collapsed
    fireEvent.click(screen.getByTestId('settings_tab_data'));
    const shareToggle = screen.getByTestId('settings_share_expander_toggle');
    const storageToggle = screen.getByTestId('settings_storage_expander_toggle');
    expect(shareToggle).toHaveAttribute('aria-expanded', 'false');
    expect(storageToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('settings_open_share_garden_btn')).not.toBeInTheDocument();

    fireEvent.click(shareToggle);
    expect(screen.getByTestId('settings_open_share_garden_btn')).toBeInTheDocument();
    fireEvent.click(storageToggle);
    expect(storageToggle).toHaveAttribute('aria-expanded', 'true');

    document.documentElement.classList.add('dark');
    const darkExpandedAxe = await axe(container);
    expect(darkExpandedAxe.violations).toEqual([]);
  });
});

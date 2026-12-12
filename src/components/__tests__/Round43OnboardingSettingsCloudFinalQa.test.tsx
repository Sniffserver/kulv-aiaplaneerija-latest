import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { computeOnboardingMilestones } from '../../logic/onboardingPreferences';
import { HomeOnboardingChecklist } from '../onboarding/HomeOnboardingChecklist';
import { GuidedTourModal } from '../onboarding/GuidedTourModal';
import { SettingsModal } from '../SettingsModal';
import { CloudSyncPanel } from '../account/CloudSyncPanel';
import { BlogScreen } from '../../screens/BlogScreen';
import { CompanionMatrixExplorer } from '../plants/CompanionMatrixExplorer';
import { EstonianLegalCenterModal } from '../legal/EstonianLegalCenterModal';
import { GardenBed, JournalEntry, Plant, Task } from '../../types';

const MOCK_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised (Solanaceae)',
    icon: '🍅',
    varieties: [],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-25',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 3,
    companionsGood: ['Basiilik'],
    companionsBad: ['Kartul'],
    description: 'Põhjamaine kasvuhoonetomat.',
    isNordicSuitable: true
  },
  {
    id: 'basiilik',
    name: 'Basiilik',
    nameEn: 'Basil',
    scientificName: 'Ocimum basilicum',
    family: 'Huulõielised (Lamiaceae)',
    icon: '🌿',
    varieties: [],
    optimalSowDateStart: '04-01',
    optimalPlantOutDate: '05-25',
    optimalHarvestDate: '07-15',
    spacingCm: 25,
    rowSpacingCm: 30,
    depthCm: 0.5,
    daysToMaturity: 60,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 6,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 2,
    companionsGood: ['Tomat'],
    companionsBad: [],
    description: 'Aromaatne tomatikaaslane.',
    isNordicSuitable: true
  }
];

const SINGLE_BED: GardenBed = {
  id: 'bed-1',
  name: 'Päikesepeenar',
  type: 'raisedBed',
  coverType: 'none',
  x: 0,
  y: 0,
  length: 2.0,
  width: 1.0,
  height: 0.4,
  rotation: 0,
  notes: '',
  calculatedSunHours: 8,
  plantings: []
};

const SINGLE_TASK: Task = {
  id: 'task-1',
  title: 'Külva till',
  dueDate: '2026-05-10',
  completed: false,
  category: 'sow',
  createdAt: '2026-05-01T08:00:00.000Z'
};

const SINGLE_JOURNAL: JournalEntry = {
  id: 'j-1',
  title: 'Esimene vaatlus',
  content: 'Muld soojeneb.',
  date: '2026-05-01',
  category: 'observation'
};

const mockAuthState = {
  user: null as { displayName?: string; email?: string } | null,
  authReady: true,
  isAvailable: true,
  isSigningIn: false,
  authError: null as string | null,
  signInWithGoogle: vi.fn(),
  signOutUser: vi.fn(),
  clearAuthError: vi.fn()
};

const mockCloudState = {
  status: 'synced' as 'checking' | 'syncing' | 'needs_choice' | 'offline' | 'error' | 'synced',
  lastSyncedAt: '2026-05-10T10:15:00.000Z',
  syncError: null as string | null,
  cloudSummary: null as { bedsCount: number; tasksCount: number; journalCount: number } | null,
  cloudPlanSynced: false,
  cloudClinicUsed: null as number | null,
  entitlementsRevision: 0,
  syncNow: vi.fn(),
  chooseUploadLocal: vi.fn(),
  chooseLoadCloud: vi.fn(),
  restoreOrderReference: vi.fn()
};

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockAuthState
}));

vi.mock('../../context/CloudSyncContext', () => ({
  useCloudSync: () => mockCloudState
}));

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => ({
    language: 'et',
    setLanguage: vi.fn(),
    isDarkMode: false,
    toggleDarkMode: vi.fn(),
    beds: [SINGLE_BED],
    tasks: [SINGLE_TASK],
    journal: [SINGLE_JOURNAL],
    plants: MOCK_PLANTS,
    weather: null,
    exportBackup: vi.fn(),
    importBackup: vi.fn(),
    resetToDefaults: vi.fn(),
    saveStatus: 'saved',
    saveState: { lastError: null },
    retrySave: vi.fn(),
    settings: {
      locationName: 'Tallinn',
      springFrostDate: '05-20',
      autumnFrostDate: '09-25',
      advancedMode: false
    },
    t: (key: string) => (key === 'settings_title' ? 'Seaded' : key)
  })
}));

describe('Round 43: Onboarding, Settings, Cloud Sync & Final End-to-End Estonian QA', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.user = null;
    mockCloudState.status = 'synced';
    mockCloudState.cloudSummary = null;
  });

  it('HomeOnboardingChecklist elevates only the first incomplete step, shows next-step hint, uses Lisa aiatöö, and passes axe', async () => {
    const progress = computeOnboardingMilestones({
      settings: { locationName: 'Tallinn', springFrostDate: '05-20' },
      beds: [],
      tasks: [],
      journal: []
    });

    const { container } = render(
      <HomeOnboardingChecklist
        progress={progress}
        language="et"
        onAction={vi.fn()}
        onStartTour={vi.fn()}
        onDismiss={vi.fn()}
      />
    );

    expect(screen.getByTestId('onboarding_next_step_hint').textContent).toContain('Järgmine samm:');
    expect(screen.getByTestId('onboarding_step_location').getAttribute('data-next-step')).toBe('false');
    expect(screen.getByTestId('onboarding_step_bed').getAttribute('data-next-step')).toBe('true');
    expect(screen.getByTestId('onboarding_step_activity').getAttribute('data-next-step')).toBe('false');
    expect(screen.getByTestId('onboarding_action_activity').textContent).toContain('Lisa aiatöö');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('GuidedTourModal provides Skip on early steps, transitions cleanly to final step, and passes axe', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const { container } = render(
      <GuidedTourModal isOpen language="et" onClose={onClose} onComplete={vi.fn()} />
    );

    expect(screen.getByTestId('guided_tour_skip_btn')).toBeInTheDocument();
    await user.click(screen.getByTestId('guided_tour_next_btn'));
    await user.click(screen.getByTestId('guided_tour_next_btn'));
    expect(screen.queryByTestId('guided_tour_skip_btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('guided_tour_finish_btn')).toBeInTheDocument();

    await user.click(screen.getByTestId('guided_tour_prev_btn'));
    await user.click(screen.getByTestId('guided_tour_skip_btn'));
    expect(onClose).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('SettingsModal shows reactive tab orientation, live-vs-save footer hint, singular Estonian counts, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(<SettingsModal isOpen onClose={vi.fn()} />);

    expect(screen.getByTestId('settings_tab_helper').textContent).toContain('rakenduvad kohe');
    expect(screen.getByTestId('settings_footer_hint').textContent).toContain('rakenduvad kohe');

    await user.click(screen.getByTestId('settings_tab_garden'));
    expect(screen.getByTestId('settings_tab_helper').textContent).toContain('öökülmaajad');
    expect(screen.getByTestId('settings_footer_hint').textContent).toContain('Salvesta seaded');

    await user.click(screen.getByTestId('settings_tab_data'));
    expect(screen.getByTestId('settings_tab_helper').textContent).toContain('Google kontoga');
    expect(container.textContent).toContain('1 peenar · 1 kirje · 1 töö');
    expect(container.textContent).not.toContain('1 peenart');
    expect(container.textContent).not.toContain('ülesanded');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('CloudSyncPanel shows 3-step guest guidance and accurate singular/plural conflict guidance, passing axe', async () => {
    const { container, rerender } = render(
      <CloudSyncPanel
        language="et"
        localCounts={{ beds: 1, tasks: 1, journal: 1 }}
        onOpenPricing={vi.fn()}
      />
    );

    expect(screen.getByTestId('cloud_sync_guest_steps').textContent).toContain('1. Logi sisse Google kontoga');
    const guestAxe = await axe(container);
    expect(guestAxe.violations).toHaveLength(0);

    mockAuthState.user = { displayName: 'Mari', email: 'mari@example.ee' };
    mockCloudState.status = 'needs_choice';
    mockCloudState.cloudSummary = { bedsCount: 2, tasksCount: 1, journalCount: 3 };

    rerender(
      <CloudSyncPanel
        language="et"
        localCounts={{ beds: 1, tasks: 1, journal: 1 }}
        onOpenPricing={vi.fn()}
      />
    );

    expect(screen.getByTestId('cloud_sync_choice_guidance').textContent).toContain('Laadi pilveaed');
    expect(container.textContent).toContain('See seade: 1 peenar · 1 töö · 1 kirje');
    expect(container.textContent).toContain('Pilv: 2 peenart · 1 töö · 3 kirjet');

    const conflictAxe = await axe(container);
    expect(conflictAxe.violations).toHaveLength(0);
  });

  it('BlogScreen, CompanionMatrixExplorer, and EstonianLegalCenterModal use consistent plain Estonian without & or legacy terms', async () => {
    const { container: blogContainer } = render(<BlogScreen />);
    expect(screen.getByTestId('blog_filter_companion').textContent).toContain('Seltsilistaimed ja nipid');
    expect(screen.getByTestId('blog_filter_crop_rotation').textContent).toContain('Külvikord');
    expect(screen.getByTestId('blog_filter_climate').textContent).toContain('Kliima ja öökülm');
    expect(screen.getByTestId('blog_filter_ipm').textContent).toContain('Taimekaitse ja haigused');
    expect(blogContainer.textContent).not.toContain('Kaaslastaimed & nipid');
    expect(blogContainer.textContent).not.toContain('Kliima & Öökülm');
    expect(blogContainer.textContent).not.toContain('Taimekaitse & IPM');

    const { container: matrixContainer } = render(
      <CompanionMatrixExplorer plants={MOCK_PLANTS} language="et" />
    );
    expect(matrixContainer.textContent).toContain('Seltsilistaimede tabel taime järgi');
    expect(matrixContainer.textContent).not.toContain('Kaaslastaim');
    expect((await axe(matrixContainer)).violations).toHaveLength(0);

    const { container: legalContainer } = render(
      <EstonianLegalCenterModal
        isOpen
        activeTab="privacy"
        onSelectTab={vi.fn()}
        language="et"
        onClose={vi.fn()}
      />
    );
    expect(legalContainer.textContent).toContain('Tingimused ja 14 p');
    expect(legalContainer.textContent).toContain('Küpsised ja salvestus');
    expect(legalContainer.textContent).toContain('Kontakt ja ettevõte');
    expect((await axe(legalContainer)).violations).toHaveLength(0);
  });
});

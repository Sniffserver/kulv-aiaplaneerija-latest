import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { QuickJumpPalette } from '../layout/QuickJumpPalette';
import { MobileMoreSheet } from '../layout/MobileMoreSheet';
import { SoilRecipesDialog } from '../dialogs/SoilRecipesDialog';
import { CadastralPlotSearchDialog } from '../dialogs/CadastralPlotSearchDialog';
import { GuidedTourModal } from '../onboarding/GuidedTourModal';
import { HomeOnboardingChecklist } from '../onboarding/HomeOnboardingChecklist';
import { AddBedDialog } from '../dialogs/AddBedDialog';
import { AddPlantDialog } from '../dialogs/AddPlantDialog';
import { AddTaskDialog } from '../dialogs/AddTaskDialog';
import { AddJournalDialog } from '../dialogs/AddJournalDialog';
import { EstonianCheckoutSheet } from '../monetization/EstonianCheckoutSheet';
import { EstonianVatReceiptModal } from '../monetization/EstonianVatReceiptModal';
import { SocialSharePreviewCard } from '../monetization/SocialSharePreviewCard';
import { PublicLandingPricingScreen } from '../../screens/PublicLandingPricingScreen';
import { DEFAULT_BILLING_CATALOG } from '../../services/billingClient';
import { DEFAULT_COMFORT_PREFS } from '../../logic/comfortPreferences';
import type { BillingReceiptSummary } from '../../types/billing';
import type { OnboardingProgressSummary } from '../../logic/onboardingPreferences';

const SAMPLE_RECEIPT: BillingReceiptSummary = {
  merchantReference: 'KULV-2026-8841',
  planId: 'pro_annual',
  currency: 'EUR',
  vatRatePercent: 24,
  originalCents: 2900,
  discountCents: 580,
  netCents: 1871,
  vatCents: 449,
  grossCents: 2320,
  provider: 'montonio',
  paymentMethod: 'swedbank',
  referralCode: 'MAAKODU20',
  issuedAt: '2026-04-12T10:30:00.000Z',
  expiresAt: '2027-04-12T10:30:00.000Z',
  seller: {
    name: 'KÜLV Aiandus OÜ',
    regCode: '16900001',
    vatNumber: 'EE102700001',
    address: 'Telliskivi 60a, 10412 Tallinn, Estonia',
    supportEmail: 'tugi@kulv.ee',
    configured: true
  }
};

const SAMPLE_PROGRESS: OnboardingProgressSummary = {
  completedCount: 1,
  totalCount: 3,
  isAllComplete: false,
  milestones: [
    {
      id: 'location',
      completed: true,
      titleEt: 'Asukoht kinnitatud',
      titleEn: 'Location verified',
      descriptionEt: 'Harju öökülmaaken on seadistatud.',
      descriptionEn: 'Harju frost window configured.',
      actionEt: 'Muuda',
      actionEn: 'Edit'
    },
    {
      id: 'bed',
      completed: false,
      titleEt: 'Lisa esimene peenar',
      titleEn: 'Add your first bed',
      descriptionEt: 'Loo kõrgpeenar või kasvuhoone.',
      descriptionEn: 'Create a raised bed or greenhouse.',
      actionEt: 'Lisa peenar',
      actionEn: 'Add bed'
    },
    {
      id: 'activity',
      completed: false,
      titleEt: 'Märgi esimene külv',
      titleEn: 'Log your first sowing',
      descriptionEt: 'Salvesta seemnepakid või päevikukirje.',
      descriptionEn: 'Save seed packets or a journal note.',
      actionEt: 'Ava kalender',
      actionEn: 'Open calendar'
    }
  ]
};

describe('Round 38 — Grow Tent Removal & Dialogs / Onboarding / Creation / Landing Polish', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('removes Grow Tent completely from QuickJumpPalette and MobileMoreSheet', async () => {
    const { container: qjContainer } = render(
      <QuickJumpPalette
        isOpen
        language="en"
        isDarkMode={false}
        comfortPrefs={DEFAULT_COMFORT_PREFS}
        beds={[]}
        plants={[]}
        isCloudAvailable={false}
        onClose={vi.fn()}
        onNavigate={vi.fn()}
        onSelectPlant={vi.fn()}
        onOpenAddTask={vi.fn()}
        onOpenAddBed={vi.fn()}
        onOpenSeedPlanner={vi.fn()}
        onOpenPlantClinic={vi.fn()}
        onOpenSoilRecipes={vi.fn()}
        onOpenBinder={vi.fn()}
        onOpenShareGarden={vi.fn()}
        onOpenSettings={vi.fn()}
        onToggleDarkMode={vi.fn()}
        onToggleCalmFocus={vi.fn()}
        onToggleEasyRead={vi.fn()}
        onToggleReducedMotion={vi.fn()}
      />
    );

    expect(screen.queryByText(/grow tent/i)).toBeNull();
    expect(screen.queryByText(/kasvutelk/i)).toBeNull();
    expect(screen.queryByTestId('quick_jump_item_tool:grow_tent')).toBeNull();
    expect((await axe(qjContainer)).violations).toHaveLength(0);

    const { container: sheetContainer } = render(
      <MobileMoreSheet
        isOpen
        currentScreen="home"
        language="en"
        advancedMode
        onClose={vi.fn()}
        onNavigate={vi.fn()}
        onOpenSoilRecipes={vi.fn()}
        onOpenBinder={vi.fn()}
        onOpenTour={vi.fn()}
        onToggleLanguage={vi.fn()}
        onOpenSettings={vi.fn()}
      />
    );

    expect(screen.queryByTestId('more_sheet_grow_tent')).toBeNull();
    expect(screen.queryByText(/grow tent/i)).toBeNull();
    expect((await axe(sheetContainer)).violations).toHaveLength(0);
  });

  it('polishes SoilRecipesDialog with accessible tablist keyboard switching, Escape dismissal, and zero axe violations', async () => {
    const onDismiss = vi.fn();
    const { container } = render(
      <GardenProvider>
        <SoilRecipesDialog isOpen onDismiss={onDismiss} />
      </GardenProvider>
    );

    const allTab = screen.getByTestId('soil_cat_tab_all');
    const soilTab = screen.getByTestId('soil_cat_tab_muld');
    const teaTab = screen.getByTestId('soil_cat_tab_vaetistee');

    expect(allTab.getAttribute('role')).toBe('tab');
    expect(allTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(allTab, { key: 'ArrowRight' });
    expect(soilTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(soilTab, { key: 'ArrowRight' });
    expect(teaTab.getAttribute('aria-selected')).toBe('true');

    expect((await axe(container)).violations).toHaveLength(0);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('polishes CadastralPlotSearchDialog with diacritic-insensitive search, 44px clear button, custom sliders, and zero axe violations', async () => {
    const onClose = vi.fn();
    const { container } = render(
      <CadastralPlotSearchDialog isOpen onClose={onClose} language="en" />
    );

    const searchInput = screen.getByTestId('cadastral_search_input') as HTMLInputElement;
    fireEvent.change(searchInput, { target: { value: 'nomme' } });
    expect(screen.getByText(/Nõmme/i)).toBeTruthy();

    const clearBtn = screen.getByTestId('cadastral_search_clear_btn');
    expect(clearBtn.className).toContain('min-w-[44px]');
    expect(clearBtn.className).toContain('min-h-[44px]');
    fireEvent.click(clearBtn);
    expect(searchInput.value).toBe('');

    const customTab = screen.getByTestId('cadastral_tab_custom');
    fireEvent.click(customTab);
    expect(screen.getByTestId('cadastral_custom_shape_rect')).toBeTruthy();
    expect(screen.getByLabelText(/Parcel width/i)).toBeTruthy();

    expect((await axe(container)).violations).toHaveLength(0);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('polishes GuidedTourModal (Home/End keyboard stepping) and HomeOnboardingChecklist (aria-valuetext) with zero axe violations', async () => {
    const onClose = vi.fn();
    const { container: tourContainer } = render(
      <GuidedTourModal isOpen language="en" onClose={onClose} onComplete={vi.fn()} />
    );

    fireEvent.keyDown(window, { key: 'End' });
    expect(screen.getByTestId('guided_tour_finish_btn')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Home' });
    expect(screen.getByTestId('guided_tour_next_btn')).toBeTruthy();
    expect((await axe(tourContainer)).violations).toHaveLength(0);

    const { container: checklistContainer } = render(
      <HomeOnboardingChecklist
        progress={SAMPLE_PROGRESS}
        language="en"
        onAction={vi.fn()}
        onStartTour={vi.fn()}
        onDismiss={vi.fn()}
      />
    );

    const progressbar = checklistContainer.querySelector('[role="progressbar"]');
    expect(progressbar?.getAttribute('aria-valuetext')).toContain('1 of 3');
    expect((await axe(checklistContainer)).violations).toHaveLength(0);
  });

  it('polishes AddBedDialog, AddPlantDialog, AddTaskDialog, and AddJournalDialog with 44px touch ergonomics and zero axe violations', async () => {
    // 1. AddBedDialog: live m² readout + 44px shape chips
    const { container: bedContainer, unmount: unmountBed } = render(
      <GardenProvider>
        <AddBedDialog isOpen currentBedCount={0} onDismiss={vi.fn()} onConfirm={vi.fn()} />
      </GardenProvider>
    );
    expect(screen.getByTestId('add_bed_area_preview').textContent).toContain('m²');
    expect(screen.getByTestId('add_bed_shape_rectangle').className).toContain('min-h-[44px]');
    expect((await axe(bedContainer)).violations).toHaveLength(0);
    unmountBed();

    // 2. AddPlantDialog: 44px botanical symbol buttons + editable sowing depth
    const onConfirmPlant = vi.fn();
    const { container: plantContainer, unmount: unmountPlant } = render(
      <GardenProvider>
        <AddPlantDialog isOpen onDismiss={vi.fn()} onConfirm={onConfirmPlant} />
      </GardenProvider>
    );
    const depthInput = screen.getByTestId('add_custom_plant_depth_input') as HTMLInputElement;
    fireEvent.change(depthInput, { target: { value: '2.5' } });
    fireEvent.change(screen.getByTestId('add_custom_plant_name_input'), {
      target: { value: 'Must rõigas' }
    });
    const firstSymbol = screen.getByTestId('plant_icon_option_sprout');
    expect(firstSymbol.className).toContain('min-w-[44px]');
    expect(firstSymbol.className).toContain('min-h-[44px]');
    fireEvent.click(screen.getByTestId('confirm_add_custom_plant_btn'));
    expect(onConfirmPlant).toHaveBeenCalledWith(
      'Must rõigas',
      expect.any(String),
      'logo:sprout',
      60,
      25,
      2.5,
      ''
    );
    expect((await axe(plantContainer)).violations).toHaveLength(0);
    unmountPlant();

    // 3. AddTaskDialog: one-tap Today / Tomorrow / +3d presets
    const { container: taskContainer, unmount: unmountTask } = render(
      <GardenProvider>
        <AddTaskDialog isOpen onDismiss={vi.fn()} onConfirm={vi.fn()} />
      </GardenProvider>
    );
    const tomorrowBtn = screen.getByTestId('add_task_date_tomorrow');
    expect(tomorrowBtn.className).toContain('min-h-[44px]');
    fireEvent.click(tomorrowBtn);
    expect(tomorrowBtn.getAttribute('aria-pressed')).toBe('true');
    expect((await axe(taskContainer)).violations).toHaveLength(0);
    unmountTask();

    // 4. AddJournalDialog: 44px stage chips + labeled harvest yield inputs
    const { container: journalContainer } = render(
      <GardenProvider>
        <AddJournalDialog isOpen onDismiss={vi.fn()} onConfirm={vi.fn()} />
      </GardenProvider>
    );
    fireEvent.click(screen.getByTestId('add_journal_category_harvest'));
    expect(screen.getByTestId('add_journal_yield_amount_input').getAttribute('aria-label')).toBeTruthy();
    expect(screen.getByTestId('add_journal_yield_unit_select').getAttribute('aria-label')).toBeTruthy();
    expect(screen.getByTestId('add_journal_stage_0').className).toContain('min-h-[44px]');
    expect((await axe(journalContainer)).violations).toHaveLength(0);
  });

  it('polishes PublicLandingPricingScreen, EstonianCheckoutSheet, EstonianVatReceiptModal, and SocialSharePreviewCard with zero axe violations', async () => {
    // 1. PublicLandingPricingScreen 44px header CTA & clear button
    const { container: landingContainer, unmount: unmountLanding } = render(
      <PublicLandingPricingScreen
        language="en"
        isDarkMode={false}
        onEnterApp={vi.fn()}
        onOpenLegal={vi.fn()}
        onToggleLanguage={vi.fn()}
        onToggleDarkMode={vi.fn()}
      />
    );
    expect(screen.getByTestId('landing_header_open_app_btn').className).toContain('min-h-[44px]');
    expect(screen.getByTestId('landing_partner_crop_clear_btn').className).toContain('min-w-[44px]');
    expect((await axe(landingContainer)).violations).toHaveLength(0);
    unmountLanding();

    // 2. EstonianCheckoutSheet radiogroup arrow-key switching
    const { container: checkoutContainer, unmount: unmountCheckout } = render(
      <EstonianCheckoutSheet
        isOpen
        initialPlanId="pro_monthly"
        language="en"
        catalog={DEFAULT_BILLING_CATALOG}
        onClose={vi.fn()}
        onOpenLegal={vi.fn()}
      />
    );
    const monthlyRadio = screen.getByTestId('checkout_select_monthly');
    const annualRadio = screen.getByTestId('checkout_select_annual');
    expect(monthlyRadio.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(monthlyRadio, { key: 'ArrowRight' });
    expect(annualRadio.getAttribute('aria-checked')).toBe('true');
    expect((await axe(checkoutContainer)).violations).toHaveLength(0);
    unmountCheckout();

    // 3. EstonianVatReceiptModal polite copy status + axe
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    });

    const { container: receiptContainer, unmount: unmountReceipt } = render(
      <EstonianVatReceiptModal receipt={SAMPLE_RECEIPT} language="en" onClose={vi.fn()} />
    );
    fireEvent.click(screen.getByTestId('vat_receipt_copy_ref_btn'));
    await waitFor(() => {
      expect(screen.getByTestId('vat_receipt_copy_status').textContent).toContain('copied');
    });
    expect((await axe(receiptContainer)).violations).toHaveLength(0);
    unmountReceipt();

    // 4. SocialSharePreviewCard polite live copy feedback + axe
    const { container: shareContainer } = render(
      <SocialSharePreviewCard language="en" sharePath="/?pricing=1" />
    );
    fireEvent.click(screen.getByTestId('social_share_copy_link_btn'));
    await waitFor(() => {
      expect(screen.getByTestId('social_share_status').textContent).toContain('copied');
    });
    expect((await axe(shareContainer)).violations).toHaveLength(0);
  });
});

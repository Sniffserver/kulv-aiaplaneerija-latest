import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  canAddAnotherBed,
  FREE_MAX_BEDS,
  FREE_MONTHLY_CLINIC_SCANS,
  getClientEntitlements,
  LANDING_SEEN_KEY,
  markLandingSeen,
  PRO_MONTHLY_CLINIC_SCANS,
  shouldShowFirstVisitLanding
} from '../../lib/entitlements';
import { saveStoredVerifiedPlan } from '../../services/billingClient';
import { GardenProvider } from '../../context/GardenContext';
import { AddBedDialog } from '../dialogs/AddBedDialog';
import { PlantClinicPanel } from '../journal/PlantClinicPanel';
import { AppShell } from '../layout/AppShell';
import type { GardenBed, Plant } from '../../types';

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed-1',
    name: 'Kasvuhoone 1',
    type: 'greenhouse',
    x: 1,
    y: 1,
    width: 2,
    length: 4,
    height: 2.2,
    rotation: 0,
    coverType: 'greenhouse',
    notes: '',
    calculatedSunHours: 8,
    plantings: []
  }
];

const SAMPLE_PLANTS: Plant[] = [
  {
    id: 'tomato',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Solanaceae',
    icon: '🍅',
    varieties: ['Malle F1'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-01',
    spacingCm: 50,
    rowSpacingCm: 70,
    depthCm: 1,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -3,
    companionsGood: ['basiilik'],
    companionsBad: ['kartul'],
    description: 'Kasvuhoonetomat',
    isNordicSuitable: true
  }
];

describe('Round 10: Free vs. Pro Entitlements & First-Visit Landing Funnel', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '';
    vi.restoreAllMocks();
  });

  it('evaluates first-visit landing detection accurately for new, returning, and deep-linked visitors', () => {
    expect(shouldShowFirstVisitLanding({ hash: '' })).toBe(true);
    expect(shouldShowFirstVisitLanding({ hash: '#home' })).toBe(false);
    expect(shouldShowFirstVisitLanding({ hash: '#share=abc123' })).toBe(false);
    expect(shouldShowFirstVisitLanding({ hash: '#checkout-return?ref=KULV-123456' })).toBe(false);

    // Existing saved local garden data bypasses landing
    window.localStorage.setItem('kulv_beds', JSON.stringify(SAMPLE_BEDS));
    expect(shouldShowFirstVisitLanding({ hash: '' })).toBe(false);
    window.localStorage.clear();

    // Marking landing seen bypasses landing on return visits
    markLandingSeen();
    expect(window.localStorage.getItem(LANDING_SEEN_KEY)).toBe('1');
    expect(shouldShowFirstVisitLanding({ hash: '' })).toBe(false);
  });

  it('computes Free vs Pro bed allowances and falls back to Free when a stored Pro receipt is expired', () => {
    const freeEnt = getClientEntitlements(null);
    expect(freeEnt.tier).toBe('free');
    expect(freeEnt.maxBeds).toBe(FREE_MAX_BEDS);
    expect(freeEnt.monthlyClinicLimit).toBe(FREE_MONTHLY_CLINIC_SCANS);
    expect(canAddAnotherBed(0, freeEnt).allowed).toBe(true);
    expect(canAddAnotherBed(1, freeEnt).allowed).toBe(false);

    const activePro = getClientEntitlements(
      {
        planId: 'pro_annual',
        merchantReference: 'KULV-TEST-000001',
        expiresAt: '2027-06-01T00:00:00.000Z',
        verifiedAt: '2026-06-01T00:00:00.000Z'
      },
      Date.UTC(2026, 6, 1)
    );
    expect(activePro.tier).toBe('pro');
    expect(activePro.maxBeds).toBeNull();
    expect(activePro.monthlyClinicLimit).toBe(PRO_MONTHLY_CLINIC_SCANS);
    expect(canAddAnotherBed(8, activePro).allowed).toBe(true);

    const expiredPro = getClientEntitlements(
      {
        planId: 'pro_monthly',
        merchantReference: 'KULV-TEST-000002',
        expiresAt: '2026-05-01T00:00:00.000Z',
        verifiedAt: '2026-04-01T00:00:00.000Z'
      },
      Date.UTC(2026, 6, 1)
    );
    expect(expiredPro.tier).toBe('free');
    expect(canAddAnotherBed(2, expiredPro).allowed).toBe(false);
  });

  it('allows bed #1 on Free, gates bed #2 with respectful Pro callout, and unlocks bed #2+ for verified Pro users with 0 axe violations', async () => {
    const onConfirm = vi.fn();
    const onDismiss = vi.fn();
    const onOpenPricing = vi.fn();

    // Bed #1 allowed on Free (0 / 1)
    const { rerender, container } = render(
      <GardenProvider>
        <AddBedDialog
          isOpen
          currentBedCount={0}
          onDismiss={onDismiss}
          onConfirm={onConfirm}
          onOpenPricing={onOpenPricing}
        />
      </GardenProvider>
    );

    expect(screen.getByTestId('add_bed_capacity_subtitle')).toHaveTextContent(/0 \/ 1/);
    expect(screen.getByTestId('confirm_add_bed_btn')).toBeInTheDocument();
    expect(screen.queryByTestId('add_bed_pro_gate')).toBeNull();

    // Bed #2 gated on Free (1 / 1 reached)
    rerender(
      <GardenProvider>
        <AddBedDialog
          isOpen
          currentBedCount={1}
          onDismiss={onDismiss}
          onConfirm={onConfirm}
          onOpenPricing={onOpenPricing}
        />
      </GardenProvider>
    );

    expect(screen.getByTestId('add_bed_pro_gate')).toBeInTheDocument();
    expect(screen.queryByTestId('confirm_add_bed_btn')).toBeNull();
    expect(screen.getByTestId('add_bed_pro_gate')).toHaveTextContent(/100%/);

    const gateAxe = await axe(container);
    expect(gateAxe.violations).toHaveLength(0);

    fireEvent.click(screen.getByTestId('add_bed_upgrade_cta'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onOpenPricing).toHaveBeenCalledTimes(1);

    // Verified Pro unlocks bed #3+
    saveStoredVerifiedPlan({
      planId: 'pro_annual',
      merchantReference: 'KULV-PRO-123456',
      expiresAt: '2029-01-01T00:00:00.000Z',
      verifiedAt: '2026-06-01T00:00:00.000Z'
    });

    rerender(
      <GardenProvider>
        <AddBedDialog
          isOpen
          currentBedCount={4}
          onDismiss={onDismiss}
          onConfirm={onConfirm}
          onOpenPricing={onOpenPricing}
        />
      </GardenProvider>
    );

    expect(screen.queryByTestId('add_bed_pro_gate')).toBeNull();
    expect(screen.getByTestId('confirm_add_bed_btn')).toBeInTheDocument();
    expect(screen.getByTestId('add_bed_capacity_subtitle')).toHaveTextContent(/KÜLV Pro/);
  });

  it('shows live Plant Clinic quota bar and renders Pro upgrade banner when monthly quota is exhausted with 0 axe violations', async () => {
    const onOpenPricing = vi.fn();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        plan: 'free',
        used: 3,
        limit: 3,
        remaining: 0,
        monthKey: '2026-06',
        resetAt: '2026-07-01T00:00:00.000Z'
      })
    } as Response);

    const { container } = render(
      <PlantClinicPanel
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        journal={[]}
        language="et"
        onSaveJournalEntry={vi.fn()}
        onScheduleTreatmentTask={vi.fn()}
        onOpenPricing={onOpenPricing}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('clinic_quota_upgrade_banner')).toBeInTheDocument();
    });

    expect(screen.getByTestId('plant_clinic_quota_count')).toHaveTextContent('3 / 3');
    expect(screen.getByTestId('plant_clinic_analyze_btn')).toBeDisabled();

    fireEvent.click(screen.getByTestId('clinic_quota_upgrade_cta'));
    expect(onOpenPricing).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('opens the public Estonian landing page for first-time visitors on root URL and enters #home on CTA click', async () => {
    render(
      <GardenProvider>
        <AppShell />
      </GardenProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('public_landing_screen')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('landing_hero_start_free_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('desktop_sidebar')).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(LANDING_SEEN_KEY)).toBe('1');
    expect(window.location.hash).toBe('#home');
  });
});

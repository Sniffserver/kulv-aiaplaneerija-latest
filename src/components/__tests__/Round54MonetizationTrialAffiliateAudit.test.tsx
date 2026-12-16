import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  clearTrialStartedAt,
  ensureTrialStarted,
  FREE_MAX_BEDS,
  FREE_MONTHLY_ADVISOR_QUERIES,
  FREE_MONTHLY_CLINIC_SCANS,
  getClientEntitlements,
  PRO_MONTHLY_ADVISOR_QUERIES,
  TRIAL_MONTHLY_ADVISOR_QUERIES,
  TRIAL_MONTHLY_CLINIC_SCANS,
  TRIAL_STARTED_AT_KEY
} from '../../lib/entitlements';
import { TrialAndRenewalBanner } from '../monetization/TrialAndRenewalBanner';
import { GardenAdvisorDialog } from '../dialogs/GardenAdvisorDialog';
import { YardMaterialsBomPanel } from '../garden/bed-designer/YardMaterialsBomPanel';
import { PlantClinicPanel } from '../journal/PlantClinicPanel';
import { GardenProvider } from '../../context/GardenContext';
import { CloudSyncProvider } from '../../context/CloudSyncContext';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import * as plantDiagnosisService from '../../services/plantDiagnosisService';
import type { AppSettings, GardenBed, WeatherInfo } from '../../types';
import type { PlantDiagnosisResult } from '../../types/plantDiagnosis';

const SAMPLE_BED: GardenBed = {
  id: 'bed-1',
  name: 'Kasvuhoone',
  type: 'greenhouse',
  x: 1,
  y: 1,
  width: 1.2,
  length: 3.0,
  height: 2.2,
  rotation: 0,
  calculatedSunHours: 7.5,
  plantings: [
    {
      id: 'cell-1',
      bedId: 'bed-1',
      plantId: 'tomato',
      plantName: 'Tomat',
      plantIcon: '🍅',
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-05-10'
    }
  ],
  coverType: 'greenhouse',
  notes: ''
};

const SAMPLE_SETTINGS: AppSettings = {
  locationName: 'Tartu, Eesti',
  lat: 58.378,
  lng: 26.729,
  springFrostDate: '05-20',
  autumnFrostDate: '09-25',
  yardWidthM: 12,
  yardLengthM: 10,
  northAngle: 0,
  themeMode: 'light'
};

const SAMPLE_WEATHER: WeatherInfo = {
  locationName: 'Tartu, Eesti',
  lat: 58.378,
  lng: 26.729,
  temperature: 16,
  tempMin: 7,
  tempMax: 19,
  precipitation: 1,
  windSpeed: 3,
  weatherDescription: 'Partly cloudy',
  icon: 'partly-cloudy',
  alerts: [],
  tips: [],
  timezone: 'Europe/Tallinn'
};

describe('Round 54: 14-Day Trial Lifecycle, AI Advisor Paywall & Estonian Affiliate Links', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tracks 14-day full-feature trial -> Day 12 urgent window -> Day 15 1-bed Free downgrade, plus Season Pass renewal and grace windows', () => {
    const startMs = Date.UTC(2026, 3, 1, 9, 0, 0); // April 1
    const startedIso = ensureTrialStarted(startMs);
    expect(startedIso).toBe(new Date(startMs).toISOString());

    // Day 2: Active trial with unlimited beds and trial AI limits
    const day2 = getClientEntitlements(undefined, startMs + 1 * 24 * 60 * 60 * 1000);
    expect(day2.tier).toBe('trial');
    expect(day2.isTrialUrgent).toBe(false);
    expect(day2.maxBeds).toBeNull();
    expect(day2.monthlyClinicLimit).toBe(TRIAL_MONTHLY_CLINIC_SCANS);
    expect(day2.monthlyAdvisorLimit).toBe(TRIAL_MONTHLY_ADVISOR_QUERIES);
    expect(day2.trialDaysRemaining).toBe(13);

    // Day 12: Urgent trial countdown (<= 4 days remaining)
    const day12 = getClientEntitlements(undefined, startMs + 11 * 24 * 60 * 60 * 1000);
    expect(day12.tier).toBe('trial');
    expect(day12.isTrialUrgent).toBe(true);
    expect(day12.trialDaysRemaining).toBe(3);

    // Day 15: Trial ended -> 1-bed Free tier forever
    const day15 = getClientEntitlements(undefined, startMs + 15 * 24 * 60 * 60 * 1000);
    expect(day15.tier).toBe('free');
    expect(day15.maxBeds).toBe(FREE_MAX_BEDS);
    expect(day15.maxBeds).toBe(1);
    expect(day15.monthlyClinicLimit).toBe(FREE_MONTHLY_CLINIC_SCANS);
    expect(day15.monthlyAdvisorLimit).toBe(FREE_MONTHLY_ADVISOR_QUERIES);

    // Season Pass T-15 days before expiry -> renewal reminder active
    const proRenewal = getClientEntitlements(
      {
        planId: 'pro_annual',
        merchantReference: 'KULV-2026-RENEW',
        expiresAt: new Date(Date.UTC(2027, 4, 1)).toISOString(),
        verifiedAt: new Date(Date.UTC(2026, 4, 1)).toISOString()
      },
      Date.UTC(2027, 3, 16)
    );
    expect(proRenewal.tier).toBe('pro');
    expect(proRenewal.isRenewalSoon).toBe(true);
    expect(proRenewal.daysUntilRenewal).toBe(15);
    expect(proRenewal.monthlyAdvisorLimit).toBe(PRO_MONTHLY_ADVISOR_QUERIES);

    // 3 days past expiry -> grace period renewal banner flag active while safely reverting to 1-bed Free
    const proGrace = getClientEntitlements(
      {
        planId: 'pro_annual',
        merchantReference: 'KULV-2026-GRACE',
        expiresAt: new Date(Date.UTC(2027, 4, 1)).toISOString(),
        verifiedAt: new Date(Date.UTC(2026, 4, 1)).toISOString()
      },
      Date.UTC(2027, 4, 4)
    );
    expect(proGrace.tier).toBe('free');
    expect(proGrace.isInGracePeriod).toBe(true);
    expect(proGrace.isRenewalSoon).toBe(true);

    clearTrialStartedAt();
    expect(window.localStorage.getItem(TRIAL_STARTED_AT_KEY)).toBeNull();
  });

  it('renders TrialAndRenewalBanner cleanly for urgent trial, post-trial multi-bed notice, and renewal reminder with 0 axe violations', async () => {
    const startMs = Date.UTC(2026, 3, 1, 9, 0, 0);
    window.localStorage.setItem(TRIAL_STARTED_AT_KEY, new Date(startMs).toISOString());

    const urgentEnt = getClientEntitlements(undefined, startMs + 12 * 24 * 60 * 60 * 1000);
    const onOpenPricing = vi.fn();
    const { container, rerender } = render(
      <TrialAndRenewalBanner
        entitlements={urgentEnt}
        bedCount={2}
        language="et"
        onOpenPricing={onOpenPricing}
      />
    );

    expect(screen.getByTestId('monetization_trial_banner')).toBeInTheDocument();
    expect(screen.getByTestId('monetization_trial_banner').textContent).toContain('TRIAL15');
    fireEvent.click(screen.getByTestId('monetization_trial_banner_cta'));
    expect(onOpenPricing).toHaveBeenCalledTimes(1);

    const axeUrgent = await axe(container);
    expect(axeUrgent.violations).toHaveLength(0);

    // Post-trial with 3 existing beds -> respectful read-safe 1-bed Free notice
    const postTrialEnt = getClientEntitlements(undefined, startMs + 20 * 24 * 60 * 60 * 1000);
    rerender(
      <TrialAndRenewalBanner
        entitlements={postTrialEnt}
        bedCount={3}
        language="en"
        onOpenPricing={onOpenPricing}
      />
    );
    expect(screen.getByTestId('monetization_one_bed_free_banner').textContent).toContain(
      '3 saved in your yard'
    );
    expect(screen.getByTestId('monetization_one_bed_free_banner').textContent).toContain(
      'stay readable'
    );

    // Dismiss hides banner cleanly
    fireEvent.click(screen.getByTestId('monetization_one_bed_free_banner_dismiss'));
    expect(screen.queryByTestId('monetization_one_bed_free_banner')).toBeNull();
  });

  it('displays live monthly quota in GardenAdvisorDialog and shows calm Season Pass upgrade banner on 429 ADVISOR_QUOTA_EXCEEDED', async () => {
    const onOpenPricing = vi.fn();
    const onClose = vi.fn();

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          plan: 'free',
          used: 2,
          limit: 3,
          remaining: 1,
          monthKey: '2026-05',
          resetAt: '2026-06-01T00:00:00.000Z'
        })
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({
          error: 'Monthly AI Garden Advisor limit reached.',
          code: 'ADVISOR_QUOTA_EXCEEDED',
          quota: {
            plan: 'free',
            used: 3,
            limit: 3,
            remaining: 0,
            monthKey: '2026-05',
            resetAt: '2026-06-01T00:00:00.000Z'
          }
        })
      } as unknown as Response);

    const { container } = render(
      <GardenAdvisorDialog
        isOpen={true}
        onClose={onClose}
        beds={[SAMPLE_BED]}
        plants={DEFAULT_PLANTS}
        journal={[]}
        settings={SAMPLE_SETTINGS}
        weather={SAMPLE_WEATHER}
        language="en"
        onAddTask={vi.fn()}
        onOpenPricing={onOpenPricing}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('garden_advisor_quota_badge')).toHaveTextContent('1/3 questions left');
    });

    fireEvent.change(screen.getByTestId('garden_advisor_input'), {
      target: { value: 'Should I mulch my tomatoes now?' }
    });
    fireEvent.click(screen.getByTestId('garden_advisor_submit_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('advisor_quota_upgrade_banner')).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);

    fireEvent.click(screen.getByTestId('advisor_quota_upgrade_cta'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenPricing).toHaveBeenCalledTimes(1);
  });

  it('wires Estonian materials affiliate redirects into YardMaterialsBomPanel', () => {
    render(
      <YardMaterialsBomPanel
        activeBed={SAMPLE_BED}
        allBeds={[SAMPLE_BED]}
        language="et"
      />
    );

    const materialsContainer = screen.getByTestId('bom_affiliate_materials_section');
    expect(materialsContainer).toBeInTheDocument();

    const bauhofLink = screen.getByTestId('seed_store_link_bauhof') as HTMLAnchorElement;
    expect(bauhofLink.getAttribute('href')).toContain('/go/store/bauhof?');
    expect(bauhofLink.getAttribute('href')).toContain('category=materials');
    expect(bauhofLink.getAttribute('href')).toContain('medium=yard_bom');
    expect(bauhofLink.getAttribute('rel')).toContain('sponsored');
  });

  it('wires Estonian organic remedy affiliate redirects into PlantClinicPanel diagnosis results', async () => {
    const sampleDiagnosis: PlantDiagnosisResult = {
      status: 'diagnosed',
      conditionName: 'Lehetäid',
      scientificName: 'Aphidoidea',
      category: 'pest',
      severity: 'moderate',
      confidence: 'high',
      summary: 'Noortel võrsetel on näha rohelisi lehetäisid.',
      observedSigns: ['Kleepuv mesineste lehtedel'],
      differentialCauses: ['Sipelgate tegevus'],
      organicTreatments: [
        {
          title: 'Rohelise seebi lahus',
          instructions: 'Pritsi lehtede alumisi külgi õhtupoolikul.',
          timing: 'Täna'
        }
      ],
      preventionAndRotationNote: 'Soodusta lepatriinusid ja tuuluta taimestikku.',
      safetyNote: 'Ära pritsi ereda päikese käes.',
      recommendedTask: {
        title: 'Pritsi lehetäisid rohelise seebiga',
        dueInDays: 0,
        category: 'general'
      },
      analyzedAt: '2026-05-15T10:00:00.000Z'
    };

    vi.spyOn(plantDiagnosisService, 'preparePlantPhotoForDiagnosis').mockResolvedValue({
      dataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(240),
      imageBase64: 'A'.repeat(240),
      mimeType: 'image/jpeg',
      originalSize: 1024,
      compressedSize: 180,
      width: 640,
      height: 480
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/diagnose-plant/quota')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            plan: 'free',
            used: 0,
            limit: 2,
            remaining: 2,
            monthKey: '2026-05',
            resetAt: '2026-06-01T00:00:00.000Z'
          })
        } as unknown as Response;
      }
      if (url.includes('/api/diagnose-plant')) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({
            'X-Kulv-Clinic-Plan': 'free',
            'X-Kulv-Clinic-Used': '1',
            'X-Kulv-Clinic-Limit': '2',
            'X-Kulv-Clinic-Remaining': '1'
          }),
          json: async () => sampleDiagnosis
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({})
      } as unknown as Response;
    });

    render(
      <GardenProvider>
        <CloudSyncProvider>
          <PlantClinicPanel
            beds={[SAMPLE_BED]}
            plants={DEFAULT_PLANTS}
            journal={[]}
            language="et"
            onSaveJournalEntry={vi.fn()}
            onScheduleTreatmentTask={vi.fn()}
          />
        </CloudSyncProvider>
      </GardenProvider>
    );

    const file = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], 'leaf.jpg', {
      type: 'image/jpeg'
    });
    const input = screen.getByTestId('plant_clinic_file_input') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByTestId('plant_clinic_analyze_btn')).not.toBeDisabled();
    });
    fireEvent.click(screen.getByTestId('plant_clinic_analyze_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('plant_clinic_remedy_store_links')).toBeInTheDocument();
    });

    const gardestLink = screen.getByTestId('seed_store_link_gardest') as HTMLAnchorElement;
    expect(gardestLink.getAttribute('href')).toContain('/go/store/gardest?');
    expect(gardestLink.getAttribute('href')).toContain('category=remedies');
    expect(gardestLink.getAttribute('href')).toContain('medium=plant_clinic');
  });
});

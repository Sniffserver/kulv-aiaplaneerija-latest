import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  buildPerennialMilestoneKey,
  buildPerennialTaskPayload,
  buildSeasonalOrchardTaskBatch,
  detectOwnedPerennialMatches,
  ESTONIAN_PERENNIAL_PROFILES,
  getEstonianPerennialSeasonForMonth
} from '../../logic/estonianPerennialCareEngine';
import {
  buildStarterPresetPlantings,
  ESTONIAN_STARTER_GARDEN_PRESETS
} from '../../logic/starterGardenPresets';
import { OrchardPerennialCarePanel } from '../calendar/OrchardPerennialCarePanel';
import { CalendarScreen } from '../../screens/CalendarScreen';
import { PublicLandingPricingScreen } from '../../screens/PublicLandingPricingScreen';
import { EstonianCheckoutSheet } from '../monetization/EstonianCheckoutSheet';
import { HomeOnboardingChecklist } from '../onboarding/HomeOnboardingChecklist';
import { DEFAULT_BILLING_CATALOG } from '../../services/billingClient';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { GardenProvider } from '../../context/GardenContext';
import type { GardenBed, GardenEntity, Task } from '../../types';
import type { OnboardingProgressSummary } from '../../logic/onboardingPreferences';

function makeYardEntity(
  overrides: Partial<GardenEntity> & Pick<GardenEntity, 'id' | 'category' | 'subType' | 'name'>
): GardenEntity {
  return {
    layerId: 'plants',
    shapeType: 'circle',
    x: 2,
    y: 2,
    width: 2,
    length: 2,
    heightM: 3,
    rotation: 0,
    shadowCasting: true,
    locked: false,
    visible: true,
    zIndex: 10,
    createdAt: '2026-05-01T00:00:00.000Z',
    updatedAt: '2026-05-01T00:00:00.000Z',
    ...overrides
  };
}

describe('Round 48: Estonian Orchard Planner, Conversion Polish & Visual QA', () => {
  describe('Track 1: Estonian Perennial & Orchard Care Engine', () => {
    it('covers all 16 real catalog perennials, fruit trees, and berry bushes across 4 seasons', () => {
      expect(ESTONIAN_PERENNIAL_PROFILES).toHaveLength(16);
      const catalogIds = new Set(DEFAULT_PLANTS.map((p) => p.id));

      for (const profile of ESTONIAN_PERENNIAL_PROFILES) {
        expect(catalogIds.has(profile.plantId)).toBe(true);
        expect(profile.seasons).toHaveLength(4);
        expect(profile.targetPh).toMatch(/\d/);
        expect(profile.estonianVarieties.length).toBeGreaterThanOrEqual(2);
      }

      expect(getEstonianPerennialSeasonForMonth(2)).toBe('dormant_winter');
      expect(getEstonianPerennialSeasonForMonth(5)).toBe('spring_bloom');
      expect(getEstonianPerennialSeasonForMonth(7)).toBe('summer_harvest');
      expect(getEstonianPerennialSeasonForMonth(10)).toBe('autumn_prep');
    });

    it('auto-detects perennials from both GardenBeds and Yard Map entities and deduplicates scheduled tasks', () => {
      const beds: GardenBed[] = [
        {
          id: 'bed-berries',
          name: 'Marjapeenar',
          type: 'raisedBed',
          width: 1.2,
          length: 3,
          height: 0.3,
          coverType: 'none',
          calculatedSunHours: 7,
          x: 0,
          y: 0,
          rotation: 0,
          plantings: [
            {
              id: 'c1',
              bedId: 'bed-berries',
              plantId: 'mustikas',
              plantName: 'Kultuurmustikas',
              plantIcon: '🫐',
              gridX: 0,
              gridY: 0,
              year: 2026,
              dateAdded: '2026-05-01'
            },
            {
              id: 'c2',
              bedId: 'bed-berries',
              plantId: 'tomat',
              plantName: 'Tomat',
              plantIcon: '🍅',
              gridX: 1,
              gridY: 0,
              year: 2026,
              dateAdded: '2026-05-01'
            }
          ],
          notes: ''
        }
      ];

      const yardEntities: GardenEntity[] = [
        makeYardEntity({
          id: 'ent-apple',
          category: 'tree',
          subType: 'apple_tree',
          name: 'Vana õunapuu "Valge klaar"'
        }),
        makeYardEntity({
          id: 'ent-berry',
          category: 'shrub',
          subType: 'berry_bush',
          name: 'Must sõstar "Pamjati Vavilova"'
        }),
        makeYardEntity({
          id: 'ent-rasp',
          category: 'shrub',
          subType: 'raspberry_row',
          name: 'Vaarikarida'
        })
      ];

      const matches = detectOwnedPerennialMatches(beds, yardEntities);
      expect(matches.has('mustikas')).toBe(true);
      expect(matches.has('ounapuu')).toBe(true);
      expect(matches.has('mustsorstar')).toBe(true);
      expect(matches.has('vaarikas')).toBe(true);
      expect(matches.has('tomat')).toBe(false);

      const appleProfile = ESTONIAN_PERENNIAL_PROFILES.find((p) => p.plantId === 'ounapuu')!;
      const springTask = appleProfile.seasons.find((s) => s.season === 'spring_bloom')!;
      const payload = buildPerennialTaskPayload(appleProfile, springTask, 2026, 'et');
      expect(payload.milestoneKey).toBe(buildPerennialMilestoneKey('ounapuu', 'spring_bloom', 2026));
      expect(payload.dueDate).toMatch(/^2026-\d{2}-\d{2}$/);

      const existingKeys = new Set<string>([payload.milestoneKey]);
      const ownedProfiles = ESTONIAN_PERENNIAL_PROFILES.filter((p) => matches.has(p.plantId));
      const batch = buildSeasonalOrchardTaskBatch({
        profiles: ownedProfiles,
        season: 'spring_bloom',
        year: 2026,
        language: 'et',
        existingMilestoneKeys: existingKeys
      });

      expect(batch.some((item) => item.plantId === 'ounapuu')).toBe(false);
      expect(batch.some((item) => item.plantId === 'mustikas')).toBe(true);
      expect(batch.some((item) => item.plantId === 'vaarikas')).toBe(true);
    });

    it('OrchardPerennialCarePanel prioritizes garden matches, filters by cultivar, schedules tasks, and passes axe', async () => {
      const onAddTasksBatch = vi.fn();
      const yardEntities: GardenEntity[] = [
        makeYardEntity({
          id: 'ent-apple',
          category: 'tree',
          subType: 'apple_tree',
          name: 'Vana õunapuu "Valge klaar"'
        })
      ];

      const { container, rerender } = render(
        <OrchardPerennialCarePanel
          beds={[]}
          yardEntities={yardEntities}
          tasks={[]}
          currentMonth={5}
          currentYear={2026}
          language="et"
          onAddTasksBatch={onAddTasksBatch}
        />
      );

      expect(screen.getByTestId('orchard_perennial_care_panel')).toBeTruthy();
      expect(screen.getByTestId('orchard_owned_marker_ounapuu')).toBeTruthy();
      expect(screen.getByTestId('orchard_detected_count').textContent).toContain('1 / 16');

      // Search by Estonian blueberry cultivar "Northblue"
      const searchInput = screen.getByTestId('orchard_search_input');
      fireEvent.change(searchInput, { target: { value: 'Northblue' } });
      expect(screen.getByTestId('orchard_card_mustikas')).toBeTruthy();
      expect(screen.getByTestId('orchard_card_mustikas').textContent).toContain('pH 4.2–4.8');
      expect(screen.queryByTestId('orchard_card_ounapuu')).toBeNull();

      // Clear search and filter by Berries
      fireEvent.click(screen.getByTestId('orchard_search_clear_btn'));
      fireEvent.click(screen.getByTestId('orchard_group_berry_bush'));
      expect(screen.getByTestId('orchard_card_mustikas')).toBeTruthy();
      expect(screen.queryByTestId('orchard_card_ounapuu')).toBeNull();

      // Reset to All and schedule owned batch
      fireEvent.click(screen.getByTestId('orchard_group_all'));
      fireEvent.click(screen.getByTestId('orchard_schedule_owned_batch_btn'));
      expect(onAddTasksBatch).toHaveBeenCalledTimes(1);
      const scheduledBatch = onAddTasksBatch.mock.calls[0][0];
      expect(scheduledBatch).toHaveLength(1);
      expect(scheduledBatch[0].plantId).toBe('ounapuu');

      // Re-render with scheduled task and verify synced state
      const syncedTasks: Task[] = [
        {
          id: 'task-1',
          title: scheduledBatch[0].title,
          dueDate: scheduledBatch[0].dueDate,
          completed: false,
          category: scheduledBatch[0].category,
          plantId: scheduledBatch[0].plantId,
          milestoneKey: scheduledBatch[0].milestoneKey,
          createdAt: '2026-05-01T00:00:00.000Z'
        }
      ];

      rerender(
        <OrchardPerennialCarePanel
          beds={[]}
          yardEntities={yardEntities}
          tasks={syncedTasks}
          currentMonth={5}
          currentYear={2026}
          language="et"
          onAddTasksBatch={onAddTasksBatch}
        />
      );

      expect(
        (screen.getByTestId('orchard_schedule_btn_ounapuu') as HTMLButtonElement).disabled
      ).toBe(true);

      const results = await axe(container);
      expect(results.violations).toHaveLength(0);
    });

    it('CalendarScreen Care tab switches cleanly between Watering & Beds and Orchard & Berries', async () => {
      render(
        <GardenProvider>
          <CalendarScreen />
        </GardenProvider>
      );

      fireEvent.click(screen.getByTestId('calendar_tab_care'));
      expect(screen.getByTestId('care_subtab_watering')).toBeTruthy();
      expect(screen.getByTestId('care_subtab_orchard')).toBeTruthy();

      fireEvent.click(screen.getByTestId('care_subtab_orchard'));
      await waitFor(() => {
        expect(screen.getByTestId('orchard_perennial_care_panel')).toBeTruthy();
      });

      fireEvent.click(screen.getByTestId('care_subtab_watering'));
      await waitFor(() => {
        expect(screen.queryByTestId('orchard_perennial_care_panel')).toBeNull();
      });
    });
  });

  describe('Track 2: Public Landing, Estonian Pro Checkout & Starter Garden Onboarding', () => {
    it('PublicLandingPricingScreen displays Estonian proof strip, dynamic Free vs Pro matrix, and passes axe', async () => {
      const { container } = render(
        <PublicLandingPricingScreen
          language="et"
          isDarkMode={false}
          onEnterApp={vi.fn()}
          onOpenLegal={vi.fn()}
          onToggleLanguage={vi.fn()}
          onToggleDarkMode={vi.fn()}
        />
      );

      const proofStrip = screen.getByTestId('landing_estonia_proof_strip');
      expect(proofStrip.textContent).toContain('73');
      expect(proofStrip.textContent).toContain('13');
      expect(proofStrip.textContent).toContain('100%');

      const matrix = screen.getByTestId('pricing_comparison_matrix');
      expect(matrix.textContent).toContain('73 kultuuri · 16 püsikut');
      expect(matrix.textContent).toContain('29,00');

      fireEvent.click(screen.getByTestId('pricing_toggle_monthly'));
      expect(matrix.textContent).toContain('5,90');

      const results = await axe(container);
      expect(results.violations).toHaveLength(0);
    });

    it('EstonianCheckoutSheet renders accessible inline validation alerts, VAT assurance, and passes axe', async () => {
      const { container } = render(
        <EstonianCheckoutSheet
          isOpen
          initialPlanId="pro_annual"
          language="et"
          catalog={DEFAULT_BILLING_CATALOG}
          onClose={vi.fn()}
          onOpenLegal={vi.fn()}
        />
      );

      expect(screen.getByTestId('checkout_vat_assurance')).toBeTruthy();

      // Submit empty email -> inline email validation alert & aria-invalid
      fireEvent.click(screen.getByTestId('checkout_submit_btn'));
      expect(screen.getByTestId('checkout_email_inline_error')).toBeTruthy();
      expect(
        screen.getByTestId('checkout_email_input').getAttribute('aria-invalid')
      ).toBe('true');

      // Enter valid email without consent checkboxes -> inline consent validation alert
      fireEvent.change(screen.getByTestId('checkout_email_input'), {
        target: { value: 'aednik@kulv.ee' }
      });
      expect(screen.queryByTestId('checkout_email_inline_error')).toBeNull();

      fireEvent.click(screen.getByTestId('checkout_submit_btn'));
      expect(screen.getByTestId('checkout_consent_inline_error')).toBeTruthy();

      const results = await axe(container);
      expect(results.violations).toHaveLength(0);
    });

    it('starterGardenPresets and HomeOnboardingChecklist offer non-destructive Estonian starter templates and pass axe', async () => {
      expect(ESTONIAN_STARTER_GARDEN_PRESETS).toHaveLength(3);
      const familyPreset = ESTONIAN_STARTER_GARDEN_PRESETS.find(
        (preset) => preset.id === 'family_raised_beds'
      )!;
      expect(familyPreset.beds).toHaveLength(2);
      const plantings = buildStarterPresetPlantings({
        bedId: 'bed-starter-1',
        plantIds: familyPreset.beds[0].plantIds,
        catalogPlants: DEFAULT_PLANTS,
        year: 2026,
        todayIso: '2026-05-01'
      });
      expect(plantings).toHaveLength(4);
      expect(plantings[0].bedId).toBe('bed-starter-1');

      const onApplyStarterPreset = vi.fn();
      const onOpenGardenAfterPreset = vi.fn();
      const progress: OnboardingProgressSummary = {
        completedCount: 1,
        totalCount: 3,
        isAllComplete: false,
        milestones: [
          {
            id: 'location',
            titleEt: 'Vali Eesti piirkond',
            titleEn: 'Choose Estonian region',
            descriptionEt: 'Täpsed öökülmaaknad.',
            descriptionEn: 'Accurate frost windows.',
            actionEt: 'Ava seaded',
            actionEn: 'Open settings',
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
          }
        ]
      };

      const { container } = render(
        <HomeOnboardingChecklist
          progress={progress}
          language="et"
          existingBedCount={1}
          appliedPresetNotice="Lisatud 2 uut peenart mallist „Pere kõrgpeenrad“."
          onAction={vi.fn()}
          onStartTour={vi.fn()}
          onDismiss={vi.fn()}
          onApplyStarterPreset={onApplyStarterPreset}
          onOpenGardenAfterPreset={onOpenGardenAfterPreset}
        />
      );

      expect(screen.getByTestId('onboarding_starter_presets')).toBeTruthy();
      expect(screen.getByTestId('onboarding_preset_applied_notice')).toBeTruthy();

      fireEvent.click(screen.getByTestId('onboarding_preset_btn_family_raised_beds'));
      expect(onApplyStarterPreset).toHaveBeenCalledWith('family_raised_beds');

      fireEvent.click(screen.getByTestId('onboarding_preset_open_garden_btn'));
      expect(onOpenGardenAfterPreset).toHaveBeenCalledTimes(1);

      const results = await axe(container);
      expect(results.violations).toHaveLength(0);
    });
  });
});

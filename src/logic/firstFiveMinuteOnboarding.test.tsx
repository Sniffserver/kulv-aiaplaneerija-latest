import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  computeOnboardingMilestones,
  loadOnboardingPrefs,
  markOnboardingLocationConfirmed,
  saveOnboardingPrefs
} from './onboardingPreferences';
import {
  buildFrostTunedStarterTasks,
  getRecommendedSpringCropsForBedType
} from './starterGardenPresets';
import { isUntouchedDefaultDemoState } from './firstRunAndDrafts';
import { ESTONIAN_COUNTY_PROFILES } from './estonianRegions';
import { DEFAULT_PLANTS } from '../data/defaultPlants';
import { INITIAL_BEDS, INITIAL_TASKS } from '../data/defaultData';
import { HomeQuickSetupCard } from '../components/onboarding/HomeQuickSetupCard';
import { AddBedDialog } from '../components/dialogs/AddBedDialog';
import { GardenProvider } from '../context/GardenContext';

describe('First-5-Minute Onboarding & Frost-Tuned Starter Flow', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  describe('Honest onboarding milestones', () => {
    it('stays at 0/3 on default Tallinn settings until county is explicitly confirmed', () => {
      const progress = computeOnboardingMilestones({
        settings: { locationName: 'Tallinn, Eesti', springFrostDate: '05-20' },
        beds: [],
        tasks: [],
        journal: [],
        locationConfirmed: false
      });

      expect(progress.completedCount).toBe(0);
      expect(progress.totalCount).toBe(3);
      expect(progress.milestones.find((m) => !m.completed)?.id).toBe('location');
      expect(progress.isAllComplete).toBe(false);
    });

    it('advances step by step as county is confirmed, first bed is created, and first sowing task appears', () => {
      const step1 = computeOnboardingMilestones({
        settings: { locationName: 'Tartu, Tartumaa', springFrostDate: '05-24' },
        beds: [],
        tasks: [],
        journal: [],
        locationConfirmed: true
      });
      expect(step1.completedCount).toBe(1);
      expect(step1.milestones.find((m) => !m.completed)?.id).toBe('bed');

      const step2 = computeOnboardingMilestones({
        settings: { locationName: 'Tartu, Tartumaa', springFrostDate: '05-24' },
        beds: [INITIAL_BEDS[0]],
        tasks: [],
        journal: [],
        locationConfirmed: true
      });
      expect(step2.completedCount).toBe(2);
      expect(step2.milestones.find((m) => !m.completed)?.id).toBe('activity');

      const step3 = computeOnboardingMilestones({
        settings: { locationName: 'Tartu, Tartumaa', springFrostDate: '05-24' },
        beds: [INITIAL_BEDS[0]],
        tasks: [INITIAL_TASKS[0]],
        journal: [],
        locationConfirmed: true
      });
      expect(step3.completedCount).toBe(3);
      expect(step3.isAllComplete).toBe(true);
      expect(step3.milestones.find((m) => !m.completed)).toBeUndefined();
    });

    it('persists confirmed county in onboarding preferences', () => {
      saveOnboardingPrefs({ checklistDismissed: false, tourCompleted: false });
      const updated = markOnboardingLocationConfirmed('Tartumaa');
      expect(updated.locationConfirmed).toBe(true);
      expect(updated.confirmedCounty).toBe('Tartumaa');
      expect(loadOnboardingPrefs().locationConfirmed).toBe(true);
      expect(loadOnboardingPrefs().confirmedCounty).toBe('Tartumaa');
    });
  });

  describe('Frost-tuned starter sowing task generator', () => {
    it('schedules earlier sowing dates in milder Saaremaa than inland Jõgevamaa', () => {
      const saaremaaTasks = buildFrostTunedStarterTasks({
        bedId: 'bed-saar',
        bedName: 'Kõrgpeenar',
        coverType: 'none',
        plantIds: ['tomat', 'porgand', 'lehtsalat'],
        catalogPlants: DEFAULT_PLANTS,
        springFrostDate: '05-05',
        todayIso: '2026-02-15',
        language: 'et'
      });

      const jogevaTasks = buildFrostTunedStarterTasks({
        bedId: 'bed-jogeva',
        bedName: 'Kõrgpeenar',
        coverType: 'none',
        plantIds: ['tomat', 'porgand', 'lehtsalat'],
        catalogPlants: DEFAULT_PLANTS,
        springFrostDate: '05-24',
        todayIso: '2026-02-15',
        language: 'et'
      });

      expect(saaremaaTasks).toHaveLength(3);
      expect(jogevaTasks).toHaveLength(3);
      expect(saaremaaTasks[0].dueDate < jogevaTasks[0].dueDate).toBe(true);
      expect(saaremaaTasks[1].dueDate < jogevaTasks[1].dueDate).toBe(true);
    });

    it('shifts greenhouse and fleece beds earlier and deduplicates existing pending tasks', () => {
      const openTasks = buildFrostTunedStarterTasks({
        bedId: 'bed-1',
        bedName: 'Avamaa',
        coverType: 'none',
        plantIds: ['lehtsalat', 'redis'],
        catalogPlants: DEFAULT_PLANTS,
        springFrostDate: '05-20',
        todayIso: '2026-02-15',
        language: 'en'
      });

      const fleeceTasks = buildFrostTunedStarterTasks({
        bedId: 'bed-1',
        bedName: 'Katteloor',
        coverType: 'fleece',
        plantIds: ['lehtsalat', 'redis'],
        catalogPlants: DEFAULT_PLANTS,
        springFrostDate: '05-20',
        todayIso: '2026-02-15',
        language: 'en'
      });

      expect(fleeceTasks[0].dueDate < openTasks[0].dueDate).toBe(true);

      const deduped = buildFrostTunedStarterTasks({
        bedId: 'bed-1',
        bedName: 'Katteloor',
        coverType: 'fleece',
        plantIds: ['lehtsalat', 'redis'],
        catalogPlants: DEFAULT_PLANTS,
        springFrostDate: '05-20',
        todayIso: '2026-02-15',
        language: 'en',
        existingTasks: [
          {
            id: 'existing-1',
            title: fleeceTasks[0].title,
            dueDate: fleeceTasks[0].dueDate,
            category: fleeceTasks[0].category,
            completed: false,
            bedId: 'bed-1',
            plantId: fleeceTasks[0].plantId,
            createdAt: '2026-02-15T08:00:00.000Z'
          }
        ]
      });

      expect(deduped).toHaveLength(1);
      expect(deduped[0].plantId).not.toBe(fleeceTasks[0].plantId);
    });

    it('returns curated spring crops per bed type', () => {
      const greenhouseCrops = getRecommendedSpringCropsForBedType('greenhouse', DEFAULT_PLANTS);
      const raisedCrops = getRecommendedSpringCropsForBedType('raisedBed', DEFAULT_PLANTS);
      expect(greenhouseCrops.length).toBeGreaterThanOrEqual(4);
      expect(greenhouseCrops.some((p) => p.id === 'tomat')).toBe(true);
      expect(raisedCrops.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('Untouched demo state detector', () => {
    it('identifies untouched bundled demo state and protects customized gardens', () => {
      const defaultBedIds = INITIAL_BEDS.map((b) => b.id);
      const defaultTaskIds = INITIAL_TASKS.map((t) => t.id);

      expect(
        isUntouchedDefaultDemoState({
          beds: INITIAL_BEDS,
          tasks: INITIAL_TASKS,
          defaultBedIds,
          defaultTaskIds
        })
      ).toBe(true);

      expect(
        isUntouchedDefaultDemoState({
          beds: [...INITIAL_BEDS, { ...INITIAL_BEDS[0], id: 'user-bed-1', name: 'Minu peenar' }],
          tasks: INITIAL_TASKS,
          defaultBedIds,
          defaultTaskIds
        })
      ).toBe(false);

      expect(
        isUntouchedDefaultDemoState({
          beds: INITIAL_BEDS,
          tasks: [
            ...INITIAL_TASKS,
            {
              id: 'task_frost_auto_1',
              title: 'Kata avamaataimed kattelooriga',
              dueDate: '2026-05-01',
              category: 'general',
              completed: false,
              source: 'milestone',
              scheduleSource: 'weather_based',
              automationRuleId: 'weather_frost_risk_eval',
              createdAt: '2026-05-01'
            }
          ],
          defaultBedIds,
          defaultTaskIds
        })
      ).toBe(true);

      expect(
        isUntouchedDefaultDemoState({
          beds: INITIAL_BEDS,
          tasks: [
            ...INITIAL_TASKS,
            {
              id: 'user-task-1',
              title: 'Külva herned',
              dueDate: '2026-04-20',
              category: 'sow',
              completed: false,
              createdAt: '2026-02-15T08:00:00.000Z'
            }
          ],
          defaultBedIds,
          defaultTaskIds
        })
      ).toBe(false);
    });
  });

  describe('HomeQuickSetupCard UI & Accessibility', () => {
    it('lets user confirm Estonian county, pick a starter template, and passes axe audit', async () => {
      const onConfirmCounty = vi.fn();
      const onApplyStarterPreset = vi.fn();
      const onTriggerCreateFirstBed = vi.fn();
      const onTriggerSampleGarden = vi.fn();

      const { container, rerender } = render(
        <HomeQuickSetupCard
          langCode="et"
          activeCounty={ESTONIAN_COUNTY_PROFILES.Harjumaa}
          locationConfirmed={false}
          onConfirmCounty={onConfirmCounty}
          onApplyStarterPreset={onApplyStarterPreset}
          onTriggerCreateFirstBed={onTriggerCreateFirstBed}
          onTriggerSampleGarden={onTriggerSampleGarden}
        />
      );

      expect(screen.getByTestId('quick_setup_step_progress').textContent).toBe('0 / 2');

      fireEvent.click(screen.getByTestId('quick_setup_county_chip_Tartumaa'));
      expect(onConfirmCounty).toHaveBeenCalledWith(ESTONIAN_COUNTY_PROFILES.Tartumaa);

      rerender(
        <HomeQuickSetupCard
          langCode="et"
          activeCounty={ESTONIAN_COUNTY_PROFILES.Tartumaa}
          locationConfirmed={true}
          onConfirmCounty={onConfirmCounty}
          onApplyStarterPreset={onApplyStarterPreset}
          onTriggerCreateFirstBed={onTriggerCreateFirstBed}
          onTriggerSampleGarden={onTriggerSampleGarden}
        />
      );

      expect(screen.getByTestId('quick_setup_step_progress').textContent).toBe('1 / 2');
      expect(screen.getByTestId('quick_setup_confirmed_county_summary')).toBeTruthy();

      fireEvent.click(screen.getByTestId('quick_setup_preset_btn_family_raised_beds'));
      expect(onApplyStarterPreset).toHaveBeenCalledWith('family_raised_beds');

      fireEvent.click(screen.getByTestId('home_create_first_bed_btn'));
      expect(onTriggerCreateFirstBed).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByTestId('home_view_sample_garden_btn'));
      expect(onTriggerSampleGarden).toHaveBeenCalledTimes(1);

      const results = await axe(container);
      expect(results.violations).toHaveLength(0);
    });
  });

  describe('AddBedDialog optional starter spring crops & Accessibility', () => {
    it('passes starter crops and auto-create task flag only when spring crops are selected, with zero axe violations', async () => {
      const onConfirm = vi.fn();
      const { container } = render(
        <GardenProvider>
          <AddBedDialog
            isOpen={true}
            currentBedCount={0}
            onDismiss={vi.fn()}
            onConfirm={onConfirm}
          />
        </GardenProvider>
      );

      const section = await screen.findByTestId('add_bed_starter_crops_section');
      expect(section).toBeTruthy();

      const cropButton = await screen.findByTestId('add_bed_starter_crop_lehtsalat');
      fireEvent.click(cropButton);
      expect(cropButton.getAttribute('aria-pressed')).toBe('true');

      const autoTasksCheckbox = screen.getByTestId('add_bed_auto_tasks_checkbox') as HTMLInputElement;
      expect(autoTasksCheckbox.checked).toBe(true);

      const results = await axe(container);
      expect(results.violations).toHaveLength(0);

      fireEvent.click(screen.getByTestId('confirm_add_bed_btn'));
      expect(onConfirm).toHaveBeenCalledTimes(1);
      expect(onConfirm.mock.calls[0][7]).toEqual({
        plantIds: ['lehtsalat'],
        autoCreateTasks: true
      });
    });
  });
});

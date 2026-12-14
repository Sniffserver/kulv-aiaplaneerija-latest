import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  buildCompostTaskPayload,
  buildSoilAmendmentTaskPayload,
  calculateOrganicDoseForBed,
  detectYardCompostSources,
  ESTONIAN_ORGANIC_FERTILIZERS,
  evaluateBedSoilHealth,
  evaluateCompostBatch,
  getRegionalSoilBaseline
} from '../../logic/estonianSoilCompostEngine';
import { useSoilCareStore } from '../../stores/soilCareStore';
import { SoilCompostCarePanel } from '../calendar/SoilCompostCarePanel';
import { CalendarScreen } from '../../screens/CalendarScreen';
import { GardenProvider } from '../../context/GardenContext';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { validateGardenBackup } from '../../lib/validation/backupSchema';
import { INITIAL_SETTINGS } from '../../data/defaultData';
import type { CompostBatch, GardenBed, GardenEntity, SoilCheckRecord } from '../../types';

function makeBed(overrides: Partial<GardenBed> & Pick<GardenBed, 'id' | 'name'>): GardenBed {
  return {
    type: 'raisedBed',
    x: 0,
    y: 0,
    width: 1.2,
    length: 3.0,
    height: 0.3,
    rotation: 0,
    coverType: 'none',
    notes: '',
    plantings: [],
    calculatedSunHours: 7,
    ...overrides
  };
}

function makeCompostBinEntity(): GardenEntity {
  return {
    id: 'ent_compost_1',
    name: 'Kuumkomposter aianurgas',
    category: 'structure',
    subType: 'compost_bin',
    x: 1,
    y: 1,
    width: 1,
    length: 1,
    heightM: 1,
    rotation: 0,
    shapeType: 'rectangle',
    shadowCasting: false,
    zIndex: 5,
    visible: true,
    createdAt: '2026-05-01T00:00:00.000Z',
    updatedAt: '2026-05-01T00:00:00.000Z'
  };
}

describe('Round 49: Estonian Soil Health, Compost Batching & Organic Fertilizer Tracker', () => {
  beforeEach(() => {
    useSoilCareStore.getState().resetSoilCareState();
  });

  describe('Pure Estonian Soil, Compost & Organic Fertilizer Engine', () => {
    it('evaluates regional Estonian pH baselines and bed soil compatibility with area-scaled lime/peat dosing', () => {
      expect(getRegionalSoilBaseline('islands').estimatedPh).toBeGreaterThan(
        getRegionalSoilBaseline('southeast').estimatedPh
      );

      const vegBed = makeBed({
        id: 'bed-veg',
        name: 'Kapsa- ja porgandipeenar',
        width: 1.2,
        length: 3.0, // 3.6 m²
        plantings: [
          {
            id: 'c1',
            bedId: 'bed-veg',
            plantId: 'tomat',
            plantName: 'Tomat',
            plantIcon: '🍅',
            gridX: 0,
            gridY: 0,
            year: 2026,
            dateAdded: '2026-05-01'
          }
        ]
      });

      const acidicCheck: SoilCheckRecord = {
        id: 'chk-1',
        bedId: 'bed-veg',
        date: '2026-05-01',
        ph: 5.1,
        texture: 'clay',
        moistureFeel: 'balanced',
        organicMatter: 'medium'
      };

      const acidicReport = evaluateBedSoilHealth({
        bed: vegBed,
        plants: DEFAULT_PLANTS,
        soilChecks: [acidicCheck],
        feedLogs: [],
        region: 'southeast'
      });

      expect(acidicReport.status).toBe('too_acidic');
      expect(acidicReport.areaM2).toBe(3.6);
      expect(acidicReport.amendmentTitleEt).toContain('Dolomiidijahu');
      expect(acidicReport.estimatedDoseLabel).toBeTruthy();

      const blueberryBed = makeBed({
        id: 'bed-blue',
        name: 'Mustikapeenar',
        width: 1.0,
        length: 2.0,
        plantings: [
          {
            id: 'c2',
            bedId: 'bed-blue',
            plantId: 'mustikas',
            plantName: 'Kultuurmustikas',
            plantIcon: '🫐',
            gridX: 0,
            gridY: 0,
            year: 2026,
            dateAdded: '2026-05-01'
          }
        ]
      });

      const alkalineForBlueberry: SoilCheckRecord = {
        id: 'chk-2',
        bedId: 'bed-blue',
        date: '2026-05-01',
        ph: 6.9,
        texture: 'loam',
        moistureFeel: 'balanced',
        organicMatter: 'medium'
      };

      const blueberryReport = evaluateBedSoilHealth({
        bed: blueberryBed,
        plants: DEFAULT_PLANTS,
        soilChecks: [alkalineForBlueberry],
        feedLogs: [],
        region: 'islands'
      });

      expect(blueberryReport.status).toBe('too_alkaline');
      expect(blueberryReport.amendmentTitleEt).toContain('kõrgsooturvas');

      const task = buildSoilAmendmentTaskPayload(acidicReport, '2026-05-02', 2026, 'et');
      expect(task.milestoneKey).toBe('soil-check:bed-veg:too_acidic:2026');
    });

    it('evaluates compost C:N ratio, detects Yard Map compost bins, and builds deduplicated turning tasks', () => {
      const wetBatch: CompostBatch = {
        id: 'batch-1',
        name: 'Kuumkomposter #1',
        method: 'thermocomposter',
        stage: 'active_heating',
        startedAt: '2026-04-01',
        lastTurnedAt: '2026-04-15',
        greenParts: 6,
        brownParts: 1,
        moistureStatus: 'wet_odorous',
        materials: ['grass_clippings', 'kitchen_scraps']
      };

      const evalWet = evaluateCompostBatch(wetBatch, '2026-05-02', 5);
      expect(evalWet.balanceStatus).toBe('nitrogen_heavy');
      expect(evalWet.turnDue).toBe(true);
      expect(evalWet.moistureAdviceEt).toContain('märg');

      const sources = detectYardCompostSources([], [makeCompostBinEntity()]);
      expect(sources).toHaveLength(1);
      expect(sources[0].kind).toBe('yard_bin');

      const task = buildCompostTaskPayload(wetBatch, '2026-05-02', 2026, 5, 'et');
      expect(task.milestoneKey).toBe('compost-turn:batch-1:2026-05');
    });

    it('calculates area-scaled Estonian organic fertilizer doses and enforces crop/seasonal safety warnings', () => {
      expect(ESTONIAN_ORGANIC_FERTILIZERS).toHaveLength(8);
      const woodAsh = ESTONIAN_ORGANIC_FERTILIZERS.find((f) => f.id === 'puutuhk')!;
      const nettleTea = ESTONIAN_ORGANIC_FERTILIZERS.find((f) => f.id === 'nogesevirts')!;
      const manure = ESTONIAN_ORGANIC_FERTILIZERS.find((f) => f.id === 'kodusonnik')!;

      const blueberryCarrotBed = makeBed({
        id: 'bed-mixed',
        name: 'Marja- ja porgandipeenar',
        width: 1.0,
        length: 4.0, // 4.0 m²
        plantings: [
          {
            id: 'm1',
            bedId: 'bed-mixed',
            plantId: 'mustikas',
            plantName: 'Kultuurmustikas',
            plantIcon: '🫐',
            gridX: 0,
            gridY: 0,
            year: 2026,
            dateAdded: '2026-05-01'
          },
          {
            id: 'm2',
            bedId: 'bed-mixed',
            plantId: 'porgand',
            plantName: 'Porgand',
            plantIcon: '🥕',
            gridX: 1,
            gridY: 0,
            year: 2026,
            dateAdded: '2026-05-01'
          }
        ]
      });

      const ashCalc = calculateOrganicDoseForBed({
        fertilizer: woodAsh,
        bed: blueberryCarrotBed,
        currentMonth: 6
      });
      expect(ashCalc.formattedDose).toBe('480 g');
      expect(ashCalc.warningsEt.length).toBeGreaterThan(0);

      const manureCalc = calculateOrganicDoseForBed({
        fertilizer: manure,
        bed: blueberryCarrotBed,
        currentMonth: 5
      });
      expect(manureCalc.warningsEt.length).toBeGreaterThan(0);

      const lateNettleCalc = calculateOrganicDoseForBed({
        fertilizer: nettleTea,
        bed: blueberryCarrotBed,
        currentMonth: 8
      });
      expect(lateNettleCalc.warningsEt.length).toBeGreaterThan(0);
    });

    it('validates soilCare inside GardenBackup JSON schema cleanly', () => {
      const store = useSoilCareStore.getState();
      store.addSoilCheck({
        bedId: 'bed-1',
        date: '2026-05-01',
        ph: 6.4,
        texture: 'sandy_loam',
        moistureFeel: 'balanced',
        organicMatter: 'rich'
      });
      store.addCompostBatch({
        name: 'Komposter',
        method: 'thermocomposter',
        stage: 'active_heating',
        startedAt: '2026-05-01',
        greenParts: 2,
        brownParts: 3,
        moistureStatus: 'ideal',
        materials: ['kitchen_scraps', 'autumn_leaves']
      });
      store.addFeedLog({
        bedId: 'bed-1',
        fertilizerId: 'nogesevirts',
        date: '2026-05-01',
        amountLabel: '5.4 L'
      });

      const backupJson = JSON.stringify({
        version: '2.0.0',
        exportedAt: '2026-05-01T10:00:00.000Z',
        appName: 'KÜLV',
        settings: INITIAL_SETTINGS,
        beds: [],
        journal: [],
        tasks: [],
        soilCare: useSoilCareStore.getState().getSoilCareSnapshot()
      });

      const validation = validateGardenBackup(backupJson);
      expect(validation.success).toBe(true);
      expect(validation.data?.soilCare?.soilChecks).toHaveLength(1);
      expect(validation.data?.soilCare?.compostBatches).toHaveLength(1);
      expect(validation.data?.soilCare?.feedLogs).toHaveLength(1);
    });
  });

  describe('Interactive SoilCompostCarePanel & CalendarScreen Integration', () => {
    it('supports full soil pH logging, compost batch management, organic fertilizer logging, and passes axe on all 3 tabs', async () => {
      const onAddTasksBatch = vi.fn();
      const beds: GardenBed[] = [
        makeBed({
          id: 'bed-tomato',
          name: 'Kasvuhoone tomatipeenar',
          width: 1.2,
          length: 3.0,
          plantings: [
            {
              id: 'p1',
              bedId: 'bed-tomato',
              plantId: 'tomat',
              plantName: 'Tomat',
              plantIcon: '🍅',
              gridX: 0,
              gridY: 0,
              year: 2026,
              dateAdded: '2026-05-01'
            }
          ]
        }),
        makeBed({
          id: 'bed-berry',
          name: 'Mustikapeenar',
          width: 1.0,
          length: 2.0,
          plantings: [
            {
              id: 'p2',
              bedId: 'bed-berry',
              plantId: 'mustikas',
              plantName: 'Kultuurmustikas',
              plantIcon: '🫐',
              gridX: 0,
              gridY: 0,
              year: 2026,
              dateAdded: '2026-05-01'
            }
          ]
        })
      ];

      const { container } = render(
        <SoilCompostCarePanel
          beds={beds}
          plants={DEFAULT_PLANTS}
          yardEntities={[makeCompostBinEntity()]}
          tasks={[]}
          region="southeast"
          todayIso="2026-05-15"
          currentMonth={5}
          currentYear={2026}
          language="et"
          onAddTasksBatch={onAddTasksBatch}
        />
      );

      // 1. Bed Soil & pH flow
      expect(screen.getByTestId('soil_ph_section')).toBeTruthy();
      fireEvent.click(screen.getByTestId('soil_log_btn_bed-tomato'));
      fireEvent.change(screen.getByTestId('soil_ph_input_bed-tomato'), {
        target: { value: '9.8' }
      });
      fireEvent.click(screen.getByTestId('soil_save_btn_bed-tomato'));
      expect(screen.getByTestId('soil_form_error')).toBeTruthy();

      fireEvent.change(screen.getByTestId('soil_ph_input_bed-tomato'), {
        target: { value: '5.2' }
      });
      fireEvent.click(screen.getByTestId('soil_save_btn_bed-tomato'));
      expect(screen.getByTestId('soil_bed_ph_bed-tomato').textContent).toContain('pH 5.2');
      expect(screen.getByTestId('soil_bed_status_bed-tomato').textContent).toContain('happeline');

      fireEvent.click(screen.getByTestId('soil_schedule_btn_bed-tomato'));
      expect(onAddTasksBatch).toHaveBeenCalledTimes(1);

      const soilAxe = await axe(container);
      expect(soilAxe.violations).toHaveLength(0);

      // 2. Compost Batches flow
      fireEvent.click(screen.getByTestId('soil_section_tab_compost'));
      expect(screen.getByTestId('compost_empty_state')).toBeTruthy();
      fireEvent.click(screen.getByTestId('compost_quick_preset_thermo'));
      expect(screen.queryByTestId('compost_empty_state')).toBeNull();
      expect(screen.getByTestId('soil_summary_compost').textContent).toContain('1');

      const createdBatchId = useSoilCareStore.getState().compostBatches[0].id;
      fireEvent.click(screen.getByTestId(`compost_add_brown_${createdBatchId}`));
      fireEvent.click(screen.getByTestId(`compost_turn_today_${createdBatchId}`));
      fireEvent.click(screen.getByTestId(`compost_schedule_btn_${createdBatchId}`));
      expect(onAddTasksBatch).toHaveBeenCalledTimes(2);

      const compostAxe = await axe(container);
      expect(compostAxe.violations).toHaveLength(0);

      // 3. Organic Fertilizers flow
      fireEvent.click(screen.getByTestId('soil_section_tab_fertilizers'));
      expect(screen.getByTestId('fertilizer_dose_nogesevirts').textContent).toContain('5.4 L');

      // Switch target bed to blueberry bed and verify wood-ash warning appears
      fireEvent.change(screen.getByTestId('fertilizer_bed_select'), {
        target: { value: 'bed-berry' }
      });
      expect(screen.getByTestId('fertilizer_warning_puutuhk')).toBeTruthy();

      // Log biohumus feeding and verify history table + follow-up task
      fireEvent.click(screen.getByTestId('fertilizer_log_btn_biohuumus'));
      expect(screen.getByTestId('organic_feed_history').textContent).toContain('Biohuumus');
      expect(onAddTasksBatch).toHaveBeenCalledTimes(3);

      const fertAxe = await axe(container);
      expect(fertAxe.violations).toHaveLength(0);
    });

    it('CalendarScreen Care workspace switches cleanly to Soil & Compost sub-tab', async () => {
      render(
        <GardenProvider>
          <CalendarScreen />
        </GardenProvider>
      );

      fireEvent.click(screen.getByTestId('calendar_tab_care'));
      expect(screen.getByTestId('care_subtab_soil')).toBeTruthy();

      fireEvent.click(screen.getByTestId('care_subtab_soil'));
      await waitFor(() => {
        expect(screen.getByTestId('soil_compost_care_panel')).toBeTruthy();
      });
    });
  });
});

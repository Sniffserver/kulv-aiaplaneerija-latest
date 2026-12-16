import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import {
  buildFamilyInviteMessage,
  buildImportedBedsFromSharedSnapshot,
  buildSharedGardenSnapshot,
  FAMILY_NOTE_MAX_LENGTH,
  getHelperCheckedTaskIds,
  MAX_SHARED_CARE_TASKS,
  parseShareIdFromHash,
  setHelperCheckedTaskIds,
  type SharedGardenRecord
} from '../../services/sharedGardenService';
import * as sharedGardenService from '../../services/sharedGardenService';
import { ShareGardenModal } from '../garden/ShareGardenModal';
import { SharedGardenViewer } from '../garden/SharedGardenViewer';
import { GardenBinderPrintDialog } from '../dialogs/GardenBinderPrintDialog';
import { GardenProvider } from '../../context/GardenContext';
import { AuthProvider } from '../../context/AuthContext';
import type { GardenBackup, GardenBed, Plant } from '../../types';

const mockAuthState = vi.hoisted(() => ({
  user: {
    uid: 'user-family-1',
    displayName: 'Mari Aednik',
    email: 'mari@example.com'
  } as { uid: string; displayName: string | null; email: string | null } | null,
  isAvailable: true,
  signInWithGoogle: vi.fn()
}));

vi.mock('../../context/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../context/AuthContext')>();
  return {
    ...actual,
    useAuth: () => ({
      ...actual.useAuth?.(),
      user: mockAuthState.user,
      loading: false,
      isAvailable: mockAuthState.isAvailable,
      signInWithGoogle: mockAuthState.signInWithGoogle,
      signOutUser: vi.fn()
    })
  };
});

const SAMPLE_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Solanaceae',
    icon: 'logo:tomat',
    varieties: ['Malle F1'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-01',
    spacingCm: 50,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: -3,
    companionsGood: ['basiilik'],
    companionsBad: ['kartul'],
    description: 'Kasvuhoonetomat.',
    isNordicSuitable: true
  },
  {
    id: 'porgand',
    name: 'Porgand',
    nameEn: 'Carrot',
    scientificName: 'Daucus carota',
    family: 'Apiaceae',
    icon: 'logo:porgand',
    varieties: ['Nantes'],
    optimalSowDateStart: '05-01',
    optimalPlantOutDate: '05-01',
    optimalHarvestDate: '08-25',
    spacingCm: 5,
    rowSpacingCm: 25,
    depthCm: 1,
    daysToMaturity: 85,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 0,
    weeksAfterFrostPlantOut: -2,
    greenhouseShiftWeeks: -2,
    companionsGood: ['sibul'],
    companionsBad: ['till'],
    description: 'Magus avamaaporgand.',
    isNordicSuitable: true
  }
];

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed-gh-1',
    name: 'Kasvuhoone A',
    type: 'greenhouse',
    width: 1.2,
    length: 3.0,
    height: 0.4,
    coverType: 'greenhouse',
    notes: 'Private internal note should never leak',
    x: 1,
    y: 1,
    rotation: 0,
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'p1',
        bedId: 'bed-gh-1',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: 'logo:tomat',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-01',
        count: 4
      }
    ]
  },
  {
    id: 'bed-open-2',
    name: 'Kõrgpeenar 2',
    type: 'raisedBed',
    width: 1.2,
    length: 2.4,
    height: 0.3,
    coverType: 'none',
    notes: '',
    x: 5,
    y: 1,
    rotation: 0,
    calculatedSunHours: 7,
    plantings: []
  }
];

const SAMPLE_SHARED_RECORD: SharedGardenRecord = {
  shareId: 'KulvFamilyShare2026Abcd',
  title: 'Tartu suvekodu aed',
  regionLabel: 'Tartu',
  familyNote: 'Kasta tomateid igal hommikul kell 8 ja tuuluta kasvuhoonet.',
  includeCareChecklist: true,
  allowPlanCopy: true,
  seasonYear: 2026,
  bedCount: 2,
  plantCount: 4,
  updatedAtIso: '2026-05-10T09:00:00Z',
  snapshot: {
    yardWidthM: 14,
    yardLengthM: 10,
    beds: [
      {
        id: 'bed-gh-1',
        name: 'Kasvuhoone A',
        type: 'greenhouse',
        width: 1.2,
        length: 3.0,
        x: 1,
        y: 1,
        rotation: 0,
        coverType: 'greenhouse',
        crops: [{ plantId: 'tomat', plantName: 'Tomat', plantIcon: 'logo:tomat', count: 4 }]
      },
      {
        id: 'bed-open-2',
        name: 'Kõrgpeenar 2',
        type: 'raisedBed',
        width: 1.2,
        length: 2.4,
        x: 5,
        y: 1,
        rotation: 0,
        coverType: 'none',
        crops: []
      }
    ],
    careTasks: [
      {
        id: 'task-water-1',
        title: 'Kasta kasvuhoone tomateid',
        category: 'water',
        dueDate: '2026-06-01',
        bedName: 'Kasvuhoone A'
      },
      {
        id: 'task-harvest-2',
        title: 'Korja varajased redised',
        category: 'harvest',
        dueDate: '2026-06-03',
        bedName: 'Kõrgpeenar 2'
      }
    ]
  }
};

describe('Round 52 — Printable Binder, Family Collaboration & A11y Polish', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    mockAuthState.user = {
      uid: 'user-family-1',
      displayName: 'Mari Aednik',
      email: 'mari@example.com'
    };
    mockAuthState.isAvailable = true;
  });

  describe('sharedGardenService helpers', () => {
    it('parses both canonical #share=<id> and legacy #share/<id> hashes defensively', () => {
      expect(parseShareIdFromHash('#share=KulvFamilyShare2026Abcd')).toBe('KulvFamilyShare2026Abcd');
      expect(parseShareIdFromHash('#share/KulvFamilyShare2026Abcd')).toBe('KulvFamilyShare2026Abcd');
      expect(parseShareIdFromHash('#share=KulvFamilyShare2026Abcd?utm=family')).toBe(
        'KulvFamilyShare2026Abcd'
      );
      expect(parseShareIdFromHash('#share/short')).toBeNull();
      expect(parseShareIdFromHash('#garden')).toBeNull();
      expect(parseShareIdFromHash('#share=%E0%A4%A')).toBeNull();
    });

    it('builds strictly PII-free snapshots with bounded familyNote and opt-in careTasks', () => {
      const manyTasks = Array.from({ length: MAX_SHARED_CARE_TASKS + 10 }, (_, idx) => ({
        id: `t-${idx}`,
        title: `Open task ${idx}`,
        category: 'water' as const,
        dueDate: `2026-06-${String((idx % 28) + 1).padStart(2, '0')}`,
        completed: false,
        createdAt: '2026-05-01T08:00:00Z'
      }));
      manyTasks.push({
        id: 't-completed',
        title: 'Completed private task',
        category: 'water' as const,
        dueDate: '2026-05-01',
        completed: true,
        createdAt: '2026-05-01T08:00:00Z'
      });

      const backup: GardenBackup = {
        version: '2.0.0',
        exportedAt: '2026-05-10T09:00:00Z',
        appName: 'KÜLV',
        settings: {
          locationName: 'Tartu',
          lat: 58.378,
          lng: 26.729,
          springFrostDate: '05-20',
          autumnFrostDate: '09-25',
          yardWidthM: 14,
          yardLengthM: 10,
          northAngle: 0,
          themeMode: 'light',
          soilType: 'loam'
        },
        beds: SAMPLE_BEDS,
        journal: [
          {
            id: 'j1',
            date: '2026-05-01',
            category: 'observation',
            title: 'Private journal secret',
            content: 'secret@example.com'
          }
        ],
        tasks: manyTasks,
        customPlants: []
      };

      const withoutChecklist = buildSharedGardenSnapshot(backup, SAMPLE_PLANTS, 'My Plan', 'en', {
        familyNote: 'A'.repeat(FAMILY_NOTE_MAX_LENGTH + 45),
        includeCareChecklist: false,
        allowPlanCopy: false
      });

      expect(withoutChecklist.familyNote?.length).toBe(FAMILY_NOTE_MAX_LENGTH);
      expect(withoutChecklist.includeCareChecklist).toBe(false);
      expect(withoutChecklist.allowPlanCopy).toBe(false);
      expect(withoutChecklist.snapshot.careTasks).toBeUndefined();
      expect(JSON.stringify(withoutChecklist)).not.toContain('Private journal secret');
      expect(JSON.stringify(withoutChecklist)).not.toContain('Private internal note');

      const withChecklist = buildSharedGardenSnapshot(backup, SAMPLE_PLANTS, 'My Plan', 'en', {
        familyNote: 'Water mornings',
        includeCareChecklist: true,
        allowPlanCopy: true
      });

      expect(withChecklist.includeCareChecklist).toBe(true);
      expect(withChecklist.allowPlanCopy).toBe(true);
      expect(withChecklist.snapshot.careTasks?.length).toBe(MAX_SHARED_CARE_TASKS);
      expect(
        withChecklist.snapshot.careTasks?.some((t) => t.id === 't-completed')
      ).toBe(false);
      // English crop name localization in snapshot
      expect(withChecklist.snapshot.beds[0].crops[0].plantName).toBe('Tomato');
    });

    it('builds bilingual invite messages and safe bed import drafts', () => {
      const etMsg = buildFamilyInviteMessage({
        title: 'Suvekodu aed',
        url: 'https://kulv.ee/#share=KulvFamilyShare2026Abcd',
        familyNote: 'Kasta kasvuhoonet.',
        bedCount: 2,
        plantCount: 4,
        careTaskCount: 3,
        language: 'et'
      });
      expect(etMsg).toContain('Suvekodu aed');
      expect(etMsg).toContain('Märkus: Kasta kasvuhoonet.');
      expect(etMsg).toContain('3 lähiaja aiatööd');
      expect(etMsg).toContain('#share=KulvFamilyShare2026Abcd');

      const enMsg = buildFamilyInviteMessage({
        title: 'Summer Cottage Garden',
        url: 'https://kulv.ee/#share=KulvFamilyShare2026Abcd',
        familyNote: 'Open greenhouse vents.',
        bedCount: 2,
        plantCount: 4,
        careTaskCount: 2,
        language: 'en'
      });
      expect(enMsg).toContain('Summer Cottage Garden');
      expect(enMsg).toContain('Note: Open greenhouse vents.');
      expect(enMsg).toContain('2 upcoming seasonal care tasks');

      const drafts = buildImportedBedsFromSharedSnapshot(SAMPLE_SHARED_RECORD, SAMPLE_PLANTS, 'en');
      expect(drafts).toHaveLength(2);
      expect(drafts[0].name).toBe('Kasvuhoone A');
      expect(drafts[0].type).toBe('greenhouse');
      expect(drafts[0].plantings[0].plantName).toBe('Tomato');
      expect(drafts[0].plantings[0].count).toBe(4);
      expect(drafts[0].notes).toContain('Copied from');

      setHelperCheckedTaskIds('KulvFamilyShare2026Abcd', ['task-water-1']);
      expect(getHelperCheckedTaskIds('KulvFamilyShare2026Abcd')).toEqual(['task-water-1']);
      setHelperCheckedTaskIds('KulvFamilyShare2026Abcd', []);
      expect(getHelperCheckedTaskIds('KulvFamilyShare2026Abcd')).toEqual([]);
    });
  });

  describe('ShareGardenModal collaboration controls & a11y', () => {
    it('publishes with family note, checklist & copy permissions, copies invite message, and passes axe', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText }
      });

      const publishSpy = vi.spyOn(sharedGardenService, 'publishSharedGarden').mockResolvedValue({
        shareId: 'KulvFamilyShare2026Abcd',
        url: 'http://localhost:3000/#share=KulvFamilyShare2026Abcd',
        record: SAMPLE_SHARED_RECORD
      });

      const { container } = render(
        <AuthProvider>
          <GardenProvider>
            <ShareGardenModal isOpen={true} onClose={vi.fn()} onPreviewShare={vi.fn()} />
          </GardenProvider>
        </AuthProvider>
      );

      const noteInput = screen.getByTestId('share_garden_family_note_input') as HTMLTextAreaElement;
      const tasksToggle = screen.getByTestId('share_garden_include_tasks_toggle') as HTMLInputElement;
      const copyToggle = screen.getByTestId('share_garden_allow_copy_toggle') as HTMLInputElement;

      expect(copyToggle.checked).toBe(true);
      expect(tasksToggle.checked).toBe(false);

      fireEvent.change(noteInput, { target: { value: 'Kasta tomateid hommikul.' } });
      fireEvent.click(tasksToggle);
      expect(tasksToggle.checked).toBe(true);

      fireEvent.click(screen.getByTestId('share_garden_publish_btn'));

      await waitFor(() => {
        expect(publishSpy).toHaveBeenCalledTimes(1);
      });

      expect(publishSpy).toHaveBeenCalledWith(
        'user-family-1',
        expect.objectContaining({ email: 'mari@example.com' }),
        expect.any(Object),
        expect.any(Array),
        expect.objectContaining({
          familyNote: 'Kasta tomateid hommikul.',
          includeCareChecklist: true,
          allowPlanCopy: true
        })
      );

      const copyInviteBtn = await screen.findByTestId('share_garden_copy_invite_btn');
      fireEvent.click(copyInviteBtn);

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(
          expect.stringContaining('Kasta tomateid hommikul.')
        );
      });

      expect(screen.getByTestId('share_garden_live_announcement').textContent).toBeTruthy();

      const results = await axe.run(container);
      expect(results.violations).toEqual([]);
    });
  });

  describe('SharedGardenViewer family note, care checklist, plan copy & SVG focus', () => {
    it('renders family note, persists local care checkmarks, confirms bed copy, supports SVG keyboard focus, and passes axe', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText }
      });

      const onImportSharedPlan = vi.fn().mockReturnValue(2);

      const { container, unmount } = render(
        <SharedGardenViewer
          shareId={SAMPLE_SHARED_RECORD.shareId}
          language="en"
          onExitShare={vi.fn()}
          onImportSharedPlan={onImportSharedPlan}
          initialRecord={SAMPLE_SHARED_RECORD}
        />
      );

      // Family note rendered
      expect(screen.getByTestId('shared_garden_family_note').textContent).toContain(
        'Kasta tomateid igal hommikul'
      );

      // Canonical #share= link copy + polite live status
      fireEvent.click(screen.getByTestId('shared_garden_copy_btn'));
      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(
          expect.stringContaining(`#share=${SAMPLE_SHARED_RECORD.shareId}`)
        );
      });
      expect(screen.getByTestId('shared_garden_live_status').textContent).toContain('copied');

      // Seasonal care checklist local check-off + reset
      const firstTaskCheckbox = screen.getByTestId('shared_care_task_task-water-1') as HTMLInputElement;
      expect(firstTaskCheckbox.checked).toBe(false);
      fireEvent.click(firstTaskCheckbox);
      expect(firstTaskCheckbox.checked).toBe(true);
      expect(getHelperCheckedTaskIds(SAMPLE_SHARED_RECORD.shareId)).toEqual(['task-water-1']);

      // Keyboard focus halo + Enter toggle on SVG bed
      const svgBed = screen.getByTestId('shared_map_bed_bed-gh-1');
      fireEvent.focus(svgBed);
      expect(svgBed.querySelectorAll('rect').length).toBe(2); // focus halo + bed rect
      fireEvent.keyDown(svgBed, { key: 'Enter' });
      expect(svgBed.getAttribute('aria-pressed')).toBe('true');
      fireEvent.blur(svgBed);
      expect(svgBed.querySelectorAll('rect').length).toBe(1);

      // Two-step Copy beds to my garden confirmation
      fireEvent.click(screen.getByTestId('shared_garden_copy_beds_btn'));
      fireEvent.click(screen.getByTestId('shared_garden_confirm_copy_beds_btn'));
      expect(onImportSharedPlan).toHaveBeenCalledWith(SAMPLE_SHARED_RECORD);
      expect(screen.getByTestId('shared_garden_copy_beds_success').textContent).toContain(
        'Added 2 shared beds'
      );

      const results = await axe.run(container);
      expect(results.violations).toEqual([]);

      // Verify local checklist persistence across remount and reset action
      unmount();
      render(
        <SharedGardenViewer
          shareId={SAMPLE_SHARED_RECORD.shareId}
          language="en"
          onExitShare={vi.fn()}
          onImportSharedPlan={onImportSharedPlan}
          initialRecord={{ ...SAMPLE_SHARED_RECORD, allowPlanCopy: false }}
        />
      );

      // allowPlanCopy=false hides copy button
      expect(screen.queryByTestId('shared_garden_copy_beds_btn')).toBeNull();
      const restoredCheckbox = screen.getByTestId('shared_care_task_task-water-1') as HTMLInputElement;
      expect(restoredCheckbox.checked).toBe(true);
      fireEvent.click(screen.getByTestId('shared_care_reset_btn'));
      expect(restoredCheckbox.checked).toBe(false);
      expect(getHelperCheckedTaskIds(SAMPLE_SHARED_RECORD.shareId)).toEqual([]);
    });
  });

  describe('GardenBinderPrintDialog bilingual binder sections & bed stake labels', () => {
    beforeEach(() => {
      window.localStorage.setItem('kulv_beds', JSON.stringify(SAMPLE_BEDS));
    });

    it('renders all 5 binder pages in English without Estonian leaks, supports page selection & empty recovery, and passes axe', async () => {
      const { container } = render(
        <GardenProvider>
          <GardenBinderPrintDialog isOpen={true} onClose={vi.fn()} language="en" initialMode="binder" />
        </GardenProvider>
      );

      const printable = document.getElementById('garden_binder_printable')!;
      expect(printable.textContent).toContain('Cadastral ID');
      expect(printable.textContent).toContain('Bed Passport & Succession Plantings');
      expect(printable.textContent).toContain('Companion Planting Matrix & Rotation Rules');
      expect(printable.textContent).toContain('March');
      expect(printable.textContent).toContain('4-Year Crop Rotation Field Passport');
      expect(printable.textContent).toContain('Spring compost / liming:');

      // Ensure no Estonian binder headings leaked in English mode
      expect(printable.textContent).not.toContain('Katastritunnus');
      expect(printable.textContent).not.toContain('Ametlik pindala');
      expect(printable.textContent).not.toContain('4-aastase külvikorra põhireeglid');
      expect(printable.textContent).not.toContain('Kevadine kompost');

      expect(screen.getByTestId('binder_selected_page_count').textContent).toContain('5 / 5');

      // Toggle off every page -> empty recovery state + disabled Print button
      for (const pageKey of ['cover', 'inventory', 'companions', 'calendar', 'field_log']) {
        fireEvent.click(screen.getByTestId(`binder_page_toggle_${pageKey}`));
      }

      expect(screen.getByTestId('binder_selected_page_count').textContent).toContain('0 / 5');
      expect(screen.getByTestId('binder_empty_selection_state')).toBeTruthy();
      expect((screen.getByTestId('binder_print_action_btn') as HTMLButtonElement).disabled).toBe(true);

      // Restore all pages
      fireEvent.click(screen.getByTestId('binder_restore_all_pages_btn'));
      expect(screen.getByTestId('binder_selected_page_count').textContent).toContain('5 / 5');
      expect((screen.getByTestId('binder_print_action_btn') as HTMLButtonElement).disabled).toBe(false);

      const results = await axe.run(container);
      expect(results.violations).toEqual([]);
    });

    it('supports bed stake label filters (all / planted / custom), 2-col vs 3-col density, English localization, and passes axe', async () => {
      const { container } = render(
        <GardenProvider>
          <GardenBinderPrintDialog isOpen={true} onClose={vi.fn()} language="en" initialMode="labels" />
        </GardenProvider>
      );

      // Default: all beds shown in standard 2-col grid
      expect(screen.getByTestId('print_labels_grid').getAttribute('data-density')).toBe('standard');
      expect(screen.getByTestId('bed_label_card_bed-gh-1')).toBeTruthy();
      expect(screen.getByTestId('bed_label_card_bed-open-2')).toBeTruthy();
      expect(screen.getByTestId('bed_label_card_bed-gh-1').textContent).toContain('Tomato');
      expect(screen.getByTestId('bed_label_card_bed-gh-1').textContent).toContain('Greenhouse');

      // Switch to Planted only -> hides unplanted bed-open-2
      fireEvent.click(screen.getByTestId('print_labels_filter_planted'));
      expect(screen.getByTestId('bed_label_card_bed-gh-1')).toBeTruthy();
      expect(screen.queryByTestId('bed_label_card_bed-open-2')).toBeNull();

      // Switch to Compact 3-col strips
      fireEvent.click(screen.getByTestId('print_labels_density_compact'));
      expect(screen.getByTestId('print_labels_grid').getAttribute('data-density')).toBe('compact');

      // Switch to Custom bed selection and uncheck all -> empty state + disabled print
      fireEvent.click(screen.getByTestId('print_labels_filter_custom'));
      expect(screen.getByTestId('print_labels_custom_bed_picker')).toBeTruthy();
      fireEvent.click(screen.getByTestId('print_label_bed_toggle_bed-gh-1'));
      fireEvent.click(screen.getByTestId('print_label_bed_toggle_bed-open-2'));
      expect(screen.getByTestId('print_labels_empty_state')).toBeTruthy();
      expect((screen.getByTestId('binder_print_action_btn') as HTMLButtonElement).disabled).toBe(true);

      // Restore via "Show all beds" button inside empty state
      fireEvent.click(screen.getByRole('button', { name: 'Show all beds' }));
      expect(screen.getByTestId('bed_label_card_bed-gh-1')).toBeTruthy();

      const results = await axe.run(container);
      expect(results.violations).toEqual([]);
    });
  });
});

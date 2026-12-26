import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  buildBedHealthLog,
  buildSharedHealthIssueSnapshots
} from '../bedHealthLogEngine';
import { buildSeasonalGardenHealthReport } from '../gardenHealthReportEngine';
import { buildSharedGardenSnapshot, type SharedGardenRecord } from '../../services/sharedGardenService';
import { HealthAuditPrintView } from '../../components/dialogs/print-binder/HealthAuditPrintView';
import { SharedGardenViewer } from '../../components/garden/SharedGardenViewer';
import type { GardenBackup, GardenBed, JournalEntry, Plant, Task } from '../../types';

const SAMPLE_PLANTS: Plant[] = [
  {
    id: 'tomato',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    icon: '🍅',
    family: 'Solanaceae',
    varieties: ['Malle F1'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-10',
    spacingCm: 50,
    rowSpacingCm: 70,
    depthCm: 1,
    daysToMaturity: 75,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 2,
    greenhouseShiftWeeks: -2,
    companionsGood: [],
    companionsBad: [],
    description: 'Nordic greenhouse tomato.',
    isNordicSuitable: true
  }
];

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed-gh-1',
    name: 'Kasvuhoone 1',
    type: 'greenhouse',
    coverType: 'greenhouse',
    width: 1.2,
    length: 3.0,
    height: 2.2,
    x: 0,
    y: 0,
    rotation: 0,
    notes: '',
    calculatedSunHours: 7,
    plantings: [
      {
        id: 'p1',
        bedId: 'bed-gh-1',
        plantId: 'tomato',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-15',
        count: 4,
        seasonWave: 'summer'
      }
    ]
  }
];

const SAMPLE_JOURNAL: JournalEntry[] = [
  {
    id: 'j-clinic-1',
    title: 'Taimekliiniku diagnoos: Jahukaste',
    content: 'Diagnoos: Jahukaste lehtedel. Mahetõrje: soodalahus. Contact owner@example.com for seed pack.',
    category: 'problem',
    date: '2026-07-10',
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone 1',
    plantId: 'tomato',
    plantName: 'Tomat'
  },
  {
    id: 'j-field-2',
    title: 'Lehetäid noortel võrsetel',
    content: 'Private journal note with secret@example.org email address.',
    category: 'problem',
    date: '2026-07-12',
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone 1',
    plantId: 'tomato',
    plantName: 'Tomat'
  },
  {
    id: 'j-obs-3',
    title: 'Tavaline vaatlus',
    content: 'Private note that must never be exported to shared health issues.',
    category: 'observation',
    date: '2026-07-13',
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone 1'
  }
];

const SAMPLE_TASKS: Task[] = [
  {
    id: 'task-spray-1',
    title: 'Pritsi tomatit soodalahusega',
    dueDate: '2026-07-14',
    category: 'general',
    completed: false,
    bedId: 'bed-gh-1',
    bedName: 'Kasvuhoone 1',
    plantId: 'tomato',
    createdAt: '2026-07-10T10:00:00.000Z'
  }
];

describe('Bed Health Log, Printable Health Report & Shared Garden Health View', () => {
  it('classifies Clinic diagnoses vs field problems, links treatment tasks, and redacts emails', () => {
    const log = buildBedHealthLog({
      journal: SAMPLE_JOURNAL,
      tasks: SAMPLE_TASKS,
      beds: SAMPLE_BEDS,
      plants: SAMPLE_PLANTS,
      language: 'en'
    });

    expect(log.activeIssuesCount).toBe(2);
    expect(log.clinicDiagnosesCount).toBe(1);
    expect(log.bedsAffectedCount).toBe(1);
    expect(log.openTreatmentTasksCount).toBeGreaterThanOrEqual(1);

    const clinicIssue = log.issues.find((i) => i.id === 'j-clinic-1');
    const fieldIssue = log.issues.find((i) => i.id === 'j-field-2');
    expect(clinicIssue?.source).toBe('clinic');
    expect(clinicIssue?.treatmentStatus).toBe('open');
    expect(fieldIssue?.source).toBe('problem');

    const snapshots = buildSharedHealthIssueSnapshots({
      journal: SAMPLE_JOURNAL,
      tasks: SAMPLE_TASKS,
      beds: SAMPLE_BEDS,
      plants: SAMPLE_PLANTS,
      language: 'en'
    });
    expect(snapshots).toHaveLength(2);
    const serialized = JSON.stringify(snapshots);
    expect(serialized).not.toContain('owner@example.com');
    expect(serialized).not.toContain('secret@example.org');
    expect(serialized).not.toContain('Private note that must never be exported');
  });

  it('keeps healthIssues strictly opt-in in buildSharedGardenSnapshot', () => {
    const backup: GardenBackup = {
      version: '2.0.0',
      exportedAt: '2026-07-14T10:00:00.000Z',
      appName: 'KÜLV',
      settings: {
        locationName: 'Tartu',
        lat: 58.37,
        lng: 26.72,
        springFrostDate: '05-15',
        autumnFrostDate: '09-25',
        yardWidthM: 12,
        yardLengthM: 10,
        northAngle: 0,
        themeMode: 'light',
        soilType: 'loam',
        language: 'en'
      },
      beds: SAMPLE_BEDS,
      journal: SAMPLE_JOURNAL,
      tasks: SAMPLE_TASKS,
      customPlants: []
    };

    const defaultDraft = buildSharedGardenSnapshot(backup, SAMPLE_PLANTS, 'Tartu Plan', 'en', {
      includeCareChecklist: false,
      includeHealthLog: false
    });
    expect(defaultDraft.includeHealthLog).toBeUndefined();
    expect(defaultDraft.snapshot.healthIssues).toBeUndefined();
    expect(JSON.stringify(defaultDraft)).not.toContain('Jahukaste');

    const optedInDraft = buildSharedGardenSnapshot(backup, SAMPLE_PLANTS, 'Tartu Plan', 'en', {
      includeCareChecklist: false,
      includeHealthLog: true
    });
    expect(optedInDraft.includeHealthLog).toBe(true);
    expect(optedInDraft.snapshot.healthIssues?.length).toBe(2);
    expect(JSON.stringify(optedInDraft.snapshot.healthIssues)).not.toContain('secret@example.org');
    expect(JSON.stringify(optedInDraft.snapshot.healthIssues)).not.toContain(
      'Private note that must never be exported'
    );
  });

  it('renders HealthAuditPrintView Section 5 with Clinic & Add task actions and 0 axe violations', async () => {
    const report = buildSeasonalGardenHealthReport({
      beds: SAMPLE_BEDS,
      plants: SAMPLE_PLANTS,
      journal: SAMPLE_JOURNAL,
      tasks: [],
      dailyForecast: [],
      successionSlots: [],
      historyRecords: [],
      packets: [],
      shoppingChecks: {},
      customItems: [],
      selectedYear: 2026,
      language: 'en',
      soilType: 'loam',
      locationName: 'Tartu'
    });
    const onJumpToPlantClinic = vi.fn();
    const onAddTreatmentTask = vi.fn();

    const { container } = render(
      <HealthAuditPrintView
        isEn
        printDate="2026-07-14"
        healthReport={report}
        onClose={vi.fn()}
        onJumpToPlantClinic={onJumpToPlantClinic}
        onAddTreatmentTask={onAddTreatmentTask}
      />
    );

    expect(screen.getByTestId('health_section_pest_treatment')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('health_add_task_j-field-2'));
    expect(onAddTreatmentTask).toHaveBeenCalledTimes(1);
    expect(onAddTreatmentTask.mock.calls[0][0].id).toBe('j-field-2');

    fireEvent.click(screen.getByTestId('health_clinic_issue_j-clinic-1'));
    expect(onJumpToPlantClinic).toHaveBeenCalledWith({
      bedId: 'bed-gh-1',
      plantId: 'tomato'
    });

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('renders SharedGardenViewer health log with local helper check-offs and 0 axe violations', async () => {
    window.localStorage.clear();
    const record: SharedGardenRecord = {
      shareId: 'AbCdEf1234567890GhIjKlMn',
      title: 'Tartu Family Garden',
      regionLabel: 'Tartu',
      includeHealthLog: true,
      allowPlanCopy: true,
      seasonYear: 2026,
      bedCount: 1,
      plantCount: 4,
      updatedAtIso: '2026-07-14T10:00:00.000Z',
      snapshot: {
        yardWidthM: 10,
        yardLengthM: 8,
        beds: [
          {
            id: 'bed-gh-1',
            name: 'Kasvuhoone 1',
            type: 'greenhouse',
            width: 1.2,
            length: 3.0,
            x: 0,
            y: 0,
            rotation: 0,
            coverType: 'greenhouse',
            crops: [{ plantId: 'tomato', plantName: 'Tomato', plantIcon: '🍅', count: 4 }]
          }
        ],
        healthIssues: [
          {
            id: 'j-clinic-1',
            title: 'Powdery mildew diagnosis',
            date: '2026-07-10',
            bedName: 'Kasvuhoone 1',
            plantName: 'Tomato',
            source: 'clinic',
            treatmentStatus: 'open',
            treatmentNote: 'Spray baking soda solution'
          }
        ]
      }
    };

    const { container } = render(
      <SharedGardenViewer
        shareId={record.shareId}
        language="en"
        onExitShare={vi.fn()}
        initialRecord={record}
      />
    );

    expect(screen.getByTestId('shared_garden_health_log')).toBeInTheDocument();
    expect(screen.getByText('Spray baking soda solution')).toBeInTheDocument();
    expect(screen.getByText('1 health note')).toBeInTheDocument();

    const checkbox = screen.getByTestId('shared_health_issue_j-clinic-1') as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);
    expect(window.localStorage.getItem(`kulv_shared_care_done_v1_${record.shareId}`)).toContain(
      'health:j-clinic-1'
    );

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});

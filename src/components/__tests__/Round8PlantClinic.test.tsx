import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { PlantClinicPanel } from '../journal/PlantClinicPanel';
import {
  computeDueDateOffset,
  formatDiagnosisJournalContent,
  inferBedEnvironment
} from '../../services/plantDiagnosisService';
import type { GardenBed, JournalEntry, Plant } from '../../types';
import type { PlantDiagnosisResult } from '../../types/plantDiagnosis';

const SAMPLE_PLANTS: Plant[] = [
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised (Solanaceae)',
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

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'gh-1',
    name: 'Klaaskasvuhoone',
    type: 'greenhouse',
    x: 1,
    y: 1,
    width: 3,
    length: 4,
    height: 2.2,
    rotation: 0,
    coverType: 'greenhouse',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'bp-1',
        bedId: 'gh-1',
        plantId: 'tomat',
        plantName: 'Tomat',
        plantIcon: '🍅',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-20'
      }
    ]
  }
];

const SAMPLE_DIAGNOSIS: PlantDiagnosisResult = {
  status: 'diagnosed',
  conditionName: 'Tomato Late Blight',
  scientificName: 'Phytophthora infestans',
  category: 'fungal',
  severity: 'high',
  confidence: 'high',
  summary:
    'Dark water-soaked lesions with pale halos on lower tomato foliage point to early late blight triggered by humid greenhouse nights.',
  observedSigns: [
    'Irregular dark brown blotches along leaf margins',
    'Pale yellow border around expanding lesions'
  ],
  differentialCauses: ['Early blight (Alternaria solani)', 'Botrytis gray mold'],
  organicTreatments: [
    {
      title: 'Prune lower infected leaves & open vents',
      instructions: 'Remove affected foliage with clean shears and ventilate early every morning.',
      timing: 'Today'
    },
    {
      title: 'Spray horsetail decoction (põldosi)',
      instructions: 'Mist healthy foliage lightly in dry morning weather to strengthen leaf cuticles.',
      timing: 'Every 7 days'
    }
  ],
  preventionAndRotationNote:
    'Avoid overhead watering and refresh the top 5–10 cm of greenhouse compost before next season.',
  safetyNote: 'Dispose of blighted leaves in household waste — never place them in home compost.',
  recommendedTask: {
    title: 'Prune lower tomato leaves and ventilate greenhouse',
    category: 'general',
    dueInDays: 0
  },
  analyzedAt: '2026-07-18T08:00:00.000Z'
};

function createFakeJpegFile(name = 'tomato-leaf.jpg'): File {
  // Valid JPEG magic bytes FF D8 FF E0 + padding
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0xff, 0xd9]);
  return new File([bytes], name, { type: 'image/jpeg' });
}

describe('Round 8 — AI Plant Clinic Helpers & Interactive Panel', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('formats clinical journal summaries, infers bed environment, and computes due dates accurately', () => {
    expect(inferBedEnvironment('greenhouse', 'greenhouse')).toBe('greenhouse');
    expect(inferBedEnvironment('raisedBed', 'none')).toBe('open_bed');
    expect(inferBedEnvironment('pot', 'none')).toBe('indoor_seedling');

    const text = formatDiagnosisJournalContent(SAMPLE_DIAGNOSIS, {
      bedName: 'Klaaskasvuhoone',
      symptomsNote: 'Spotted after rain',
      language: 'en'
    });
    expect(text).toContain('Tomato Late Blight (Phytophthora infestans)');
    expect(text).toContain('Location: Klaaskasvuhoone');
    expect(text).toContain('Prune lower infected leaves');
    expect(text).toContain('never place them in home compost');

    const base = new Date('2026-07-18T10:00:00.000Z');
    expect(computeDueDateOffset(0, base)).toBe('2026-07-18');
    expect(computeDueDateOffset(3, base)).toBe('2026-07-21');
  });

  it('uploads photo, calls /api/diagnose-plant, renders structured remedies, saves to journal & tasks, and passes axe', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/diagnose-plant/quota') {
        return new Response(
          JSON.stringify({
            plan: 'free',
            used: 0,
            limit: 3,
            remaining: 3,
            monthKey: '2026-06',
            resetAt: '2026-07-01T00:00:00.000Z'
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify(SAMPLE_DIAGNOSIS), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    });

    const onSaveJournalEntry = vi.fn();
    const onScheduleTreatmentTask = vi.fn();
    const onSwitchToJournalFeed = vi.fn();

    const existingJournal: JournalEntry[] = [
      {
        id: 'j-1',
        title: 'Aphids on young dill',
        content: 'Sprayed with potassium soap.',
        category: 'problem',
        date: '2026-06-15',
        plantName: 'Till'
      }
    ];

    const { container } = render(
      <PlantClinicPanel
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        journal={existingJournal}
        language="en"
        onSaveJournalEntry={onSaveJournalEntry}
        onScheduleTreatmentTask={onScheduleTreatmentTask}
        onSwitchToJournalFeed={onSwitchToJournalFeed}
      />
    );

    expect(screen.getByTestId('plant_clinic_idle_guide')).toBeInTheDocument();
    expect(screen.getByTestId('plant_clinic_analyze_btn')).toBeDisabled();

    // Select bed and plant context
    fireEvent.change(screen.getByTestId('plant_clinic_bed_select'), { target: { value: 'gh-1' } });
    fireEvent.change(screen.getByTestId('plant_clinic_plant_select'), { target: { value: 'tomat' } });
    fireEvent.change(screen.getByTestId('plant_clinic_notes_input'), {
      target: { value: 'Dark spots after humid night' }
    });

    // Pick valid JPEG photo
    const fileInput = screen.getByTestId('plant_clinic_file_input') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [createFakeJpegFile()] } });

    await waitFor(() => {
      expect(screen.getByTestId('plant_clinic_analyze_btn')).not.toBeDisabled();
    });

    // Run diagnosis
    fireEvent.click(screen.getByTestId('plant_clinic_analyze_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('plant_clinic_result_card')).toBeInTheDocument();
    });

    const diagnoseCalls = fetchMock.mock.calls.filter((call) => call[0] === '/api/diagnose-plant');
    expect(diagnoseCalls).toHaveLength(1);
    expect(screen.getByTestId('plant_clinic_condition_title')).toHaveTextContent('Tomato Late Blight');

    // Save to Journal & Schedule Treatment Task (idempotent 1-click actions)
    fireEvent.click(screen.getByTestId('plant_clinic_save_journal_btn'));
    expect(onSaveJournalEntry).toHaveBeenCalledTimes(1);
    expect(onSaveJournalEntry.mock.calls[0][2]).toBe('problem');
    expect(screen.getByTestId('plant_clinic_save_journal_btn')).toBeDisabled();

    fireEvent.click(screen.getByTestId('plant_clinic_schedule_task_btn'));
    expect(onScheduleTreatmentTask).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('plant_clinic_schedule_task_btn')).toBeDisabled();

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it('surfaces honest retryable errors when /api/diagnose-plant returns 503 without faking results', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/diagnose-plant/quota') {
        return new Response(
          JSON.stringify({
            plan: 'free',
            used: 0,
            limit: 3,
            remaining: 3,
            monthKey: '2026-06',
            resetAt: '2026-07-01T00:00:00.000Z'
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          error: 'Taimefoto analüüs pole veel seadistatud (GEMINI_API_KEY puudub).',
          code: 'API_KEY_MISSING'
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const { container } = render(
      <PlantClinicPanel
        beds={SAMPLE_BEDS}
        plants={SAMPLE_PLANTS}
        journal={[]}
        language="et"
        onSaveJournalEntry={vi.fn()}
        onScheduleTreatmentTask={vi.fn()}
      />
    );

    const fileInput = screen.getByTestId('plant_clinic_file_input') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [createFakeJpegFile()] } });

    await waitFor(() => {
      expect(screen.getByTestId('plant_clinic_analyze_btn')).not.toBeDisabled();
    });

    fireEvent.click(screen.getByTestId('plant_clinic_analyze_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('plant_clinic_error_banner')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('plant_clinic_result_card')).not.toBeInTheDocument();
    expect(screen.getByTestId('plant_clinic_retry_btn')).toBeInTheDocument();

    const axeResults = await axe(container);
    expect(axeResults.violations).toHaveLength(0);
  });
});

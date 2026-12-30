import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import {
  BED_CREATION_DRAFT_KEY,
  buildIsolatedSampleGarden,
  clearBedDraft,
  formatEstonianDecimal,
  hasMeaningfulBedDraft,
  loadBedDraft,
  parseEstonianDecimal,
  saveBedDraft
} from '../../logic/firstRunAndDrafts';
import { resolveHonestSaveStatus } from '../../logic/saveStatusDisplay';
import { resolveWeatherProvenance } from '../../logic/weatherProvenance';
import {
  buildFeedbackMailtoHref,
  buildPrivacySafeFeedbackReport,
  HelpFeedbackModal,
  KULV_APP_VERSION,
  KULV_SUPPORT_EMAIL
} from '../dialogs/HelpFeedbackModal';
import { AddBedDialog } from '../dialogs/AddBedDialog';
import { YardBedsListPanel } from '../garden/YardBedsListPanel';
import { CalendarUpcomingTasksPanel } from '../calendar/CalendarUpcomingTasksPanel';
import { EstonianFrostMicroclimateWidget } from '../home/EstonianFrostMicroclimateWidget';
import { EstonianRegionalWeatherStrip } from '../home/EstonianRegionalWeatherStrip';
import { GardenProvider } from '../../context/GardenContext';
import type { GardenBed, Plant, Task, WeatherInfo } from '../../types';

const SAMPLE_PLANTS: Plant[] = [
  {
    id: 'porgand',
    name: 'Porgand',
    nameEn: 'Carrot',
    scientificName: 'Daucus carota',
    family: 'Juurviljad',
    icon: '🥕',
    varieties: ['Nantes 2'],
    optimalSowDateStart: '04-20',
    optimalPlantOutDate: '04-20',
    optimalHarvestDate: '08-15',
    spacingCm: 5,
    rowSpacingCm: 25,
    depthCm: 1.5,
    daysToMaturity: 90,
    sunNeed: 'full',
    sunHoursMin: 6,
    waterNeed: 'medium',
    weeksBeforeFrostSowIndoors: null,
    weeksAfterFrostPlantOut: -2,
    greenhouseShiftWeeks: null,
    companionsGood: ['sibul'],
    companionsBad: ['till'],
    description: 'Juurvili',
    isNordicSuitable: true
  },
  {
    id: 'tomat',
    name: 'Tomat',
    nameEn: 'Tomato',
    scientificName: 'Solanum lycopersicum',
    family: 'Maavitsalised',
    icon: '🍅',
    varieties: ['Malle F1'],
    optimalSowDateStart: '03-15',
    optimalPlantOutDate: '05-20',
    optimalHarvestDate: '08-01',
    spacingCm: 45,
    rowSpacingCm: 60,
    depthCm: 1,
    daysToMaturity: 110,
    sunNeed: 'full',
    sunHoursMin: 7,
    waterNeed: 'high',
    weeksBeforeFrostSowIndoors: 8,
    weeksAfterFrostPlantOut: 1,
    greenhouseShiftWeeks: 3,
    companionsGood: ['basiilik'],
    companionsBad: [],
    description: 'Soojalembene',
    isNordicSuitable: true
  }
];

const SAMPLE_BEDS: GardenBed[] = [
  {
    id: 'bed_1',
    name: 'Lõunapoolne kõrgpeenar',
    type: 'raisedBed',
    x: 2,
    y: 2,
    width: 1.2,
    length: 2.4,
    height: 0.4,
    rotation: 0,
    coverType: 'none',
    notes: '',
    calculatedSunHours: 8,
    plantings: [
      {
        id: 'cell_1',
        bedId: 'bed_1',
        plantId: 'porgand',
        plantName: 'Porgand',
        plantIcon: '🥕',
        gridX: 0,
        gridY: 0,
        year: 2026,
        dateAdded: '2026-05-01'
      }
    ]
  }
];

describe('KÜLV UX, Usability, Accessibility & Honesty Verification', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Estonian decimal measurements, bed drafts & isolated sample garden', () => {
    it('parses Estonian comma decimals like 1,2 and formats back to Estonian comma', () => {
      expect(parseEstonianDecimal('1,2')).toBe(1.2);
      expect(parseEstonianDecimal(' 2,45 m ')).toBe(2.45);
      expect(parseEstonianDecimal('1.8')).toBe(1.8);
      expect(parseEstonianDecimal('abc')).toBeNull();
      expect(formatEstonianDecimal(1.2, 'et')).toBe('1,2');
      expect(formatEstonianDecimal(1.2, 'en')).toBe('1.2');
    });

    it('builds isolated sample garden data without touching real localStorage', () => {
      const sample = buildIsolatedSampleGarden('et', '2026-05-15');
      expect(sample.beds.length).toBeGreaterThanOrEqual(2);
      expect(sample.tasks.length).toBeGreaterThanOrEqual(1);
      expect(sample.beds[0].name).toContain('Näidis');
      expect(window.localStorage.length).toBe(0);
    });

    it('AddBedDialog accepts Estonian comma input 1,2, uses plain copy, saves draft, and clears draft on save', () => {
      window.localStorage.setItem('kulv_beds', '[]');
      const onAddBed = vi.fn();
      const onClose = vi.fn();

      render(
        <GardenProvider>
          <AddBedDialog
            isOpen
            currentBedCount={0}
            onConfirm={onAddBed}
            onDismiss={onClose}
          />
        </GardenProvider>
      );

      expect(screen.getByText(/Valmis peenratüüp/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Laius \(m\)/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Pikkus \(m\)/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Salvesta peenar/i })).toBeInTheDocument();

      const nameInput = screen.getByTestId('add_bed_name_input');
      const widthInput = screen.getByTestId('add_bed_width_input');
      const lengthInput = screen.getByTestId('add_bed_length_input');

      fireEvent.change(nameInput, { target: { value: 'Ürdipeenar' } });
      fireEvent.change(widthInput, { target: { value: '1,2' } });
      fireEvent.change(lengthInput, { target: { value: '2,6' } });

      const draft = loadBedDraft();
      expect(draft).not.toBeNull();
      expect(hasMeaningfulBedDraft(draft)).toBe(true);
      expect(draft?.name).toBe('Ürdipeenar');
      expect(draft?.widthStr).toBe('1,2');

      fireEvent.click(screen.getByTestId('confirm_add_bed_btn'));

      expect(onAddBed).toHaveBeenCalledTimes(1);
      expect(onAddBed.mock.calls[0][0]).toBe('Ürdipeenar');
      expect(onAddBed.mock.calls[0][2]).toBe(1.2);
      expect(onAddBed.mock.calls[0][3]).toBe(2.6);
      expect(window.localStorage.getItem(BED_CREATION_DRAFT_KEY)).toBeNull();
    });

    it('persists and clears bed drafts cleanly via helpers', () => {
      saveBedDraft({
        name: 'Pooleli peenar',
        type: 'raisedBed',
        coverType: 'none',
        widthStr: '1,2',
        lengthStr: '2,4',
        notes: ''
      });
      expect(hasMeaningfulBedDraft(loadBedDraft())).toBe(true);
      clearBedDraft();
      expect(loadBedDraft()).toBeNull();
    });
  });

  describe('2. Honest persistence & sync states', () => {
    it('never reports saved while durable writes are in flight', () => {
      const state = resolveHonestSaveStatus({
        saveStatus: 'saving',
        saveState: { pendingCount: 1, lastCommittedAt: null, lastError: null, storageMode: 'indexeddb' },
        isSignedIn: true,
        isCloudAvailable: true,
        cloudStatus: 'synced'
      });
      expect(state.key).toBe('saving');
      expect(state.labelEt).toBe('Salvestan...');
      expect(state.isDurableLocally).toBe(false);
    });

    it('distinguishes local save, pending sync, synced, and failed states honestly', () => {
      const localOnly = resolveHonestSaveStatus({
        saveStatus: 'saved',
        isSignedIn: false,
        isCloudAvailable: true,
        cloudStatus: 'guest'
      });
      expect(localOnly.labelEt).toBe('Salvestatud seadmesse');

      const pendingSync = resolveHonestSaveStatus({
        saveStatus: 'saved',
        isSignedIn: true,
        isCloudAvailable: true,
        cloudStatus: 'offline',
        isOnline: false
      });
      expect(pendingSync.labelEt).toBe('Ootab sünkroonimist');

      const synced = resolveHonestSaveStatus({
        saveStatus: 'saved',
        isSignedIn: true,
        isCloudAvailable: true,
        cloudStatus: 'synced',
        isOnline: true
      });
      expect(synced.labelEt).toBe('Sünkroonitud');

      const localFailed = resolveHonestSaveStatus({
        saveStatus: 'error',
        isSignedIn: false,
        isCloudAvailable: false,
        cloudStatus: 'guest'
      });
      expect(localFailed.labelEt).toBe('Salvestamine ebaõnnestus');
      expect(localFailed.canRetry).toBe(true);
    });
  });

  describe('3. Privacy-safe Help & Feedback modal', () => {
    it('includes screen name and app version while excluding location and garden data', () => {
      const report = buildPrivacySafeFeedbackReport({
        screenName: 'Aiaplaan',
        appVersion: KULV_APP_VERSION,
        message: 'Peenra lisamine jäi pooleli',
        language: 'et'
      });
      expect(report).toContain('Ekraan: Aiaplaan');
      expect(report).toContain(`Äpi versioon: ${KULV_APP_VERSION}`);
      expect(report).toContain('Peenra lisamine jäi pooleli');
      expect(report).not.toMatch(/59\.\d+|24\.\d+|Tartu|Tallinn|Lõunapoolne kõrgpeenar/i);

      const mailto = buildFeedbackMailtoHref({
        screenName: 'Aiaplaan',
        appVersion: KULV_APP_VERSION,
        message: 'Test',
        language: 'et'
      });
      expect(mailto.startsWith(`mailto:${KULV_SUPPORT_EMAIL}?subject=`)).toBe(true);
    });

    it('renders visible support contact, screen metadata, copy & email actions with zero axe violations', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true
      });

      const { container } = render(
        <HelpFeedbackModal
          isOpen
          onClose={vi.fn()}
          screenName="Avaleht"
          language="et"
        />
      );

      expect(screen.getByTestId('help_feedback_support_email')).toHaveTextContent(KULV_SUPPORT_EMAIL);
      expect(screen.getByTestId('help_feedback_screen_name')).toHaveTextContent('Avaleht');
      expect(screen.getByTestId('help_feedback_app_version')).toHaveTextContent(`v${KULV_APP_VERSION}`);

      fireEvent.change(screen.getByTestId('help_feedback_message_input'), {
        target: { value: 'Nupp oli kitsas' }
      });
      fireEvent.click(screen.getByTestId('help_feedback_copy_btn'));

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledTimes(1);
      });
      expect(writeText.mock.calls[0][0]).toContain('Nupp oli kitsas');

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  describe('4. Weather & frost provenance honesty', () => {
    const freshSafeWeather: WeatherInfo = {
      locationName: 'Tartu',
      lat: 58.378,
      lng: 26.729,
      temperature: 16,
      tempMax: 18,
      tempMin: 7,
      precipitation: 0,
      weatherDescription: 'Selge',
      relativeHumidity: 55,
      windSpeed: 3.2,
      icon: '☀️',
      alerts: [],
      tips: [],
      lastUpdated: '18.05 08:00',
      fetchedAtIso: new Date().toISOString(),
      source: 'live',
      dailyForecast: [
        {
          date: '2026-05-18',
          dayName: 'Esmaspäev',
          tempMax: 18,
          tempMin: 7,
          weatherCode: 0,
          weatherDescription: 'Selge',
          precipitationSum: 0,
          icon: '☀️',
          frostRisk: 'none'
        }
      ]
    };

    const missingWeather: WeatherInfo = {
      locationName: 'Tartu',
      lat: 58.378,
      lng: 26.729,
      temperature: 12,
      tempMax: 14,
      tempMin: 4,
      precipitation: 0,
      weatherDescription: 'Puudub',
      relativeHumidity: 60,
      windSpeed: 2.0,
      icon: '☁️',
      alerts: [],
      tips: [],
      lastUpdated: '',
      source: 'fallback',
      dailyForecast: []
    };

    it('distinguishes external forecast, user-calibrated forecast, model estimate, and missing/stale states', () => {
      const external = resolveWeatherProvenance({ weather: freshSafeWeather });
      expect(external.provenanceLabelEt).toBe('Välisprognoos');
      expect(external.noAlertLabelEt).toBe('Hoiatusläve ei ületatud');
      expect(external.isDataReliable).toBe(true);

      const calibrated = resolveWeatherProvenance({
        weather: freshSafeWeather,
        microclimateProfile: {
          samplesCount: 4,
          openBedSamplesCount: 3,
          dataProvenance: 'user_measured'
        }
      });
      expect(calibrated.provenanceLabelEt).toBe('Sinu aia mõõtmistega korrigeeritud prognoos');

      const missing = resolveWeatherProvenance({ weather: missingWeather });
      expect(missing.provenanceLabelEt).toBe('Mudelhinnang');
      expect(missing.availability).toBe('missing');
      expect(missing.noAlertLabelEt).toBe('Andmed puuduvad');

      const stale = resolveWeatherProvenance({
        weather: {
          ...freshSafeWeather,
          fetchedAtIso: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
        }
      });
      expect(stale.availability).toBe('stale');
      expect(stale.noAlertLabelEt).toContain('Andmed puuduvad');
    });

    it('renders provenance & "Andmed puuduvad" vs "Hoiatusläve ei ületatud" in Frost & Weather widgets', () => {
      const { rerender } = render(
        <EstonianFrostMicroclimateWidget
          regionId="southeast"
          onChangeRegion={vi.fn()}
          weather={missingWeather}
          beds={SAMPLE_BEDS}
          plants={SAMPLE_PLANTS}
          tasks={[]}
          microclimateProfile={{
            name: 'Kodu',
            averageNightOffset: 0,
            terrainClassification: 'standard',
            description: '',
            samplesCount: 0,
            openBedSamplesCount: 0,
            greenhouseSamplesCount: 0,
            greenhouseAverageNightOffset: 0,
            coldFrameSamplesCount: 0,
            coldFrameAverageNightOffset: 0,
            dataProvenance: 'uncalibrated_default'
          }}
          onAddMicroclimateSample={vi.fn()}
          onRemoveMicroclimateSample={vi.fn()}
          onCreateFrostTask={vi.fn().mockReturnValue('t1')}
          onUndoFrostTask={vi.fn()}
          language="et"
        />
      );
      expect(screen.getByTestId('frost_provenance_strip')).toHaveTextContent('Mudelhinnang');
      expect(screen.getByTestId('frost_risk_status_label')).toHaveTextContent('Andmed puuduvad');

      rerender(
        <EstonianFrostMicroclimateWidget
          regionId="southeast"
          onChangeRegion={vi.fn()}
          weather={freshSafeWeather}
          beds={SAMPLE_BEDS}
          plants={SAMPLE_PLANTS}
          tasks={[]}
          microclimateProfile={{
            name: 'Kodu',
            averageNightOffset: -0.5,
            terrainClassification: 'standard',
            description: '',
            samplesCount: 3,
            openBedSamplesCount: 3,
            greenhouseSamplesCount: 0,
            greenhouseAverageNightOffset: 0,
            coldFrameSamplesCount: 0,
            coldFrameAverageNightOffset: 0,
            dataProvenance: 'user_measured',
            lastCalibratedDate: '2026-05-18'
          }}
          onAddMicroclimateSample={vi.fn()}
          onRemoveMicroclimateSample={vi.fn()}
          onCreateFrostTask={vi.fn().mockReturnValue('t1')}
          onUndoFrostTask={vi.fn()}
          language="et"
        />
      );
      expect(screen.getByTestId('frost_provenance_strip')).toHaveTextContent(
        'Sinu aia mõõtmistega korrigeeritud prognoos'
      );
      expect(screen.getByTestId('frost_risk_status_label')).toHaveTextContent(
        'Hoiatusläve ei ületatud'
      );

      render(
        <EstonianRegionalWeatherStrip
          weather={freshSafeWeather}
          activeCounty="Tartumaa"
          language="et"
          onSelectCounty={vi.fn()}
        />
      );
      expect(screen.getByTestId('weather_provenance_strip')).toHaveTextContent('Välisprognoos');
      expect(screen.getByTestId('home_weather_compact_frost_safe')).toHaveTextContent(
        'Hoiatusläve ei ületatud'
      );
    });
  });

  describe('5. Interactive Yard "Peenarde loend" (touch & keyboard without dragging)', () => {
    it('supports opening, resizing with 1,2 comma, adding/removing plants, and deleting beds cleanly', async () => {
      const onSelectBed = vi.fn();
      const onOpenBedDetail = vi.fn();
      const onOpenAddBed = vi.fn();
      const onUpdateBedDimensions = vi.fn();
      const onAddPlantToBed = vi.fn();
      const onRemovePlantFromBed = vi.fn();
      const onRequestDeleteBed = vi.fn();

      const { container } = render(
        <YardBedsListPanel
          beds={SAMPLE_BEDS}
          plants={SAMPLE_PLANTS}
          selectedBedId="bed_1"
          language="et"
          onSelectBed={onSelectBed}
          onOpenBedDetail={onOpenBedDetail}
          onOpenAddBed={onOpenAddBed}
          onUpdateBedDimensions={onUpdateBedDimensions}
          onAddPlantToBed={onAddPlantToBed}
          onRemovePlantFromBed={onRemovePlantFromBed}
          onRequestDeleteBed={onRequestDeleteBed}
        />
      );

      expect(screen.getByText(/Peenarde loend/i)).toBeInTheDocument();
      expect(screen.getByTestId('yard_list_artwork_bed_1')).toBeInTheDocument();
      expect(screen.getByTestId('yard_list_crop_preview_bed_1')).toBeInTheDocument();

      // Open bed
      fireEvent.click(screen.getByTestId('yard_list_open_bed_bed_1'));
      expect(onOpenBedDetail).toHaveBeenCalledWith('bed_1');

      // Inline edit with Estonian decimal comma
      fireEvent.click(screen.getByTestId('yard_list_edit_bed_bed_1'));
      fireEvent.change(screen.getByTestId('yard_list_width_input_bed_1'), {
        target: { value: '1,5' }
      });
      fireEvent.change(screen.getByTestId('yard_list_length_input_bed_1'), {
        target: { value: '3,2' }
      });
      fireEvent.click(screen.getByTestId('yard_list_save_bed_bed_1'));
      expect(onUpdateBedDimensions).toHaveBeenCalledWith('bed_1', 1.5, 3.2, 'Lõunapoolne kõrgpeenar');

      // Inline add plant ("Lisa taim") & remove plant
      fireEvent.click(screen.getByTestId('yard_list_manage_plants_bed_1'));
      fireEvent.change(screen.getByTestId('yard_list_plant_select_bed_1'), {
        target: { value: 'tomat' }
      });
      fireEvent.click(screen.getByTestId('yard_list_confirm_add_plant_bed_1'));
      expect(onAddPlantToBed).toHaveBeenCalledWith('bed_1', SAMPLE_PLANTS[1]);

      fireEvent.click(screen.getByTestId('yard_list_remove_plant_cell_1'));
      expect(onRemovePlantFromBed).toHaveBeenCalledWith('bed_1', 'cell_1');

      // Delete bed
      fireEvent.click(screen.getByTestId('yard_list_delete_bed_bed_1'));
      expect(onRequestDeleteBed).toHaveBeenCalledWith(SAMPLE_BEDS[0]);

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  describe('6. Calendar "Järgmised tööd" & contextual reminders (08:00, 19:00, custom)', () => {
    it('shows action, date, and bed name on every row and only asks notification permission on opt-in', async () => {
      const requestPermission = vi.fn().mockResolvedValue('granted');
      Object.defineProperty(window, 'Notification', {
        value: {
          permission: 'default',
          requestPermission
        },
        configurable: true
      });

      const tasks: Task[] = [
        {
          id: 'task_1',
          title: 'Kasta porgandipeenart',
          completed: false,
          dueDate: '2026-05-20',
          category: 'water',
          bedId: 'bed_1',
          source: 'manual',
          createdAt: '2026-05-15'
        }
      ];

      const onToggleTask = vi.fn();
      const onUpdateTaskReminder = vi.fn();

      const { container } = render(
        <CalendarUpcomingTasksPanel
          tasks={tasks}
          beds={SAMPLE_BEDS}
          language="et"
          onToggleTask={onToggleTask}
          onUpdateTaskReminder={onUpdateTaskReminder}
        />
      );

      // Must NOT request notification permission passively on render
      expect(requestPermission).not.toHaveBeenCalled();

      const row = screen.getByTestId('calendar_upcoming_task_row_task_1');
      expect(row).toHaveTextContent('Kasta porgandipeenart');
      expect(row).toHaveTextContent('20.05.2026');
      expect(row).toHaveTextContent('Lõunapoolne kõrgpeenar');

      // Open contextual reminder picker
      fireEvent.click(screen.getByTestId('task_remind_btn_task_1'));
      expect(screen.getByTestId('task_reminder_quick_08:00_task_1')).toBeInTheDocument();
      expect(screen.getByTestId('task_reminder_quick_19:00_task_1')).toBeInTheDocument();

      // Choose 19:00 quick option, then custom time 07:30 and save
      fireEvent.click(screen.getByTestId('task_reminder_quick_19:00_task_1'));
      fireEvent.change(screen.getByTestId('task_reminder_custom_time_task_1'), {
        target: { value: '07:30' }
      });
      fireEvent.click(screen.getByTestId('task_reminder_save_task_1'));

      await waitFor(() => {
        expect(requestPermission).toHaveBeenCalledTimes(1);
      });
      expect(onUpdateTaskReminder).toHaveBeenCalledWith('task_1', true, '07:30');

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });
});

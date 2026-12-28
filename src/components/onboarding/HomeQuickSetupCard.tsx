import React, { useState } from 'react';
import { Check, MapPin, Plus, Sparkles, Sprout } from 'lucide-react';
import {
  ESTONIAN_COUNTY_LIST,
  ESTONIAN_COUNTY_PROFILES,
  type EstonianCounty,
  type EstonianCountyProfile
} from '../../logic/estonianRegions';
import { ESTONIAN_REGIONS } from '../../logic/estonianFrostEngine';
import {
  ESTONIAN_STARTER_GARDEN_PRESETS,
  type StarterGardenPresetId
} from '../../logic/starterGardenPresets';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

const POPULAR_COUNTIES: readonly EstonianCounty[] = [
  'Harjumaa',
  'Tartumaa',
  'Pärnumaa',
  'Saaremaa',
  'Viljandimaa',
  'Raplamaa'
];

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

export interface HomeQuickSetupCardProps {
  langCode: 'et' | 'en';
  activeCounty: EstonianCountyProfile;
  locationConfirmed: boolean;
  onConfirmCounty: (profile: EstonianCountyProfile) => void;
  onApplyStarterPreset?: (presetId: StarterGardenPresetId) => void;
  onTriggerCreateFirstBed: () => void;
  onTriggerSampleGarden: () => void;
}

export const HomeQuickSetupCard: React.FC<HomeQuickSetupCardProps> = ({
  langCode,
  activeCounty,
  locationConfirmed,
  onConfirmCounty,
  onApplyStarterPreset,
  onTriggerCreateFirstBed,
  onTriggerSampleGarden
}) => {
  const isEn = langCode === 'en';
  const [selectedCounty, setSelectedCounty] = useState<EstonianCounty>(activeCounty.county);
  const [isEditingCounty, setIsEditingCounty] = useState<boolean>(!locationConfirmed);

  const currentProfile = ESTONIAN_COUNTY_PROFILES[selectedCounty] || activeCounty;
  const frostProfile = ESTONIAN_REGIONS[currentProfile.regionId];
  const showStep1Expanded = !locationConfirmed || isEditingCounty;

  const handlePickCounty = (county: EstonianCounty) => {
    const profile = ESTONIAN_COUNTY_PROFILES[county];
    if (!profile) return;
    setSelectedCounty(county);
    onConfirmCounty(profile);
    setIsEditingCounty(false);
  };

  const handleConfirmSelectedCounty = () => {
    onConfirmCounty(currentProfile);
    setIsEditingCounty(false);
  };

  return (
    <section
      data-testid="home_first_run_card"
      aria-labelledby="home-first-run-heading"
      className="overflow-hidden rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-xs flex flex-col"
    >
      {/* Calm Archival Header */}
      <div className="kulv-herbarium-surface px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[var(--kulv-border,#C9BFA9)] flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <p className="m-0 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1.5">
            <Sprout size={14} aria-hidden="true" />
            <span>
              {isEn ? 'Quick spring setup · 2 steps' : 'Kiiralustus kevadeks · 2 sammu'}
            </span>
          </p>
          <h2
            id="home-first-run-heading"
            className="font-serif-display m-0 mt-1 text-xl sm:text-2xl font-bold text-[var(--kulv-text,#2A2E24)] leading-tight"
          >
            {isEn
              ? 'Start your real garden plan in one minute'
              : 'Loo oma kevadine aiaplaan ühe minutiga'}
          </h2>
          <p className="m-0 mt-1 text-xs sm:text-sm text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {isEn
              ? 'Confirm your Estonian county for local frost dates, then pick a starter bed template or add your own bed — sowing tasks appear automatically.'
              : 'Kinnita oma maakond kohalike öökülmaakende jaoks ja vali valmis Eesti peenranäidis või loo oma peenar — kevadised külvitööd tekivad automaatselt.'}
          </p>
        </div>
        <span
          data-testid="quick_setup_step_progress"
          className="font-mono tabular-nums text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
        >
          {locationConfirmed ? '1 / 2' : '0 / 2'}
        </span>
      </div>

      <div className="p-4 sm:p-5 flex flex-col gap-5">
        {/* STEP 1: ESTONIAN COUNTY & FROST WINDOW */}
        <div
          data-testid="quick_setup_step_county"
          className={`rounded-xl border p-3.5 sm:p-4 transition-colors ${
            showStep1Expanded
              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-bg,#FAF6ED)]/65'
              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                aria-hidden="true"
                className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 text-xs font-bold tabular-nums border ${
                  locationConfirmed
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)]'
                }`}
              >
                {locationConfirmed ? <Check size={13} /> : '1'}
              </span>
              <div className="min-w-0">
                <h3 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                  {isEn ? 'Step 1 · Your Estonian county' : 'Samm 1 · Sinu maakond Eestis'}
                </h3>
                {!showStep1Expanded && (
                  <p
                    data-testid="quick_setup_confirmed_county_summary"
                    className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums"
                  >
                    <span className="font-sans font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {currentProfile.county}
                    </span>{' '}
                    · {isEn ? `Zone ${currentProfile.hardinessZone}` : `Tsoon ${currentProfile.hardinessZone}`} ·{' '}
                    {frostProfile.avgLastSpringFrost} – {frostProfile.avgFirstAutumnFrost}
                  </p>
                )}
              </div>
            </div>

            {!showStep1Expanded && (
              <button
                type="button"
                data-testid="quick_setup_change_county_btn"
                onClick={() => setIsEditingCounty(true)}
                className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
              >
                {isEn ? 'Change' : 'Muuda'}
              </button>
            )}
          </div>

          {showStep1Expanded && (
            <div className="mt-3 flex flex-col gap-3">
              {/* Quick-tap popular Estonian counties */}
              <div
                role="group"
                aria-label={isEn ? 'Popular Estonian counties' : 'Levinumad maakonnad'}
                className="flex flex-wrap gap-1.5"
              >
                {POPULAR_COUNTIES.map((county) => {
                  const isActive = selectedCounty === county;
                  return (
                    <button
                      key={county}
                      type="button"
                      data-testid={`quick_setup_county_chip_${county}`}
                      aria-pressed={isActive}
                      onClick={() => handlePickCounty(county)}
                      className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs cursor-pointer whitespace-nowrap transition-colors ${FOCUS_RING_CLASS} ${
                        isActive
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                          : 'border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                      }`}
                    >
                      {county}
                    </button>
                  );
                })}
              </div>

              {/* Full 15-county selector + live frost window + confirm button */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <label className="flex-1 min-w-0 flex items-center gap-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] px-3 min-h-[44px] focus-within:ring-2 focus-within:ring-[var(--kulv-focus,#4F6B45)]">
                  <MapPin
                    size={15}
                    className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="sr-only">
                    {isEn ? 'All 15 Estonian counties' : 'Kõik 15 Eesti maakonda'}
                  </span>
                  <select
                    data-testid="quick_setup_county_select"
                    aria-label={isEn ? 'Select Estonian county' : 'Vali Eesti maakond'}
                    value={selectedCounty}
                    onChange={(e) => handlePickCounty(e.target.value as EstonianCounty)}
                    className="w-full min-h-[44px] bg-transparent border-0 outline-none text-base sm:text-sm font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                  >
                    {ESTONIAN_COUNTY_LIST.map((profile) => {
                      const reg = ESTONIAN_REGIONS[profile.regionId];
                      return (
                        <option key={profile.county} value={profile.county}>
                          {profile.county} ({profile.center} · {reg.avgLastSpringFrost})
                        </option>
                      );
                    })}
                  </select>
                </label>

                <button
                  type="button"
                  data-testid="quick_setup_confirm_county_btn"
                  onClick={handleConfirmSelectedCounty}
                  className={`kulv-spring-press min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${FOCUS_RING_CLASS}`}
                >
                  <Check size={15} aria-hidden="true" />
                  <span>
                    {isEn
                      ? `Confirm ${currentProfile.county}`
                      : `Kinnita ${currentProfile.county}`}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                <span className="font-mono tabular-nums">
                  {isEn ? 'Zone' : 'Tsoon'}{' '}
                  <strong className="text-[var(--kulv-text,#2A2E24)]">
                    {currentProfile.hardinessZone}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {isEn ? 'Spring frost:' : 'Kevadine öökülm:'}{' '}
                  <strong className="text-[var(--kulv-text,#2A2E24)]">
                    {frostProfile.avgLastSpringFrost}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {isEn ? 'Autumn frost:' : 'Sügiskülm:'}{' '}
                  <strong className="text-[var(--kulv-text,#2A2E24)]">
                    {frostProfile.avgFirstAutumnFrost}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* STEP 2: FIRST SPRING BED + AUTO-GENERATED SOWING PLAN */}
        <div
          data-testid="quick_setup_step_bed"
          className={`rounded-xl border p-3.5 sm:p-4 flex flex-col gap-3.5 transition-colors ${
            locationConfirmed && !showStep1Expanded
              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-bg,#FAF6ED)]/65'
              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 text-xs font-bold tabular-nums mt-0.5 border ${
                locationConfirmed
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)]'
              }`}
            >
              2
            </span>
            <div className="min-w-0">
              <h3 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn
                  ? 'Step 2 · Pick a starter spring template or create your first bed'
                  : 'Samm 2 · Vali valmis kevadnäidis või loo oma peenar'}
              </h3>
              <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                {isEn
                  ? `One tap confirms ${currentProfile.county} (${frostProfile.avgLastSpringFrost}), adds starter beds with companion crops, and schedules sowing tasks.`
                  : `Üks klõps kinnitab ${currentProfile.county} (${frostProfile.avgLastSpringFrost}), lisab seltsilistaimedega peenrad ja loob külvitööd.`}
              </p>
            </div>
          </div>

          {onApplyStarterPreset && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {ESTONIAN_STARTER_GARDEN_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  data-testid={`quick_setup_preset_card_${preset.id}`}
                  className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex flex-col justify-between gap-2.5"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? preset.titleEn : preset.titleEt}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
                        {preset.previewPlantIds.map((pid) => (
                          <BotanicalPlantIcon key={pid} plantId={pid} size={18} ariaHidden />
                        ))}
                      </span>
                    </div>
                    <p className="m-0 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                      {isEn ? preset.summaryEn : preset.summaryEt}
                    </p>
                    <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn ? preset.metaEn : preset.metaEt}
                    </span>
                  </div>

                  <button
                    type="button"
                    data-testid={`quick_setup_preset_btn_${preset.id}`}
                    onClick={() => onApplyStarterPreset(preset.id)}
                    className={`kulv-spring-press min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/65 hover:bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-primary-strong,#243D2B)] hover:text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-between gap-2 cursor-pointer transition-colors whitespace-nowrap ${FOCUS_RING_CLASS}`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles size={13} aria-hidden="true" />
                      <span>{isEn ? 'Use template' : 'Vali näidis'}</span>
                    </span>
                    <Plus size={14} aria-hidden="true" className="shrink-0" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/65">
            <button
              type="button"
              data-testid="home_create_first_bed_btn"
              onClick={onTriggerCreateFirstBed}
              className={`kulv-spring-press min-h-[48px] px-5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
            >
              <Plus size={17} aria-hidden="true" />
              <span>{isEn ? 'Create custom bed' : 'Loo oma peenar'}</span>
            </button>
            <button
              type="button"
              data-testid="home_view_sample_garden_btn"
              onClick={onTriggerSampleGarden}
              className={`min-h-[48px] px-4 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
            >
              <Sprout size={16} aria-hidden="true" />
              <span>{isEn ? 'Explore read-only sample' : 'Vaata näidisaeda'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

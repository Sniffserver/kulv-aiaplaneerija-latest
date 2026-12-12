import React, { useMemo, useState } from 'react';
import { BedPlantingCell, GardenBed, Plant, SeasonWave } from '../../../types';
import { BedSuccessionSlot, CropProtectionType, SeasonSlot } from '../../../types/rotation';
import { CompanionEngine, BedHarmonyScore } from '../../../logic/companionEngine';
import { CropRotationEngine } from '../../../logic/cropRotationEngine';
import { SuccessionPlannerEngine, SuccessionRecommendation } from '../../../logic/successionPlannerEngine';
import { useCropRotationStore } from '../../../stores/cropRotationStore';
import { SuccessionWaveTimeline } from './SuccessionWaveTimeline';
import { SeedTransplantShoppingPanel } from './SeedTransplantShoppingPanel';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';
import {
  Sprout,
  RotateCcw,
  CalendarPlus,
  AlertTriangle,
  CheckCircle2,
  Info,
  Check,
  Sparkles
} from 'lucide-react';

interface BedAgronomyAdvisorPanelProps {
  bed: GardenBed;
  allBeds: GardenBed[];
  allPlants: Plant[];
  selectedPlant: Plant | null;
  bedHarmony: BedHarmonyScore;
  language: 'et' | 'en';
  onJumpToWave?: (wave: SeasonWave) => void;
  onOpenOptimizer?: () => void;
  onApplyThreeWavePlan?: (
    plantings: BedPlantingCell[],
    slots: Array<Omit<BedSuccessionSlot, 'id'>>,
    presetTitle: string
  ) => void;
  canUndo?: boolean;
  onUndo?: () => void;
}

function mapBedCoverToProtection(coverType: GardenBed['coverType']): CropProtectionType {
  if (coverType === 'greenhouse') return 'greenhouse';
  if (coverType === 'fleece') return 'fleece';
  if (coverType === 'coldFrame') return 'cold_frame';
  return 'none';
}

function inferSeasonSlot(mmdd: string): SeasonSlot {
  const month = Number(mmdd.split('-')[0] || 6);
  if (month <= 5) return 'early_spring';
  if (month >= 8) return 'autumn_late';
  return 'main_crop';
}

export const BedAgronomyAdvisorPanel: React.FC<BedAgronomyAdvisorPanelProps> = ({
  bed,
  allBeds,
  allPlants,
  selectedPlant,
  bedHarmony,
  language,
  onJumpToWave,
  onOpenOptimizer,
  onApplyThreeWavePlan,
  canUndo,
  onUndo
}) => {
  const selectedYear = useCropRotationStore((s) => s.selectedYear);
  const selectedRegion = useCropRotationStore((s) => s.selectedRegion);
  const successionSlots = useCropRotationStore((s) => s.successionSlots);
  const historyRecords = useCropRotationStore((s) => s.historyRecords);
  const addSuccessionSlot = useCropRotationStore((s) => s.addSuccessionSlot);
  const deleteSuccessionSlot = useCropRotationStore((s) => s.deleteSuccessionSlot);

  const [scheduledPlantIds, setScheduledPlantIds] = useState<string[]>([]);

  const bedHistory = useMemo(
    () => historyRecords.filter((h) => h.bedId === bed.id).sort((a, b) => b.year - a.year),
    [historyRecords, bed.id]
  );

  // Evaluate crop rotation warnings for every unique crop in this bed (plus selected dock plant)
  const rotationEvaluation = useMemo(() => {
    const candidateIds = new Set<string>(bed.plantings.map((p) => p.plantId));
    if (selectedPlant) candidateIds.add(selectedPlant.id);

    const candidates = allPlants.filter((p) => candidateIds.has(p.id));
    const alerts = candidates.flatMap((plant) =>
      CropRotationEngine.checkBedBotanicalRotationWarnings(bedHistory, plant, selectedYear).map((alert) => ({
        plant,
        alert
      }))
    );

    // Deduplicate by alert ID
    const unique = new Map<string, (typeof alerts)[number]>();
    for (const item of alerts) {
      if (!unique.has(item.alert.id)) {
        unique.set(item.alert.id, item);
      }
    }
    return {
      candidates,
      alerts: Array.from(unique.values())
    };
  }, [bed.plantings, selectedPlant, allPlants, bedHistory, selectedYear]);

  // Existing succession slots for this bed & year
  const bedSuccessionSlots = useMemo(
    () => successionSlots.filter((s) => s.bedId === bed.id && s.year === selectedYear),
    [successionSlots, bed.id, selectedYear]
  );

  // Evaluate follow-up succession crops
  const successionRecs = useMemo(() => {
    return SuccessionPlannerEngine.evaluateFollowUpCrops(
      bed.id,
      selectedYear,
      successionSlots,
      allPlants,
      allBeds.length > 0 ? allBeds : [bed],
      selectedRegion
    ).slice(0, 5);
  }, [bed, allBeds, selectedYear, successionSlots, allPlants, selectedRegion]);

  const handleScheduleSuccession = (rec: SuccessionRecommendation) => {
    const family = CropRotationEngine.resolveFamilyId(rec.plant);
    const guild = CropRotationEngine.resolveGuild(rec.plant);
    addSuccessionSlot({
      bedId: bed.id,
      year: selectedYear,
      seasonSlot: inferSeasonSlot(rec.earliestSowDate),
      plantId: rec.plant.id,
      plantName: rec.plant.name,
      plantNameEn: rec.plant.nameEn,
      plantIcon: rec.plant.icon,
      botanicalFamily: family,
      guild,
      sowDate: rec.earliestSowDate,
      harvestDate: rec.estimatedHarvestDate,
      daysToMaturity: rec.daysOccupyingBed,
      protectionType: mapBedCoverToProtection(bed.coverType),
      notes: language === 'en' ? rec.explanationEn : rec.explanationEt
    });
    setScheduledPlantIds((prev) => (prev.includes(rec.plant.id) ? prev : [...prev, rec.plant.id]));
  };

  const regionLabel =
    selectedRegion === 'north_coast'
      ? language === 'en'
        ? 'North Coast (Zone 5b/6a)'
        : 'Põhjarannik (tsoon 5b/6a)'
      : selectedRegion === 'islands'
        ? language === 'en'
          ? 'Islands (Zone 6a/6b)'
          : 'Saared (tsoon 6a/6b)'
        : selectedRegion === 'southeast'
          ? language === 'en'
            ? 'Southeast Estonia (Zone 4b/5a)'
            : 'Kagu-Eesti (tsoon 4b/5a)'
          : language === 'en'
            ? 'Central Estonia (Zone 5a)'
            : 'Kesk-Eesti (tsoon 5a)';

  // Deduplicated companion pair explanations
  const companionPairs = useMemo(() => {
    const uniquePlantIds = Array.from(new Set(bed.plantings.map((p) => p.plantId)));
    const results = [];
    for (let i = 0; i < uniquePlantIds.length; i++) {
      for (let j = i + 1; j < uniquePlantIds.length; j++) {
        const rec = CompanionEngine.evaluatePair(uniquePlantIds[i], uniquePlantIds[j], allPlants, language);
        if (rec.classification === 'beneficial' || rec.classification === 'incompatible') {
          results.push(rec);
        }
      }
    }
    return results;
  }, [bed.plantings, allPlants, language]);

  const handleApplyThreeWaveWithSync = (
    plantings: BedPlantingCell[],
    slots: Array<Omit<BedSuccessionSlot, 'id'>>,
    presetTitle: string
  ) => {
    // Sync CropRotationStore succession slots for this bed & year cleanly
    for (const existing of bedSuccessionSlots) {
      deleteSuccessionSlot(existing.id);
    }
    for (const slot of slots) {
      addSuccessionSlot(slot);
    }
    onApplyThreeWavePlan?.(plantings, slots, presetTitle);
  };

  return (
    <div data-testid="bed_agronomy_advisor_panel" className="flex flex-col gap-3">
      {/* 0. Interactive 3-Wave Seasonal Succession Timeline & Nordic Presets */}
      <SuccessionWaveTimeline
        bed={bed}
        allPlants={allPlants}
        regionId={selectedRegion}
        selectedYear={selectedYear}
        language={language}
        onJumpToWave={onJumpToWave}
        onApplyThreeWavePlan={onApplyThreeWavePlan ? handleApplyThreeWaveWithSync : undefined}
        canUndo={canUndo}
        onUndo={onUndo}
      />

      {/* 1. Explainable Companion Planting */}
      <section className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
            <Sprout size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>
              {language === 'en' ? 'Companion Planting Evidence' : 'Seltsilistaimede sobivus'}
            </span>
          </h4>
          <span className="text-xs font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)]">
            {bedHarmony.harmonyPercentage}% · +{bedHarmony.positivePairs} / -{bedHarmony.negativePairs}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">{bedHarmony.summary}</p>
          {onOpenOptimizer && (
            <button
              type="button"
              data-testid="agronomy_optimize_bed_btn"
              onClick={onOpenOptimizer}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-bold cursor-pointer"
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>
                {bedHarmony.negativePairs > 0
                  ? language === 'en'
                    ? 'Auto-Fix Conflicts'
                    : 'Lahenda konfliktid'
                  : language === 'en'
                    ? 'Optimize Bed Layout'
                    : 'Optimeeri paigutus'}
              </span>
            </button>
          )}
        </div>

        {companionPairs.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {companionPairs.map((pair) => {
              const harmful = pair.classification === 'incompatible';
              return (
                <div
                  key={`${pair.canonicalIdA}_${pair.canonicalIdB}`}
                  className={`rounded-lg border px-2.5 py-2 text-xs flex flex-col gap-0.5 ${
                    harmful
                      ? 'border-[var(--kulv-danger,#B85C33)]/35 bg-[var(--kulv-accent-soft,#F3D8C2)]/45 text-[var(--kulv-danger-text,#8C1D18)]'
                      : 'border-[var(--kulv-primary,#4F6B45)]/30 bg-[var(--kulv-surface-muted,#EFE6D4)]/55 text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold flex items-center gap-1">
                      {harmful ? (
                        <AlertTriangle size={13} aria-hidden="true" />
                      ) : (
                        <CheckCircle2 size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                      )}
                      {pair.plantA} + {pair.plantB}
                    </span>
                    <span className="text-[10px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      {pair.confidence} · {pair.source}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                    {language === 'en' ? pair.explanationEn : pair.explanationEt}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 rounded-lg px-2.5 py-2">
            {language === 'en'
              ? 'Plant at least two different crops in this bed to inspect documented companion interactions.'
              : 'Lisa peenrasse vähemalt kaks erinevat taime, et näha heade ja halbade naabrite seoseid.'}
          </div>
        )}
      </section>

      {/* 2. Live Crop Rotation Check */}
      <section
        data-testid="bed_rotation_section"
        className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-2.5"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
            <RotateCcw size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>
              {language === 'en'
                ? `Crop Rotation Audit (${selectedYear})`
                : `Külvikorra kontroll (${selectedYear})`}
            </span>
          </h4>
          <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {language === 'en'
              ? `${bedHistory.length} prior season${bedHistory.length === 1 ? '' : 's'} on record`
              : `${bedHistory.length} ${bedHistory.length === 1 ? 'varasem hooaeg' : 'varasemat hooaega'} ajaloos`}
          </span>
        </div>

        {bedHistory.length > 0 && (
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            {language === 'en' ? 'Recorded bed history:' : 'Peenra ajalugu:'}{' '}
            {bedHistory
              .slice(0, 3)
              .map((h) => `${h.year}: ${h.plantings.map((p) => `${p.plantName} (${p.family})`).join(', ')}`)
              .join(' · ')}
          </div>
        )}

        {rotationEvaluation.alerts.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {rotationEvaluation.alerts.map(({ alert }) => {
              const isGood = alert.severity === 'good';
              const isDanger = alert.severity === 'danger';
              return (
                <div
                  key={alert.id}
                  data-testid={`bed_rotation_alert_${alert.id}`}
                  className={`rounded-lg border px-2.5 py-2 text-xs flex flex-col gap-1 ${
                    isDanger
                      ? 'border-[var(--kulv-danger,#B85C33)]/45 bg-[var(--kulv-accent-soft,#F3D8C2)]/55 text-[var(--kulv-danger-text,#8C1D18)]'
                      : isGood
                        ? 'border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-[var(--kulv-primary-strong,#243D2B)]'
                        : 'border-amber-600/35 bg-amber-50/60 dark:bg-amber-950/30 text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between gap-2 flex-wrap">
                    <span>{language === 'en' ? alert.titleEn : alert.titleEt}</span>
                    <span className="text-[10px] font-mono tabular-nums opacity-85">
                      {language === 'en'
                        ? `Min break: ${alert.breakYearsRequired} yr`
                        : `Min vahe: ${alert.breakYearsRequired} a`}
                    </span>
                  </div>
                  <div className="text-[11px]">
                    {language === 'en' ? alert.messageEn : alert.messageEt}
                  </div>
                  <div className="text-[11px] font-semibold">
                    {language === 'en' ? alert.recommendationEn : alert.recommendationEt}
                  </div>
                  <div className="text-[10px] text-[var(--kulv-text-muted,#5F675A)]">
                    {alert.pathogenVector ? `${alert.pathogenVector} · ` : ''}
                    {alert.evidence.source} ({alert.evidence.verifiedYear})
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-start gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 rounded-lg px-2.5 py-2">
            <Info size={13} aria-hidden="true" className="shrink-0 mt-0.5 text-[var(--kulv-primary,#4F6B45)]" />
            <span>
              {bedHistory.length === 0
                ? language === 'en'
                  ? 'No multi-year rotation history recorded for this bed yet. Add prior seasons in the Crop Rotation Timeline to enable pathogen break-year alerts.'
                  : 'Selle peenra varasem külviajalugu puudub. Lisa eelmiste hooaegade taimed külvikorra vaates, et näha haigusriskide hoiatusi.'
                : language === 'en'
                  ? 'No rotation family conflicts detected against this bed’s recorded history.'
                  : 'Peenra ajaloo põhjal külvikorra konflikte ei ole.'}
            </span>
          </div>
        )}
      </section>

      {/* 3. Inline Succession Planner */}
      <section
        data-testid="bed_succession_section"
        className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-2.5"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
            <CalendarPlus size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>
              {language === 'en'
                ? `Succession Planning (${selectedYear})`
                : `Järelkülvi plaan (${selectedYear})`}
            </span>
          </h4>
          <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {language === 'en'
              ? `${bedSuccessionSlots.length} scheduled slot${bedSuccessionSlots.length === 1 ? '' : 's'}`
              : `${bedSuccessionSlots.length} ${bedSuccessionSlots.length === 1 ? 'planeeritud tsükkel' : 'planeeritud tsüklit'}`}
          </span>
        </div>

        {/* Scheduled slots summary */}
        {bedSuccessionSlots.length > 0 && (
          <div className="flex flex-col gap-1 text-[11px] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 rounded-lg p-2">
            <div className="font-semibold text-[var(--kulv-text,#2A2E24)]">
              {language === 'en' ? 'Current season schedule:' : 'Planeeritud tsüklid sellel peenral:'}
            </div>
            {bedSuccessionSlots.map((slot) => (
              <div key={slot.id} className="flex items-center justify-between gap-2 font-mono tabular-nums">
                <span className="font-sans text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5">
                  <BotanicalPlantIcon
                    plantId={slot.plantId}
                    plantName={language === 'en' && slot.plantNameEn ? slot.plantNameEn : slot.plantName}
                    size={16}
                  />
                  <span>{language === 'en' && slot.plantNameEn ? slot.plantNameEn : slot.plantName}</span>
                </span>
                <span className="text-[var(--kulv-text-muted,#5F675A)]">
                  {slot.sowDate} → {slot.harvestDate} ({slot.daysToMaturity}d)
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Explicit succession assumptions */}
        <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
          {language === 'en'
            ? `Assumptions: ${regionLabel} frost profile · cover "${bed.coverType}" · 3-day bed turnover buffer · catalog DTM (65d fallback if missing).`
            : `Eeldused: ${regionLabel} öökülmaprofiil · kate "${bed.coverType}" · 3-päevane peenra ettevalmistusaeg · kataloogi kasvuaeg (puudumisel 65 p).`}
        </div>

        {successionRecs.length > 0 && successionRecs.every((r) => r.suitabilityCategory === 'blocked') && (
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 rounded-lg px-2.5 py-2">
            {language === 'en'
              ? `This bed is already fully scheduled through the ${selectedYear} autumn frost window. Adjust slots in the Crop Rotation Timeline to open space for another follow-up crop.`
              : `See peenar on ${selectedYear}. hooaja sügiseste öökülmadeni juba täielikult planeeritud. Uue järelkultuuri lisamiseks vabasta aken Külvikorra ajajoonel.`}
          </div>
        )}

        {/* Recommended follow-up crops */}
        <div className="flex flex-col gap-1.5">
          {successionRecs.map((rec) => {
            const isScheduled = scheduledPlantIds.includes(rec.plant.id);
            const isBlocked = rec.suitabilityCategory === 'blocked';
            return (
              <div
                key={rec.plant.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 px-2.5 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5 flex-wrap">
                    <BotanicalPlantIcon
                      plantId={rec.plant.id}
                      plantName={rec.plant.name}
                      size={16}
                    />
                    <span>{rec.plant.name}</span>
                    <span className="text-[10px] font-mono tabular-nums font-normal text-[var(--kulv-text-muted,#5F675A)]">
                      {rec.earliestSowDate} → {rec.estimatedHarvestDate} ({rec.daysOccupyingBed}d · {rec.suitabilityScore}%)
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                    {language === 'en' ? rec.explanationEn : rec.explanationEt}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBlocked || isScheduled}
                  data-testid={`schedule_succession_${rec.plant.id}`}
                  onClick={() => handleScheduleSuccession(rec)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-[11px] font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {isScheduled ? (
                    <>
                      <Check size={13} aria-hidden="true" />
                      <span>{language === 'en' ? 'Scheduled' : 'Lisatud'}</span>
                    </>
                  ) : (
                    <>
                      <CalendarPlus size={13} aria-hidden="true" />
                      <span>{language === 'en' ? 'Schedule' : 'Lisa tsükkel'}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Current-Bed & Yard-Wide Seed Packets, Seedlings & Indoor Start Schedule */}
      <SeedTransplantShoppingPanel
        activeBed={bed}
        allBeds={allBeds}
        allPlants={allPlants}
        language={language}
        defaultScope="bed"
        showScopeToggle={true}
      />
    </div>
  );
};

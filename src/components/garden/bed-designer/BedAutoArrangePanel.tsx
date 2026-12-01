import React, { useMemo, useState } from 'react';
import { BedLayoutMode, BedPlantingCell, GardenBed, Plant } from '../../../types';
import {
  autoArrangeBed,
  AutoArrangementExplanation,
  resolveCropCanopyProfile
} from '../../../logic/bedDesignerEngine';
import { Sparkles, Undo2, Compass, CheckCircle2, AlertTriangle, Info } from 'lucide-react';

interface BedAutoArrangePanelProps {
  bed: GardenBed;
  allPlants: Plant[];
  mode: BedLayoutMode;
  northAngleDeg: number;
  language: 'et' | 'en';
  onApplyArrangement: (plantings: BedPlantingCell[], mode: BedLayoutMode) => void;
}

export const BedAutoArrangePanel: React.FC<BedAutoArrangePanelProps> = ({
  bed,
  allPlants,
  mode,
  northAngleDeg,
  language,
  onApplyArrangement
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const existingIds = Array.from(new Set(bed.plantings.map((p) => p.plantId))).filter((id) =>
      allPlants.some((p) => p.id === id)
    );
    if (existingIds.length >= 2) return existingIds;
    const preferred = ['tomat', 'basiilik', 'porgand', 'sibul', 'salat', 'redis'];
    const found = preferred.filter((id) => allPlants.some((p) => p.id === id)).slice(0, 4);
    return found.length > 0 ? found : allPlants.slice(0, Math.min(4, allPlants.length)).map((p) => p.id);
  });
  const [lastExplanation, setLastExplanation] = useState<AutoArrangementExplanation | null>(null);
  const [previousPlantings, setPreviousPlantings] = useState<BedPlantingCell[] | null>(null);

  const togglePlant = (plantId: string) => {
    setSelectedIds((prev) =>
      prev.includes(plantId) ? prev.filter((id) => id !== plantId) : [...prev, plantId]
    );
  };

  const selectedPlants = useMemo(
    () => allPlants.filter((p) => selectedIds.includes(p.id)),
    [allPlants, selectedIds]
  );

  const handleGenerateAndApply = () => {
    if (selectedPlants.length === 0) return;
    setPreviousPlantings(bed.plantings);
    const result = autoArrangeBed({
      bed,
      selectedPlants,
      allPlants,
      mode,
      northAngleDeg,
      language
    });
    setLastExplanation(result.explanation);
    onApplyArrangement(result.plantings, mode);
  };

  const handleUndo = () => {
    if (!previousPlantings) return;
    onApplyArrangement(previousPlantings, mode);
    setPreviousPlantings(null);
  };

  const handleUseCurrentBedCrops = () => {
    const existingIds = Array.from(new Set(bed.plantings.map((p) => p.plantId))).filter((id) =>
      allPlants.some((p) => p.id === id)
    );
    if (existingIds.length > 0) {
      setSelectedIds(existingIds);
    }
  };

  const tierLabel = (tier: 'tall' | 'medium' | 'low') => {
    if (tier === 'tall') return language === 'en' ? 'Tall · North' : 'Kõrge · Põhi';
    if (tier === 'medium') return language === 'en' ? 'Medium · Mid' : 'Keskmine';
    return language === 'en' ? 'Low · South' : 'Madal · Lõuna';
  };

  return (
    <div data-testid="bed_auto_arrange_panel" className="flex flex-col gap-3">
      <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <h4 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
              <Sparkles size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span>
                {language === 'en'
                  ? 'Automatic Plant Arrangement (Companions · Spacing · Tall-North)'
                  : 'Automaatne taimede paigutus (Kaaslased · Vahekaugus · Kõrged põhja)'}
              </span>
            </h4>
            <p className="m-0 mt-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {language === 'en'
                ? `Generates a deterministic ${mode === 'free' ? 'Free (cm)' : 'Grid (50 cm)'} layout placing tall crops along the northern edge, enforcing plant spacing, and maximizing companion synergy.`
                : `Koostab läbipaistva ${mode === 'free' ? 'vabapaigutuse (cm)' : '50 cm ruudustiku'} plaani: kõrged taimed põhjaserva, vahekaugused hoitud ja kaaslastaimede sünergia maksimeeritud.`}
            </p>
          </div>
          {bed.plantings.length > 0 && (
            <button
              type="button"
              onClick={handleUseCurrentBedCrops}
              className="text-[11px] font-semibold px-2.5 py-1.5 min-h-[34px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer"
            >
              {language === 'en' ? 'Use current bed crops' : 'Kasuta peenra taimi'}
            </button>
          )}
        </div>

        {/* Crop Mix Picker */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
            {language === 'en'
              ? `Select crops to arrange (${selectedIds.length} chosen):`
              : `Vali paigutatavad kultuurid (${selectedIds.length} valitud):`}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
            {allPlants.map((plant) => {
              const checked = selectedIds.includes(plant.id);
              const canopy = resolveCropCanopyProfile(plant);
              return (
                <button
                  key={plant.id}
                  type="button"
                  aria-pressed={checked}
                  data-testid={`auto_arrange_crop_${plant.id}`}
                  onClick={() => togglePlant(plant.id)}
                  className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-lg border text-left text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)]/12 text-[var(--kulv-text,#2A2E24)] font-semibold'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 text-[var(--kulv-text-muted,#5F675A)]'
                  }`}
                >
                  <span className="truncate">
                    <span aria-hidden="true" className="mr-1">
                      {plant.icon}
                    </span>
                    {plant.name}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums opacity-80 shrink-0">
                    {canopy.tier === 'tall' ? '↑N' : canopy.tier === 'medium' ? '●M' : '↓S'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={selectedPlants.length === 0}
            onClick={handleGenerateAndApply}
            data-testid="auto_arrange_apply_btn"
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>
              {language === 'en' ? 'Generate & Apply Layout' : 'Koosta ja rakenda paigutus'}
            </span>
          </button>

          {previousPlantings && (
            <button
              type="button"
              onClick={handleUndo}
              data-testid="auto_arrange_undo_btn"
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer"
            >
              <Undo2 size={14} aria-hidden="true" />
              <span>{language === 'en' ? 'Undo auto-arrange' : 'Võta tagasi'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Explainable Arrangement Report */}
      {lastExplanation && (
        <div
          data-testid="auto_arrange_explanation"
          className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3"
        >
          <div className="flex items-start gap-2 text-xs text-[var(--kulv-text,#2A2E24)]">
            <CheckCircle2 size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-bold">
                {language === 'en' ? 'Arrangement Rationale' : 'Paigutuse aianduslik põhjendus'}
              </div>
              <div className="text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                {language === 'en' ? lastExplanation.summaryEn : lastExplanation.summaryEt}
              </div>
            </div>
          </div>

          {/* Tall-North Band Assignments */}
          <div className="flex flex-col gap-1.5">
            <div className="text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
              <Compass size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span>{language === 'en' ? 'Sun & Canopy Height Bands' : 'Päikese- ja kõrgusrinded'}</span>
            </div>
            <div className="flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/50 border border-[var(--kulv-border,#C9BFA9)] rounded-lg overflow-hidden">
              {lastExplanation.bandAssignments.map((band) => (
                <div
                  key={band.plantId}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs bg-[var(--kulv-surface-muted,#EFE6D4)]/35"
                >
                  <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {band.plantName}{' '}
                    <span className="font-normal text-[var(--kulv-text-muted,#5F675A)]">
                      · {tierLabel(band.tier)} (~{band.estimatedHeightCm} cm)
                    </span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                    ×{band.placedCount}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Companion synergies achieved */}
          {lastExplanation.beneficialPairs.length > 0 && (
            <div className="flex flex-col gap-1">
              <div className="text-[11px] font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                {language === 'en' ? 'Companion Synergies Paired' : 'Loodud toetavad naabrused'}
              </div>
              {lastExplanation.beneficialPairs.map((pair, i) => (
                <div
                  key={i}
                  className="rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-2.5 py-1.5 text-[11px] text-[var(--kulv-text,#2A2E24)]"
                >
                  <strong>
                    {pair.plantA} + {pair.plantB}
                  </strong>{' '}
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">
                    ({pair.confidence} · {pair.source})
                  </span>
                  <div className="text-[var(--kulv-text-muted,#5F675A)] mt-0.5">{pair.mechanism}</div>
                </div>
              ))}
            </div>
          )}

          {/* Overflow warnings if any */}
          {lastExplanation.overflowCrops.length > 0 && (
            <div className="flex flex-col gap-1">
              {lastExplanation.overflowCrops.map((ov) => (
                <div
                  key={ov.plantId}
                  className="flex items-start gap-2 rounded-lg bg-[var(--kulv-accent-soft,#F3D8C2)]/60 px-2.5 py-1.5 text-[11px] text-[var(--kulv-danger-text,#8C1D18)]"
                >
                  <AlertTriangle size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong>{ov.plantName}:</strong> {language === 'en' ? ov.reasonEn : ov.reasonEt}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Explicit assumptions */}
          <div className="rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2.5 flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--kulv-text,#2A2E24)]">
              <Info size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              <span>{language === 'en' ? 'Explicit Horticultural Assumptions' : 'Aianduslikud eeldused'}</span>
            </div>
            <ul className="m-0 pl-4 text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex flex-col gap-0.5">
              {(language === 'en' ? lastExplanation.assumptionsEn : lastExplanation.assumptionsEt).map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

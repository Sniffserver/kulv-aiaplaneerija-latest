import React, { useMemo, useState } from 'react';
import { GardenBed, HarvestQuality, JournalEntry, Plant } from '../../../types';
import { calculateBedHarvestSummary } from '../../../logic/harvestAnalytics';
import { getTodayInTimeZone } from '../../../logic/dateTime';
import { Scale, PlusCircle, Award, Info } from 'lucide-react';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';

interface BedHarvestPanelProps {
  bed: GardenBed;
  allPlants: Plant[];
  journal: JournalEntry[];
  defaultPlantId?: string | null;
  timezone?: string;
  language: 'et' | 'en';
  onLogHarvest: (payload: {
    plantId: string;
    plantName: string;
    quantity: number;
    unit: 'kg' | 'g' | 'tk';
    weightKg: number | null;
    quality: HarvestQuality;
    date: string;
    notes: string;
  }) => void;
}

const QUALITY_OPTIONS: Array<{ value: HarvestQuality; labelEt: string; labelEn: string }> = [
  { value: 'excellent', labelEt: 'Suurepärane', labelEn: 'Excellent' },
  { value: 'good', labelEt: 'Hea', labelEn: 'Good' },
  { value: 'fair', labelEt: 'Rahuldav', labelEn: 'Fair' },
  { value: 'poor', labelEt: 'Nõrk', labelEn: 'Poor' }
];

export const BedHarvestPanel: React.FC<BedHarvestPanelProps> = ({
  bed,
  allPlants,
  journal,
  defaultPlantId,
  timezone,
  language,
  onLogHarvest
}) => {
  // Prefer crops actually planted in this bed at the top of the dropdown
  const bedPlantOptions = useMemo(() => {
    const plantedIds = new Set(bed.plantings.map((p) => p.plantId));
    const inBed = allPlants.filter((p) => plantedIds.has(p.id));
    const others = allPlants.filter((p) => !plantedIds.has(p.id));
    return [...inBed, ...others];
  }, [bed.plantings, allPlants]);

  const initialPlantId =
    defaultPlantId || bed.plantings[0]?.plantId || bedPlantOptions[0]?.id || '';

  const [plantId, setPlantId] = useState<string>(initialPlantId);
  const [quantityStr, setQuantityStr] = useState<string>('1.2');
  const [unit, setUnit] = useState<'kg' | 'g' | 'tk'>('kg');
  const [optionalWeightKgStr, setOptionalWeightKgStr] = useState<string>('');
  const [quality, setQuality] = useState<HarvestQuality>('excellent');
  const [date, setDate] = useState<string>(() => getTodayInTimeZone(timezone));
  const [notes, setNotes] = useState<string>('');
  const [justLogged, setJustLogged] = useState<boolean>(false);

  const summary = useMemo(
    () => calculateBedHarvestSummary(bed, journal, { allPlants }),
    [bed, journal, allPlants]
  );

  const quickSteps = unit === 'kg' ? [0.25, 0.5, 1] : unit === 'g' ? [100, 250, 500] : [1, 5, 10];
  const handleQuickAdd = (delta: number) => {
    const cur = parseFloat(quantityStr.replace(',', '.'));
    const next = Math.round(((Number.isFinite(cur) && cur > 0 ? cur : 0) + delta) * 100) / 100;
    setQuantityStr(String(next));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericQty = parseFloat(quantityStr.replace(',', '.'));
    if (!Number.isFinite(numericQty) || numericQty <= 0) return;

    const chosenPlant = allPlants.find((p) => p.id === plantId) || bedPlantOptions[0];
    if (!chosenPlant) return;

    let normalizedWeightKg: number | null = null;
    if (unit === 'kg') {
      normalizedWeightKg = Number(numericQty.toFixed(3));
    } else if (unit === 'g') {
      normalizedWeightKg = Number((numericQty / 1000).toFixed(3));
    } else if (optionalWeightKgStr.trim()) {
      const parsedWeight = parseFloat(optionalWeightKgStr.replace(',', '.'));
      if (Number.isFinite(parsedWeight) && parsedWeight > 0) {
        normalizedWeightKg = Number(parsedWeight.toFixed(3));
      }
    }

    onLogHarvest({
      plantId: chosenPlant.id,
      plantName: chosenPlant.name,
      quantity: numericQty,
      unit,
      weightKg: normalizedWeightKg,
      quality,
      date,
      notes: notes.trim()
    });

    setNotes('');
    setOptionalWeightKgStr('');
    setJustLogged(true);
    window.setTimeout(() => setJustLogged(false), 2500);
  };

  const qualityLabel = (q: HarvestQuality | null | undefined) => {
    const match = QUALITY_OPTIONS.find((opt) => opt.value === q);
    if (!match) return language === 'en' ? 'Unrated' : 'Hindamata';
    return language === 'en' ? match.labelEn : match.labelEt;
  };

  return (
    <div data-testid="bed_harvest_panel" className="flex flex-col gap-3">
      {/* Structured Harvest Logging Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h4 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
            <Scale size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>
              {language === 'en' ? `Log Harvest — ${bed.name}` : `Lisa saagikoristus — ${bed.name}`}
            </span>
          </h4>
          {justLogged && (
            <span className="text-[11px] font-bold text-[var(--kulv-primary,#4F6B45)]">
              {language === 'en' ? 'Saved to Journal' : 'Salvestatud päevikusse'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Crop selector */}
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
            <span>{language === 'en' ? 'Crop' : 'Kultuur'}</span>
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 inline-flex items-center justify-center shrink-0" aria-hidden="true">
                <BotanicalPlantIcon
                  plantId={plantId}
                  plantName={bedPlantOptions.find((p) => p.id === plantId)?.name || ''}
                  plantIcon={bedPlantOptions.find((p) => p.id === plantId)?.icon}
                  size={24}
                  ariaHidden
                />
              </span>
              <select
                data-testid="harvest_plant_select"
                value={plantId}
                onChange={(e) => setPlantId(e.target.value)}
                className="flex-1 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 px-2.5 py-2 text-xs text-[var(--kulv-text,#2A2E24)] min-h-[44px] sm:min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {bedPlantOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </label>

          {/* Date */}
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
            <span>{language === 'en' ? 'Harvest date' : 'Koristuse kuupäev'}</span>
            <input
              type="date"
              data-testid="harvest_date_input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 px-2.5 py-2 text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] min-h-[44px] sm:min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            />
          </label>

          {/* Quantity & unit + fast steppers */}
          <div className="flex flex-col gap-1.5">
            <div className="flex gap-2">
              <label className="flex-1 flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
                <span>{language === 'en' ? 'Quantity' : 'Kogus'}</span>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  data-testid="harvest_quantity_input"
                  value={quantityStr}
                  onChange={(e) => setQuantityStr(e.target.value)}
                  className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 px-2.5 py-2 text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] min-h-[44px] sm:min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                />
              </label>
              <label className="w-24 flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
                <span>{language === 'en' ? 'Unit' : 'Ühik'}</span>
                <select
                  data-testid="harvest_unit_select"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as 'kg' | 'g' | 'tk')}
                  className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 px-2 py-2 text-xs text-[var(--kulv-text,#2A2E24)] min-h-[44px] sm:min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                  <option value="tk">{language === 'en' ? 'pcs (tk)' : 'tk'}</option>
                </select>
              </label>
            </div>
            <div className="flex items-center gap-1.5">
              {quickSteps.map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => handleQuickAdd(delta)}
                  className="kulv-spring-press flex-1 min-h-[44px] sm:min-h-[34px] px-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 text-xs sm:text-[11px] font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  +{delta}
                </button>
              ))}
            </div>
          </div>

          {/* Quality */}
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
            <span>{language === 'en' ? 'Quality' : 'Kvaliteet'}</span>
            <select
              data-testid="harvest_quality_select"
              value={quality}
              onChange={(e) => setQuality(e.target.value as HarvestQuality)}
              className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 px-2.5 py-2 text-xs text-[var(--kulv-text,#2A2E24)] min-h-[44px] sm:min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {QUALITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {language === 'en' ? opt.labelEn : opt.labelEt}
                </option>
              ))}
            </select>
          </label>

          {/* Optional weight kg when logging in pieces */}
          {unit === 'tk' && (
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)] sm:col-span-2">
              <span>
                {language === 'en'
                  ? 'Optional total weight (kg) — included in kg/m² yield'
                  : 'Valikuline kogukaal (kg) — arvestatakse kg/m² saagikuses'}
              </span>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="0.45"
                data-testid="harvest_weight_kg_input"
                value={optionalWeightKgStr}
                onChange={(e) => setOptionalWeightKgStr(e.target.value)}
                className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 px-2.5 py-2 text-xs font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] min-h-[44px] sm:min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              />
            </label>
          )}
        </div>

        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--kulv-text,#2A2E24)]">
          <span>{language === 'en' ? 'Field notes (optional)' : 'Märkmed (valikuline)'}</span>
          <input
            type="text"
            data-testid="harvest_notes_input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              language === 'en'
                ? 'e.g. Sweet sun-ripened fruit, no cracking'
                : 'nt Magusad küpsed viljad, lõhedeta'
            }
            className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 px-2.5 py-2 text-xs text-[var(--kulv-text,#2A2E24)] min-h-[44px] sm:min-h-[38px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          />
        </label>

        <button
          type="submit"
          data-testid="bed_harvest_submit_btn"
          className="kulv-spring-press inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-bold cursor-pointer self-start whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <PlusCircle size={15} aria-hidden="true" />
          <span>{language === 'en' ? 'Record Harvest' : 'Salvesta saak'}</span>
        </button>
      </form>

      {/* Per-Bed Yield Summary */}
      <div
        data-testid="bed_yield_summary"
        className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
            <Award size={14} className="text-[var(--kulv-accent-strong,#8F3E14)]" aria-hidden="true" />
            <span>{language === 'en' ? 'Bed Yield Summary' : 'Peenra saagikuse kokkuvõte'}</span>
          </h4>
          <span className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {summary.bedAreaSqm} m²
          </span>
        </div>

        {/* Clean flat metric strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2">
            <div className="text-[10px] font-semibold uppercase text-[var(--kulv-text-muted,#5F675A)]">
              {language === 'en' ? 'Total Weight' : 'Kogukaal'}
            </div>
            <div data-testid="bed_yield_total_kg" className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
              {summary.totalWeightKg} kg
            </div>
          </div>

          <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2">
            <div className="text-[10px] font-semibold uppercase text-[var(--kulv-text-muted,#5F675A)]">
              {language === 'en' ? 'Yield / m²' : 'Saagikus / m²'}
            </div>
            <div data-testid="bed_yield_per_sqm" className="text-base font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)]">
              {summary.yieldPerSqmKg} kg/m²
            </div>
          </div>

          <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2">
            <div className="text-[10px] font-semibold uppercase text-[var(--kulv-text-muted,#5F675A)]">
              {language === 'en' ? 'Pieces' : 'Tükikaupa'}
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
              {summary.totalPieces} tk
            </div>
          </div>

          <div className="rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2">
            <div className="text-[10px] font-semibold uppercase text-[var(--kulv-text-muted,#5F675A)]">
              {language === 'en' ? 'Harvests' : 'Koristusi'}
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)]">
              {summary.totalHarvests}
            </div>
          </div>
        </div>

        {/* Visual seasonal target progress bar */}
        {summary.expectedYieldKg > 0 && summary.targetProgressPct !== null && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              <span>
                {language === 'en' ? 'Season target progress' : 'Hooaja sihi täitumus'} ({summary.totalWeightKg} /{' '}
                {summary.expectedYieldKg} kg)
              </span>
              <span className="font-bold text-[var(--kulv-primary,#4F6B45)]">{summary.targetProgressPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--kulv-primary,#4F6B45)] transition-all duration-200"
                style={{ width: `${Math.min(100, summary.targetProgressPct)}%` }}
              />
            </div>
          </div>
        )}

        {/* Quality mix inline text */}
        {summary.totalHarvests > 0 && (
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
            {language === 'en' ? 'Quality mix:' : 'Kvaliteedijaotus:'}{' '}
            {QUALITY_OPTIONS.filter((opt) => summary.qualityBreakdown[opt.value] > 0)
              .map((opt) => `${language === 'en' ? opt.labelEn : opt.labelEt} (${summary.qualityBreakdown[opt.value]})`)
              .join(' · ') || (language === 'en' ? 'Unrated' : 'Hindamata')}
          </div>
        )}

        {/* Per-crop yield breakdown */}
        {summary.byPlant.length > 0 ? (
          <div className="flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/50 border border-[var(--kulv-border,#C9BFA9)] rounded-lg overflow-hidden">
            {summary.byPlant.map((row) => (
              <div
                key={row.plantId}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs bg-[var(--kulv-surface-muted,#EFE6D4)]/30"
              >
                <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {row.plantName}{' '}
                  <span className="font-normal text-[var(--kulv-text-muted,#5F675A)]">
                    ({row.harvests}×)
                  </span>
                </span>
                <span className="font-mono tabular-nums font-bold text-[var(--kulv-accent-strong,#8F3E14)]">
                  {row.totalWeightKg > 0 ? `${row.totalWeightKg} kg` : ''}
                  {row.totalWeightKg > 0 && row.totalPieces > 0 ? ' · ' : ''}
                  {row.totalPieces > 0 ? `${row.totalPieces} tk` : ''}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 rounded-lg px-2.5 py-2">
            {language === 'en'
              ? 'No harvests logged for this bed yet. Record your first harvest above to track bed yield efficiency.'
              : 'Sellelt peenralt pole veel saagikoristusi lisatud. Salvesta esimene saak ülal, et jälgida peenra saagikust.'}
          </div>
        )}

        {/* Recent bed harvests list */}
        {summary.recentHarvests.length > 0 && (
          <div className="flex flex-col gap-1">
            <div className="text-[11px] font-bold text-[var(--kulv-text,#2A2E24)]">
              {language === 'en' ? 'Recent Bed Harvests' : 'Viimased korjed sellelt peenralt'}
            </div>
            {summary.recentHarvests.slice(0, 4).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 rounded-md px-2.5 py-1.5"
              >
                <span className="truncate text-[var(--kulv-text,#2A2E24)]">
                  <strong>{entry.plantName || entry.title}</strong> · {qualityLabel(entry.harvestQuality)} · {entry.date}
                </span>
                <span className="font-mono tabular-nums font-semibold shrink-0 text-[var(--kulv-accent-strong,#8F3E14)]">
                  {entry.yieldAmount} {entry.yieldUnit || 'kg'}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Explicit yield assumptions */}
        <div className="rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-2.5 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--kulv-text,#2A2E24)]">
            <Info size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{language === 'en' ? 'Calculation Assumptions' : 'Arvutuse eeldused'}</span>
          </div>
          <ul className="m-0 pl-4 text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex flex-col gap-0.5">
            {(language === 'en' ? summary.assumptionsEn : summary.assumptionsEt).map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

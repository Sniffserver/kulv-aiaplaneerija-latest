import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  Home,
  RefreshCw,
  Sparkles,
  Sprout,
  X
} from 'lucide-react';
import { GardenBed, Plant } from '../../types';
import { BedSuccessionSlot, BedYearHistoryRecord, BotanicalFamilyId } from '../../types/rotation';
import { BOTANICAL_FAMILY_DETAILS } from '../../logic/cropRotationEngine';
import {
  buildNextYearRotationPlan,
  NextYearRotationPlan,
  NextYearRotationStrategy
} from '../../logic/nextYearRotationSolver';

export interface NextYearRotationWizardDialogProps {
  isOpen: boolean;
  onClose: () => void;
  beds: GardenBed[];
  allPlants: Plant[];
  successionSlots: BedSuccessionSlot[];
  historyRecords: BedYearHistoryRecord[];
  sourceYear: number;
  language: 'et' | 'en';
  onApplyPlan: (plan: NextYearRotationPlan, archiveSourceYear: boolean) => void;
}

function getFamilyLabel(family: BotanicalFamilyId, isEn: boolean): string {
  const info = BOTANICAL_FAMILY_DETAILS[family];
  if (!info) return family;
  return isEn ? info.nameEn : info.nameEt;
}

export const NextYearRotationWizardDialog: React.FC<NextYearRotationWizardDialogProps> = ({
  isOpen,
  onClose,
  beds,
  allPlants,
  successionSlots,
  historyRecords,
  sourceYear,
  language,
  onApplyPlan
}) => {
  const isEn = language === 'en';
  const targetYear = sourceYear + 1;

  const [strategy, setStrategy] = useState<NextYearRotationStrategy>('auto_rotate');
  const [archiveSourceYear, setArchiveSourceYear] = useState<boolean>(true);
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setStrategy('auto_rotate');
    setArchiveSourceYear(true);
    setOverrides({});

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, sourceYear, onClose]);

  const plan = useMemo(
    () =>
      buildNextYearRotationPlan({
        beds,
        allPlants,
        successionSlots,
        historyRecords,
        sourceYear,
        targetYear,
        strategy,
        overrides,
        currentSeasonYear: sourceYear
      }),
    [beds, allPlants, successionSlots, historyRecords, sourceYear, targetYear, strategy, overrides]
  );

  if (!isOpen) return null;

  const handleSelectStrategy = (nextStrategy: NextYearRotationStrategy) => {
    setStrategy(nextStrategy);
    setOverrides({});
  };

  const handleBedOverride = (bedId: string, optionId: string) => {
    setOverrides((prev) => ({ ...prev, [bedId]: optionId }));
  };

  const handleConfirmApply = () => {
    onApplyPlan(plan, archiveSourceYear);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="next_year_rotation_wizard_title"
      data-testid="next_year_rotation_wizard_dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[1200] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-3xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-4 border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-mono tabular-nums font-semibold text-[var(--kulv-primary,#4F6B45)]">
              {sourceYear} → {targetYear}
            </div>
            <h2
              id="next_year_rotation_wizard_title"
              className="font-serif-display text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] m-0 mt-0.5 text-balance"
            >
              {isEn
                ? `Next-Season Rotation & Bed Cloning (${targetYear})`
                : `Järgmise hooaja plaan ja külvikord (${targetYear})`}
            </h2>
            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-1">
              {isEn
                ? 'Automatically rotates crops across beds using 3–4 year botanical break rules and nitrogen synergies.'
                : 'Paigutab taimed automaatselt ümber 3–4 aasta külvikorra ja lämmastiku toe järgi.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="wizard_close_btn"
            aria-label={isEn ? 'Close next-season wizard' : 'Sulge järgmise hooaja abiline'}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 flex flex-col gap-3 sm:gap-4">
          {/* Strategy Selector + Archive Toggle */}
          <div className="flex flex-col gap-3">
            <div
              role="radiogroup"
              aria-label={isEn ? 'Next-season planning strategy' : 'Järgmise hooaja planeerimise viis'}
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
            >
              <button
                type="button"
                role="radio"
                aria-checked={strategy === 'auto_rotate'}
                data-testid="wizard_strategy_auto"
                onClick={() => handleSelectStrategy('auto_rotate')}
                className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-center ${
                  strategy === 'auto_rotate'
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-text,#2A2E24)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]/60'
                }`}
              >
                <span className="text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5">
                  <RefreshCw size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                  <span>{isEn ? 'Smart Auto-Rotate (Recommended)' : 'Nutikas automaatne pööramine (soovitatav)'}</span>
                </span>
                <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                  {isEn
                    ? 'Swaps open-bed crops safely and fills gaps with top-ranked families.'
                    : 'Vahetab avamaapeenarde taimed ohutult ja soovitab sobivad taimerühmad.'}
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={strategy === 'clone_layout'}
                data-testid="wizard_strategy_clone"
                onClick={() => handleSelectStrategy('clone_layout')}
                className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-center ${
                  strategy === 'clone_layout'
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-text,#2A2E24)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]/60'
                }`}
              >
                <span className="text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5">
                  <Sprout size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                  <span>{isEn ? `Clone ${sourceYear} Layout` : `Klooni ${sourceYear}. aasta paigutus`}</span>
                </span>
                <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                  {isEn
                    ? 'Copies current crops as-is and flags any family conflicts to adjust.'
                    : 'Kopeerib praegused taimed samadele peenardele ja märgib konfliktid ülevaatamiseks.'}
                </span>
              </button>
            </div>

            <label className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                data-testid="wizard_archive_checkbox"
                checked={archiveSourceYear}
                onChange={(e) => setArchiveSourceYear(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] shrink-0"
              />
              <span className="text-xs text-[var(--kulv-text,#2A2E24)] leading-snug">
                <strong className="font-semibold inline-flex items-center gap-1">
                  <Archive size={12} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                  <span>
                    {isEn
                      ? `Archive ${sourceYear} into multi-year bed history`
                      : `Arhiveeri ${sourceYear}. aasta peenarde ajalukku`}
                  </span>
                </strong>
                <span className="block text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                  {isEn
                    ? `Saves ${plan.archivePayloads.length} planted bed records so future seasons keep accurate 3–4 year soil memory.`
                    : `Salvestab ${plan.archivePayloads.length} peenra andmed, et tulevaste aastate külvikord püsiks täpne.`}
                </span>
              </span>
            </label>
          </div>

          {/* Live Unboxed Agronomy Summary Strip */}
          <div
            data-testid="wizard_summary_strip"
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-xs font-mono tabular-nums"
          >
            <span
              className={`font-bold inline-flex items-center gap-1.5 ${
                plan.conflictBedsCount > 0
                  ? 'text-[var(--kulv-danger-text,#8C1D18)]'
                  : 'text-[var(--kulv-primary-strong,#243D2B)]'
              }`}
            >
              {plan.conflictBedsCount > 0 ? (
                <AlertTriangle size={14} aria-hidden="true" />
              ) : (
                <CheckCircle2 size={14} aria-hidden="true" />
              )}
              <span>
                {plan.conflictBedsCount} {isEn ? 'conflicts' : 'konflikti'}
              </span>
            </span>
            <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
              ·
            </span>
            <span className="text-[var(--kulv-text,#2A2E24)]">
              {plan.rotatedBedsCount}/{plan.totalBeds} {isEn ? 'beds rotated' : 'peenart pööratud'}
            </span>
            <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
              ·
            </span>
            <span className="text-[var(--kulv-primary-strong,#243D2B)] inline-flex items-center gap-1">
              <Sparkles size={12} aria-hidden="true" />
              <span>
                {plan.synergyBedsCount}{' '}
                {isEn
                  ? 'nitrogen synergies'
                  : plan.synergyBedsCount === 1
                    ? 'lämmastiku toega peenar'
                    : 'lämmastiku toega peenart'}
              </span>
            </span>
            {plan.fallowBedsCount > 0 && (
              <>
                <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
                  ·
                </span>
                <span className="text-[var(--kulv-text-muted,#5F675A)]">
                  {plan.fallowBedsCount} {isEn ? 'resting' : 'puhkeaastal'}
                </span>
              </>
            )}
          </div>

          {/* Per-Bed Proposals List */}
          {plan.proposals.length === 0 ? (
            <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)] p-6 text-center text-sm text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'Add at least one garden bed first to generate a next-season rotation plan.'
                : 'Lisa esmalt vähemalt üks peenar, et koostada järgmise hooaja külvikorra plaan.'}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {plan.proposals.map((proposal) => {
                const selected = proposal.selectedOption;
                const hasConflict = selected.conflictCount > 0;
                const sourceSummary =
                  proposal.sourceCrops.length > 0
                    ? proposal.sourceCrops
                        .slice(0, 2)
                        .map((c) => (isEn && c.plantNameEn ? c.plantNameEn : c.plantName))
                        .join(', ')
                    : isEn
                      ? 'Empty / unplanted'
                      : 'Tühi / planeerimata';

                return (
                  <article
                    key={proposal.bedId}
                    data-testid={`wizard_bed_row_${proposal.bedId}`}
                    className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#F7F1E8)]/60 p-3.5 flex flex-col gap-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h3 className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] m-0">
                            {proposal.bedName}
                          </h3>
                          <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)] text-xs">
                            ·
                          </span>
                          <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1">
                            {proposal.isGreenhouse ? (
                              <Home size={12} aria-hidden="true" />
                            ) : (
                              <Sprout size={12} aria-hidden="true" />
                            )}
                            <span>
                              {proposal.isGreenhouse
                                ? isEn
                                  ? 'Greenhouse'
                                  : 'Kasvuhoone'
                                : isEn
                                  ? 'Open bed'
                                  : 'Avamaa'}
                            </span>
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                          <span>
                            {sourceYear}: <strong className="font-medium text-[var(--kulv-text,#2A2E24)]">{sourceSummary}</strong>
                          </span>
                          <ArrowRight size={12} className="shrink-0" aria-hidden="true" />
                          <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                            {targetYear}: {isEn ? selected.plantNameEn : selected.plantName}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {hasConflict ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--kulv-danger-text,#8C1D18)] whitespace-nowrap">
                            <AlertTriangle size={14} aria-hidden="true" />
                            <span>{isEn ? 'Family conflict' : 'Sugukonna konflikt'}</span>
                          </span>
                        ) : selected.hasNitrogenSynergy ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] whitespace-nowrap">
                            <Sparkles size={14} aria-hidden="true" />
                            <span>{isEn ? 'Nitrogen synergy' : 'Lämmastikusünergia'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] whitespace-nowrap">
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>{isEn ? 'Break clear' : 'Paus täidetud'}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Per-Bed Choice Selector */}
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor={`wizard_select_${proposal.bedId}`}
                        className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]"
                      >
                        {isEn ? `${targetYear} crop choice` : `${targetYear}. aasta kultuuri valik`}
                      </label>
                      <select
                        id={`wizard_select_${proposal.bedId}`}
                        data-testid={`wizard_bed_select_${proposal.bedId}`}
                        value={proposal.selectedOptionId}
                        onChange={(e) => handleBedOverride(proposal.bedId, e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-[var(--kulv-focus,#4F6B45)]"
                      >
                        {proposal.options.map((opt) => {
                          const cropTitle = isEn ? opt.plantNameEn : opt.plantName;
                          const famLabel = opt.isFallow
                            ? isEn
                              ? 'Cover crop'
                              : 'Haljasväetis'
                            : getFamilyLabel(opt.family, isEn);
                          const tag =
                            opt.strategy === 'swapped' && opt.sourceBedName
                              ? isEn
                                ? `Rotated from ${opt.sourceBedName}`
                                : `Ümber tõstetud: ${opt.sourceBedName}`
                              : opt.strategy === 'cloned'
                                ? isEn
                                  ? `Keep ${sourceYear} crop`
                                  : `Jäta ${sourceYear} kultuur`
                                : opt.strategy === 'fallow'
                                  ? isEn
                                    ? 'Rest bed'
                                    : 'Puhkeaasta'
                                  : isEn
                                    ? 'Recommended'
                                    : 'Soovitatav';
                          const conflictTag =
                            opt.conflictCount > 0 ? (isEn ? ' [Conflict]' : ' [Konflikt]') : '';
                          return (
                            <option key={opt.id} value={opt.id}>
                              {`${cropTitle} (${famLabel}) — ${tag}${conflictTag}`}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                      {isEn ? selected.reasonEn : selected.reasonEt}
                    </p>

                    {proposal.greenhouseSoilNoteEt && (
                      <p className="m-0 text-[11px] text-[var(--kulv-warning-text,#7A4B00)] leading-relaxed">
                        <strong className="font-semibold">
                          {isEn ? 'Greenhouse tip: ' : 'Kasvuhoone soovitus: '}
                        </strong>
                        {isEn ? proposal.greenhouseSoilNoteEn : proposal.greenhouseSoilNoteEt}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Thumb-Zone Footer */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            data-testid="wizard_cancel_btn"
            className="min-h-[44px] px-4 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] font-semibold cursor-pointer whitespace-nowrap hover:border-[var(--kulv-primary,#4F6B45)] transition-colors"
          >
            {isEn ? 'Cancel' : 'Loobu'}
          </button>

          <button
            type="button"
            onClick={handleConfirmApply}
            disabled={plan.proposals.length === 0}
            data-testid="wizard_apply_btn"
            className="min-h-[44px] px-5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3E5637)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>
              {isEn ? `Apply ${targetYear} Plan` : `Rakenda ${targetYear}. aasta plaan`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

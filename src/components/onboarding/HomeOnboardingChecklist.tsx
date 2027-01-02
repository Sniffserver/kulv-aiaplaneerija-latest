import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Plus,
  Sprout,
  X,
  ArrowRight
} from 'lucide-react';
import { OnboardingMilestone, OnboardingProgressSummary } from '../../logic/onboardingPreferences';
import {
  ESTONIAN_STARTER_GARDEN_PRESETS,
  type StarterGardenPresetId
} from '../../logic/starterGardenPresets';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

export interface HomeOnboardingChecklistProps {
  progress: OnboardingProgressSummary;
  language: 'et' | 'en';
  tourCompleted?: boolean;
  onAction: (milestoneId: OnboardingMilestone['id']) => void;
  onStartTour: () => void;
  onDismiss: () => void;
  onApplyStarterPreset?: (presetId: StarterGardenPresetId) => void;
  existingBedCount?: number;
  appliedPresetNotice?: string | null;
  onOpenGardenAfterPreset?: () => void;
  defaultCollapsed?: boolean;
}

export const HomeOnboardingChecklist: React.FC<HomeOnboardingChecklistProps> = ({
  progress,
  language,
  tourCompleted = false,
  onAction,
  onStartTour,
  onDismiss,
  onApplyStarterPreset,
  existingBedCount = 0,
  appliedPresetNotice = null,
  onOpenGardenAfterPreset,
  defaultCollapsed = false
}) => {
  const isEn = language === 'en';
  const [isBodyOpen, setIsBodyOpen] = useState<boolean>(() => !defaultCollapsed);
  const [showPresets, setShowPresets] = useState<boolean>(
    () => existingBedCount === 0 || Boolean(appliedPresetNotice)
  );
  const pct =
    progress.totalCount > 0 ? Math.round((progress.completedCount / progress.totalCount) * 100) : 0;
  const nextMilestone = progress.milestones.find((m) => !m.completed) ?? null;

  return (
    <section
      data-testid="home_onboarding_checklist"
      aria-labelledby="home-onboarding-title"
      className="overflow-hidden rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-xs flex flex-col"
    >
      {/* Archival Vellum Header Strip */}
      <div className={`kulv-herbarium-surface px-4 sm:px-5 py-3 sm:py-3.5 ${isBodyOpen ? 'border-b border-[var(--kulv-border,#C9BFA9)]' : ''} flex flex-wrap items-start justify-between gap-3`}>
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div aria-hidden="true" className="kulv-icon-tile shrink-0">
            <Sprout size={20} />
          </div>
          <div className="min-w-0">
            <h2
              id="home-onboarding-title"
              className="font-serif-display m-0 text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Getting started in KÜLV' : 'Alustamise meelespea'}
            </h2>
            <p
              data-testid="onboarding_next_step_hint"
              className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed tabular-nums"
            >
              {progress.isAllComplete
                ? isEn
                  ? 'Your garden basics are ready. You can dismiss this card anytime or revisit the quick tour.'
                  : 'Aia põhiseaded on valmis. Võid selle kaardi sulgeda või vaadata kiirtutvustust.'
                : nextMilestone
                  ? isEn
                    ? `${progress.completedCount} of ${progress.totalCount} ready · Next: ${nextMilestone.titleEn}`
                    : `${progress.completedCount} / ${progress.totalCount} tehtud · Järgmine samm: ${nextMilestone.titleEt}`
                  : isEn
                    ? `${progress.completedCount} of ${progress.totalCount} garden setup steps ready`
                    : `${progress.completedCount} / ${progress.totalCount} alustamise sammu tehtud`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onStartTour}
            data-testid="onboarding_start_tour_btn"
            className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <Compass size={15} aria-hidden="true" />
            <span>
              {tourCompleted
                ? isEn
                  ? 'Replay quick tour'
                  : 'Vaata kiirtutvustust uuesti'
                : isEn
                  ? 'Take quick tour'
                  : 'Kiirtutvustus (3 sammu)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsBodyOpen((prev) => !prev)}
            data-testid="onboarding_body_toggle_btn"
            aria-expanded={isBodyOpen}
            className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <span>{isBodyOpen ? (isEn ? 'Hide' : 'Peida') : isEn ? 'Show' : 'Näita'}</span>
            {isBodyOpen ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={onDismiss}
            data-testid="onboarding_dismiss_btn"
            aria-label={isEn ? 'Dismiss getting started checklist' : 'Sulge alustamise meelespea'}
            className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {isBodyOpen && (
      <div className="p-4 sm:p-5 flex flex-col gap-3.5">
        {/* Calm flat progress track */}
        <div
          role="progressbar"
          aria-label={isEn ? 'Garden setup progress' : 'Aia seadistamise edenemine'}
          aria-valuemin={0}
          aria-valuemax={progress.totalCount}
          aria-valuenow={progress.completedCount}
          aria-valuetext={
            isEn
              ? `${progress.completedCount} of ${progress.totalCount} steps complete (${pct}%)`
              : `${progress.completedCount} / ${progress.totalCount} sammu tehtud (${pct}%)`
          }
          className="w-full h-1.5 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden"
        >
          <div
            style={{ width: `${pct}%` }}
            className="h-full rounded-full bg-[var(--kulv-primary,#4F6B45)] transition-[width] duration-200 motion-reduce:transition-none"
          />
        </div>

        {/* 3 Calm Actionable Milestones */}
        <ol className="kulv-onboarding-grid">
          {progress.milestones.map((milestone, index) => {
            const title = isEn ? milestone.titleEn : milestone.titleEt;
            const description = isEn ? milestone.descriptionEn : milestone.descriptionEt;
            const actionLabel = isEn ? milestone.actionEn : milestone.actionEt;
            const isNextRecommended = nextMilestone?.id === milestone.id;

            return (
              <li
                key={milestone.id}
                data-testid={`onboarding_step_${milestone.id}`}
                data-next-step={isNextRecommended ? 'true' : 'false'}
                className={`kulv-spring-card p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                  isNextRecommended
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 text-xs font-bold tabular-nums mt-0.5 border ${
                      milestone.completed
                        ? 'kulv-check-bloom border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                        : isNextRecommended
                          ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)]'
                          : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)]'
                    }`}
                  >
                    {milestone.completed ? <Check size={13} /> : index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] leading-snug">
                      {title}
                      {milestone.completed && (
                        <span className="sr-only">
                          {isEn ? ' (completed)' : ' (tehtud)'}
                        </span>
                      )}
                      {isNextRecommended && (
                        <span className="sr-only">
                          {isEn ? ' (recommended next step)' : ' (soovitatud järgmine samm)'}
                        </span>
                      )}
                    </div>
                    <p className="m-0 mt-1 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                      {description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onAction(milestone.id)}
                  data-testid={`onboarding_action_${milestone.id}`}
                  className={`kulv-spring-press min-h-[44px] px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    isNextRecommended
                      ? 'border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-primary-strong,#243D2B)]'
                  }`}
                >
                  <span className="truncate">
                    {milestone.completed
                      ? isEn
                        ? `Review · ${actionLabel}`
                        : `Vaata üle · ${actionLabel}`
                      : actionLabel}
                  </span>
                  <ArrowRight size={13} className="shrink-0" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ol>

        {/* Optional One-Tap Estonian Starter Garden Presets (collapsed once user already has beds to avoid duplicating quick setup) */}
        {onApplyStarterPreset && (
          <div
            data-testid="onboarding_starter_presets"
            className="pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col gap-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                  {isEn
                    ? 'Add another starter garden template'
                    : 'Lisa veel Eesti näidispeenraid'}
                </h3>
                <span className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                  {existingBedCount > 0
                    ? isEn
                      ? 'Appends new beds without touching your existing garden'
                      : 'Lisab uued peenrad olemasolevat aeda muutmata'
                    : isEn
                      ? 'One tap populates realistic local beds and companion crops'
                      : 'Üks klõps lisab Eesti kliimasse sobivad peenrad ja seltsilistaimed'}
                </span>
              </div>
              <button
                type="button"
                data-testid="onboarding_toggle_presets_btn"
                aria-expanded={showPresets}
                onClick={() => setShowPresets((prev) => !prev)}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <span>
                  {showPresets
                    ? isEn
                      ? 'Hide templates'
                      : 'Peida mallid'
                    : isEn
                      ? 'Show templates (3)'
                      : 'Näita malle (3)'}
                </span>
                {showPresets ? (
                  <ChevronUp size={14} aria-hidden="true" />
                ) : (
                  <ChevronDown size={14} aria-hidden="true" />
                )}
              </button>
            </div>

            {appliedPresetNotice && (
              <div
                role="status"
                aria-live="polite"
                data-testid="onboarding_preset_applied_notice"
                className="rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/55 px-3.5 py-2.5 text-xs text-[var(--kulv-text,#2A2E24)] flex flex-wrap items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <CheckCircle2
                    size={15}
                    className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{appliedPresetNotice}</span>
                </span>
                {onOpenGardenAfterPreset && (
                  <button
                    type="button"
                    data-testid="onboarding_preset_open_garden_btn"
                    onClick={onOpenGardenAfterPreset}
                    className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <span>{isEn ? 'Open Garden' : 'Ava aiaplaan'}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {showPresets && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {ESTONIAN_STARTER_GARDEN_PRESETS.map((preset) => (
                  <div
                    key={preset.id}
                    data-testid={`onboarding_preset_card_${preset.id}`}
                    className="p-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)]/65 flex flex-col justify-between gap-2.5"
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
                      data-testid={`onboarding_preset_btn_${preset.id}`}
                      onClick={() => onApplyStarterPreset(preset.id)}
                      className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center justify-between gap-2 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    >
                      <span>{isEn ? 'Add starter beds' : 'Lisa näidispeenrad'}</span>
                      <Plus size={14} aria-hidden="true" className="shrink-0" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      )}
    </section>
  );
};

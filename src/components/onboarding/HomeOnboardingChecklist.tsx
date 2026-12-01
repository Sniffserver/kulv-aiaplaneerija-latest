import React from 'react';
import { Check, Compass, Sprout, X, ArrowRight } from 'lucide-react';
import { OnboardingMilestone, OnboardingProgressSummary } from '../../logic/onboardingPreferences';

export interface HomeOnboardingChecklistProps {
  progress: OnboardingProgressSummary;
  language: 'et' | 'en';
  tourCompleted?: boolean;
  onAction: (milestoneId: OnboardingMilestone['id']) => void;
  onStartTour: () => void;
  onDismiss: () => void;
}

export const HomeOnboardingChecklist: React.FC<HomeOnboardingChecklistProps> = ({
  progress,
  language,
  tourCompleted = false,
  onAction,
  onStartTour,
  onDismiss
}) => {
  const isEn = language === 'en';
  const pct =
    progress.totalCount > 0 ? Math.round((progress.completedCount / progress.totalCount) * 100) : 0;

  return (
    <section
      data-testid="home_onboarding_checklist"
      aria-labelledby="home-onboarding-title"
      className="p-4 sm:p-5 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] shadow-xs flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            aria-hidden="true"
            className="w-10 h-10 rounded-xl bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] flex items-center justify-center shrink-0"
          >
            <Sprout size={20} />
          </div>
          <div className="min-w-0">
            <h2
              id="home-onboarding-title"
              className="font-serif-display text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)] m-0"
            >
              {isEn ? 'Getting Started in KÜLV' : 'Alustamise meelespea'}
            </h2>
            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5 leading-relaxed">
              {progress.isAllComplete
                ? isEn
                  ? 'Your garden basics are ready. You can dismiss this card anytime or revisit the quick tour.'
                  : 'Aia põhiseaded on valmis. Võid selle kaardi sulgeda või vaadata kiirtutvustust.'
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
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] text-xs font-semibold flex items-center gap-1.5 hover:bg-[var(--kulv-primary,#4F6B45)] hover:text-[var(--kulv-button-text,#FFFFFF)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Compass size={15} aria-hidden="true" />
            <span>
              {tourCompleted
                ? isEn
                  ? 'Replay 3-Step Tour'
                  : 'Vaata 3-sammulist tuuri uuesti'
                : isEn
                  ? 'Take 3-Step Tour'
                  : '3-sammuline tutvustus'}
            </span>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            data-testid="onboarding_dismiss_btn"
            aria-label={isEn ? 'Dismiss getting started checklist' : 'Sulge alustamise meelespea'}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Calm flat progress track */}
      <div
        role="progressbar"
        aria-label={isEn ? 'Garden setup progress' : 'Aia seadistamise edenemine'}
        aria-valuemin={0}
        aria-valuemax={progress.totalCount}
        aria-valuenow={progress.completedCount}
        className="w-full h-1.5 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden"
      >
        <div
          className="h-full rounded-full bg-[var(--kulv-primary,#4F6B45)] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* 3 Calm Actionable Milestones */}
      <ol className="grid grid-cols-1 md:grid-cols-3 gap-2.5 m-0 p-0 list-none">
        {progress.milestones.map((milestone, index) => {
          const title = isEn ? milestone.titleEn : milestone.titleEt;
          const description = isEn ? milestone.descriptionEn : milestone.descriptionEt;
          const actionLabel = isEn ? milestone.actionEn : milestone.actionEt;

          return (
            <li
              key={milestone.id}
              data-testid={`onboarding_step_${milestone.id}`}
              className="p-3.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold mt-0.5 border"
                  style={{
                    backgroundColor: milestone.completed
                      ? 'var(--kulv-primary, #4F6B45)'
                      : 'var(--kulv-surface, #FFFDF8)',
                    borderColor: milestone.completed
                      ? 'var(--kulv-primary, #4F6B45)'
                      : 'var(--kulv-border, #C9BFA9)',
                    color: milestone.completed
                      ? 'var(--kulv-button-text, #FFFFFF)'
                      : 'var(--kulv-text-muted, #5F675A)'
                  }}
                >
                  {milestone.completed ? <Check size={13} /> : index + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)] leading-snug">
                    {title}
                  </div>
                  <p className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] m-0 mt-1 leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onAction(milestone.id)}
                data-testid={`onboarding_action_${milestone.id}`}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-primary,#4F6B45)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span>
                  {milestone.completed
                    ? isEn
                      ? `Review · ${actionLabel}`
                      : `Vaata üle · ${actionLabel}`
                    : actionLabel}
                </span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

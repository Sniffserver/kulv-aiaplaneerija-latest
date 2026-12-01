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
      style={{
        padding: '18px 20px',
        borderRadius: '18px',
        backgroundColor: 'var(--kulv-surface, #FFFDF8)',
        border: '1px solid var(--kulv-border, #C9BFA9)',
        boxShadow: 'var(--kulv-shadow-card, 0 1px 3px rgba(0, 0, 0, 0.05))',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', minWidth: 0, flex: 1 }}>
          <div
            aria-hidden="true"
            className="kulv-icon-tile"
          >
            <Sprout size={20} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h2
              id="home-onboarding-title"
              className="font-serif-display"
              style={{
                fontSize: '1.08rem',
                fontWeight: 700,
                color: 'var(--kulv-text, #2A2E24)',
                margin: 0
              }}
            >
              {isEn ? 'Getting Started in KÜLV' : 'Alustamise meelespea'}
            </h2>
            <p
              style={{
                fontSize: '0.78rem',
                color: 'var(--kulv-text-muted, #5F675A)',
                margin: '3px 0 0 0',
                lineHeight: 1.45
              }}
            >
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={onStartTour}
            data-testid="onboarding_start_tour_btn"
            style={{
              minHeight: '44px',
              padding: '8px 14px',
              borderRadius: '12px',
              border: '1px solid var(--kulv-primary, #4F6B45)',
              backgroundColor: 'var(--kulv-primary-soft, #E2ECE3)',
              color: 'var(--kulv-primary-strong, #243D2B)',
              fontSize: '0.78rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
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
            style={{
              minWidth: '44px',
              minHeight: '44px',
              borderRadius: '12px',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
              color: 'var(--kulv-text-muted, #5F675A)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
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
        style={{
          width: '100%',
          height: '6px',
          borderRadius: '999px',
          backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            height: '100%',
            borderRadius: '999px',
            backgroundColor: 'var(--kulv-primary, #4F6B45)',
            width: `${pct}%`,
            transition: 'width 0.3s ease'
          }}
        />
      </div>

      {/* 3 Calm Actionable Milestones */}
      <ol className="kulv-onboarding-grid">
        {progress.milestones.map((milestone, index) => {
          const title = isEn ? milestone.titleEn : milestone.titleEt;
          const description = isEn ? milestone.descriptionEn : milestone.descriptionEt;
          const actionLabel = isEn ? milestone.actionEn : milestone.actionEt;

          return (
            <li
              key={milestone.id}
              data-testid={`onboarding_step_${milestone.id}`}
              style={{
                padding: '14px',
                borderRadius: '14px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    marginTop: '1px',
                    border: milestone.completed
                      ? '1px solid var(--kulv-primary, #4F6B45)'
                      : '1px solid var(--kulv-border, #C9BFA9)',
                    backgroundColor: milestone.completed
                      ? 'var(--kulv-primary, #4F6B45)'
                      : 'var(--kulv-surface, #FFFDF8)',
                    color: milestone.completed
                      ? 'var(--kulv-button-text, #FFFFFF)'
                      : 'var(--kulv-text-muted, #5F675A)'
                  }}
                >
                  {milestone.completed ? <Check size={13} /> : index + 1}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: 'var(--kulv-text, #2A2E24)',
                      lineHeight: 1.35
                    }}
                  >
                    {title}
                  </div>
                  <p
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--kulv-text-muted, #5F675A)',
                      margin: '4px 0 0 0',
                      lineHeight: 1.45
                    }}
                  >
                    {description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onAction(milestone.id)}
                data-testid={`onboarding_action_${milestone.id}`}
                style={{
                  minHeight: '44px',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                  color: 'var(--kulv-primary, #4F6B45)',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  cursor: 'pointer'
                }}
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

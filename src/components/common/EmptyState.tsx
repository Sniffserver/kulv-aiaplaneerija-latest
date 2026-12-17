import type { ReactNode } from 'react';
import { BotanicalSprigAccent } from './BotanicalOrnaments';

type EmptyStateProps = {
  illustration: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  hint?: string;
  testId?: string;
};

export function EmptyState({
  illustration,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  hint,
  testId = 'empty-state'
}: EmptyStateProps) {
  const hasPrimary = Boolean(actionLabel && onAction);
  const hasSecondary = Boolean(secondaryActionLabel && onSecondaryAction);

  return (
    <section
      className="kulv-empty-state"
      data-testid={testId}
      aria-labelledby={`${testId}-title`}
      aria-describedby={`${testId}-description`}
    >
      <div className="kulv-empty-state__illustration relative z-10 kulv-leaf-sway" aria-hidden="true">
        {illustration}
      </div>

      <h2 id={`${testId}-title`} className="kulv-empty-state__title relative z-10">
        {title}
      </h2>

      <p id={`${testId}-description`} className="kulv-empty-state__description relative z-10">
        {description}
      </p>

      {(hasPrimary || hasSecondary) && (
        <div className="kulv-empty-state__actions relative z-10">
          {hasPrimary && (
            <button
              type="button"
              className="kulv-button kulv-button--primary"
              onClick={onAction}
            >
              {actionLabel}
            </button>
          )}
          {hasSecondary && (
            <button
              type="button"
              className="kulv-button kulv-button--secondary"
              onClick={onSecondaryAction}
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}

      {hint && <p className="kulv-empty-state__hint relative z-10">{hint}</p>}

      <BotanicalSprigAccent variant="fern" position="top-right" className="opacity-[0.1]" />
    </section>
  );
}

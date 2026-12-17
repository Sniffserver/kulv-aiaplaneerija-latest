import React, { useEffect, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { Task } from '../../types';
import {
  inferTaskCategoryFromText,
  QUICK_STARTER_PROMPTS
} from '../../logic/adhdTaskFlowEngine';

export interface QuickTaskCaptureBarProps {
  language: 'et' | 'en';
  showStarterPrompts?: boolean;
  onQuickAdd: (title: string, category: Task['category']) => void;
}

const CATEGORY_LABELS: Record<Task['category'], { et: string; en: string }> = {
  sow: { et: 'Külvamine', en: 'Sow' },
  water: { et: 'Kastmine', en: 'Water' },
  plant: { et: 'Istutamine', en: 'Plant' },
  feed: { et: 'Väetamine', en: 'Feed' },
  harvest: { et: 'Koristus', en: 'Harvest' },
  general: { et: 'Üldine', en: 'Care' }
};

export const QuickTaskCaptureBar: React.FC<QuickTaskCaptureBarProps> = ({
  language,
  showStarterPrompts = false,
  onQuickAdd
}) => {
  const isEn = language === 'en';
  const [draft, setDraft] = useState('');
  const [recentFeedback, setRecentFeedback] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const announceAdded = (title: string) => {
    setRecentFeedback(isEn ? `Added: ${title}` : `Lisatud: ${title}`);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setRecentFeedback(null);
    }, 2400);
  };

  const trimmed = draft.trim();
  const inferredCategory = inferTaskCategoryFromText(trimmed);
  const categoryLabel = isEn
    ? CATEGORY_LABELS[inferredCategory].en
    : CATEGORY_LABELS[inferredCategory].et;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!trimmed) return;
    onQuickAdd(trimmed, inferredCategory);
    announceAdded(trimmed);
    setDraft('');
    inputRef.current?.focus();
  };

  const handleClear = () => {
    setDraft('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && draft.length > 0) {
      event.preventDefault();
      handleClear();
    }
  };

  return (
    <div
      data-testid="home_quick_capture_bar"
      className="flex flex-col gap-2.5"
    >
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-1.5 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 p-1.5 focus-within:border-[var(--kulv-primary,#4F6B45)] focus-within:ring-2 focus-within:ring-[var(--kulv-focus,#4F6B45)]/25 transition-colors"
      >
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          data-testid="home_quick_capture_input"
          aria-label={
            isEn
              ? 'Capture a quick garden task for today'
              : 'Lisa kiire aiatöö tänaseks'
          }
          placeholder={
            isEn
              ? 'Quick capture a task for today and press Enter...'
              : 'Kirjuta kiire aiatöö tänaseks ja vajuta Enter...'
          }
          className="flex-1 min-w-0 min-h-[44px] px-2.5 bg-transparent border-0 text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] placeholder:text-[var(--kulv-text-muted,#5F675A)] rounded-lg"
        />

        {trimmed.length > 0 && (
          <span
            data-testid="home_quick_capture_category_hint"
            className="kulv-organic-enter hidden sm:inline text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] whitespace-nowrap pr-1"
          >
            {categoryLabel}
          </span>
        )}

        {draft.length > 0 && (
          <button
            type="button"
            data-testid="home_quick_capture_clear"
            onClick={handleClear}
            aria-label={isEn ? 'Clear task input' : 'Tühjenda aiatöö väli'}
            className="kulv-spring-press min-h-[44px] min-w-[44px] rounded-lg border-0 bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}

        <button
          type="submit"
          disabled={!trimmed}
          data-testid="home_quick_capture_submit"
          className="kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-lg bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <Plus size={14} aria-hidden="true" />
          <span>{isEn ? 'Add' : 'Lisa'}</span>
        </button>
      </form>

      {recentFeedback && (
        <div
          role="status"
          aria-live="polite"
          data-testid="home_quick_capture_feedback"
          className="kulv-organic-enter inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] px-1"
        >
          <Check size={13} aria-hidden="true" />
          <span className="truncate">{recentFeedback}</span>
        </div>
      )}

      {showStarterPrompts && (
        <div
          data-testid="home_quick_capture_starters"
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] mr-1">
            {isEn ? 'Quick start:' : 'Kiire algus:'}
          </span>
          {QUICK_STARTER_PROMPTS.map((prompt) => {
            const label = isEn ? prompt.titleEn : prompt.titleEt;
            return (
              <button
                key={prompt.id}
                type="button"
                data-testid={`quick_starter_${prompt.id}`}
                onClick={() => {
                  onQuickAdd(label, prompt.category);
                  announceAdded(label);
                }}
                className="kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-xs font-medium text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                + {label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

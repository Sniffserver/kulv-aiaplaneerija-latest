import React, { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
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
  const inputRef = useRef<HTMLInputElement>(null);

  const trimmed = draft.trim();
  const inferredCategory = inferTaskCategoryFromText(trimmed);
  const categoryLabel = isEn
    ? CATEGORY_LABELS[inferredCategory].en
    : CATEGORY_LABELS[inferredCategory].et;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!trimmed) return;
    onQuickAdd(trimmed, inferredCategory);
    setDraft('');
    inputRef.current?.focus();
  };

  return (
    <div
      data-testid="home_quick_capture_bar"
      className="flex flex-col gap-2.5"
    >
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 p-1.5 focus-within:border-[var(--kulv-primary,#4F6B45)] focus-within:ring-2 focus-within:ring-[var(--kulv-focus,#4F6B45)]/25 transition-colors"
      >
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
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
          className="flex-1 min-w-0 min-h-[40px] px-2.5 bg-transparent border-0 text-sm text-[var(--kulv-text,#2A2E24)] placeholder:text-[var(--kulv-text-muted,#5F675A)] focus:outline-none"
        />

        {trimmed.length > 0 && (
          <span
            data-testid="home_quick_capture_category_hint"
            className="hidden sm:inline text-xs font-medium text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap pr-1"
          >
            {categoryLabel}
          </span>
        )}

        <button
          type="submit"
          disabled={!trimmed}
          data-testid="home_quick_capture_submit"
          className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <Plus size={14} aria-hidden="true" />
          <span>{isEn ? 'Add' : 'Lisa'}</span>
        </button>
      </form>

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
                onClick={() => onQuickAdd(label, prompt.category)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-xs font-medium text-[var(--kulv-text,#2A2E24)] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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

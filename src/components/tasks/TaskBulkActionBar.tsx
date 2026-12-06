import React, { useEffect } from 'react';
import { Check, CheckSquare, Clock, Square, X } from 'lucide-react';
import { BULK_DEFER_PRESETS, BulkDeferPresetDays } from '../../logic/taskBatchEngine';

export interface TaskBulkActionBarProps {
  selectedCount: number;
  totalPendingCount: number;
  allPendingSelected: boolean;
  language: 'et' | 'en';
  testIdPrefix: 'home' | 'weekly';
  onToggleSelectAll: () => void;
  onBulkComplete: () => void;
  onBulkDefer: (days: BulkDeferPresetDays) => void;
  onCancel: () => void;
}

export const TaskBulkActionBar: React.FC<TaskBulkActionBarProps> = ({
  selectedCount,
  totalPendingCount,
  allPendingSelected,
  language,
  testIdPrefix,
  onToggleSelectAll,
  onBulkComplete,
  onBulkDefer,
  onCancel
}) => {
  const isEn = language === 'en';
  const hasSelection = selectedCount > 0;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  return (
    <div
      role="region"
      aria-label={isEn ? 'Bulk task actions' : 'Ülesannete hulgitoimingud'}
      data-testid={`${testIdPrefix}_bulk_action_bar`}
      className="rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-2.5 sm:p-3 flex flex-col gap-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            data-testid={`${testIdPrefix}_bulk_select_all_btn`}
            disabled={totalPendingCount === 0}
            onClick={onToggleSelectAll}
            className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            {allPendingSelected && totalPendingCount > 0 ? (
              <CheckSquare className="w-4 h-4 text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            ) : (
              <Square className="w-4 h-4 text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true" />
            )}
            <span>
              {allPendingSelected && totalPendingCount > 0
                ? isEn
                  ? 'Deselect All'
                  : 'Tühista valik'
                : isEn
                  ? 'Select All Pending'
                  : 'Vali kõik tegemisel'}
            </span>
          </button>

          <span
            data-testid={`${testIdPrefix}_bulk_count`}
            className="text-xs font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]"
          >
            {isEn
              ? `${selectedCount} / ${totalPendingCount} selected`
              : `${selectedCount} / ${totalPendingCount} valitud`}
          </span>
        </div>

        <button
          type="button"
          data-testid={`${testIdPrefix}_bulk_cancel_btn`}
          onClick={onCancel}
          className="min-h-[44px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>{isEn ? 'Cancel' : 'Katkesta'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]">
        <button
          type="button"
          data-testid={`${testIdPrefix}_bulk_complete_btn`}
          disabled={!hasSelection}
          onClick={onBulkComplete}
          className="min-h-[44px] px-3.5 rounded-lg bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>
            {isEn
              ? `Complete (${selectedCount})`
              : `Märgi tehtuks (${selectedCount})`}
          </span>
        </button>

        <div
          role="group"
          aria-label={isEn ? 'Defer selected tasks' : 'Lükka valitud tööd edasi'}
          className="inline-flex flex-wrap items-center gap-1.5"
        >
          <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] inline-flex items-center gap-1 pr-0.5">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEn ? 'Defer:' : 'Lükka:'}</span>
          </span>
          {BULK_DEFER_PRESETS.map((days) => (
            <button
              key={days}
              type="button"
              data-testid={`${testIdPrefix}_bulk_defer_${days}d_btn`}
              disabled={!hasSelection}
              onClick={() => onBulkDefer(days)}
              aria-label={
                isEn
                  ? `Defer ${selectedCount} selected task${selectedCount === 1 ? '' : 's'} by ${days} day${days === 1 ? '' : 's'}`
                  : `Lükka ${selectedCount} valitud tööd edasi ${days} päeva`
              }
              className="min-h-[44px] min-w-[48px] px-3 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap cursor-pointer transition-colors"
            >
              +{days}
              {isEn ? 'd' : 'p'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Task } from '../types';
import { Check, Trash2 } from 'lucide-react';
import { BotanicalBloomBurst } from './common/BotanicalOrnaments';

interface TaskCardProps {
  task: Task;
  onToggle: (taskId: string) => void;
  onDelete: (taskId: string) => void;
  onDeferTomorrow?: (taskId: string) => void;
  language?: 'et' | 'en';
  isBulkMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (taskId: string) => void;
}

const CATEGORY_META: Record<Task['category'], { et: string; en: string; colorClass: string }> = {
  sow: {
    et: 'Külvamine',
    en: 'Sow',
    colorClass: 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
  },
  water: {
    et: 'Kastmine',
    en: 'Water',
    colorClass: 'text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC]'
  },
  feed: {
    et: 'Väetamine',
    en: 'Feed',
    colorClass: 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
  },
  plant: {
    et: 'Istutamine',
    en: 'Plant',
    colorClass: 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
  },
  harvest: {
    et: 'Koristus',
    en: 'Harvest',
    colorClass: 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-[#FBBF24]'
  },
  general: { et: 'Üldine', en: 'Care', colorClass: 'text-[var(--kulv-text-muted,#5F675A)]' }
};

export const TaskCard: React.FC<TaskCardProps> = React.memo(
  ({
    task,
    onToggle,
    onDelete,
    onDeferTomorrow,
    language = 'et',
    isBulkMode = false,
    isSelected = false,
    onToggleSelect
  }) => {
    const isEn = language === 'en';
    const meta = CATEGORY_META[task.category] || CATEGORY_META.general;
    const categoryLabel = isEn ? meta.en : meta.et;
    const isSelectableInBulk = isBulkMode && !task.completed;
    const prevCompletedRef = useRef<boolean>(task.completed);
    const [showBloom, setShowBloom] = useState(false);

    useEffect(() => {
      if (!prevCompletedRef.current && task.completed) {
        setShowBloom(true);
        const timer = window.setTimeout(() => setShowBloom(false), 700);
        prevCompletedRef.current = task.completed;
        return () => window.clearTimeout(timer);
      }
      prevCompletedRef.current = task.completed;
      return undefined;
    }, [task.completed]);

    return (
      <div
        data-testid={`task_card_${task.id}`}
        className={`kulv-spring-card rounded-xl border px-2.5 py-2 sm:px-3 sm:py-2.5 flex items-start sm:items-center gap-2 sm:gap-2.5 transition-colors shadow-xs ${
          isSelectableInBulk && isSelected
            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/45'
            : task.completed
              ? 'border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/45'
              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]'
        }`}
      >
        {isBulkMode ? (
          isSelectableInBulk ? (
            <button
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              data-testid={`home_bulk_select_${task.id}`}
              onClick={() => onToggleSelect?.(task.id)}
              aria-label={
                isSelected
                  ? isEn
                    ? `Deselect task ${task.title}`
                    : `Tühista aiatöö valik: ${task.title}`
                  : isEn
                    ? `Select task ${task.title}`
                    : `Vali aiatöö: ${task.title}`
              }
              className={`kulv-spring-press min-h-[44px] min-w-[44px] shrink-0 rounded-xl border flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                isSelected
                  ? 'bg-[var(--kulv-primary,#4F6B45)] border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'bg-[var(--kulv-surface-muted,#EFE6D4)] border-[var(--kulv-border,#C9BFA9)] text-transparent hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <Check className={`w-4 h-4 ${isSelected ? 'kulv-check-bloom' : ''}`} aria-hidden="true" />
            </button>
          ) : (
            <div
              aria-hidden="true"
              className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] flex items-center justify-center"
            >
              <Check className="w-4 h-4" />
            </div>
          )
        ) : (
          <button
            type="button"
            role="checkbox"
            aria-checked={task.completed}
            onClick={() => onToggle(task.id)}
            data-testid={`task_checkbox_${task.id}`}
            aria-label={
              task.completed
                ? isEn
                  ? `Mark task incomplete: ${task.title}`
                  : `Märgi aiatöö tegemata: ${task.title}`
                : isEn
                  ? `Mark task complete: ${task.title}`
                  : `Märgi aiatöö tehtuks: ${task.title}`
            }
            className={`relative kulv-spring-press min-h-[44px] min-w-[44px] shrink-0 rounded-xl border flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              task.completed
                ? 'bg-[var(--kulv-primary,#4F6B45)] border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                : 'bg-[var(--kulv-surface-muted,#EFE6D4)] border-[var(--kulv-border,#C9BFA9)] text-transparent hover:border-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            <Check className={`w-4 h-4 ${task.completed ? 'kulv-check-bloom' : ''}`} aria-hidden="true" />
            <BotanicalBloomBurst active={showBloom} size="sm" />
          </button>
        )}

        <div className="flex-1 min-w-0 pt-0.5 sm:pt-0">
          <div
            className={`text-sm font-semibold leading-snug line-clamp-2 sm:truncate ${
              task.completed
                ? 'line-through text-[var(--kulv-text-muted,#5F675A)]'
                : 'text-[var(--kulv-text,#2A2E24)]'
            }`}
          >
            {task.title}
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 text-xs">
            <span className={`font-semibold ${meta.colorClass}`}>{categoryLabel}</span>
            <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
              ·
            </span>
            <span className="font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Due:' : 'Tähtaeg:'} {task.dueDate}
            </span>
            {task.bedName && (
              <>
                <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">
                  ·
                </span>
                <span className="text-[var(--kulv-text-muted,#5F675A)] truncate">{task.bedName}</span>
              </>
            )}
          </div>
        </div>

        {!isBulkMode && (
          <div className="flex items-center gap-0.5 shrink-0">
            {onDeferTomorrow && !task.completed && (
              <button
                type="button"
                onClick={() => onDeferTomorrow(task.id)}
                data-testid={`task_defer_tomorrow_${task.id}`}
                title={isEn ? 'Move to tomorrow (+1 day)' : 'Lükka homseks (+1 päev)'}
                aria-label={
                  isEn
                    ? `Move task to tomorrow: ${task.title}`
                    : `Lükka aiatöö homseks: ${task.title}`
                }
                className="kulv-spring-press min-h-[44px] min-w-[44px] px-2.5 shrink-0 rounded-xl border-0 bg-transparent text-xs font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-primary-strong,#243D2B)] dark:hover:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? '+1d' : '+1p'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(task.id)}
              data-testid={`task_delete_${task.id}`}
              title={isEn ? 'Delete task' : 'Kustuta aiatöö'}
              aria-label={isEn ? `Delete task ${task.title}` : `Kustuta aiatöö: ${task.title}`}
              className="kulv-spring-press min-h-[44px] min-w-[44px] shrink-0 rounded-xl border-0 bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] dark:hover:text-[#F87171] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    );
  }
);

TaskCard.displayName = 'TaskCard';

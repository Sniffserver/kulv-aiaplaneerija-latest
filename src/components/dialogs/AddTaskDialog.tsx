import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Task } from '../../types';
import { useGarden } from '../../context/GardenContext';

interface AddTaskDialogProps {
  isOpen: boolean;
  onDismiss: () => void;
  onConfirm: (title: string, dueDate: string, category: Task['category']) => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

function getIsoDateOffset(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const AddTaskDialog: React.FC<AddTaskDialogProps> = ({ isOpen, onDismiss, onConfirm }) => {
  const { language } = useGarden();
  const isEn = language === 'en';

  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(() => getIsoDateOffset(0));
  const [category, setCategory] = useState<Task['category']>('sow');

  const previousActiveRef = useRef<HTMLElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    setDueDate(getIsoDateOffset(0));

    const rafId = window.requestAnimationFrame(() => {
      titleInputRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      previousActiveRef.current?.focus?.();
    };
  }, [isOpen, onDismiss]);

  if (!isOpen) return null;

  const todayIso = getIsoDateOffset(0);
  const tomorrowIso = getIsoDateOffset(1);
  const plusThreeIso = getIsoDateOffset(3);

  const dateShortcuts = [
    { id: 'today', iso: todayIso, label: isEn ? 'Today' : 'Täna' },
    { id: 'tomorrow', iso: tomorrowIso, label: isEn ? 'Tomorrow' : 'Homme' },
    { id: 'plus3', iso: plusThreeIso, label: isEn ? '+3 days' : '+3 päeva' }
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim()) {
      onConfirm(title.trim(), dueDate, category);
      setTitle('');
    }
  };

  const categories: { id: Task['category']; labelEt: string; labelEn: string }[] = [
    { id: 'sow', labelEt: 'Külv', labelEn: 'Sow' },
    { id: 'water', labelEt: 'Kastmine', labelEn: 'Water' },
    { id: 'plant', labelEt: 'Istutus', labelEn: 'Plant' },
    { id: 'feed', labelEt: 'Väetamine', labelEn: 'Feed' },
    { id: 'harvest', labelEt: 'Koristus', labelEn: 'Harvest' }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-task-dialog-title"
      data-testid="add_task_dialog_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onDismiss}
    >
      <div
        data-testid="add_task_dialog"
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[440px] max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xl flex flex-col overflow-hidden"
      >
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-center justify-between gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3.5">
            <h2
              id="add-task-dialog-title"
              className="font-serif-display m-0 text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Add garden task' : 'Lisa aiatöö / ülesanne'}
            </h2>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={isEn ? 'Close dialog' : 'Sulge aken'}
              className={`kulv-spring-press w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center cursor-pointer ${FOCUS_RING_CLASS}`}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        <form id="add-task-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-3 sm:py-4 flex flex-col gap-3 sm:gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Task description' : 'Ülesande kirjeldus'}
            </span>
            <input
              ref={titleInputRef}
              type="text"
              value={title}
              placeholder={isEn ? 'e.g. Water the greenhouse' : 'nt. Kasta kasvuhoonet'}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="add_task_title_input"
              required
              className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
            />
          </label>

          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Due date' : 'Tähtaeg'}
              </span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                data-testid="add_task_due_date_input"
                required
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] text-base sm:text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
              />
            </label>
            <div
              role="group"
              aria-label={isEn ? 'Quick due date presets' : 'Kiired tähtaja valikud'}
              className="flex flex-wrap gap-1.5"
            >
              {dateShortcuts.map((preset) => {
                const isSelected = dueDate === preset.iso;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`add_task_date_${preset.id}`}
                    aria-pressed={isSelected}
                    onClick={() => setDueDate(preset.iso)}
                    className={`kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-xl border text-xs cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS} ${
                      isSelected
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Category' : 'Kategooria'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(cat.id)}
                    className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS} ${
                      active
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] font-semibold hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    {isEn ? cat.labelEn : cat.labelEt}
                  </button>
                );
              })}
            </div>
          </div>
        </form>

        <div className="px-3.5 sm:px-5 pt-2.5 sm:pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-end gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
          >
            {isEn ? 'Cancel' : 'Loobu'}
          </button>
          <button
            type="submit"
            form="add-task-form"
            data-testid="confirm_add_task_btn"
            className={`kulv-spring-press min-h-[44px] px-5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
          >
            {isEn ? 'Save task' : 'Salvesta'}
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useGarden } from '../../context/GardenContext';
import { BotanicalPlantIcon, BOTANICAL_ICON_PRESETS } from '../icons/BotanicalPlantIcon';

interface AddPlantDialogProps {
  isOpen: boolean;
  onDismiss: () => void;
  onConfirm: (
    name: string,
    family: string,
    icon: string,
    daysToMaturity: number,
    spacingCm: number,
    depthCm: number,
    description: string
  ) => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--kulv-surface,#FFFDF8)]';

export const AddPlantDialog: React.FC<AddPlantDialogProps> = ({ isOpen, onDismiss, onConfirm }) => {
  const { language } = useGarden();
  const isEn = language === 'en';

  const [name, setName] = useState('');
  const [family, setFamily] = useState(isEn ? 'Vegetable' : 'Köögivili');
  const [icon, setIcon] = useState('🌱');
  const [daysStr, setDaysStr] = useState('60');
  const [spacingStr, setSpacingStr] = useState('25');
  const [depthStr, setDepthStr] = useState('1.5');
  const [description, setDescription] = useState('');

  const previousActiveRef = useRef<HTMLElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousActiveRef.current = document.activeElement as HTMLElement | null;
    setFamily((prev) => {
      if (!prev.trim() || prev === 'Köögivili' || prev === 'Vegetable') {
        return isEn ? 'Vegetable' : 'Köögivili';
      }
      return prev;
    });

    const rafId = window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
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
  }, [isOpen, onDismiss, isEn]);

  if (!isOpen) return null;

  const selectedPreset =
    BOTANICAL_ICON_PRESETS.find((preset) => preset.icon === icon) || BOTANICAL_ICON_PRESETS[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      const days = parseInt(daysStr, 10) || 60;
      const spacing = parseInt(spacingStr, 10) || 25;
      const depth = Math.max(0.2, parseFloat(depthStr.replace(',', '.')) || 1.5);
      onConfirm(name.trim(), family, icon, days, spacing, depth, description);
      setName('');
      setDescription('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-plant-dialog-title"
      data-testid="add_plant_dialog_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1150] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onDismiss}
    >
      <div
        data-testid="add_plant_dialog"
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[460px] max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-xl flex flex-col overflow-hidden"
      >
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>

          <div className="flex items-center justify-between gap-3 px-5 py-3.5">
            <h2
              id="add-plant-dialog-title"
              className="font-serif-display m-0 text-xl font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {isEn ? 'Add custom plant' : 'Lisa oma kohandatud taim'}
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

        <form id="add-plant-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Plant name' : 'Taime nimetus'}
            </span>
            <input
              ref={nameInputRef}
              type="text"
              value={name}
              placeholder={isEn ? 'e.g. Sweet bell pepper' : 'nt. Magus paprika'}
              onChange={(e) => setName(e.target.value)}
              data-testid="add_custom_plant_name_input"
              required
              className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
            />
          </label>

          <div className="flex gap-3">
            <label className="flex-1 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Family / category' : 'Sugukond / kategooria'}
              </span>
              <input
                type="text"
                value={family}
                onChange={(e) => setFamily(e.target.value)}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
              />
            </label>
            <div className="w-24 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Symbol' : 'Märk'}
              </span>
              <div
                data-testid="add_custom_plant_icon_preview"
                className="w-full min-h-[44px] px-2 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 inline-flex items-center justify-center"
                title={isEn ? selectedPreset.labelEn : selectedPreset.labelEt}
              >
                <BotanicalPlantIcon plantName={name} plantIcon={icon} size={26} />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
              {isEn ? 'Choose a botanical symbol' : 'Vali botaaniline sümbol'}{' '}
              <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                · {isEn ? selectedPreset.labelEn : selectedPreset.labelEt}
              </span>
            </span>
            <div
              role="group"
              aria-label={isEn ? 'Botanical symbol choices' : 'Botaanilise sümboli valikud'}
              className="grid grid-cols-5 sm:grid-cols-7 gap-1.5"
            >
              {BOTANICAL_ICON_PRESETS.map((preset) => {
                const isSelected = icon === preset.icon;
                const label = isEn ? preset.labelEn : preset.labelEt;
                return (
                  <button
                    key={preset.category}
                    type="button"
                    data-testid={`plant_icon_option_${preset.category}`}
                    aria-label={label}
                    title={label}
                    aria-pressed={isSelected}
                    onClick={() => setIcon(preset.icon)}
                    className={`kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border inline-flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING_CLASS} ${
                      isSelected
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] ring-1 ring-[var(--kulv-primary,#4F6B45)]'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    <BotanicalPlantIcon plantIcon={preset.icon} size={22} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Days to harvest' : 'Saagini (päeva)'}
              </span>
              <input
                type="number"
                min="1"
                value={daysStr}
                onChange={(e) => setDaysStr(e.target.value)}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Spacing (cm)' : 'Vahekaugus (cm)'}
              </span>
              <input
                type="number"
                min="1"
                value={spacingStr}
                onChange={(e) => setSpacingStr(e.target.value)}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Sowing depth (cm)' : 'Külvisügavus (cm)'}
              </span>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="15"
                value={depthStr}
                onChange={(e) => setDepthStr(e.target.value)}
                data-testid="add_custom_plant_depth_input"
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
              {isEn ? 'Description & care notes' : 'Kirjeldus ja hooldusjuhis'}
            </span>
            <textarea
              rows={2}
              value={description}
              placeholder={
                isEn
                  ? 'e.g. Water regularly, prefers full sun'
                  : 'nt. Kasta regulaarselt, vajab päikeselist kasvukohta'
              }
              onChange={(e) => setDescription(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm text-[var(--kulv-text,#2A2E24)] ${FOCUS_RING_CLASS}`}
            />
          </label>
        </form>

        <div className="px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            className={`kulv-spring-press min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
          >
            {isEn ? 'Cancel' : 'Loobu'}
          </button>
          <button
            type="submit"
            form="add-plant-form"
            data-testid="confirm_add_custom_plant_btn"
            className={`kulv-spring-press min-h-[44px] px-5 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap ${FOCUS_RING_CLASS}`}
          >
            {isEn ? 'Save plant' : 'Salvesta taim'}
          </button>
        </div>
      </div>
    </div>
  );
};

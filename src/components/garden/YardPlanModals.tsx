import React, { useEffect } from 'react';
import { ArchiveRestore, Check, Trash2, X } from 'lucide-react';
import { GardenEntity, YardPlan } from '../../types';
import { YARD_PLAN_PRESETS, YardPlanPreset } from '../../data/gardenEntityPresets';
import { YardPresetArtwork, YardArtworkVariant } from './YardPresetArtwork';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1';

interface YardTrashDrawerProps {
  deletedEntities: GardenEntity[];
  language?: 'et' | 'en';
  onEmptyTrash: () => void;
  onClose: () => void;
  onRestoreEntity: (id: string) => void;
  onPermanentlyDeleteEntity: (id: string) => void;
}

export const YardTrashDrawer: React.FC<YardTrashDrawerProps> = ({
  deletedEntities,
  language = 'et',
  onEmptyTrash,
  onClose,
  onRestoreEntity,
  onPermanentlyDeleteEntity
}) => {
  const isEn = language === 'en';

  return (
    <div className="kulv-organic-enter flex flex-col gap-3">
      <div className="kulv-herbarium-surface rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/65 px-2.5 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <ArchiveRestore
            size={15}
            className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0"
            aria-hidden="true"
          />
          <span className="font-serif-display font-bold text-xs text-[var(--kulv-text,#2A2E24)] truncate">
            {isEn ? 'Deleted objects' : 'Kustutatud objektid'}{' '}
            <span className="font-mono tabular-nums">({deletedEntities.length})</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close trash drawer' : 'Sulge prügikast'}
          className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg bg-transparent border-none text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      {deletedEntities.length > 0 && (
        <button
          type="button"
          onClick={onEmptyTrash}
          data-testid="empty_trash_btn"
          title={isEn ? 'Permanently delete all items in Trash' : 'Kustuta kõik prügikasti objektid lõplikult'}
          className={`min-h-[44px] w-full px-3 py-2 rounded-lg border border-[var(--kulv-danger,#B85C33)] bg-transparent hover:bg-[var(--kulv-accent-soft,#F3D8C2)]/60 text-xs font-bold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
        >
          <Trash2 size={14} aria-hidden="true" />
          <span>{isEn ? 'Empty trash' : 'Tühjenda'}</span>
        </button>
      )}

      <div className="flex flex-col gap-2 max-h-[400px] overflow-y-auto">
        {deletedEntities.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 p-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/60 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <YardPresetArtwork
                presetId={item.id}
                category={item.category}
                subType={item.subType}
                bedType={item.bedData?.type}
                structure={item.bedData?.structure}
                growingMethod={item.bedData?.growingMethod}
                coverType={item.bedData?.coverType}
                enclosureType={item.bedData?.features?.greenhouseTunnel?.enclosureType}
                fallbackEmoji={item.icon || '🌱'}
                size="xs"
              />
              <span className="font-semibold text-[var(--kulv-text,#2A2E24)] truncate">{item.name}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onRestoreEntity(item.id)}
                title={isEn ? 'Restore to yard plan' : 'Taasta aia krundiplaanile'}
                className={`min-h-[44px] px-3 py-2 rounded-lg bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-semibold cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
              >
                {isEn ? 'Restore' : 'Taasta'}
              </button>
              <button
                type="button"
                onClick={() => onPermanentlyDeleteEntity(item.id)}
                title={isEn ? 'Delete permanently' : 'Kustuta lõplikult'}
                aria-label={isEn ? `Permanently delete ${item.name}` : `Kustuta lõplikult ${item.name}`}
                className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg bg-transparent text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171] border border-[var(--kulv-danger,#B85C33)] hover:bg-[var(--kulv-accent-soft,#F3D8C2)]/60 inline-flex items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface YardShortcutsModalProps {
  isOpen: boolean;
  language?: 'et' | 'en';
  onClose: () => void;
}

const SHORTCUT_ITEMS: Array<{ keyLabel: string; descriptionEt: string; descriptionEn: string }> = [
  { keyLabel: 'V', descriptionEt: 'Vali tööriist', descriptionEn: 'Select tool' },
  { keyLabel: 'P', descriptionEt: 'Polügoon-peenar', descriptionEn: 'Polygon bed' },
  { keyLabel: 'R', descriptionEt: 'Pööra 45°', descriptionEn: 'Rotate 45°' },
  { keyLabel: 'Del / Backspace', descriptionEt: 'Kustuta', descriptionEn: 'Delete' },
  { keyLabel: 'Ctrl+Shift+D', descriptionEt: 'Duplikeeri', descriptionEn: 'Duplicate' },
  { keyLabel: 'Cmd+D', descriptionEt: 'Duplikeeri (Mac)', descriptionEn: 'Duplicate (Mac)' },
  { keyLabel: 'Ctrl+Z', descriptionEt: 'Tagasi (Undo)', descriptionEn: 'Undo' },
  { keyLabel: 'Ctrl+Y', descriptionEt: 'Uuesti (Redo)', descriptionEn: 'Redo' },
  { keyLabel: 'L', descriptionEt: 'Tee / joone tööriist', descriptionEn: 'Path / line tool' },
  { keyLabel: '+ / -', descriptionEt: 'Suumi sisse / välja', descriptionEn: 'Zoom in / out' },
  { keyLabel: '0', descriptionEt: 'Sobita vaade krundile', descriptionEn: 'Fit view to yard' },
  { keyLabel: 'Noolenupud', descriptionEt: 'Nihuta 0.1m', descriptionEn: 'Nudge 0.1m' },
  { keyLabel: 'Shift+Nool', descriptionEt: 'Nihuta 1.0m', descriptionEn: 'Nudge 1.0m' },
  { keyLabel: 'Esc', descriptionEt: 'Tühista valik', descriptionEn: 'Clear selection' },
  { keyLabel: '?', descriptionEt: 'Otseteede spikker', descriptionEn: 'Shortcuts guide' }
];

export const YardShortcutsModal: React.FC<YardShortcutsModalProps> = ({
  isOpen,
  language = 'et',
  onClose
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isEn = language === 'en';

  return (
    <div
      data-testid="shortcuts_modal_overlay"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Keyboard shortcuts' : 'Klaviatuuri kiirklahvid'}
      onClick={onClose}
      className="kulv-backdrop-enter fixed inset-0 z-[1050] flex items-center justify-center bg-[#1C2218]/45 backdrop-blur-[2px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="kulv-dialog-enter w-full max-w-[480px] rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-2xl overflow-hidden"
      >
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] px-5 py-3.5 flex items-center justify-between gap-3">
          <h3 className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]">
            {isEn ? 'Keyboard shortcuts' : 'Klaviatuuri kiirklahvid'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close keyboard shortcuts' : 'Sulge kiirklahvide spikker'}
            className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[var(--kulv-text,#2A2E24)]">
          {SHORTCUT_ITEMS.map((item) => (
            <div key={item.keyLabel} className="flex items-center gap-2">
              <kbd className="font-mono text-[11px] font-bold px-2 py-1 rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] shrink-0">
                {item.keyLabel}
              </kbd>
              <span className="text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? item.descriptionEn : item.descriptionEt}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface YardPresetsModalProps {
  isOpen: boolean;
  plan: YardPlan;
  language: string;
  t: (key: string) => string;
  presetToConfirm: YardPlanPreset | null;
  onSetPresetToConfirm: (preset: YardPlanPreset | null) => void;
  onApplyPreset: (newPlan: YardPlan, title: string) => void;
  onClose: () => void;
}

function resolveStarterPresetVariant(preset: YardPlanPreset): YardArtworkVariant {
  const id = preset.id.toLowerCase();
  if (id.includes('orchard') || id.includes('fruit') || id.includes('vilja')) return 'apple-tree';
  if (id.includes('greenhouse') || id.includes('kasvuhoone')) return 'greenhouse';
  if (id.includes('berry') || id.includes('marja')) return 'berry-bush';
  if (id.includes('herb') || id.includes('kitchen') || id.includes('tarbeaed')) return 'raised-bed';
  const hasGreenhouse = preset.entities.some(
    (e) => e.subType?.toLowerCase().includes('greenhouse') || e.bedData?.type === 'greenhouse'
  );
  if (hasGreenhouse) return 'greenhouse';
  return 'raised-bed';
}

export const YardPresetsModal: React.FC<YardPresetsModalProps> = ({
  isOpen,
  plan,
  language,
  t,
  presetToConfirm,
  onSetPresetToConfirm,
  onApplyPreset,
  onClose
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isEn = language === 'en';

  const buildPlanFromPreset = (preset: YardPlanPreset, title: string): YardPlan => ({
    ...plan,
    name: title,
    widthM: preset.widthM,
    lengthM: preset.lengthM,
    northAngleDeg: preset.northAngleDeg,
    entities: preset.entities,
    trash: [],
    updatedAt: new Date().toISOString()
  });

  return (
    <div
      data-testid="yard_presets_modal_overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t('template_modal_title')}
      onClick={onClose}
      className="kulv-backdrop-enter fixed inset-0 z-[1050] flex items-center justify-center bg-[#1C2218]/50 backdrop-blur-[2px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="kulv-dialog-enter w-full max-w-[780px] max-h-[90vh] rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Herbarium Modal Header */}
        <div className="kulv-herbarium-surface border-b border-[var(--kulv-border,#C9BFA9)] px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="font-serif-display m-0 text-xl font-bold text-[var(--kulv-text,#2A2E24)]">
              {t('template_modal_title')}
            </h3>
            <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
              {t('template_modal_desc')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('btn_close')}
            className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Starter Templates Grid */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {YARD_PLAN_PRESETS.map((preset) => {
            const title = isEn ? preset.nameEn : preset.name;
            const desc = isEn ? preset.descriptionEn : preset.description;
            const bedCount = preset.entities.filter((e) => e.category === 'bed').length;
            const treeCount = preset.entities.filter((e) => e.category === 'tree' || e.category === 'shrub').length;
            const structCount = preset.entities.filter((e) => e.category === 'structure').length;

            return (
              <div
                key={preset.id}
                data-testid={`yard_preset_card_${preset.id}`}
                className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-4 flex flex-col justify-between gap-3 kulv-spring-card"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-3">
                    <YardPresetArtwork
                      variant={resolveStarterPresetVariant(preset)}
                      fallbackEmoji={preset.icon}
                      size="md"
                      data-testid={`yard_preset_artwork_${preset.id}`}
                    />
                    <div className="min-w-0">
                      <h4 className="font-serif-display m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)] leading-snug">
                        {title}
                      </h4>
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                        {preset.widthM}m × {preset.lengthM}m ({preset.widthM * preset.lengthM} m²)
                      </span>
                    </div>
                  </div>

                  <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
                    {desc}
                  </p>

                  {/* Zero-pill tabular metadata summary */}
                  <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/65">
                    {bedCount} {isEn ? 'beds' : 'peenart'} · {treeCount} {isEn ? 'trees' : 'puud/põõsast'} ·{' '}
                    {structCount} {isEn ? 'structures' : 'hoonet'}
                  </div>
                </div>

                {presetToConfirm?.id === preset.id ? (
                  <div className="kulv-organic-enter flex flex-col gap-2 rounded-xl border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-accent-soft,#F3D8C2)]/65 p-2.5">
                    <div className="text-[11px] font-bold text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171]">
                      {isEn
                        ? 'Replace current plan and entities?'
                        : 'Asenda praegune plaan ja objektid?'}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onApplyPreset(buildPlanFromPreset(preset, title), title)}
                        className={`flex-1 min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-danger,#B85C33)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-[#F87171] font-bold text-xs cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
                      >
                        {isEn ? 'Yes, Replace' : 'Jah, asenda'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetPresetToConfirm(null)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-semibold text-xs cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
                      >
                        {isEn ? 'Cancel' : 'Loobu'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (plan.entities.length === 0) {
                        onApplyPreset(buildPlanFromPreset(preset, title), title);
                      } else {
                        onSetPresetToConfirm(preset);
                      }
                    }}
                    className={`min-h-[44px] w-full px-3.5 py-2.5 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] font-bold text-xs cursor-pointer text-center transition-colors kulv-spring-press ${FOCUS_RING}`}
                  >
                    {t('template_apply_btn')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const YardPresetToast: React.FC<{ message: string | null }> = ({ message }) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="kulv-organic-enter absolute bottom-6 left-1/2 -translate-x-1/2 z-[1200] inline-flex items-center gap-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] px-4 py-2.5 text-xs font-bold shadow-lg"
    >
      <Check size={16} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
};

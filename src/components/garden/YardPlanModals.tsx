import React from 'react';
import { ArchiveRestore, Check, Trash2 } from 'lucide-react';
import { GardenEntity, YardPlan } from '../../types';
import { YARD_PLAN_PRESETS, YardPlanPreset } from '../../data/gardenEntityPresets';

interface YardTrashDrawerProps {
  deletedEntities: GardenEntity[];
  onEmptyTrash: () => void;
  onClose: () => void;
  onRestoreEntity: (id: string) => void;
  onPermanentlyDeleteEntity: (id: string) => void;
}

export const YardTrashDrawer: React.FC<YardTrashDrawerProps> = ({
  deletedEntities,
  onEmptyTrash,
  onClose,
  onRestoreEntity,
  onPermanentlyDeleteEntity
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13px' }}>
        <ArchiveRestore size={16} color="var(--kulv-accent, #D97A3D)" />
        <span>Kustutatud objektid ({deletedEntities.length})</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {deletedEntities.length > 0 && (
          <button
            type="button"
            onClick={onEmptyTrash}
            data-testid="empty_trash_btn"
            style={{
              background: 'transparent',
              border: '1px solid var(--kulv-danger, #B85C33)',
              borderRadius: '4px',
              padding: '2px 8px',
              fontSize: '11px',
              color: 'var(--kulv-danger-text, #8C1D18)',
              cursor: 'pointer',
              fontWeight: 600
            }}
            title="Kustuta kõik prügikasti objektid lõplikult"
          >
            Tühjenda
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            fontSize: '11px',
            color: 'var(--kulv-text-muted, #5F675A)',
            cursor: 'pointer'
          }}
        >
          Sulge
        </button>
      </div>
    </div>

    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '420px', overflowY: 'auto' }}>
      {deletedEntities.map((item) => (
        <div
          key={item.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px',
            backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
            borderRadius: '6px',
            fontSize: '11px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span aria-hidden="true">{item.icon || '🌱'}</span>
            <span style={{ fontWeight: 600 }}>{item.name}</span>
          </div>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              type="button"
              onClick={() => onRestoreEntity(item.id)}
              title="Taasta aia krundiplaanile"
              style={{
                padding: '4px 8px',
                borderRadius: '4px',
                backgroundColor: 'var(--kulv-primary, #4F6B45)',
                color: 'var(--kulv-button-text, #FFFFFF)',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Taasta
            </button>
            <button
              type="button"
              onClick={() => onPermanentlyDeleteEntity(item.id)}
              title="Kustuta lõplikult"
              aria-label={`Kustuta lõplikult ${item.name}`}
              style={{
                padding: '4px 6px',
                borderRadius: '4px',
                backgroundColor: 'transparent',
                color: 'var(--kulv-danger-text, #8C1D18)',
                border: '1px solid var(--kulv-danger, #B85C33)',
                cursor: 'pointer'
              }}
            >
              <Trash2 size={12} aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
    </div>
  </div>
);

interface YardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_ITEMS: Array<{ keyLabel: string; description: string }> = [
  { keyLabel: 'V', description: 'Vali tööriist' },
  { keyLabel: 'P', description: 'Polügoon-peenar' },
  { keyLabel: 'R', description: 'Pööra 45°' },
  { keyLabel: 'Del / Backspace', description: 'Kustuta' },
  { keyLabel: 'Ctrl+Shift+D', description: 'Duplikeeri' },
  { keyLabel: 'Cmd+D', description: 'Duplikeeri (Mac)' },
  { keyLabel: 'Ctrl+Z', description: 'Tagasi (Undo)' },
  { keyLabel: 'Ctrl+Y', description: 'Uuesti (Redo)' },
  { keyLabel: 'L', description: 'Tee / joone tööriist' },
  { keyLabel: '+ / -', description: 'Suumi sisse / välja' },
  { keyLabel: '0', description: 'Sobita vaade krundile' },
  { keyLabel: 'Noolenupud', description: 'Nihuta 0.1m' },
  { keyLabel: 'Shift+Nool', description: 'Nihuta 1.0m' },
  { keyLabel: 'Esc', description: 'Tühista valik' },
  { keyLabel: '?', description: 'Otseteede spikker' }
];

export const YardShortcutsModal: React.FC<YardShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      data-testid="shortcuts_modal_overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Klaviatuuri kiirklahvid"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          borderRadius: '12px',
          padding: '20px 24px',
          maxWidth: '460px',
          width: '90%',
          boxShadow: 'var(--kulv-shadow-card, 0 8px 32px rgba(0,0,0,0.18))'
        }}
      >
        <div
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}
        >
          <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
            Klaviatuuri kiirklahvid
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Sulge kiirklahvide spikker"
            style={{
              background: 'none',
              border: 'none',
              fontSize: '18px',
              cursor: 'pointer',
              color: 'var(--kulv-text-muted, #5F675A)'
            }}
          >
            ✕
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px' }}>
          {SHORTCUT_ITEMS.map((item) => (
            <div key={item.keyLabel}>
              <kbd
                style={{
                  backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  fontWeight: 700
                }}
              >
                {item.keyLabel}
              </kbd>{' '}
              {item.description}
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
  if (!isOpen) return null;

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
      role="dialog"
      aria-modal="true"
      aria-label={t('template_modal_title')}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '16px'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          borderRadius: '16px',
          padding: '24px',
          maxWidth: '760px',
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: 'var(--kulv-shadow-card, 0 10px 36px rgba(0,0,0,0.22))',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3
              className="font-serif-display"
              style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}
            >
              {t('template_modal_title')}
            </h3>
            <div style={{ fontSize: '12px', color: 'var(--kulv-text-muted, #5F675A)', marginTop: '2px' }}>
              {t('template_modal_desc')}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('btn_close')}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '20px',
              cursor: 'pointer',
              color: 'var(--kulv-text-muted, #5F675A)',
              padding: '4px 8px'
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
          {YARD_PLAN_PRESETS.map((preset) => {
            const title = language === 'en' ? preset.nameEn : preset.name;
            const desc = language === 'en' ? preset.descriptionEn : preset.description;
            const bedCount = preset.entities.filter((e) => e.category === 'bed').length;
            const treeCount = preset.entities.filter((e) => e.category === 'tree' || e.category === 'shrub').length;
            const structCount = preset.entities.filter((e) => e.category === 'structure').length;

            return (
              <div
                key={preset.id}
                style={{
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  borderRadius: '12px',
                  padding: '16px',
                  backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <span style={{ fontSize: '24px' }}>{preset.icon}</span>
                    <div>
                      <h4
                        style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}
                      >
                        {title}
                      </h4>
                      <span
                        className="font-mono"
                        style={{ fontSize: '11px', color: 'var(--kulv-primary, #4F6B45)', fontWeight: 600 }}
                      >
                        {preset.widthM}m × {preset.lengthM}m ({preset.widthM * preset.lengthM} m²)
                      </span>
                    </div>
                  </div>

                  <p
                    style={{
                      margin: '6px 0',
                      fontSize: '12px',
                      color: 'var(--kulv-text-muted, #5F675A)',
                      lineHeight: 1.4
                    }}
                  >
                    {desc}
                  </p>

                  <div
                    style={{
                      display: 'flex',
                      gap: '8px',
                      flexWrap: 'wrap',
                      fontSize: '11px',
                      marginTop: '8px',
                      color: 'var(--kulv-text, #2A2E24)'
                    }}
                  >
                    <span
                      style={{
                        backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        border: '1px solid var(--kulv-border, #C9BFA9)'
                      }}
                    >
                      🪵 {bedCount} {language === 'en' ? 'beds' : 'peenart'}
                    </span>
                    <span
                      style={{
                        backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        border: '1px solid var(--kulv-border, #C9BFA9)'
                      }}
                    >
                      🌳 {treeCount} {language === 'en' ? 'trees' : 'puud/põõsast'}
                    </span>
                    <span
                      style={{
                        backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        border: '1px solid var(--kulv-border, #C9BFA9)'
                      }}
                    >
                      🏠 {structCount} {language === 'en' ? 'structures' : 'hoonet'}
                    </span>
                  </div>
                </div>

                {presetToConfirm?.id === preset.id ? (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      backgroundColor: 'rgba(184, 92, 51, 0.1)',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--kulv-danger, #B85C33)'
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--kulv-danger, #B85C33)' }}>
                      {language === 'en'
                        ? 'Replace current plan and entities?'
                        : 'Asenda praegune plaan ja objektid?'}
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => onApplyPreset(buildPlanFromPreset(preset, title), title)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: '6px',
                          border: '1px solid var(--kulv-danger, #B85C33)',
                          backgroundColor: 'var(--kulv-accent-soft, #F3D8C2)',
                          color: 'var(--kulv-danger-text, #8C1D18)',
                          fontWeight: 700,
                          fontSize: '11px',
                          cursor: 'pointer'
                        }}
                      >
                        {language === 'en' ? 'Yes, Replace' : 'Jah, asenda'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetPresetToConfirm(null)}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '6px',
                          border: '1px solid var(--kulv-border, #C9BFA9)',
                          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                          color: 'var(--kulv-text, #2A2E24)',
                          fontSize: '11px',
                          cursor: 'pointer'
                        }}
                      >
                        {language === 'en' ? 'Cancel' : 'Loobu'}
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
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: 'var(--kulv-primary, #4F6B45)',
                      color: 'var(--kulv-button-text, #FFFFFF)',
                      fontWeight: 700,
                      fontSize: '12px',
                      cursor: 'pointer',
                      textAlign: 'center',
                      transition: 'background-color 0.15s ease'
                    }}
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
      style={{
        position: 'absolute',
        bottom: '24px',
        left: '50%',
        transform: 'translateX(-50%)',
        backgroundColor: 'var(--kulv-primary, #4F6B45)',
        color: 'var(--kulv-button-text, #FFFFFF)',
        padding: '10px 18px',
        borderRadius: '10px',
        boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
        fontSize: '13px',
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        zIndex: 1200
      }}
    >
      <Check size={16} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { GardenBed } from '../../types';
import { BED_QUICK_PRESETS, getDefaultSoilLayers } from '../../logic/bedConstructionEngine';
import { BedShapePresetId, createPresetBedGeometry } from '../../logic/bedGeometryEngine';

interface AddBedDialogProps {
  isOpen: boolean;
  onDismiss: () => void;
  onConfirm: (
    name: string,
    type: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot',
    width: number,
    length: number,
    coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame',
    notes: string,
    config?: Partial<GardenBed>
  ) => void;
}

const SHAPE_OPTIONS: Array<{ id: BedShapePresetId; label: string }> = [
  { id: 'rectangle', label: 'Ristkülik' },
  { id: 'square', label: 'Ruut' },
  { id: 'circle', label: 'Ring' },
  { id: 'l-shape', label: 'L-kuju' },
  { id: 'u-shape', label: 'U-kuju' },
  { id: 'keyhole', label: 'Võtmeauk' }
];

export const AddBedDialog: React.FC<AddBedDialogProps> = ({ isOpen, onDismiss, onConfirm }) => {
  const [name, setName] = useState('Peenar 1');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('raised');
  const [shapePreset, setShapePreset] = useState<BedShapePresetId>('rectangle');
  const [type, setType] = useState<'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot'>('raisedBed');
  const [widthStr, setWidthStr] = useState('1.2');
  const [lengthStr, setLengthStr] = useState('2.4');
  const [coverType, setCoverType] = useState<'none' | 'greenhouse' | 'fleece' | 'coldFrame'>('none');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onDismiss]);

  if (!isOpen) return null;

  const activePreset = BED_QUICK_PRESETS.find((p) => p.id === selectedPresetId) || BED_QUICK_PRESETS[0];

  const handleSelectPreset = (presetId: string) => {
    const preset = BED_QUICK_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(presetId);
    setType(preset.legacyType);
    setCoverType(preset.coverType);
    setWidthStr(String(preset.defaultWidth));
    setLengthStr(String(preset.defaultLength));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.max(0.3, parseFloat(widthStr) || 1.2);
    const l = Math.max(0.3, parseFloat(lengthStr) || 2.4);
    const builtShape = createPresetBedGeometry(shapePreset, w, l);
    const soilLayers = getDefaultSoilLayers(
      activePreset.structure,
      activePreset.growingMethod,
      activePreset.dimensions.soilDepthCm
    );
    onConfirm(name, type, builtShape.width, builtShape.length, coverType, notes, {
      geometry: builtShape.geometry,
      structure: activePreset.structure,
      growingMethod: activePreset.growingMethod,
      dimensions: activePreset.dimensions,
      soilLayers,
      features: activePreset.features
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-bed-dialog-title"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        zIndex: 1000
      }}
      onClick={onDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          borderRadius: '16px',
          border: '1px solid var(--kulv-border, #C9BFA9)',
          boxShadow: 'var(--kulv-shadow-card, 0 4px 16px rgba(0,0,0,0.2))',
          maxWidth: '540px',
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '20px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h3
            id="add-bed-dialog-title"
            className="font-serif-display"
            style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}
          >
            Lisa uus peenar
          </h3>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Sulge aken"
            className="touch-target"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--kulv-text-muted, #5F675A)',
              borderRadius: '8px'
            }}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: 600,
                marginBottom: '4px',
                color: 'var(--kulv-text, #2A2E24)'
              }}
            >
              Peenra nimetus
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="add_bed_name_input"
              required
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                color: 'var(--kulv-text, #2A2E24)'
              }}
            />
          </div>

          {/* Composable Bed Type Presets */}
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: 600,
                marginBottom: '6px',
                color: 'var(--kulv-text, #2A2E24)'
              }}
            >
              Peenra tüüp ja konstruktsioon
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' }}>
              {BED_QUICK_PRESETS.map((preset) => {
                const isSelected = preset.id === selectedPresetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`add_bed_preset_${preset.id}`}
                    onClick={() => handleSelectPreset(preset.id)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: isSelected
                        ? '1.5px solid var(--kulv-primary, #4F6B45)'
                        : '1px solid var(--kulv-border, #C9BFA9)',
                      backgroundColor: isSelected
                        ? 'var(--kulv-primary, #4F6B45)'
                        : 'var(--kulv-surface-muted, #EFE6D4)',
                      color: isSelected ? 'var(--kulv-button-text, #FFFFFF)' : 'var(--kulv-text, #2A2E24)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px'
                    }}
                  >
                    <span style={{ fontSize: '12px', fontWeight: 700 }}>{preset.labelEt}</span>
                    <span style={{ fontSize: '10.5px', opacity: isSelected ? 0.9 : 0.72 }}>{preset.subtitleEt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shape Preset Selector */}
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: 600,
                marginBottom: '6px',
                color: 'var(--kulv-text, #2A2E24)'
              }}
            >
              Kuju (hiljem muudetav Peenrakujundajas)
            </label>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {SHAPE_OPTIONS.map((opt) => {
                const active = opt.id === shapePreset;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`add_bed_shape_${opt.id}`}
                    onClick={() => setShapePreset(opt.id)}
                    style={{
                      padding: '6px 10px',
                      minHeight: '34px',
                      borderRadius: '8px',
                      border: active
                        ? '1.5px solid var(--kulv-primary, #4F6B45)'
                        : '1px solid var(--kulv-border, #C9BFA9)',
                      backgroundColor: active
                        ? 'var(--kulv-primary, #4F6B45)'
                        : 'var(--kulv-surface-muted, #EFE6D4)',
                      color: active ? 'var(--kulv-button-text, #FFFFFF)' : 'var(--kulv-text, #2A2E24)',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{ flex: 1 }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  marginBottom: '4px',
                  color: 'var(--kulv-text, #2A2E24)'
                }}
              >
                Laius (m)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.3"
                max="10"
                value={widthStr}
                onChange={(e) => setWidthStr(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                  color: 'var(--kulv-text, #2A2E24)'
                }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  marginBottom: '4px',
                  color: 'var(--kulv-text, #2A2E24)'
                }}
              >
                Pikkus (m)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                max="20"
                value={lengthStr}
                onChange={(e) => setLengthStr(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--kulv-border, #C9BFA9)',
                  backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                  color: 'var(--kulv-text, #2A2E24)'
                }}
              />
            </div>
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: 600,
                marginBottom: '4px',
                color: 'var(--kulv-text, #2A2E24)'
              }}
            >
              Märkmed mullast vms.
            </label>
            <input
              type="text"
              value={notes}
              placeholder="nt. Kompostimuld, orgaaniline väetis"
              onChange={(e) => setNotes(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                color: 'var(--kulv-text, #2A2E24)'
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button
              type="button"
              onClick={onDismiss}
              style={{
                minHeight: '44px',
                padding: '10px 18px',
                borderRadius: '8px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'transparent',
                color: 'var(--kulv-text, #2A2E24)',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '13px'
              }}
            >
              Loobu
            </button>
            <button
              type="submit"
              data-testid="confirm_add_bed_btn"
              style={{
                minHeight: '44px',
                padding: '10px 20px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: 'var(--kulv-primary, #4F6B45)',
                color: 'var(--kulv-button-text, #FFFFFF)',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '13px'
              }}
            >
              Lisa peenar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

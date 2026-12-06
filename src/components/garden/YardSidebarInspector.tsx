import React from 'react';
import {
  RotateCw,
  Trash2,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Layers,
  ExternalLink,
  Info,
  Sparkles,
  Package,
  AlertTriangle
} from 'lucide-react';
import { GardenBed, GardenEntity, Plant, YardLayer } from '../../types';
import { CompanionEngine } from '../../logic/companionEngine';
import type { OverlapWarning } from '../../logic/planner/geometryValidation';
import { YardTrashDrawer } from './YardPlanModals';

export interface YardSidebarInspectorProps {
  showTrashDrawer: boolean;
  deletedEntities: GardenEntity[];
  selectedEntity: GardenEntity | null;
  selectedOverlapWarning: OverlapWarning | null;
  beds: GardenBed[];
  plants: Plant[];
  layers: YardLayer[];
  advancedMode: boolean;
  language: 'et' | 'en';
  onEmptyTrash: () => void;
  onCloseTrash: () => void;
  onRestoreEntity: (id: string) => void;
  onPermanentlyDeleteEntity: (id: string) => void;
  onToggleLayerLock: (layerId: string) => void;
  onToggleLayerVisibility: (layerId: string) => void;
  onRotateSelected: () => void;
  onDeleteSelected: () => void;
  onOpenSoilRecipes: (dims: { widthM: number; lengthM: number; heightM: number; label?: string }) => void;
  onSelectBedDetail?: (bedId: string) => void;
}

export const YardSidebarInspector: React.FC<YardSidebarInspectorProps> = ({
  showTrashDrawer,
  deletedEntities,
  selectedEntity,
  selectedOverlapWarning,
  beds,
  plants,
  layers,
  advancedMode,
  language,
  onEmptyTrash,
  onCloseTrash,
  onRestoreEntity,
  onPermanentlyDeleteEntity,
  onToggleLayerLock,
  onToggleLayerVisibility,
  onRotateSelected,
  onDeleteSelected,
  onOpenSoilRecipes,
  onSelectBedDetail
}) => {
  return (
    <div
      data-testid="yard_entity_inspector"
      className="w-full lg:w-[290px] shrink-0"
      style={{
        backgroundColor: 'var(--kulv-surface, #FFFDF8)',
        border: '1px solid var(--kulv-border, #C9BFA9)',
        borderRadius: '10px',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        overflowY: 'auto',
        maxHeight: '560px'
      }}
    >
      {showTrashDrawer ? (
        <YardTrashDrawer
          deletedEntities={deletedEntities}
          onEmptyTrash={onEmptyTrash}
          onClose={onCloseTrash}
          onRestoreEntity={onRestoreEntity}
          onPermanentlyDeleteEntity={onPermanentlyDeleteEntity}
        />
      ) : selectedEntity ? (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '20px' }} aria-hidden="true">
                {selectedEntity.icon || '🌱'}
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--kulv-text, #2A2E24)' }}>
                  {selectedEntity.name}
                </div>
                <div style={{ fontSize: '10px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                  Tüüp: {selectedEntity.subType}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToggleLayerLock(selectedEntity.layerId || 'structures')}
              title={selectedEntity.locked ? 'Objekt on lukustatud' : 'Lukusta objekt'}
              aria-label={selectedEntity.locked ? 'Ava objekti lukustus' : 'Lukusta objekt'}
              aria-pressed={selectedEntity.locked}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: selectedEntity.locked ? 'var(--kulv-accent-strong, #8F3E14)' : 'var(--kulv-text-muted, #5F675A)'
              }}
            >
              {selectedEntity.locked ? <Lock size={16} aria-hidden="true" /> : <Unlock size={16} aria-hidden="true" />}
            </button>
          </div>

          {/* Non-blocking overlap warning notice for selected entity */}
          {selectedOverlapWarning && selectedOverlapWarning.overlappingNames.length > 0 && (
            <div
              role="status"
              data-testid="inspector_overlap_warning"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '6px',
                backgroundColor: 'rgba(217, 119, 6, 0.12)',
                border: '1px solid #D97706',
                borderRadius: '6px',
                padding: '7px 8px',
                fontSize: '11px',
                color: '#92400E',
                lineHeight: 1.35
              }}
            >
              <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: '1px' }} aria-hidden="true" />
              <span>
                {language === 'en'
                  ? `Overlaps with: ${selectedOverlapWarning.overlappingNames.join(', ')}`
                  : `Kattub objektiga: ${selectedOverlapWarning.overlappingNames.join(', ')}`}
              </span>
            </div>
          )}

          {/* Coordinates & Dimensions */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '6px',
              backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
              padding: '8px',
              borderRadius: '6px',
              fontSize: '11px'
            }}
          >
            <div>
              <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>Asukoht X: </span>
              <span className="tabular-nums" style={{ fontWeight: 700 }}>
                {selectedEntity.x.toFixed(1)} m
              </span>
            </div>
            <div>
              <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>Asukoht Y: </span>
              <span className="tabular-nums" style={{ fontWeight: 700 }}>
                {selectedEntity.y.toFixed(1)} m
              </span>
            </div>
            <div>
              <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>Mõõtmed: </span>
              <span className="tabular-nums" style={{ fontWeight: 700 }}>
                {selectedEntity.width}m × {selectedEntity.length}m
              </span>
            </div>
            <div>
              <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>
                {language === 'en' ? 'Height: ' : 'Kõrgus: '}
              </span>
              <span className="tabular-nums" style={{ fontWeight: 700 }}>
                {selectedEntity.heightM} m
              </span>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              onClick={onRotateSelected}
              data-testid="rotate_selected_entity_btn"
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                padding: '8px 10px',
                borderRadius: '6px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                color: 'var(--kulv-text, #2A2E24)',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: 600
              }}
            >
              <RotateCw size={13} />
              <span>Pööra 45° ({selectedEntity.rotation}°)</span>
            </button>

            <button
              type="button"
              onClick={onDeleteSelected}
              data-testid="delete_selected_entity_btn"
              title="Kustuta objekt (saad hiljem prügikastist taastada)"
              aria-label={`Kustuta ${selectedEntity.name}`}
              style={{
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid var(--kulv-danger, #B85C33)',
                backgroundColor: 'transparent',
                color: 'var(--kulv-danger-text, #8C1D18)',
                cursor: 'pointer'
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          </div>

          {/* Bed agronomy calculations, companion harmony, and drill-down into planting cells */}
          {selectedEntity.category === 'bed' &&
            (() => {
              const matchingBed = beds?.find((b) => b.id === selectedEntity.id);
              const bedVolumeL = Math.round(
                selectedEntity.width * selectedEntity.length * (selectedEntity.heightM || 0.4) * 1000
              );
              const bags50L = Math.ceil(bedVolumeL / 50);
              const activePlantings = matchingBed?.plantings || selectedEntity.bedData?.plantings || [];
              const plantedCount = activePlantings.length;
              const harmony =
                plantedCount > 0 && plants
                  ? CompanionEngine.calculateBedHarmony(activePlantings, plants, language)
                  : null;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                  {/* Soil & Volume Card */}
                  <div
                    style={{
                      backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                      padding: '10px',
                      borderRadius: '8px',
                      border: '1px solid var(--kulv-border, #C9BFA9)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px'
                    }}
                  >
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: 'var(--kulv-text, #2A2E24)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Package size={13} color="var(--kulv-primary, #4F6B45)" />
                        <span>{language === 'en' ? 'Soil Volume & Bags:' : 'Pinnase maht ja kotid:'}</span>
                      </span>
                      <span className="font-mono" style={{ color: 'var(--kulv-primary, #4F6B45)' }}>
                        {bedVolumeL} L
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                      {language === 'en'
                        ? `Requires approx. ~${bags50L} standard 50L soil bags`
                        : `Vajab u ~${bags50L} standardset 50L mullakotti`}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onOpenSoilRecipes({
                          widthM: selectedEntity.width,
                          lengthM: selectedEntity.length,
                          heightM: selectedEntity.heightM || 0.4,
                          label: selectedEntity.name
                        })
                      }
                      data-testid="open_bed_soil_recipes_btn"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: '1px solid var(--kulv-primary, #4F6B45)',
                        backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                        color: 'var(--kulv-primary, #4F6B45)',
                        cursor: 'pointer',
                        fontSize: '11px',
                        fontWeight: 700,
                        marginTop: '2px'
                      }}
                    >
                      <Sparkles size={13} />
                      <span>
                        {language === 'en' ? 'Soil Recipe & Bag Calculator' : 'Mullaretsept ja kihiline ehitus'}
                      </span>
                    </button>
                  </div>

                  {/* Companion Plant Harmony Card */}
                  {harmony ? (
                    <div
                      style={{
                        backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                        padding: '10px',
                        borderRadius: '8px',
                        border: '1px solid var(--kulv-border, #C9BFA9)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: '11px'
                        }}
                      >
                        <span style={{ fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                          🌿 {language === 'en' ? 'Companion Harmony' : 'Naabrustaimede sünergia'}
                        </span>
                        <span
                          style={{
                            fontWeight: 800,
                            fontSize: '12px',
                            color:
                              harmony.harmonyPercentage >= 80
                                ? 'var(--kulv-primary, #4F6B45)'
                                : harmony.harmonyPercentage >= 50
                                  ? 'var(--kulv-warning-text, #7A4B00)'
                                  : 'var(--kulv-danger-text, #8C1D18)'
                          }}
                        >
                          {harmony.harmonyPercentage}%
                        </span>
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                        {plantedCount} {language === 'en' ? 'planted cells' : 'külviruutu'} (
                        <span style={{ color: 'var(--kulv-primary, #4F6B45)', fontWeight: 700 }}>
                          +{harmony.positivePairs} {language === 'en' ? 'synergies' : 'toetavat'}
                        </span>
                        {harmony.negativePairs > 0 && (
                          <span
                            style={{ color: 'var(--kulv-danger-text, #8C1D18)', fontWeight: 700, marginLeft: '4px' }}
                          >
                            -{harmony.negativePairs} {language === 'en' ? 'conflicts' : 'hoiatust'}
                          </span>
                        )}
                        )
                      </div>
                    </div>
                  ) : (
                    matchingBed && (
                      <div
                        style={{
                          fontSize: '10px',
                          color: 'var(--kulv-text-muted, #5F675A)',
                          fontStyle: 'italic',
                          padding: '0 4px'
                        }}
                      >
                        Peenar on tühi. Ava külviplaan taimede paigutamiseks.
                      </div>
                    )
                  )}

                  {onSelectBedDetail && (
                    <button
                      type="button"
                      onClick={() => onSelectBedDetail(selectedEntity.id)}
                      data-testid="open_bed_planting_cells_btn"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: 'var(--kulv-primary, #4F6B45)',
                        color: 'var(--kulv-button-text, #FFFFFF)',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: 700
                      }}
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                      <span>{language === 'en' ? 'Open Bed Planting Grid' : 'Ava peenra külviplaan'}</span>
                    </button>
                  )}
                </div>
              );
            })()}
        </>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            gap: '8px',
            textAlign: 'center',
            color: 'var(--kulv-text-muted, #5F675A)',
            fontSize: '12px'
          }}
        >
          <Info size={28} color="var(--kulv-primary, #4F6B45)" />
          <div style={{ fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>Objekt valimata</div>
          <div>Klõpsa krundiplaanil mõnel ehitisel, puul või peenral selle asukoha ja parameetrite muutmiseks.</div>
        </div>
      )}

      {/* Layers Quick Toggle */}
      <div style={{ marginTop: 'auto', borderTop: '1px solid var(--kulv-border, #C9BFA9)', paddingTop: '10px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '11px',
            fontWeight: 700,
            marginBottom: '6px'
          }}
        >
          <Layers size={13} color="var(--kulv-primary, #4F6B45)" />
          <span>Krundi kihid:</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {layers
            .filter(
              (layer) =>
                advancedMode ||
                (layer.id !== 'structures' && layer.id !== 'infrastructure')
            )
            .map((layer) => (
              <div
                key={layer.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '11px'
                }}
              >
                <span>{layer.name}</span>
                <button
                  type="button"
                  onClick={() => onToggleLayerVisibility(layer.id)}
                  aria-label={`${layer.visible ? 'Peida kiht' : 'Näita kihti'} ${layer.name}`}
                  aria-pressed={layer.visible}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--kulv-text-muted, #5F675A)'
                  }}
                >
                  {layer.visible ? <Eye size={13} aria-hidden="true" /> : <EyeOff size={13} aria-hidden="true" />}
                </button>
              </div>
            ))}
        </div>
        {!advancedMode && (
          <p
            data-testid="inspector_simple_mode_hint"
            style={{
              margin: '8px 0 0 0',
              fontSize: '10.5px',
              lineHeight: 1.4,
              color: 'var(--kulv-text-muted, #5F675A)'
            }}
          >
            {language === 'en'
              ? 'Simple mode active. Enable Advanced mode in Settings for building layers, polygon drawing, and cadastral tools.'
              : 'Lihtne režiim on sees. Hoonete kihid, polügooni joonistamine ja katastriotsing avanevad Seadetes Täiustatud režiimiga.'}
          </p>
        )}
      </div>
    </div>
  );
};

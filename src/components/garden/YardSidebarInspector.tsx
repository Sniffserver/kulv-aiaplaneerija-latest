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
  FlaskConical,
  Package,
  AlertTriangle,
  Leaf,
  PanelRightClose,
  PanelRightOpen
} from 'lucide-react';
import { GardenBed, GardenEntity, Plant, YardLayer } from '../../types';
import { CompanionEngine } from '../../logic/companionEngine';
import type { OverlapWarning } from '../../logic/planner/geometryValidation';
import { YardTrashDrawer } from './YardPlanModals';
import { YardPresetArtwork } from './YardPresetArtwork';
import {
  formatDimensionsM,
  formatLocaleNumber,
  formatLocalizedCount,
  getYardEntitySubTypeLabel,
  getYardLayerLabel
} from '../../i18n/localeFormat';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] focus-visible:ring-offset-1';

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
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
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
  onSelectBedDetail,
  isCollapsed = false,
  onToggleCollapse
}) => {
  const isEn = language === 'en';

  if (isCollapsed && !showTrashDrawer) {
    return (
      <aside
        data-testid="yard_entity_inspector"
        data-collapsed="true"
        aria-label={isEn ? 'Yard entity inspector (collapsed)' : 'Aiaobjekti inspektor (ahendatud)'}
        className="w-full lg:w-[56px] shrink-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-1.5 flex lg:flex-col items-center justify-between lg:justify-start gap-2"
      >
        <button
          type="button"
          data-testid="yard_inspector_expand_btn"
          onClick={onToggleCollapse}
          aria-expanded={false}
          title={isEn ? 'Show details & layers panel' : 'Näita detailide ja kihtide paneeli'}
          aria-label={isEn ? 'Expand inspector panel' : 'Ava detailide ja kihtide paneel'}
          className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
        >
          <PanelRightOpen size={18} aria-hidden="true" />
        </button>
        <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)] lg:hidden">
          {isEn ? 'Details & layers' : 'Detailid ja kihid'}
        </span>
      </aside>
    );
  }

  return (
    <aside
      data-testid="yard_entity_inspector"
      data-collapsed="false"
      aria-label={isEn ? 'Yard entity inspector' : 'Aiaobjekti inspektor'}
      className="w-full lg:w-[292px] shrink-0 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-3 overflow-y-auto max-h-[580px]"
    >
      {onToggleCollapse && !showTrashDrawer && (
        <div className="flex items-center justify-between gap-2 pb-1.5 -mt-1 border-b border-[var(--kulv-border,#C9BFA9)]/65">
          <span className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] truncate">
            {selectedEntity
              ? isEn
                ? 'Selection details'
                : 'Valitud objekt'
              : isEn
                ? 'Details & layers'
                : 'Detailid ja kihid'}
          </span>
          <button
            type="button"
            data-testid="yard_inspector_collapse_btn"
            onClick={onToggleCollapse}
            aria-expanded={true}
            title={isEn ? 'Hide panel to widen map' : 'Peida paneel, et kaardile rohkem ruumi anda'}
            aria-label={isEn ? 'Collapse inspector panel' : 'Peida detailide ja kihtide paneel'}
            className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg bg-transparent border border-transparent hover:border-[var(--kulv-border,#C9BFA9)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
          >
            <PanelRightClose size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      {showTrashDrawer ? (
        <YardTrashDrawer
          deletedEntities={deletedEntities}
          language={language}
          onEmptyTrash={onEmptyTrash}
          onClose={onCloseTrash}
          onRestoreEntity={onRestoreEntity}
          onPermanentlyDeleteEntity={onPermanentlyDeleteEntity}
        />
      ) : selectedEntity ? (
        <div className="kulv-organic-enter flex flex-col gap-3">
          {/* Herbarium Specimen Header */}
          <div className="kulv-herbarium-surface rounded-xl border border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <YardPresetArtwork
                presetId={selectedEntity.id}
                category={selectedEntity.category}
                subType={selectedEntity.subType}
                bedType={selectedEntity.bedData?.type}
                structure={selectedEntity.bedData?.structure}
                growingMethod={selectedEntity.bedData?.growingMethod}
                coverType={selectedEntity.bedData?.coverType}
                enclosureType={selectedEntity.bedData?.features?.greenhouseTunnel?.enclosureType}
                shapePreset={
                  selectedEntity.bedData?.geometry?.type === 'polygon' &&
                  (selectedEntity.bedData.geometry.holes?.length || 0) > 0
                    ? 'keyhole'
                    : undefined
                }
                fallbackEmoji={selectedEntity.icon || '🌱'}
                size="md"
                data-testid="inspector_selected_artwork"
              />
              <div className="min-w-0">
                <div className="font-serif-display font-bold text-sm text-[var(--kulv-text,#2A2E24)] truncate">
                  {selectedEntity.name}
                </div>
                <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                  {isEn ? 'Type:' : 'Tüüp:'} {getYardEntitySubTypeLabel(selectedEntity.subType, language)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToggleLayerLock(selectedEntity.layerId || 'structures')}
              title={
                selectedEntity.locked
                  ? isEn
                    ? 'Object is locked'
                    : 'Objekt on lukustatud'
                  : isEn
                    ? 'Lock object'
                    : 'Lukusta objekt'
              }
              aria-label={
                selectedEntity.locked
                  ? isEn
                    ? 'Unlock object'
                    : 'Ava objekti lukustus'
                  : isEn
                    ? 'Lock object'
                    : 'Lukusta objekt'
              }
              aria-pressed={selectedEntity.locked}
              className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg border border-transparent hover:border-[var(--kulv-border,#C9BFA9)] hover:bg-[var(--kulv-surface,#FFFDF8)] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING} ${
                selectedEntity.locked
                  ? 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)]'
                  : 'text-[var(--kulv-text-muted,#5F675A)]'
              }`}
            >
              {selectedEntity.locked ? <Lock size={16} aria-hidden="true" /> : <Unlock size={16} aria-hidden="true" />}
            </button>
          </div>

          {/* Non-blocking overlap warning notice for selected entity */}
          {selectedOverlapWarning && selectedOverlapWarning.overlappingNames.length > 0 && (
            <div
              role="status"
              data-testid="inspector_overlap_warning"
              className="kulv-organic-enter flex items-start gap-2 rounded-lg border border-[var(--kulv-warning,#B8761B)] bg-[var(--kulv-accent-soft,#F3D8C2)]/65 px-2.5 py-2 text-[11px] leading-snug text-[var(--kulv-warning-text,#7A4B00)]"
            >
              <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {isEn
                  ? `Overlaps with: ${selectedOverlapWarning.overlappingNames.join(', ')}`
                  : `Kattub objektiga: ${selectedOverlapWarning.overlappingNames.join(', ')}`}
              </span>
            </div>
          )}

          {/* Coordinates & Dimensions */}
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface-muted,#EFE6D4)]/65 p-2.5 text-[11px]">
            <div>
              <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Position X: ' : 'Asukoht X: '}</span>
              <span className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                {formatLocaleNumber(selectedEntity.x, language, 1)} m
              </span>
            </div>
            <div>
              <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Position Y: ' : 'Asukoht Y: '}</span>
              <span className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                {formatLocaleNumber(selectedEntity.y, language, 1)} m
              </span>
            </div>
            <div>
              <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Size: ' : 'Mõõtmed: '}</span>
              <span className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                {formatDimensionsM(selectedEntity.width, selectedEntity.length, language)}
              </span>
            </div>
            <div>
              <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Height: ' : 'Kõrgus: '}</span>
              <span className="font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]">
                {formatLocaleNumber(selectedEntity.heightM, language)} m
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRotateSelected}
              data-testid="rotate_selected_entity_btn"
              className={`flex-1 min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              <RotateCw size={14} aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {isEn ? `Rotate 45° (${selectedEntity.rotation}°)` : `Pööra 45° (${selectedEntity.rotation}°)`}
              </span>
            </button>

            <button
              type="button"
              onClick={onDeleteSelected}
              data-testid="delete_selected_entity_btn"
              title={
                isEn
                  ? 'Delete object (can be restored from Trash later)'
                  : 'Kustuta objekt (saad hiljem prügikastist taastada)'
              }
              aria-label={isEn ? `Delete ${selectedEntity.name}` : `Kustuta ${selectedEntity.name}`}
              className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg border border-[var(--kulv-danger,#B85C33)] bg-transparent text-[var(--kulv-danger-text,#8C1D18)] hover:bg-[var(--kulv-accent-soft,#F3D8C2)]/60 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
            >
              <Trash2 size={15} aria-hidden="true" />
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
                <div className="flex flex-col gap-2.5 mt-1">
                  {/* Soil & Volume Card */}
                  <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Package size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                        <span>{isEn ? 'Soil Volume & Bags:' : 'Pinnase maht ja kotid:'}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                        {bedVolumeL} {isEn ? 'L' : 'l'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      {isEn
                        ? `Needs about ${formatLocalizedCount(bags50L, language, { etSingular: '50 l mullakott', etPartitive: '50 l mullakotti', enSingular: '50 L soil bag', enPlural: '50 L soil bags' })}`
                        : `Vajab umbes ${formatLocalizedCount(bags50L, language, { etSingular: '50 l mullakoti', etPartitive: '50 l mullakotti', enSingular: '50 L soil bag', enPlural: '50 L soil bags' })}`}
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
                      className={`min-h-[44px] w-full px-3 py-2 rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)] inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
                    >
                      <FlaskConical size={14} aria-hidden="true" />
                      <span>
                        {isEn ? 'Soil Recipe & Bag Calculator' : 'Mullaretsept ja kihiline ehitus'}
                      </span>
                    </button>
                  </div>

                  {/* Companion Plant Harmony Card */}
                  {harmony ? (
                    <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3 flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[var(--kulv-text,#2A2E24)]">
                          <Leaf size={13} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                          <span>{isEn ? 'Companion Harmony' : 'Naabrustaimede sünergia'}</span>
                        </span>
                        <span
                          className={`font-mono tabular-nums font-bold text-xs ${
                            harmony.harmonyPercentage >= 80
                              ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                              : harmony.harmonyPercentage >= 50
                                ? 'text-[var(--kulv-warning-text,#7A4B00)]'
                                : 'text-[var(--kulv-danger-text,#8C1D18)]'
                          }`}
                        >
                          {harmony.harmonyPercentage}%
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        <span className="font-mono tabular-nums">
                          {formatLocalizedCount(plantedCount, language, {
                            etSingular: 'külviruut',
                            etPartitive: 'külviruutu',
                            enSingular: 'planted cell',
                            enPlural: 'planted cells'
                          })}
                        </span>{' '}
                        (
                        <span className="font-mono tabular-nums font-bold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                          +{formatLocalizedCount(harmony.positivePairs, language, {
                            etSingular: 'toetav',
                            etPartitive: 'toetavat',
                            enSingular: 'synergy',
                            enPlural: 'synergies'
                          })}
                        </span>
                        {harmony.negativePairs > 0 && (
                          <span className="font-mono tabular-nums font-bold text-[var(--kulv-danger-text,#8C1D18)] ml-1">
                            -{formatLocalizedCount(harmony.negativePairs, language, {
                              etSingular: 'hoiatus',
                              etPartitive: 'hoiatust',
                              enSingular: 'conflict',
                              enPlural: 'conflicts'
                            })}
                          </span>
                        )}
                        )
                      </div>
                    </div>
                  ) : (
                    matchingBed && (
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] italic px-1">
                        {isEn
                          ? 'This bed is empty. Open the planting grid to place crops.'
                          : 'Peenar on tühi. Ava külviplaan taimede paigutamiseks.'}
                      </div>
                    )
                  )}

                  {onSelectBedDetail && (
                    <button
                      type="button"
                      onClick={() => onSelectBedDetail(selectedEntity.id)}
                      data-testid="open_bed_planting_cells_btn"
                      className={`min-h-[44px] w-full px-3.5 py-2.5 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] inline-flex items-center justify-center gap-2 text-xs font-bold cursor-pointer transition-colors kulv-spring-press ${FOCUS_RING}`}
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                      <span>{isEn ? 'Open Bed Planting Grid' : 'Ava peenra külviplaan'}</span>
                    </button>
                  )}
                </div>
              );
            })()}
        </div>
      ) : (
        <div className="kulv-organic-enter flex flex-col items-center justify-center flex-1 py-4 px-2 gap-2.5 text-center">
          <YardPresetArtwork
            variant="garden-plot"
            size="lg"
            data-testid="inspector_empty_artwork"
            fallbackEmoji="🌱"
          />
          <div className="font-serif-display font-bold text-sm text-[var(--kulv-text,#2A2E24)]">
            {isEn ? 'No object selected' : 'Objekt valimata'}
          </div>
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {isEn
              ? 'Click any bed, tree, or structure on the yard plan to inspect its position and dimensions.'
              : 'Klõpsa krundiplaanil mõnel ehitisel, puul või peenral selle asukoha ja parameetrite muutmiseks.'}
          </p>
        </div>
      )}

      {/* Layers Quick Toggle */}
      <div className="mt-auto border-t border-[var(--kulv-border,#C9BFA9)] pt-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] mb-1.5">
          <Layers size={13} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
          <span>{isEn ? 'Yard layers' : 'Krundi kihid'}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          {layers
            .filter(
              (layer) =>
                advancedMode ||
                (layer.id !== 'structures' && layer.id !== 'infrastructure')
            )
            .map((layer) => {
              const displayLayerName = getYardLayerLabel(layer, language);
              return (
                <div
                  key={layer.id}
                  className="flex items-center justify-between gap-2 text-xs text-[var(--kulv-text,#2A2E24)] pl-1"
                >
                  <span className="truncate">{displayLayerName}</span>
                  <button
                    type="button"
                    onClick={() => onToggleLayerVisibility(layer.id)}
                    aria-label={
                      isEn
                        ? `${layer.visible ? 'Hide layer' : 'Show layer'} ${displayLayerName}`
                        : `${layer.visible ? 'Peida kiht' : 'Näita kihti'} ${displayLayerName}`
                    }
                    aria-pressed={layer.visible}
                    className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg bg-transparent border-none cursor-pointer text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center justify-center shrink-0 transition-colors kulv-spring-press ${FOCUS_RING}`}
                  >
                    {layer.visible ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
                  </button>
                </div>
              );
            })}
        </div>
        {!advancedMode && (
          <p
            data-testid="inspector_simple_mode_hint"
            className="mt-2 mb-0 text-[11px] leading-relaxed text-[var(--kulv-text-muted,#5F675A)]"
          >
            {isEn
              ? 'Simple mode active. Enable Advanced mode in Settings for building layers, polygon drawing, and cadastral tools.'
              : 'Lihtne režiim on sees. Hoonete kihid, vabakujulised peenrad ja krundiotsing avanevad Seadetes Täiustatud režiimiga.'}
          </p>
        )}
      </div>
    </aside>
  );
};

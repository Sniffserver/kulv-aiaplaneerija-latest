import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar as CalendarIcon,
  Camera,
  Droplets,
  Map,
  Scale,
  Snowflake,
  Wrench
} from 'lucide-react';
import { GardenBed } from '../../types';
import {
  buildBedGeometrySvgPath,
  computeGeometryMetrics,
  resolveBedGeometry
} from '../../logic/bedGeometryEngine';

export interface GardenGlanceRailProps {
  beds: GardenBed[];
  plantCount: number;
  temperature?: number;
  weatherSummary?: string;
  rainRiskPct: number;
  frostRiskDays: number | null;
  language: 'et' | 'en';
  onOpenGarden: () => void;
  onQuickWater: () => void;
  onNavigateToCalendar: () => void;
  onOpenFrostDrawer: () => void;
  onOpenAddJournal: () => void;
  onOpenToolsDrawer: () => void;
  onOpenQuickHarvest?: () => void;
  onOpenFieldMode?: () => void;
  horizontalLayout?: boolean;
}

export const GardenGlanceRail: React.FC<GardenGlanceRailProps> = ({
  beds,
  plantCount,
  temperature,
  weatherSummary,
  rainRiskPct,
  frostRiskDays,
  language,
  onOpenGarden,
  onQuickWater,
  onNavigateToCalendar,
  onOpenFrostDrawer,
  onOpenAddJournal,
  onOpenToolsDrawer,
  onOpenQuickHarvest,
  onOpenFieldMode,
  horizontalLayout = false
}) => {
  const isEn = language === 'en';

  const liveMiniMapBeds = useMemo(() => {
    if (!beds || beds.length === 0) return null;

    const prepared = beds.map((bed) => {
      const geometry = resolveBedGeometry(bed);
      const metrics = computeGeometryMetrics(geometry);
      const widthM = Math.max(0.3, metrics.boundingWidthM || bed.width || 1);
      const lengthM = Math.max(0.3, metrics.boundingLengthM || bed.length || 1);
      const x = Number.isFinite(bed.x) ? bed.x : 0;
      const y = Number.isFinite(bed.y) ? bed.y : 0;
      return { bed, geometry, widthM, lengthM, x, y };
    });

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const item of prepared) {
      if (item.x < minX) minX = item.x;
      if (item.y < minY) minY = item.y;
      if (item.x + item.widthM > maxX) maxX = item.x + item.widthM;
      if (item.y + item.lengthM > maxY) maxY = item.y + item.lengthM;
    }

    const spanX = Math.max(2, maxX - minX);
    const spanY = Math.max(2, maxY - minY);
    const padX = 10;
    const padY = 6;
    const scale = Math.min((200 - padX * 2) / spanX, (68 - padY * 2) / spanY);
    const contentW = spanX * scale;
    const contentH = spanY * scale;
    const offsetX = (200 - contentW) / 2 - minX * scale;
    const offsetY = (68 - contentH) / 2 - minY * scale;

    return prepared.map((item) => {
      const tx = offsetX + item.x * scale;
      const ty = offsetY + item.y * scale;
      const cx = (item.widthM * scale) / 2;
      const cy = (item.lengthM * scale) / 2;
      const pathD = buildBedGeometrySvgPath(item.geometry, scale);
      const isGreenhouse = item.bed.type === 'greenhouse' || item.bed.coverType === 'greenhouse';
      const hasPlantings = (item.bed.plantings?.length || 0) > 0;
      return {
        id: item.bed.id,
        tx,
        ty,
        cx,
        cy,
        rotation: item.bed.rotation || 0,
        pathD,
        isGreenhouse,
        hasPlantings
      };
    });
  }, [beds]);

  const shortcutCount = 4 + (onOpenQuickHarvest ? 1 : 0) + (onOpenFieldMode ? 1 : 0);

  return (
    <div
      className={
        horizontalLayout
          ? 'grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 items-start'
          : 'flex flex-col gap-3.5 sm:gap-5'
      }
    >
      {/* Unified Garden & Climate Glance Card */}
      <section
        data-testid="home_garden_glance_card"
        aria-labelledby="home-garden-glance-title"
        className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] shadow-xs overflow-hidden flex flex-col"
      >
        <div className="kulv-herbarium-surface px-3.5 py-2.5 sm:px-5 sm:py-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="home-garden-glance-title"
              className="font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0"
            >
              {isEn ? 'Garden at a Glance' : 'Aed ühe pilguga'}
            </h2>
            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5">
              {isEn ? '2D layout & outdoor conditions' : '2D peenraplaan ja välitingimused'}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenGarden}
            className="kulv-spring-press min-h-[44px] px-2.5 sm:px-3 rounded-xl text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border-0 bg-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <span>{isEn ? 'Yard Plan' : 'Aiaplaan'}</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>

        <div className="p-3.5 sm:p-5 flex flex-col gap-3 sm:gap-4">
          {/* Clean Unboxed Stat Trio */}
          <dl className="grid grid-cols-3 gap-2 sm:gap-3 m-0 pb-2.5 sm:pb-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/65">
            <div>
              <dt className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Beds' : 'Peenrad'}
              </dt>
              <dd className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] m-0 mt-0.5">
                {beds.length}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Plants' : 'Taimed'}
              </dt>
              <dd className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] m-0 mt-0.5">
                {plantCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn ? 'Outside' : 'Õues'}
              </dt>
              <dd className="text-lg font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] m-0 mt-0.5">
                {temperature !== undefined ? `${temperature}°C` : '—'}
              </dd>
            </div>
          </dl>

          {/* Live 2D SVG Yard Minimap */}
          <button
            type="button"
            onClick={onOpenGarden}
            title={isEn ? 'Open 2D yard plan' : 'Ava 2D krundiplaan'}
            aria-label={
              isEn ? 'Open miniature 2D yard overview map' : 'Ava miniatuurne 2D aia ülevaatekaart'
            }
            className="kulv-spring-press w-full h-20 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/65 border border-dashed border-[var(--kulv-border,#C9BFA9)] hover:border-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] flex items-center justify-center overflow-hidden cursor-pointer transition-colors duration-150 p-1"
          >
            {liveMiniMapBeds ? (
              <svg
                viewBox="0 0 200 68"
                className="w-full h-full"
                aria-hidden="true"
                data-testid="home_live_yard_minimap"
              >
                {liveMiniMapBeds.map((item) => (
                  <g
                    key={item.id}
                    transform={`translate(${item.tx.toFixed(1)}, ${item.ty.toFixed(1)}) rotate(${item.rotation}, ${item.cx.toFixed(1)}, ${item.cy.toFixed(1)})`}
                  >
                    <path
                      d={item.pathD}
                      fillRule="evenodd"
                      fill={
                        item.isGreenhouse
                          ? 'var(--kulv-primary,#4F6B45)'
                          : item.hasPlantings
                            ? 'var(--kulv-primary,#4F6B45)'
                            : 'var(--kulv-accent-strong,#8F3E14)'
                      }
                      fillOpacity={item.isGreenhouse ? 0.2 : item.hasPlantings ? 0.72 : 0.45}
                      stroke={
                        item.isGreenhouse || item.hasPlantings
                          ? 'var(--kulv-primary,#4F6B45)'
                          : 'var(--kulv-accent-strong,#8F3E14)'
                      }
                      strokeWidth={item.isGreenhouse ? 1 : 0.9}
                      strokeDasharray={item.isGreenhouse ? '2 1.5' : undefined}
                    />
                  </g>
                ))}
              </svg>
            ) : (
              <div className="flex items-center gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                <Map size={15} aria-hidden="true" />
                <span>{isEn ? 'Design your first garden bed' : 'Kujunda oma esimene peenar'}</span>
              </div>
            )}
          </button>

          {/* Quiet 1-line Weather & Frost Detail */}
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            <div className="min-w-0 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              {weatherSummary && (
                <>
                  <span className="text-[var(--kulv-text,#2A2E24)] font-medium">
                    {weatherSummary}
                  </span>
                  <span aria-hidden="true"> · </span>
                </>
              )}
              <span className="font-mono tabular-nums">
                {isEn ? `Rain ${rainRiskPct}%` : `Sajuoht ${rainRiskPct}%`}
              </span>
              {frostRiskDays !== null && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] font-semibold">
                    {isEn ? `Frost ${frostRiskDays}d` : `Öökülm ${frostRiskDays}p`}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenFrostDrawer}
              className="kulv-spring-press min-h-[44px] px-2 -my-2 -mr-2 rounded-lg text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline whitespace-nowrap shrink-0 cursor-pointer bg-transparent border-0 inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              {isEn ? 'Climate' : 'Kliima'}
            </button>
          </div>
        </div>
      </section>

      {/* Calm Field Care Shortcuts Card */}
      <section
        data-testid="home_quick_care_card"
        aria-labelledby="quick-actions-title"
        className="rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] shadow-xs overflow-hidden flex flex-col"
      >
        <div className="kulv-herbarium-surface px-3.5 py-2.5 sm:px-5 sm:py-3.5 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex items-baseline justify-between gap-2">
          <h2
            id="quick-actions-title"
            className="font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)] m-0"
          >
            {isEn ? 'Quick Field Care' : 'Kiirtegevused'}
          </h2>
          <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? `${shortcutCount} shortcuts` : `${shortcutCount} otseteed`}
          </span>
        </div>

        <div className="p-3.5 sm:p-5 flex flex-col gap-2.5 sm:gap-3.5">
          <div
            data-testid="quick_actions_section"
            className="grid grid-cols-2 gap-2 sm:gap-2.5"
          >
            <button
              type="button"
              onClick={onQuickWater}
              data-testid="quick_action_water_plants"
              aria-label={isEn ? 'Water plants' : 'Kasta taimi'}
              className="kulv-spring-press min-h-[44px] px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/80 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center gap-1.5 sm:gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Droplets
                size={15}
                className="text-[var(--kulv-info-text,#0F556D)] dark:text-[#7DD3FC] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{isEn ? 'Water Plants' : 'Kasta taimi'}</span>
            </button>

            <button
              type="button"
              onClick={onNavigateToCalendar}
              data-testid="quick_action_check_calendar"
              aria-label={isEn ? 'View sowing calendar' : 'Vaata külvikalendrit'}
              className="kulv-spring-press min-h-[44px] px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/80 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center gap-1.5 sm:gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <CalendarIcon
                size={15}
                className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{isEn ? 'Calendar' : 'Külvikalender'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenFrostDrawer}
              data-testid="quick_action_frost_alerts"
              aria-label={isEn ? 'Frost alerts and microclimate' : 'Öökülma hoiatused ja mikrokliima'}
              className="kulv-spring-press min-h-[44px] px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/80 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center gap-1.5 sm:gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Snowflake
                size={15}
                className="text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{isEn ? 'Frost & Climate' : 'Öökülm ja kliima'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenAddJournal}
              data-testid="quick_action_add_journal"
              aria-label={isEn ? 'Add journal entry' : 'Lisa päeviku märge'}
              className="kulv-spring-press min-h-[44px] px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/80 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center gap-1.5 sm:gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <BookOpen
                size={15}
                className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{isEn ? 'Field Note' : 'Lisa märge'}</span>
            </button>

            {onOpenQuickHarvest && (
              <button
                type="button"
                onClick={onOpenQuickHarvest}
                data-testid="home_quick_harvest_btn"
                aria-label={isEn ? 'Log harvest' : 'Lisa saak'}
                className="kulv-spring-press min-h-[44px] px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/80 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center gap-1.5 sm:gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Scale
                  size={15}
                  className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{isEn ? 'Log Harvest' : 'Lisa saak'}</span>
              </button>
            )}

            {onOpenFieldMode && (
              <button
                type="button"
                onClick={onOpenFieldMode}
                data-testid="home_field_mode_btn"
                aria-label={isEn ? 'Open field mode' : 'Ava põllurežiim'}
                className="kulv-spring-press min-h-[44px] px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/80 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] flex items-center gap-1.5 sm:gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Camera
                  size={15}
                  className="text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{isEn ? 'Field Mode' : 'Põllurežiim'}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenToolsDrawer}
            data-testid="home_more_tools_shortcut_btn"
            className="kulv-spring-press min-h-[44px] px-2 pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex items-center justify-between gap-2 text-xs font-medium text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-primary-strong,#243D2B)] dark:hover:text-[var(--kulv-primary,#A7C080)] bg-transparent border-x-0 border-b-0 rounded-b-lg cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Wrench size={13} aria-hidden="true" />
              <span>
                {isEn
                  ? 'Soil recipes, print sheets & rotation'
                  : 'Mullaretseptid, trükilehed ja külvikord'}
              </span>
            </span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
};

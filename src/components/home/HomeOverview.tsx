import React, { useMemo } from 'react';
import { WateringIcon } from '../icons/GardenIcons';
import { CloudSun, Map } from 'lucide-react';
import { BotanicalImage } from '../common/BotanicalImage';
import { KULV_ILLUSTRATIONS } from '../../data/kulvIllustrations';
import { GardenBed } from '../../types';
import {
  buildBedGeometrySvgPath,
  computeGeometryMetrics,
  resolveBedGeometry
} from '../../logic/bedGeometryEngine';

export type HomeOverviewProps = {
  bedCount: number;
  plantCount: number;
  taskCount: number;
  beds?: GardenBed[];
  temperature?: number;
  weatherSummary?: string;
  rainRiskPct?: number;
  frostRiskDays?: number | null;
  onOpenGarden: () => void;
  onOpenTasks: () => void;
  onOpenForecast?: () => void;
  language?: 'et' | 'en';
};

export function HomeOverview({
  bedCount,
  plantCount,
  taskCount,
  beds,
  temperature,
  weatherSummary,
  rainRiskPct = 0,
  frostRiskDays = null,
  onOpenGarden,
  onOpenTasks,
  onOpenForecast,
  language = 'et'
}: HomeOverviewProps) {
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
    const scale = Math.min((200 - padX * 2) / spanX, (60 - padY * 2) / spanY);
    const contentW = spanX * scale;
    const contentH = spanY * scale;
    const offsetX = (200 - contentW) / 2 - minX * scale;
    const offsetY = (60 - contentH) / 2 - minY * scale;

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

  return (
    <div className="kulv-home-overview grid grid-cols-1 md:grid-cols-3 gap-5">
      {/* 1. Tänane fookus / Today's Focus */}
      <section
        className="kulv-card kulv-card--focus rounded-2xl p-0 gap-0 flex flex-col justify-between border-2 border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] shadow-sm overflow-hidden group hover:shadow-md transition-shadow duration-200"
        aria-labelledby="home-focus-title"
      >
        <div>
          {/* Airy 4:3 Transparent Nordic Field-Notebook Artwork Header */}
          <div className="relative w-full h-28 sm:h-32 bg-gradient-to-b from-[var(--kulv-surface-muted,#EFE6D4)]/65 to-transparent border-b border-[var(--kulv-border,#C9BFA9)]/45 overflow-hidden flex items-center justify-center px-4 py-2.5">
            <BotanicalImage
              src={KULV_ILLUSTRATIONS.homeWatering.src}
              alt={isEn ? KULV_ILLUSTRATIONS.homeWatering.altEn : KULV_ILLUSTRATIONS.homeWatering.altEt}
              aspectRatio="4/3"
              width={640}
              height={480}
              objectFit="contain"
              loading="lazy"
              decoding="async"
              testId="home_overview_art_watering"
              illustrationKey="homeWatering"
              className="h-full w-auto aspect-[4/3] flex items-center justify-center"
              imageClassName="object-contain aspect-[4/3] group-hover:scale-[1.03] transition-transform duration-200 motion-reduce:transition-none"
            />
          </div>

          <div className="p-4 sm:p-5 pb-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="home-focus-title"
                className="text-lg font-bold text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display leading-tight"
              >
                {isEn ? "Today's Focus" : 'Tänane fookus'}
              </h2>
              <span className="text-xs font-semibold tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0">
                {taskCount > 0
                  ? isEn
                    ? `${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}`
                    : `${taskCount} ${taskCount === 1 ? 'ülesanne' : 'ülesannet'}`
                  : isEn
                  ? 'All done'
                  : 'Tehtud'}
              </span>
            </div>
            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-1">
              {isEn ? 'Daily care & watering priority' : 'Igapäevane hooldus ja kastmine'}
            </p>

            <p className="kulv-card__description mt-3 pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/55 text-sm text-[var(--kulv-text,#2A2E24)] leading-relaxed m-0">
              {taskCount > 0
                ? isEn
                  ? 'Start with your highest-priority garden work and watering check.'
                  : 'Alusta tähtsaimast aiatoimest ja peenarde kastmisest.'
                : isEn
                ? 'All daily garden tasks are done. Plan your next sowing window.'
                : 'Täna pole ühtegi ülesannet. Planeeri järgmist külvi.'}
            </p>
          </div>
        </div>

        <div className="p-4 sm:p-5 pt-3">
          <button
            type="button"
            className="kulv-button kulv-button--primary min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold hover:bg-[var(--kulv-primary-hover,#3D5636)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] cursor-pointer transition-all duration-150 shadow-xs"
            onClick={onOpenTasks}
          >
            <WateringIcon size={18} />
            <span>{isEn ? 'Open Tasks' : 'Ava ülesanded'}</span>
          </button>
        </div>
      </section>

      {/* 2. Aed / Garden Overview */}
      <section
        className="kulv-card rounded-2xl p-0 gap-0 flex flex-col justify-between border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-sm overflow-hidden group hover:shadow-md transition-shadow duration-200"
        aria-labelledby="home-garden-title"
      >
        <div>
          {/* Airy 4:3 Transparent Nordic Field-Notebook Artwork Header */}
          <div className="relative w-full h-28 sm:h-32 bg-gradient-to-b from-[var(--kulv-surface-muted,#EFE6D4)]/65 to-transparent border-b border-[var(--kulv-border,#C9BFA9)]/45 overflow-hidden flex items-center justify-center px-4 py-2.5">
            <BotanicalImage
              src={KULV_ILLUSTRATIONS.homeGarden.src}
              alt={isEn ? KULV_ILLUSTRATIONS.homeGarden.altEn : KULV_ILLUSTRATIONS.homeGarden.altEt}
              aspectRatio="4/3"
              width={640}
              height={480}
              objectFit="contain"
              loading="lazy"
              decoding="async"
              testId="home_overview_art_garden"
              illustrationKey="homeGarden"
              className="h-full w-auto aspect-[4/3] flex items-center justify-center"
              imageClassName="object-contain aspect-[4/3] group-hover:scale-[1.03] transition-transform duration-200 motion-reduce:transition-none"
            />
          </div>

          <div className="p-4 sm:p-5 pb-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="home-garden-title"
                className="text-lg font-bold text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display leading-tight"
              >
                {isEn ? 'Garden Plan' : 'Aed'}
              </h2>
              <span className="text-xs font-medium tabular-nums text-[var(--kulv-text-muted,#5F675A)] shrink-0">
                {bedCount} {isEn ? 'beds' : 'peenart'}
              </span>
            </div>
            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-1">
              {isEn ? '2D yard layout & succession' : '2D krundiplaan ja peenrad'}
            </p>

            <dl className="kulv-stat-grid grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/55 mb-3">
              <div>
                <dt className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Beds' : 'Peenrad'}
                </dt>
                <dd className="text-xl font-bold tabular-nums text-[var(--kulv-text,#2A2E24)] m-0 mt-0.5">
                  {bedCount}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Plants' : 'Taimed'}
                </dt>
                <dd className="text-xl font-bold tabular-nums text-[var(--kulv-primary,#4F6B45)] m-0 mt-0.5">
                  {plantCount}
                </dd>
              </div>
            </dl>

            {/* Theme-aware Live Mini 2D SVG preview */}
            <button
              type="button"
              className="w-full h-14 rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/65 border border-dashed border-[var(--kulv-border,#C9BFA9)] flex items-center justify-center overflow-hidden cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] transition-colors duration-150 p-0"
              onClick={onOpenGarden}
              title={isEn ? 'Click to open 2D yard canvas' : 'Klõpsa krundiplaanile suumimiseks'}
              aria-label={isEn ? 'Open miniature 2D yard overview map' : 'Ava miniatuurne 2D aia ülevaatekaart'}
            >
              {liveMiniMapBeds ? (
                <svg
                  viewBox="0 0 200 60"
                  className="w-full h-full px-1"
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
                <svg viewBox="0 0 200 60" className="w-full h-full px-2" aria-hidden="true">
                  <rect x="10" y="8" width="50" height="20" rx="3" fill="var(--kulv-accent-strong,#8F3E14)" opacity="0.55" />
                  <rect x="70" y="8" width="50" height="20" rx="3" fill="var(--kulv-accent-strong,#8F3E14)" opacity="0.55" />
                  <rect
                    x="130"
                    y="8"
                    width="60"
                    height="42"
                    rx="4"
                    fill="var(--kulv-primary,#4F6B45)"
                    fillOpacity="0.18"
                    stroke="var(--kulv-primary,#4F6B45)"
                    strokeDasharray="2 2"
                  />
                  <rect x="10" y="34" width="50" height="18" rx="3" fill="var(--kulv-accent-strong,#8F3E14)" opacity="0.55" />
                  <rect x="70" y="34" width="50" height="18" rx="3" fill="var(--kulv-accent-strong,#8F3E14)" opacity="0.55" />
                  <circle cx="160" cy="29" r="8" fill="var(--kulv-primary,#4F6B45)" opacity="0.65" />
                </svg>
              )}
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 pt-3">
          <button
            type="button"
            className="kulv-button kulv-button--secondary min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text,#2A2E24)] text-sm font-semibold hover:bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-border-hover,#8FA47E)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] cursor-pointer transition-all duration-150"
            onClick={onOpenGarden}
          >
            <Map size={16} aria-hidden="true" />
            <span>{isEn ? 'Open Yard Plan' : 'Ava aiaplaan'}</span>
          </button>
        </div>
      </section>

      {/* 3. Ilma / Weather & Microclimate */}
      <section
        className="kulv-card rounded-2xl p-0 gap-0 flex flex-col justify-between border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-sm overflow-hidden group hover:shadow-md transition-shadow duration-200"
        aria-labelledby="home-weather-title"
      >
        <div>
          {/* Airy 4:3 Transparent Nordic Field-Notebook Artwork Header */}
          <div className="relative w-full h-28 sm:h-32 bg-gradient-to-b from-[var(--kulv-surface-muted,#EFE6D4)]/65 to-transparent border-b border-[var(--kulv-border,#C9BFA9)]/45 overflow-hidden flex items-center justify-center px-4 py-2.5">
            <BotanicalImage
              src={KULV_ILLUSTRATIONS.homeWeather.src}
              alt={isEn ? KULV_ILLUSTRATIONS.homeWeather.altEn : KULV_ILLUSTRATIONS.homeWeather.altEt}
              aspectRatio="4/3"
              width={640}
              height={480}
              objectFit="contain"
              loading="lazy"
              decoding="async"
              testId="home_overview_art_weather"
              illustrationKey="homeWeather"
              className="h-full w-auto aspect-[4/3] flex items-center justify-center"
              imageClassName="object-contain aspect-[4/3] group-hover:scale-[1.03] transition-transform duration-200 motion-reduce:transition-none"
            />
          </div>

          <div className="p-4 sm:p-5 pb-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="home-weather-title"
                className="text-lg font-bold text-[var(--kulv-text,#2A2E24)] m-0 font-serif-display leading-tight"
              >
                {isEn ? 'Weather & Microclimate' : 'Ilma'}
              </h2>
              <span className="text-xs font-semibold tabular-nums text-[var(--kulv-accent-strong,#8F3E14)] shrink-0">
                {frostRiskDays !== null
                  ? isEn
                    ? `Frost: ${frostRiskDays}d`
                    : `Külm: ${frostRiskDays}p`
                  : isEn
                  ? 'Low frost risk'
                  : 'Madal külmaoht'}
              </span>
            </div>
            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-1">
              {isEn ? 'Nordic frost & rain tracking' : 'Öökülmaoht ja sademete seire'}
            </p>

            <p className="kulv-card__description mt-3 pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/55 text-sm font-semibold tabular-nums text-[var(--kulv-text,#2A2E24)] m-0 mb-3">
              {temperature !== undefined
                ? `${temperature}°C · ${weatherSummary ?? (isEn ? 'No weather data' : 'Ilmaandmed puuduvad')}`
                : isEn
                ? 'Weather data currently unavailable.'
                : 'Ilmaandmed pole veel saadaval.'}
            </p>

            <div className="flex flex-col gap-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/55">
              <div className="flex items-center justify-between text-xs text-[var(--kulv-text-muted,#5F675A)]">
                <span>{isEn ? 'Rain probability' : 'Sadude tõenäosus'}</span>
                <span className="tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                  {rainRiskPct}%
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-[var(--kulv-text-muted,#5F675A)]">
                <span>{isEn ? 'Autumn frost risk' : 'Öökülmaoht'}</span>
                <span className="tabular-nums font-semibold text-[var(--kulv-accent-strong,#8F3E14)]">
                  {frostRiskDays !== null
                    ? isEn
                      ? `In ${frostRiskDays} days`
                      : `${frostRiskDays} päeva pärast`
                    : isEn
                    ? 'Nominal'
                    : 'Madal oht'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 pt-3">
          {onOpenForecast ? (
            <button
              type="button"
              onClick={onOpenForecast}
              className="kulv-button kulv-button--secondary min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] text-[var(--kulv-text,#2A2E24)] text-sm font-semibold hover:bg-[var(--kulv-surface-muted,#EFE6D4)] hover:border-[var(--kulv-border-hover,#8FA47E)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] cursor-pointer transition-all duration-150"
            >
              <CloudSun size={16} aria-hidden="true" />
              <span>{isEn ? '5-Day Climate Outlook' : 'Vaata 5p kliimaprognoosi'}</span>
            </button>
          ) : (
            <div className="pt-2.5 border-t border-[var(--kulv-border,#C9BFA9)]/50 flex items-center justify-between text-xs text-[var(--kulv-text-muted,#5F675A)]">
              <span>{isEn ? 'Forecast window' : 'Prognoosiaken'}</span>
              <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                {isEn ? '5 days · Nordic' : '5 päeva · Põhjamaine'}
              </span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

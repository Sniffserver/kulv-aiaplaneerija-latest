import React from 'react';
import { Plant } from '../types';
import { Calendar, MapPin, Snowflake } from 'lucide-react';
import { useGarden } from '../context/GardenContext';
import { PlantingCalendar } from '../logic/plantingCalendar';
import { DEFAULT_GARDEN_TIMEZONE, getTodayPartsInTimeZone } from '../logic/dateTime';
import { formatShortPlantSowingWindow } from '../logic/seasonalActivityEngine';
import { BotanicalPlantIcon } from './icons/BotanicalPlantIcon';
import { formatEtCount } from '../i18n/estonianGrammar';

interface PlantCardProps {
  plant: Plant;
  onClick: () => void;
  sowingWindowLabel?: string;
}

export const PlantCard: React.FC<PlantCardProps> = React.memo(({ plant, onClick, sowingWindowLabel }) => {
  const garden = useGarden();
  const language = garden?.language || 'et';
  const beds = garden?.beds || [];
  const springFrostDate = garden?.settings?.springFrostDate || '05-20';

  const primaryName = language === 'en' && plant.nameEn ? plant.nameEn : plant.name;
  const secondaryName = language === 'en' && plant.nameEn ? plant.name : plant.nameEn;

  // Find if this plant is actively planted in any garden bed (and which beds)
  const plantedInfo = React.useMemo(() => {
    const cells: Array<{ dateAdded: string }> = [];
    const bedNames: string[] = [];

    for (const bed of beds || []) {
      const matching = (bed.plantings || []).filter((p) => p.plantId === plant.id);
      if (matching.length > 0) {
        cells.push(...matching);
        if (bed.name && !bedNames.includes(bed.name)) {
          bedNames.push(bed.name);
        }
      }
    }

    return {
      cells,
      bedNames,
      count: cells.length
    };
  }, [beds, plant.id]);

  // Plain-language sowing window cue for unplanted crops
  const computedSowingWindow = React.useMemo(() => {
    if (sowingWindowLabel) return sowingWindowLabel;
    const today = getTodayPartsInTimeZone(DEFAULT_GARDEN_TIMEZONE);
    const timeline = PlantingCalendar.calculateTimeline(plant, springFrostDate, today.year, 'none');
    return formatShortPlantSowingWindow(timeline, language);
  }, [sowingWindowLabel, plant, springFrostDate, language]);

  // Calculate life cycle progress (percentage & stage) relative to daysToMaturity
  const growthInfo = React.useMemo(() => {
    const daysToMaturity = plant.daysToMaturity || 70;
    const isPlanted = plantedInfo.count > 0;

    let pct = 35;
    let stageName = language === 'en' ? 'Vegetative' : 'Lehekasv';

    if (isPlanted) {
      const dates = plantedInfo.cells
        .map((p) => new Date(p.dateAdded).getTime())
        .filter((t) => !isNaN(t));
      const latestDate = dates.length > 0 ? Math.max(...dates) : Date.now();
      const elapsedDays = Math.max(1, Math.floor((Date.now() - latestDate) / (1000 * 60 * 60 * 24)));
      pct = Math.min(100, Math.max(8, Math.round((elapsedDays / daysToMaturity) * 100)));

      if (pct >= 85) stageName = language === 'en' ? 'Harvest Ready' : 'Koristusküps';
      else if (pct >= 60) stageName = language === 'en' ? 'Flowering' : 'Õitsemine';
      else if (pct >= 25) stageName = language === 'en' ? 'Vegetative' : 'Lehekasv';
      else stageName = language === 'en' ? 'Germinating' : 'Idanemine';
    } else {
      // Baseline seasonal lifecycle preview based on optimal sow and harvest cycle
      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      if (currentMonth >= 4 && currentMonth <= 5) {
        pct = 22;
        stageName = language === 'en' ? 'Germinating' : 'Idanemine';
      } else if (currentMonth >= 6 && currentMonth <= 7) {
        pct = 54;
        stageName = language === 'en' ? 'Vegetative' : 'Lehekasv';
      } else if (currentMonth >= 8 && currentMonth <= 9) {
        pct = 88;
        stageName = language === 'en' ? 'Harvest Ready' : 'Koristusküps';
      } else {
        pct = 15;
        stageName = language === 'en' ? 'Pre-sow cycle' : 'Külvieelne faas';
      }
    }

    return {
      isPlanted,
      pct,
      stageName,
      badgeLabel: `${stageName} (${pct}%)`
    };
  }, [plant.daysToMaturity, plantedInfo, language]);

  const contextSummary = React.useMemo(() => {
    if (plantedInfo.count > 0) {
      if (plantedInfo.bedNames.length === 1) {
        return language === 'en'
          ? `In bed: ${plantedInfo.bedNames[0]} · ${plantedInfo.count}`
          : `Peenras: ${plantedInfo.bedNames[0]} · ${plantedInfo.count}`;
      }
      if (plantedInfo.bedNames.length > 1) {
        return language === 'en'
          ? `In ${plantedInfo.bedNames.length} beds · ${plantedInfo.count} planted`
          : `${plantedInfo.bedNames.length} peenras · ${formatEtCount(plantedInfo.count, 'istutus', 'istutust')}`;
      }
      return language === 'en'
        ? `In your garden · ${plantedInfo.count}`
        : `Sinu aias · ${plantedInfo.count}`;
    }
    return computedSowingWindow;
  }, [plantedInfo, language, computedSowingWindow]);

  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={`plant_card_${plant.id}`}
      className={`kulv-plant-card kulv-spring-card kulv-spring-press items-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
        growthInfo.isPlanted
          ? 'kulv-herbarium-surface border-[var(--kulv-primary,#4F6B45)]/65'
          : ''
      }`}
      aria-label={
        language === 'en'
          ? `${primaryName}. ${contextSummary}. Open plant details.`
          : `${primaryName}. ${contextSummary}. Ava taime üksikasjad.`
      }
    >
      <span className="kulv-plant-card__icon mt-0.5 flex items-center justify-center" aria-hidden="true">
        <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} plantIcon={plant.icon} size={36} ariaHidden />
      </span>

      <span className="kulv-plant-card__body flex-1 min-w-0">
        <span className="kulv-plant-card__name flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <span className="min-w-0 truncate">
            {primaryName}
            {secondaryName && (
              <span className="kulv-plant-card__secondary"> ({secondaryName})</span>
            )}
          </span>
          <span
            data-testid={`plant_growth_badge_${plant.id}`}
            className="shrink-0 text-[11px] font-semibold tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
            title={`${growthInfo.stageName} (${growthInfo.pct}%)`}
          >
            {growthInfo.badgeLabel}
          </span>
        </span>

        <span className="kulv-plant-card__meta">
          {plant.family}
          {plant.scientificName && ` · ${plant.scientificName}`}
        </span>

        <span className="kulv-plant-card__meta tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span>
            {language === 'en' ? 'Maturity' : 'Saak'} ~{plant.daysToMaturity}
            {language === 'en' ? 'd' : 'p'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {language === 'en' ? 'Spacing' : 'Vahe'} {plant.spacingCm} cm
          </span>
          {plant.isNordicSuitable && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                <Snowflake size={11} aria-hidden="true" />
                <span>{language === 'en' ? 'Nordic hardy' : 'Põhjamaine'}</span>
              </span>
            </>
          )}
        </span>

        {/* Calm Plain-Language Bed Presence or Sowing Window Context */}
        <span
          data-testid={`plant_card_context_${plant.id}`}
          className={`mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium tabular-nums truncate max-w-full ${
            growthInfo.isPlanted
              ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-semibold'
              : 'text-[var(--kulv-text-muted,#5F675A)]'
          }`}
        >
          {growthInfo.isPlanted ? (
            <MapPin size={12} className="shrink-0" aria-hidden="true" />
          ) : (
            <Calendar size={12} className="shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">{contextSummary}</span>
        </span>

        {/* Life cycle visual progress bar */}
        <span
          data-testid={`plant_growth_progress_${plant.id}`}
          className="block w-full mt-2"
          aria-hidden="true"
        >
          <span className="flex items-center justify-between text-[11px] text-[var(--kulv-text-muted)] font-medium mb-1">
            <span>{language === 'en' ? 'Life cycle' : 'Elutsükkel'}</span>
            <span className="font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
              {growthInfo.pct}%
            </span>
          </span>
          <span className="block w-full h-1.5 rounded-full bg-[var(--kulv-border)]/50 overflow-hidden">
            <span
              className="block h-full rounded-full bg-[var(--kulv-primary,#4F6B45)] transition-[width] duration-200 motion-reduce:transition-none"
              style={{ width: `${growthInfo.pct}%` }}
            />
          </span>
        </span>
      </span>
    </button>
  );
});

import React from 'react';
import { Plant } from '../types';
import { Calendar, Check, MapPin, Package, Plus, ShoppingCart, Snowflake, Sprout } from 'lucide-react';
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
  isSowOrPlantNow?: boolean;
  usablePackets?: number;
  expiringSoonPackets?: number;
  expiredPackets?: number;
  inShoppingList?: boolean;
  onQuickAddToBed?: (plant: Plant) => void;
  onQuickAddToVault?: (plant: Plant) => void;
  onQuickAddToShoppingList?: (plant: Plant) => void;
  justAddedToVault?: boolean;
}

export const PlantCard: React.FC<PlantCardProps> = React.memo(({
  plant,
  onClick,
  sowingWindowLabel,
  isSowOrPlantNow = false,
  usablePackets = 0,
  expiringSoonPackets = 0,
  expiredPackets = 0,
  inShoppingList = false,
  onQuickAddToBed,
  onQuickAddToVault,
  onQuickAddToShoppingList,
  justAddedToVault = false
}) => {
  const garden = useGarden();
  const language = garden?.language || 'et';
  const beds = garden?.beds || [];
  const springFrostDate = garden?.settings?.springFrostDate || '05-20';
  const isEn = language === 'en';

  const primaryName = isEn && plant.nameEn ? plant.nameEn : plant.name;
  const secondaryName = isEn && plant.nameEn ? plant.name : plant.nameEn;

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

  const computedSowingWindow = React.useMemo(() => {
    if (sowingWindowLabel) return sowingWindowLabel;
    const today = getTodayPartsInTimeZone(DEFAULT_GARDEN_TIMEZONE);
    const timeline = PlantingCalendar.calculateTimeline(plant, springFrostDate, today.year, 'none');
    return formatShortPlantSowingWindow(timeline, language);
  }, [sowingWindowLabel, plant, springFrostDate, language]);

  const growthInfo = React.useMemo(() => {
    const isPlanted = plantedInfo.count > 0;
    if (!isPlanted) {
      return {
        isPlanted: false,
        pct: 0,
        stageName: '',
        badgeLabel: ''
      };
    }

    const daysToMaturity = plant.daysToMaturity || 70;
    const dates = plantedInfo.cells
      .map((p) => new Date(p.dateAdded).getTime())
      .filter((t) => !isNaN(t));
    const latestDate = dates.length > 0 ? Math.max(...dates) : Date.now();
    const elapsedDays = Math.max(1, Math.floor((Date.now() - latestDate) / (1000 * 60 * 60 * 24)));
    const pct = Math.min(100, Math.max(8, Math.round((elapsedDays / daysToMaturity) * 100)));

    let stageName = isEn ? 'Germinating' : 'Idanemine';
    if (pct >= 85) stageName = isEn ? 'Harvest Ready' : 'Koristusküps';
    else if (pct >= 60) stageName = isEn ? 'Flowering' : 'Õitsemine';
    else if (pct >= 25) stageName = isEn ? 'Vegetative' : 'Lehekasv';

    return {
      isPlanted: true,
      pct,
      stageName,
      badgeLabel: `${stageName} (${pct}%)`
    };
  }, [plant.daysToMaturity, plantedInfo, isEn]);

  const contextSummary = React.useMemo(() => {
    if (plantedInfo.count > 0) {
      if (plantedInfo.bedNames.length === 1) {
        return isEn
          ? `In bed: ${plantedInfo.bedNames[0]} · ${plantedInfo.count}`
          : `Peenras: ${plantedInfo.bedNames[0]} · ${plantedInfo.count}`;
      }
      if (plantedInfo.bedNames.length > 1) {
        return isEn
          ? `In ${plantedInfo.bedNames.length} beds · ${plantedInfo.count} planted`
          : `${plantedInfo.bedNames.length} peenras · ${formatEtCount(plantedInfo.count, 'istutus', 'istutust')}`;
      }
      return isEn
        ? `In your garden · ${plantedInfo.count}`
        : `Sinu aias · ${plantedInfo.count}`;
    }
    return computedSowingWindow;
  }, [plantedInfo, isEn, computedSowingWindow]);

  const showQuickShoppingButton = Boolean(
    onQuickAddToShoppingList &&
      (usablePackets === 0 || expiredPackets > 0 || expiringSoonPackets > 0 || inShoppingList)
  );
  const hasQuickActions = Boolean(onQuickAddToBed || onQuickAddToVault || showQuickShoppingButton);

  const vaultStatusText =
    usablePackets > 0
      ? expiringSoonPackets > 0
        ? isEn
          ? `${usablePackets} in vault · ${expiringSoonPackets} expiring soon`
          : `${formatEtCount(usablePackets, 'pakk', 'pakki')} varus · ${expiringSoonPackets} aegumas`
        : isEn
          ? `${usablePackets} in vault`
          : `${formatEtCount(usablePackets, 'pakk', 'pakki')} varus`
      : expiredPackets > 0
        ? isEn
          ? 'Expired packet'
          : 'Aegunud pakk'
        : null;

  const mainButtonContent = (
    <>
      <span className="kulv-plant-card__icon mt-0.5 flex items-center justify-center" aria-hidden="true">
        <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} plantIcon={plant.icon} size={36} ariaHidden />
      </span>

      <span className="kulv-plant-card__body flex-1 min-w-0">
        <span className="kulv-plant-card__name flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <span className="min-w-0 break-words leading-snug">
            {primaryName}
            {secondaryName && (
              <span className="kulv-plant-card__secondary"> ({secondaryName})</span>
            )}
          </span>
          {growthInfo.isPlanted ? (
            <span
              data-testid={`plant_growth_badge_${plant.id}`}
              className="shrink-0 text-[11px] font-semibold tabular-nums text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
              title={`${growthInfo.stageName} (${growthInfo.pct}%)`}
            >
              {growthInfo.badgeLabel}
            </span>
          ) : isSowOrPlantNow ? (
            <span
              data-testid={`plant_sow_now_badge_${plant.id}`}
              className="shrink-0 text-[11px] font-bold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300"
            >
              {isEn ? 'Sow now' : 'Külva nüüd'}
            </span>
          ) : null}
        </span>

        <span className="kulv-plant-card__meta">
          {plant.family}
          {plant.scientificName && ` · ${plant.scientificName}`}
        </span>

        <span className="kulv-plant-card__meta tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span>
            {isEn ? 'Maturity' : 'Saak'} ~{plant.daysToMaturity}
            {isEn ? 'd' : 'p'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {isEn ? 'Spacing' : 'Vahe'} {plant.spacingCm} cm
          </span>
          {plant.isNordicSuitable && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                <Snowflake size={11} aria-hidden="true" />
                <span>{isEn ? 'Nordic hardy' : 'Põhjamaine'}</span>
              </span>
            </>
          )}
        </span>

        {/* Calm Plain-Language Bed Presence, Sowing Window & Seed Vault Context */}
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium tabular-nums max-w-full">
          <span
            data-testid={`plant_card_context_${plant.id}`}
            className={`inline-flex items-center gap-1.5 truncate max-w-full ${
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

          {vaultStatusText && (
            <span
              data-testid={`plant_card_vault_status_${plant.id}`}
              className={`inline-flex items-center gap-1 font-semibold ${
                usablePackets > 0 && expiringSoonPackets > 0
                  ? 'text-[var(--kulv-warning-text,#7A4B00)] dark:text-amber-300'
                  : usablePackets > 0
                    ? 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                    : 'text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300'
              }`}
            >
              <span aria-hidden="true">·</span>
              <Package size={11} className="shrink-0" aria-hidden="true" />
              <span>{vaultStatusText}</span>
            </span>
          )}
        </span>

        {growthInfo.isPlanted && (
          <span
            data-testid={`plant_growth_progress_${plant.id}`}
            className="block w-full mt-2"
            aria-hidden="true"
          >
            <span className="flex items-center justify-between text-[11px] text-[var(--kulv-text-muted)] font-medium mb-1">
              <span>{isEn ? 'Life cycle' : 'Elutsükkel'}</span>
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
        )}
      </span>
    </>
  );

  if (!hasQuickActions) {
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
          isEn
            ? `${primaryName}. ${contextSummary}. Open plant details.`
            : `${primaryName}. ${contextSummary}. Ava taime üksikasjad.`
        }
      >
        {mainButtonContent}
      </button>
    );
  }

  return (
    <article
      className={`rounded-2xl border overflow-hidden flex flex-col bg-[var(--kulv-surface,#FFFDF8)] transition-colors ${
        growthInfo.isPlanted
          ? 'kulv-herbarium-surface border-[var(--kulv-primary,#4F6B45)]/65'
          : 'border-[var(--kulv-border,#C9BFA9)] hover:border-[var(--kulv-primary,#4F6B45)]/60'
      }`}
    >
      <button
        type="button"
        onClick={onClick}
        data-testid={`plant_card_${plant.id}`}
        className="kulv-plant-card kulv-spring-card w-full border-0 rounded-none bg-transparent items-start flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        aria-label={
          isEn
            ? `${primaryName}. ${contextSummary}. Open plant details.`
            : `${primaryName}. ${contextSummary}. Ava taime üksikasjad.`
        }
      >
        {mainButtonContent}
      </button>

      {/* Quiet 1-Tap Planning Footer (zero nested buttons, 44px touch targets) */}
      <div className="border-t border-[var(--kulv-border,#C9BFA9)]/60 px-2.5 py-1.5 flex items-center gap-1.5 bg-[var(--kulv-surface-muted,#EFE6D4)]/30">
        {onQuickAddToBed && (
          <button
            type="button"
            data-testid={`plant_quick_add_bed_${plant.id}`}
            onClick={() => onQuickAddToBed(plant)}
            className="kulv-spring-press flex-1 min-h-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-soft,#E2ECE3)]/65 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <Sprout size={14} aria-hidden="true" />
            <span>{isEn ? 'Add to bed' : 'Peenrasse'}</span>
          </button>
        )}

        {onQuickAddToVault && (
          <button
            type="button"
            data-testid={`plant_quick_add_vault_${plant.id}`}
            onClick={() => onQuickAddToVault(plant)}
            aria-label={
              isEn
                ? `Add ${primaryName} seed packet to vault`
                : `Lisa ${primaryName} seemnevarusse`
            }
            className={`kulv-spring-press flex-1 min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              justAddedToVault
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)]'
            }`}
          >
            {justAddedToVault ? (
              <>
                <Check size={14} aria-hidden="true" />
                <span>{isEn ? 'Saved' : 'Lisatud'}</span>
              </>
            ) : usablePackets > 0 ? (
              <>
                <Plus size={13} aria-hidden="true" />
                <span>{isEn ? `Vault (${usablePackets})` : `Varu (${usablePackets})`}</span>
              </>
            ) : (
              <>
                <Package size={13} aria-hidden="true" />
                <span>{isEn ? '+ Vault' : '+ Varu'}</span>
              </>
            )}
          </button>
        )}
        {showQuickShoppingButton && onQuickAddToShoppingList && (
          <button
            type="button"
            data-testid={`plant_quick_add_shopping_${plant.id}`}
            onClick={() => onQuickAddToShoppingList(plant)}
            aria-label={
              inShoppingList
                ? isEn
                  ? `${primaryName} is on your shopping list`
                  : `${primaryName} on juba ostunimekirjas`
                : isEn
                  ? `Add ${primaryName} seeds to shopping list`
                  : `Lisa ${primaryName} seemned ostunimekirja`
            }
            title={
              inShoppingList
                ? isEn
                  ? 'On shopping list'
                  : 'Ostunimekirjas'
                : isEn
                  ? 'Add to shopping list'
                  : 'Lisa ostunimekirja'
            }
            aria-pressed={inShoppingList}
            className={`kulv-spring-press w-11 min-w-[44px] min-h-[44px] shrink-0 rounded-xl border inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              inShoppingList
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)]'
            }`}
          >
            {inShoppingList ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <ShoppingCart size={15} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </article>
  );
});

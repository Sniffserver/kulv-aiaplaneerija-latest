import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  ShieldAlert,
  Snowflake,
  Sprout,
  Sun,
  ThermometerSun
} from 'lucide-react';
import type {
  MorningGardenBriefing,
  MorningSignalStatus
} from '../../logic/morningBriefingEngine';
import { formatEtCount } from '../../i18n/estonianGrammar';

export interface MorningSowingPick {
  id: string;
  plantId: string;
  name: string;
  date: string;
  detail: string;
}

export interface MorningGardenBriefingCardProps {
  briefing: MorningGardenBriefing;
  language: 'et' | 'en';
  variant?: 'home' | 'care';
  autoSyncedCount?: number;
  locationLabel?: string;
  temperatureC?: number;
  onQuickWater?: () => void;
  onOpenWateringPlanner?: () => void;
  onOpenClimateDetails?: () => void;
  // Unified Morning Scan Strip extensions (optional, home variant)
  sowingPicks?: MorningSowingPick[];
  onQuickPlantPick?: (plantId: string) => void;
  onOpenCatalog?: () => void;
  activeTaskCount?: number;
  onOpenAddTask?: () => void;
  rotationConflictCount?: number;
  rotationConflictBedNames?: string[];
  onOpenRotation?: () => void;
  unresolvedHealthCount?: number;
  onOpenHealthReport?: () => void;
}

function getStatusAccent(status: MorningSignalStatus): {
  iconClass: string;
  headlineClass: string;
  metricClass: string;
} {
  if (status === 'action') {
    return {
      iconClass: 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300',
      headlineClass: 'text-[var(--kulv-text,#2A2E24)]',
      metricClass: 'text-[var(--kulv-accent-strong,#8F3E14)] dark:text-amber-300'
    };
  }
  if (status === 'watch') {
    return {
      iconClass: 'text-[var(--kulv-info-text,#0F556D)] dark:text-sky-300',
      headlineClass: 'text-[var(--kulv-text,#2A2E24)]',
      metricClass: 'text-[var(--kulv-info-text,#0F556D)] dark:text-sky-300'
    };
  }
  return {
    iconClass: 'text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]',
    headlineClass: 'text-[var(--kulv-text,#2A2E24)]',
    metricClass: 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
  };
}

export const MorningGardenBriefingCard: React.FC<MorningGardenBriefingCardProps> = ({
  briefing,
  language,
  variant = 'home',
  autoSyncedCount = 0,
  locationLabel,
  temperatureC,
  onQuickWater,
  onOpenWateringPlanner,
  onOpenClimateDetails,
  sowingPicks = [],
  onQuickPlantPick,
  onOpenCatalog,
  rotationConflictCount = 0,
  rotationConflictBedNames = [],
  onOpenRotation,
  unresolvedHealthCount = 0,
  onOpenHealthReport
}) => {
  const isEn = language === 'en';
  const waterStyle = getStatusAccent(briefing.watering.status);
  const frostStyle = getStatusAccent(briefing.frostAndGreenhouse.status);
  const careStyle = getStatusAccent(briefing.careActions.status);

  const frostIcon = briefing.frostAndGreenhouse.hasFrostRisk ? (
    <Snowflake size={15} className={frostStyle.iconClass} aria-hidden="true" />
  ) : briefing.frostAndGreenhouse.hasGreenhouseHeatRisk ? (
    <ThermometerSun size={15} className={frostStyle.iconClass} aria-hidden="true" />
  ) : (
    <Sun size={15} className={frostStyle.iconClass} aria-hidden="true" />
  );

  const headingId =
    variant === 'care' ? 'care-morning-briefing-heading' : 'home-morning-briefing-heading';

  const hasScanRow =
    variant === 'home' &&
    (sowingPicks.length > 0 || rotationConflictCount > 0 || unresolvedHealthCount > 0);

  return (
    <section
      data-testid={variant === 'care' ? 'care_morning_briefing_card' : 'home_morning_briefing_card'}
      aria-labelledby={headingId}
      className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden kulv-organic-enter"
    >
      {/* Calm Header Bar */}
      <div className="px-4 py-3 border-b border-[var(--kulv-border,#C9BFA9)]/65 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2
              id={headingId}
              className="m-0 font-serif-display text-sm sm:text-base font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {variant === 'care'
                ? isEn
                  ? 'Today’s Live Weather Signals'
                  : 'Tänase hommiku 3 ilmasignaali'
                : isEn
                  ? 'Morning Garden Briefing'
                  : 'Hommikune aiabriefing'}
            </h2>
            {(locationLabel || temperatureC !== undefined) && (
              <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                · {[locationLabel, temperatureC !== undefined ? `${temperatureC}°C` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            )}
          </div>

          {autoSyncedCount > 0 && (
            <p
              role="status"
              aria-live="polite"
              data-testid="morning_briefing_auto_synced_notice"
              className="m-0 mt-0.5 text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] inline-flex items-center gap-1"
            >
              <Check size={13} className="shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? `Auto-added ${autoSyncedCount} weather care ${autoSyncedCount === 1 ? 'task' : 'tasks'} to Today’s plan.`
                  : `Lisati automaatselt ${formatEtCount(autoSyncedCount, 'ilmapõhine töö', 'ilmapõhist tööd')} tänasesse kavva.`}
              </span>
            </p>
          )}
        </div>

        {/* Quiet inline actions (zero bloat, 44px touch targets) */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {variant === 'home' && onQuickWater && !briefing.watering.alreadyWateredToday && briefing.watering.status !== 'calm' && (
            <button
              type="button"
              data-testid="briefing_quick_water_btn"
              onClick={onQuickWater}
              className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Droplets size={14} aria-hidden="true" />
              <span>{isEn ? 'Mark watered' : 'Märgi kastetuks'}</span>
            </button>
          )}

          {variant === 'home' && onOpenWateringPlanner && (
            <button
              type="button"
              data-testid="briefing_open_care_btn"
              onClick={onOpenWateringPlanner}
              className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <span>{isEn ? 'Care plan' : 'Hooldusplaan'}</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}

          {variant === 'home' && onOpenClimateDetails && !onOpenWateringPlanner && (
            <button
              type="button"
              onClick={onOpenClimateDetails}
              className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap hover:border-[var(--kulv-primary,#4F6B45)]"
            >
              <span>{isEn ? 'Forecast' : 'Prognoos'}</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* 3-Signal Morning Grid (Flat hairlines, zero nested boxes) */}
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--kulv-border,#C9BFA9)]/65">
        {/* Signal 1: Watering */}
        <div
          data-testid="briefing_signal_watering"
          className="px-4 py-3 flex flex-col gap-1 min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--kulv-text-muted,#5F675A)]">
              {briefing.watering.alreadyWateredToday ? (
                <CheckCircle2 size={14} className={waterStyle.iconClass} aria-hidden="true" />
              ) : (
                <Droplets size={14} className={waterStyle.iconClass} aria-hidden="true" />
              )}
              <span>{briefing.watering.label}</span>
            </span>
            <span
              className={`font-mono text-xs font-bold tabular-nums shrink-0 ${waterStyle.metricClass}`}
            >
              {briefing.watering.metric}
            </span>
          </div>
          <div className={`text-sm font-bold leading-snug ${waterStyle.headlineClass}`}>
            {briefing.watering.headline}
          </div>
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {briefing.watering.detail}
          </p>
        </div>

        {/* Signal 2: Frost & Greenhouse */}
        <div
          data-testid="briefing_signal_frost"
          className="px-4 py-3 flex flex-col gap-1 min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--kulv-text-muted,#5F675A)]">
              {frostIcon}
              <span>{briefing.frostAndGreenhouse.label}</span>
            </span>
            <span
              className={`font-mono text-xs font-bold tabular-nums shrink-0 ${frostStyle.metricClass}`}
            >
              {briefing.frostAndGreenhouse.metric}
            </span>
          </div>
          <div className={`text-sm font-bold leading-snug ${frostStyle.headlineClass}`}>
            {briefing.frostAndGreenhouse.headline}
          </div>
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {briefing.frostAndGreenhouse.detail}
          </p>
        </div>

        {/* Signal 3: Today's Care Actions */}
        <div
          data-testid="briefing_signal_care"
          className="px-4 py-3 flex flex-col gap-1 min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--kulv-text-muted,#5F675A)]">
              <ClipboardCheck size={14} className={careStyle.iconClass} aria-hidden="true" />
              <span>{briefing.careActions.label}</span>
            </span>
            <span
              className={`font-mono text-xs font-bold tabular-nums shrink-0 ${careStyle.metricClass}`}
            >
              {briefing.careActions.metric}
            </span>
          </div>
          <div className={`text-sm font-bold leading-snug ${careStyle.headlineClass}`}>
            {briefing.careActions.headline}
          </div>
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
            {briefing.careActions.detail}
          </p>
        </div>
      </div>

      {/* Unified Morning Scan Row: Sowing Picks + Active Garden Alerts (Rotation & Health) */}
      {hasScanRow && (
        <div
          data-testid="home_morning_scan_strip"
          className="border-t border-[var(--kulv-border,#C9BFA9)]/65 bg-[var(--kulv-surface-muted,#EFE6D4)]/30 px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
        >
          {/* Sowing Picks */}
          {sowingPicks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0">
                <Sprout size={13} aria-hidden="true" />
                <span>{isEn ? 'Sow picks:' : 'Külvisoovitused:'}</span>
              </span>
              {sowingPicks.slice(0, 2).map((pick) => (
                <button
                  key={pick.id}
                  type="button"
                  data-testid={`home_scan_sow_pick_${pick.plantId}`}
                  onClick={() => (onQuickPlantPick ? onQuickPlantPick(pick.plantId) : onOpenCatalog?.())}
                  className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <span>{pick.name}</span>
                  <span className="font-mono text-[11px] text-[var(--kulv-text-muted,#5F675A)] tabular-nums">
                    · {pick.date}
                  </span>
                </button>
              ))}
              {onOpenCatalog && (
                <button
                  type="button"
                  data-testid="home_scan_open_catalog_btn"
                  onClick={onOpenCatalog}
                  className="min-h-[44px] px-2 rounded-lg border-0 bg-transparent text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <span>{isEn ? 'Catalog' : 'Kataloog'}</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Active Garden Alerts (Rotation conflicts + Unresolved pest/health issues) */}
          {(rotationConflictCount > 0 || unresolvedHealthCount > 0) && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {rotationConflictCount > 0 && (
                <button
                  type="button"
                  data-testid="home_rotation_conflict_btn"
                  onClick={onOpenRotation}
                  title={rotationConflictBedNames.join(', ')}
                  className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-danger,#B85C33)]/45 bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-danger,#B85C33)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <AlertTriangle size={13} aria-hidden="true" />
                  <span data-testid="home_rotation_conflict_banner">
                    {isEn
                      ? `${rotationConflictCount} rotation ${rotationConflictCount === 1 ? 'conflict' : 'conflicts'}`
                      : `${rotationConflictCount} külvikorra konflikt${rotationConflictCount === 1 ? '' : 'i'}`}
                  </span>
                </button>
              )}

              {unresolvedHealthCount > 0 && (
                <button
                  type="button"
                  data-testid="home_health_alert_btn"
                  onClick={onOpenHealthReport}
                  className="kulv-spring-press min-h-[44px] px-3 rounded-xl border border-[var(--kulv-danger,#B85C33)]/45 bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-danger,#B85C33)] text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <ShieldAlert size={13} aria-hidden="true" />
                  <span>
                    {isEn
                      ? `${unresolvedHealthCount} health ${unresolvedHealthCount === 1 ? 'issue' : 'issues'}`
                      : `${formatEtCount(unresolvedHealthCount, 'tervisemärge', 'tervisemärget')}`}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

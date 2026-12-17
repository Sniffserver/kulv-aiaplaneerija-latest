import React from 'react';
import { Calendar as CalendarIcon, Camera, Plus, Scale, CloudSun, CheckCircle2, Focus } from 'lucide-react';
import { HerbariumPlateFrame } from '../common/HerbariumPlateFrame';
import { BotanicalBloomBurst, BotanicalSprigAccent } from '../common/BotanicalOrnaments';

export interface CalmTodayHeaderProps {
  formattedDate: string;
  locationName: string;
  temperature?: number;
  weatherDescription?: string;
  frostAlertCount?: number;
  activeTaskCount: number;
  completedTaskCount: number;
  language: 'et' | 'en';
  calmFocusMode?: boolean;
  onToggleCalmFocus?: () => void;
  onOpenAddTask: () => void;
  onOpenQuickHarvest?: () => void;
  onOpenFieldMode?: () => void;
  onOpenClimateDrawer: () => void;
  showHeroPlate?: boolean;
  hideLocation?: boolean;
}

export const CalmTodayHeader: React.FC<CalmTodayHeaderProps> = ({
  formattedDate,
  locationName,
  temperature,
  weatherDescription,
  frostAlertCount = 0,
  activeTaskCount,
  completedTaskCount,
  language,
  calmFocusMode = false,
  onToggleCalmFocus,
  onOpenAddTask,
  onOpenQuickHarvest,
  onOpenFieldMode,
  onOpenClimateDrawer,
  showHeroPlate = true,
  hideLocation = false
}) => {
  const isEn = language === 'en';
  const totalTasks = activeTaskCount + completedTaskCount;
  const completionPct =
    totalTasks > 0 ? Math.round((completedTaskCount / totalTasks) * 100) : 0;
  const allDone = totalTasks > 0 && activeTaskCount === 0;
  const renderHeroPlate = showHeroPlate && !calmFocusMode;

  const progressCopy = (() => {
    if (totalTasks === 0) {
      return isEn
        ? 'A quiet garden day — add one small task whenever you are ready.'
        : 'Rahulik aiapäev — lisa üks väike samm siis, kui oled valmis.';
    }
    if (allDone) {
      return isEn
        ? 'All daily garden tasks complete. Enjoy the calm of the garden.'
        : 'Kõik tänased aiatööd on tehtud. Naudi rahulikku aiapäeva.';
    }
    if (completedTaskCount === 0) {
      return isEn
        ? 'One calm step at a time — start with the first task below.'
        : 'Üks rahulik samm korraga — alusta esimesest tööst.';
    }
    return isEn
      ? `Steady rhythm — ${activeTaskCount} ${activeTaskCount === 1 ? 'task' : 'tasks'} left at your own pace.`
      : `Hea rütm — veel ${activeTaskCount} ${activeTaskCount === 1 ? 'töö' : 'tööd'} omas tempos.`;
  })();

  const orientationSubtitle = calmFocusMode
    ? isEn
      ? 'Calm Focus is active — extra panels are tucked away so you can move through today gently.'
      : 'Rahulik fookus on sees — lisapaneelid on peidetud, et saaksid liikuda üks samm korraga.'
    : activeTaskCount > 0
      ? isEn
        ? `${activeTaskCount} open ${activeTaskCount === 1 ? 'task' : 'tasks'} waiting gently below.`
        : `All ootab sind ${activeTaskCount} ${activeTaskCount === 1 ? 'aiatöö' : 'aiatööd'}.`
      : isEn
        ? 'Your garden checklist is clear for today.'
        : 'Tänane aiatööde nimekiri on klaar.';

  return (
    <header
      data-testid="home_calm_header"
      className="relative overflow-hidden p-3.5 sm:p-5 rounded-2xl kulv-herbarium-surface border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3 sm:gap-4 kulv-organic-enter"
    >
      <BotanicalSprigAccent variant="sage" position="top-right" />
      <div
        className={`relative z-10 ${
          renderHeroPlate
            ? 'grid grid-cols-1 lg:grid-cols-12 lg:items-center gap-3.5 sm:gap-5'
            : 'flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4'
        }`}
      >
        <div
          className={`min-w-0 flex flex-col gap-2.5 sm:gap-3 ${
            renderHeroPlate ? 'lg:col-span-8' : 'flex-1'
          }`}
        >
          <div className="min-w-0">
            {/* Quiet unboxed date (plus optional location & weather glance when used standalone) */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)] mb-1">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                <CalendarIcon size={13} aria-hidden="true" />
                <span>{formattedDate}</span>
              </span>
              {!hideLocation && locationName && (
                <>
                  <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">
                    ·
                  </span>
                  <span>{locationName}</span>
                </>
              )}
              {temperature !== undefined && (
                <>
                  <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onOpenClimateDrawer}
                    data-testid="home_header_weather_glance"
                    className="inline-flex items-center gap-1 min-h-[44px] px-2 -mx-2 text-xs font-medium text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-primary-strong,#243D2B)] dark:hover:text-[var(--kulv-primary,#A7C080)] hover:underline cursor-pointer bg-transparent border-0 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <CloudSun size={13} aria-hidden="true" />
                    <span className="font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)]">
                      {temperature}°C
                    </span>
                    {weatherDescription && <span>{weatherDescription}</span>}
                  </button>
                </>
              )}
              {frostAlertCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onOpenClimateDrawer}
                    className="inline-flex items-center min-h-[44px] px-2 -mx-2 text-xs font-semibold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] hover:underline cursor-pointer bg-transparent border-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    {isEn ? 'Frost caution' : 'Öökülmaoht'}
                  </button>
                </>
              )}
            </div>

            <h1 className="font-serif-display text-2xl sm:text-[1.75rem] font-bold text-[var(--kulv-text,#2A2E24)] m-0 tracking-tight text-balance leading-tight">
              {isEn ? 'Welcome to the Garden' : 'Tere tulemast aeda!'}
            </h1>
            <p className="text-sm text-[var(--kulv-text-muted,#5F675A)] mt-1 mb-0 max-w-xl leading-relaxed">
              {orientationSubtitle}
            </p>
          </div>

          {renderHeroPlate && (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenAddTask}
                className="kulv-spring-press flex-1 sm:flex-initial justify-center min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[var(--kulv-primary-hover,#3D5636)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus size={16} aria-hidden="true" />
                <span>{isEn ? 'Add Task' : 'Lisa aiatöö'}</span>
              </button>

              {onOpenQuickHarvest && (
                <button
                  type="button"
                  data-testid="home_quick_harvest_btn"
                  onClick={onOpenQuickHarvest}
                  className="kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-sm font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Scale
                    size={15}
                    className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                    aria-hidden="true"
                  />
                  <span>{isEn ? 'Log Harvest' : 'Lisa saak'}</span>
                </button>
              )}

              {onOpenFieldMode && (
                <button
                  type="button"
                  data-testid="home_field_mode_btn"
                  onClick={onOpenFieldMode}
                  className="kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm font-semibold text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Camera
                    size={15}
                    className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                    aria-hidden="true"
                  />
                  <span>{isEn ? 'Field Mode' : 'Põllurežiim'}</span>
                </button>
              )}

              {onToggleCalmFocus && (
                <button
                  type="button"
                  data-testid="home_calm_focus_toggle"
                  aria-pressed={calmFocusMode}
                  onClick={onToggleCalmFocus}
                  title={
                    isEn
                      ? 'Toggle Calm Focus mode to hide secondary garden panels'
                      : 'Lülita sisse rahulik fookus, et peita lisapaneelid'
                  }
                  className={`kulv-spring-press min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    calmFocusMode
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <Focus size={15} aria-hidden="true" />
                  <span>{isEn ? 'Calm Focus' : 'Rahulik fookus'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Minimal mode CTA group: aligned cleanly to the right on desktop */}
        {!renderHeroPlate && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAddTask}
              className="kulv-spring-press flex-1 sm:flex-initial justify-center min-h-[44px] px-4 py-2 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[var(--kulv-primary-hover,#3D5636)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus size={16} aria-hidden="true" />
              <span>{isEn ? 'Add Task' : 'Lisa aiatöö'}</span>
            </button>

            {onOpenQuickHarvest && (
              <button
                type="button"
                data-testid="home_quick_harvest_btn"
                onClick={onOpenQuickHarvest}
                className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-sm font-semibold text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Scale
                  size={15}
                  className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                  aria-hidden="true"
                />
                <span>{isEn ? 'Log Harvest' : 'Lisa saak'}</span>
              </button>
            )}

            {onOpenFieldMode && (
              <button
                type="button"
                data-testid="home_field_mode_btn"
                onClick={onOpenFieldMode}
                className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-sm font-semibold text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Camera
                  size={15}
                  className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)]"
                  aria-hidden="true"
                />
                <span>{isEn ? 'Field Mode' : 'Põllurežiim'}</span>
              </button>
            )}

            {onToggleCalmFocus && (
              <button
                type="button"
                data-testid="home_calm_focus_toggle"
                aria-pressed={calmFocusMode}
                onClick={onToggleCalmFocus}
                title={
                  isEn
                    ? 'Toggle Calm Focus mode for one task at a time'
                    : 'Lülita sisse rahulik fookus ühe sammu kaupa liikumiseks'
                }
                className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  calmFocusMode
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                <Focus size={15} aria-hidden="true" />
                <span>{isEn ? 'Calm Focus' : 'Rahulik fookus'}</span>
              </button>
            )}
          </div>
        )}

        {/* Plate I: Modern Botanical Herbarium Seasonal Folio (optional, hidden on minimal Home) */}
        {renderHeroPlate && (
          <div className="lg:col-span-4 w-full">
            <HerbariumPlateFrame
              plateId="homeHero"
              language={language}
              priority="high"
              testId="home_herbarium_hero_plate"
              className="w-full"
            />
          </div>
        )}
      </div>

      {/* Gentle Daily Progress Bar (ADHD-friendly momentum feedback) */}
      <div
        data-testid="home_daily_progress_section"
        className="relative z-10 pt-3 sm:pt-4 border-t border-[var(--kulv-border,#C9BFA9)]/65 flex flex-col gap-1.5 sm:gap-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[var(--kulv-text-muted,#5F675A)] font-medium">
            {allDone && (
              <span className="relative inline-flex items-center justify-center">
                <CheckCircle2
                  size={14}
                  className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0 kulv-check-bloom"
                  aria-hidden="true"
                />
                <BotanicalBloomBurst active={allDone} size="sm" />
              </span>
            )}
            <span>{progressCopy}</span>
          </span>
          {totalTasks > 0 && (
            <span
              data-testid="home_daily_progress_ratio"
              className="font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)] shrink-0"
            >
              {completedTaskCount} / {totalTasks} {isEn ? 'done' : 'tehtud'} · {completionPct}%
            </span>
          )}
        </div>

        <div
          role="progressbar"
          data-testid="home_daily_progress_bar"
          aria-label={isEn ? 'Daily garden tasks progress' : 'Tänaste aiatööde edenemine'}
          aria-valuemin={0}
          aria-valuemax={Math.max(1, totalTasks)}
          aria-valuenow={totalTasks > 0 ? completedTaskCount : 0}
          className="w-full h-2 rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden"
        >
          <div
            className="relative h-full rounded-full bg-[var(--kulv-primary,#4F6B45)] transition-[width] duration-300 ease-out motion-reduce:transition-none overflow-hidden"
            style={{ width: `${totalTasks === 0 ? 0 : completionPct}%` }}
          >
            {completedTaskCount > 0 && (
              <span
                key={completedTaskCount}
                aria-hidden="true"
                className="kulv-progress-sheen pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
              />
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

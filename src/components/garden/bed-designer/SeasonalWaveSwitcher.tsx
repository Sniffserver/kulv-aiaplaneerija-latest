import React from 'react';
import { GardenBed, SeasonWave, SeasonWaveFilter } from '../../../types';
import { EstonianRegionId } from '../../../types/rotation';
import {
  computeBedWaveWindows,
  getWavePlantCounts
} from '../../../logic/bedRowPlantingEngine';
import { Calendar, RotateCcw, Trash2 } from 'lucide-react';

interface SeasonalWaveSwitcherProps {
  bed: GardenBed;
  activeWave: SeasonWaveFilter;
  onSelectWave: (wave: SeasonWaveFilter) => void;
  onClearWave?: (wave: SeasonWave) => void;
  canUndo?: boolean;
  onUndo?: () => void;
  regionId?: EstonianRegionId;
  language: 'et' | 'en';
}

export const SeasonalWaveSwitcher: React.FC<SeasonalWaveSwitcherProps> = ({
  bed,
  activeWave,
  onSelectWave,
  onClearWave,
  canUndo = false,
  onUndo,
  regionId = 'central',
  language
}) => {
  const counts = React.useMemo(() => getWavePlantCounts(bed.plantings), [bed.plantings]);
  const schedule = React.useMemo(() => computeBedWaveWindows(bed, regionId), [bed, regionId]);

  const options: Array<{ id: SeasonWaveFilter; labelEt: string; labelEn: string; count: number }> = [
    { id: 'all', labelEt: 'Kogu hooaeg', labelEn: 'All Season', count: counts.all },
    { id: 'spring', labelEt: 'Kevad', labelEn: 'Spring', count: counts.spring },
    { id: 'summer', labelEt: 'Suvi', labelEn: 'Summer', count: counts.summer },
    { id: 'autumn', labelEt: 'Sügis', labelEn: 'Autumn', count: counts.autumn }
  ];

  const activeWindow = activeWave === 'all' ? null : schedule.windows[activeWave];

  return (
    <div
      data-testid="seasonal_wave_switcher"
      className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] px-2.5 py-1.5 flex flex-col gap-1"
    >
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        <div
          role="tablist"
          aria-label={language === 'en' ? 'Seasonal planting waves' : 'Hooajalised külvilained'}
          className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-0.5 overflow-x-auto max-w-full"
        >
          {options.map((opt) => {
            const isActive = activeWave === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`wave_tab_${opt.id}`}
                onClick={() => onSelectWave(opt.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[44px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors ${
                  isActive
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <span>{language === 'en' ? opt.labelEn : opt.labelEt}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    isActive ? 'opacity-90' : 'text-[var(--kulv-text-muted,#5F675A)]'
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {canUndo && onUndo && (
            <button
              type="button"
              data-testid="wave_undo_btn"
              onClick={onUndo}
              className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{language === 'en' ? 'Undo' : 'Võta tagasi'}</span>
            </button>
          )}

          {activeWave !== 'all' && onClearWave && counts[activeWave] > 0 && (
            <button
              type="button"
              data-testid={`clear_wave_${activeWave}_btn`}
              onClick={() => onClearWave(activeWave)}
              className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[44px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-danger-text,#8C1D18)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>{language === 'en' ? 'Clear Wave' : 'Tühjenda laine'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact unboxed tabular seasonal window readout */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-tight">
        <div className="flex items-center gap-1 font-mono tabular-nums">
          <Calendar size={12} aria-hidden="true" className="text-[var(--kulv-primary,#4F6B45)] shrink-0" />
          {activeWindow ? (
            <span data-testid="active_wave_window_label">
              {language === 'en' ? activeWindow.labelEn : activeWindow.labelEt}: {activeWindow.startDate} –{' '}
              {activeWindow.endDate}
              {schedule.coverBoostDays > 0
                ? language === 'en'
                  ? ` · +${schedule.coverBoostDays}d cover boost`
                  : ` · +${schedule.coverBoostDays} p katte eelis`
                : ''}
            </span>
          ) : (
            <span data-testid="active_wave_window_label">
              {language === 'en'
                ? `Frost-free ${schedule.springFrostDate} – ${schedule.autumnFrostDate}`
                : `Öökülmavaba ${schedule.springFrostDate} – ${schedule.autumnFrostDate}`}
            </span>
          )}
        </div>
        <span className="hidden sm:inline text-[10.5px]">
          {activeWave === 'all'
            ? language === 'en'
              ? 'New plants → Summer wave'
              : 'Uued taimed → Suve laine'
            : language === 'en'
              ? 'Scoped to active wave'
              : 'Kehtib ainult sellele lainele'}
        </span>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { BedPlantingCell, GardenBed, Plant, SeasonWave } from '../../../types';
import { BedSuccessionSlot, EstonianRegionId } from '../../../types/rotation';
import {
  buildThreeWavePresetPlan,
  computeBedWaveWindows,
  filterPlantingsByWave,
  NORDIC_SUCCESSION_PRESETS,
  NordicSuccessionPreset,
  SEASON_WAVES,
  SmartRowPattern
} from '../../../logic/bedRowPlantingEngine';
import { ArrowRight, CalendarRange, Check, RotateCcw, Snowflake, Sparkles } from 'lucide-react';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';

interface SuccessionWaveTimelineProps {
  bed: GardenBed;
  allPlants: Plant[];
  regionId: EstonianRegionId;
  selectedYear: number;
  language: 'et' | 'en';
  onJumpToWave?: (wave: SeasonWave) => void;
  onApplyThreeWavePlan?: (
    plantings: BedPlantingCell[],
    slots: Array<Omit<BedSuccessionSlot, 'id'>>,
    presetTitle: string
  ) => void;
  canUndo?: boolean;
  onUndo?: () => void;
}

const MONTH_TICKS_ET = [
  { label: 'Apr', doy: 91 },
  { label: 'Mai', doy: 121 },
  { label: 'Jun', doy: 152 },
  { label: 'Jul', doy: 182 },
  { label: 'Aug', doy: 213 },
  { label: 'Sep', doy: 244 },
  { label: 'Okt', doy: 274 }
];

const MONTH_TICKS_EN = [
  { label: 'Apr', doy: 91 },
  { label: 'May', doy: 121 },
  { label: 'Jun', doy: 152 },
  { label: 'Jul', doy: 182 },
  { label: 'Aug', doy: 213 },
  { label: 'Sep', doy: 244 },
  { label: 'Oct', doy: 274 }
];

export const SuccessionWaveTimeline: React.FC<SuccessionWaveTimelineProps> = ({
  bed,
  allPlants,
  regionId,
  selectedYear,
  language,
  onJumpToWave,
  onApplyThreeWavePlan,
  canUndo = false,
  onUndo
}) => {
  const [pattern, setPattern] = useState<SmartRowPattern>('orthogonal');
  const [appliedPresetId, setAppliedPresetId] = useState<string | null>(null);

  const schedule = useMemo(() => computeBedWaveWindows(bed, regionId), [bed, regionId]);
  const totalSpan = Math.max(1, schedule.timelineEndDoy - schedule.timelineStartDoy);

  const toPct = (doy: number) => {
    const clamped = Math.max(schedule.timelineStartDoy, Math.min(schedule.timelineEndDoy, doy));
    return ((clamped - schedule.timelineStartDoy) / totalSpan) * 100;
  };

  const waveRows = useMemo(() => {
    return SEASON_WAVES.map((wave) => {
      const win = schedule.windows[wave];
      const wavePlantings = filterPlantingsByWave(bed.plantings, wave);
      const uniqueCrops = Array.from(
        new Map(wavePlantings.map((p) => [p.plantId, { plantId: p.plantId, name: p.plantName }])).values()
      );
      return {
        wave,
        win,
        count: wavePlantings.length,
        uniqueCrops,
        leftPct: toPct(win.startDoy),
        widthPct: Math.max(8, toPct(win.endDoy) - toPct(win.startDoy))
      };
    });
  }, [bed.plantings, schedule]);

  const springFrostPct = toPct(schedule.springFrostDoy);
  const autumnFrostPct = toPct(schedule.autumnFrostDoy);
  const monthTicks = language === 'en' ? MONTH_TICKS_EN : MONTH_TICKS_ET;

  const handleApplyPreset = (preset: NordicSuccessionPreset) => {
    if (!onApplyThreeWavePlan) return;
    const plan = buildThreeWavePresetPlan({
      bed,
      preset,
      allPlants,
      regionId,
      pattern,
      year: selectedYear,
      language
    });
    onApplyThreeWavePlan(
      plan.plantings,
      plan.successionSlots,
      language === 'en' ? preset.titleEn : preset.titleEt
    );
    setAppliedPresetId(preset.id);
  };

  return (
    <section
      data-testid="succession_wave_timeline"
      className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-3.5 flex flex-col gap-3.5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <h4 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
            <CalendarRange size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span>
              {language === 'en'
                ? `3-Wave Seasonal Succession Timeline (${selectedYear})`
                : `3-laineline järelkülvi ajajoon (${selectedYear})`}
            </span>
          </h4>
          <div className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5 flex items-center gap-1.5 flex-wrap">
            <Snowflake size={12} aria-hidden="true" className="text-[var(--kulv-primary,#4F6B45)] shrink-0" />
            <span>
              {language === 'en' ? 'Last spring frost' : 'Viimane kevadkülm'}: {schedule.springFrostDate} ·{' '}
              {language === 'en' ? 'First autumn frost' : 'Esimene sügiskülm'}: {schedule.autumnFrostDate}
              {schedule.coverBoostDays > 0
                ? language === 'en'
                  ? ` · +${schedule.coverBoostDays}d cover`
                  : ` · +${schedule.coverBoostDays} p kate`
                : ''}
            </span>
          </div>
        </div>

        {canUndo && onUndo && (
          <button
            type="button"
            data-testid="timeline_undo_btn"
            onClick={onUndo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>{language === 'en' ? 'Undo Plan' : 'Võta tagasi'}</span>
          </button>
        )}
      </div>

      {/* April–October Interactive Gantt Wave Tracks */}
      <div className="flex flex-col gap-2">
        {/* Month Axis */}
        <div className="relative h-5 border-b border-[var(--kulv-border,#C9BFA9)]/70">
          {monthTicks.map((m) => (
            <span
              key={m.label}
              style={{ left: `${toPct(m.doy)}%` }}
              className="absolute top-0 text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] -translate-x-1/2"
            >
              {m.label}
            </span>
          ))}
        </div>

        {/* Wave Track Rows */}
        <div className="relative flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/50">
          {/* Frost Reference Markers */}
          <div
            aria-hidden="true"
            style={{ left: `${springFrostPct}%` }}
            title={`${language === 'en' ? 'Last spring frost' : 'Viimane kevadkülm'}: ${schedule.springFrostDate}`}
            className="pointer-events-none absolute top-0 bottom-0 border-l border-dashed border-sky-600/60 dark:border-sky-400/50 z-10"
          />
          <div
            aria-hidden="true"
            style={{ left: `${autumnFrostPct}%` }}
            title={`${language === 'en' ? 'First autumn frost' : 'Esimene sügiskülm'}: ${schedule.autumnFrostDate}`}
            className="pointer-events-none absolute top-0 bottom-0 border-l border-dashed border-amber-700/60 dark:border-amber-400/50 z-10"
          />

          {waveRows.map((row) => {
            return (
              <button
                key={row.wave}
                type="button"
                data-testid={`timeline_wave_row_${row.wave}`}
                onClick={() => onJumpToWave?.(row.wave)}
                className="w-full text-left py-2.5 px-1 min-h-[44px] bg-transparent border-none cursor-pointer flex flex-col gap-1.5 hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/40 rounded-lg transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {language === 'en' ? row.win.labelEn : row.win.labelEt}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex items-center gap-1.5">
                    <span>
                      {row.win.startDate} – {row.win.endDate} · {row.count}{' '}
                      {language === 'en' ? 'plants' : 'taime'}
                    </span>
                    <ArrowRight size={12} aria-hidden="true" className="text-[var(--kulv-primary,#4F6B45)]" />
                  </span>
                </div>

                {/* Timeline Bar */}
                <div className="relative h-6 w-full rounded-md bg-[var(--kulv-surface-muted,#EFE6D4)]/65 overflow-hidden">
                  <div
                    style={{
                      left: `${row.leftPct}%`,
                      width: `${row.widthPct}%`
                    }}
                    className={`absolute top-0.5 bottom-0.5 rounded px-2 flex items-center gap-1.5 text-[11px] font-medium overflow-hidden ${
                      row.count > 0
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                        : 'border border-dashed border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/80 text-[var(--kulv-text-muted,#5F675A)]'
                    }`}
                  >
                    {row.uniqueCrops.length > 0 ? (
                      <span className="inline-flex items-center gap-1.5 truncate">
                        {row.uniqueCrops.map((crop, idx) => (
                          <span key={crop.plantId} className="inline-flex items-center gap-1 shrink-0">
                            <span
                              className="w-4 h-4 rounded-full bg-[#FFFDF8] inline-flex items-center justify-center shrink-0"
                              aria-hidden="true"
                            >
                              <BotanicalPlantIcon
                                plantId={crop.plantId}
                                plantName={crop.name}
                                size={12}
                                className="dark:brightness-100"
                              />
                            </span>
                            <span>
                              {crop.name}
                              {idx < row.uniqueCrops.length - 1 ? ',' : ''}
                            </span>
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="truncate">
                        {language === 'en'
                          ? 'Empty wave — click to plan'
                          : 'Tühi laine — klõpsa planeerimiseks'}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Curated Nordic 3-Wave Succession Presets */}
      <div className="pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
            <Sparkles size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span>
              {language === 'en'
                ? 'Nordic 3-Wave Succession Presets'
                : 'Põhjamaised 3-lainelised järelkülvikavad'}
            </span>
          </div>

          <div
            role="group"
            aria-label={language === 'en' ? 'Preset row pattern' : 'Kava istutusmuster'}
            className="inline-flex rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-0.5"
          >
            <button
              type="button"
              aria-pressed={pattern === 'orthogonal'}
              onClick={() => setPattern('orthogonal')}
              className={`px-2.5 py-1 min-h-[36px] rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none ${
                pattern === 'orthogonal'
                  ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {language === 'en' ? 'Rows' : 'Read'}
            </button>
            <button
              type="button"
              aria-pressed={pattern === 'staggered'}
              onClick={() => setPattern('staggered')}
              className={`px-2.5 py-1 min-h-[36px] rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none ${
                pattern === 'staggered'
                  ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {language === 'en' ? 'Staggered' : 'Kolmnurk'}
            </button>
          </div>
        </div>

        <div className="flex flex-col divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
          {NORDIC_SUCCESSION_PRESETS.map((preset) => {
            const pSpring = allPlants.find((p) => p.id === preset.waves.spring);
            const pSummer = allPlants.find((p) => p.id === preset.waves.summer);
            const pAutumn = allPlants.find((p) => p.id === preset.waves.autumn);
            const isApplied = appliedPresetId === preset.id;

            return (
              <div
                key={preset.id}
                className="py-2.5 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                    {language === 'en' ? preset.titleEn : preset.titleEt}
                  </div>
                  <div className="text-xs text-[var(--kulv-text,#2A2E24)] mt-0.5 font-medium flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <BotanicalPlantIcon
                        plantId={pSpring?.id ?? preset.waves.spring}
                        plantName={pSpring?.name ?? preset.waves.spring}
                        size={15}
                      />
                      <span>{pSpring ? pSpring.name : preset.waves.spring}</span>
                    </span>
                    <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">→</span>
                    <span className="inline-flex items-center gap-1">
                      <BotanicalPlantIcon
                        plantId={pSummer?.id ?? preset.waves.summer}
                        plantName={pSummer?.name ?? preset.waves.summer}
                        size={15}
                      />
                      <span>{pSummer ? pSummer.name : preset.waves.summer}</span>
                    </span>
                    <span aria-hidden="true" className="text-[var(--kulv-text-muted,#5F675A)]">→</span>
                    <span className="inline-flex items-center gap-1">
                      <BotanicalPlantIcon
                        plantId={pAutumn?.id ?? preset.waves.autumn}
                        plantName={pAutumn?.name ?? preset.waves.autumn}
                        size={15}
                      />
                      <span>{pAutumn ? pAutumn.name : preset.waves.autumn}</span>
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
                    {language === 'en' ? preset.summaryEn : preset.summaryEt}
                  </div>
                </div>

                {onApplyThreeWavePlan && (
                  <button
                    type="button"
                    data-testid={`apply_3wave_preset_${preset.id}`}
                    onClick={() => handleApplyPreset(preset)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isApplied ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        <span>{language === 'en' ? 'Applied' : 'Rakendatud'}</span>
                      </>
                    ) : (
                      <span>{language === 'en' ? 'Apply 3-Wave Plan' : 'Rakenda 3 lainet'}</span>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

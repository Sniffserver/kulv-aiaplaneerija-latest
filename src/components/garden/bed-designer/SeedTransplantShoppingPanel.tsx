import React, { useMemo, useState } from 'react';
import { GardenBed, Plant, SeasonWaveFilter } from '../../../types';
import { useCropRotationStore } from '../../../stores/cropRotationStore';
import {
  buildSeedShoppingReport,
  downloadSeedShoppingCsv,
  formatSeedShoppingClipboardText,
  SeedActionType,
  SeedBufferPct,
  SeedShoppingMethodFilter
} from '../../../logic/seedTransplantShoppingEngine';
import {
  CalendarClock,
  Check,
  ClipboardList,
  Download,
  Package,
  Sprout
} from 'lucide-react';

interface SeedTransplantShoppingPanelProps {
  activeBed?: GardenBed;
  allBeds: GardenBed[];
  allPlants: Plant[];
  language: 'et' | 'en';
  defaultScope?: 'bed' | 'yard';
  showScopeToggle?: boolean;
}

const BUFFER_OPTIONS: SeedBufferPct[] = [10, 20, 35];

export const SeedTransplantShoppingPanel: React.FC<SeedTransplantShoppingPanelProps> = ({
  activeBed,
  allBeds,
  allPlants,
  language,
  defaultScope = 'bed',
  showScopeToggle = true
}) => {
  const isEn = language === 'en';
  const selectedRegion = useCropRotationStore((s) => s.selectedRegion);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);

  const [scope, setScope] = useState<'bed' | 'yard'>(activeBed ? defaultScope : 'yard');
  const [waveFilter, setWaveFilter] = useState<SeasonWaveFilter>('all');
  const [methodFilter, setMethodFilter] = useState<SeedShoppingMethodFilter>('all');
  const [bufferPct, setBufferPct] = useState<SeedBufferPct>(20);
  const [viewTab, setViewTab] = useState<'ledger' | 'schedule'>('ledger');
  const [copyState, setCopyState] = useState<'idle' | 'copied'>('idle');

  const scopedBeds = useMemo(() => {
    if (scope === 'bed' && activeBed) {
      return [activeBed];
    }
    return allBeds.length > 0 ? allBeds : activeBed ? [activeBed] : [];
  }, [scope, activeBed, allBeds]);

  const report = useMemo(
    () =>
      buildSeedShoppingReport({
        beds: scopedBeds,
        allPlants,
        regionId: selectedRegion,
        year: selectedYear,
        scope,
        waveFilter,
        methodFilter,
        bufferPct
      }),
    [scopedBeds, allPlants, selectedRegion, selectedYear, scope, waveFilter, methodFilter, bufferPct]
  );

  const handleDownloadCsv = () => {
    downloadSeedShoppingCsv(report, language);
  };

  const handleCopyList = async () => {
    const text = formatSeedShoppingClipboardText(report, language);
    let copied = false;

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied && typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        copied = true;
      } catch {
        copied = false;
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (copied) {
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2400);
    }
  };

  const actionLabel = (action: SeedActionType): string => {
    if (action === 'indoor_sow') return isEn ? 'Start Indoors' : 'Külv toas';
    if (action === 'transplant_out') return isEn ? 'Transplant Out' : 'Istutus õue';
    if (action === 'plant_sets') return isEn ? 'Plant Sets' : 'Mahapanek';
    return isEn ? 'Direct Sow' : 'Otsekülv';
  };

  const waveLabel = (w: SeasonWaveFilter): string => {
    if (w === 'all') return isEn ? 'All Waves' : 'Kõik lained';
    if (w === 'spring') return isEn ? 'Spring' : 'Kevad';
    if (w === 'summer') return isEn ? 'Summer' : 'Suvi';
    return isEn ? 'Autumn' : 'Sügis';
  };

  return (
    <section
      data-testid="seed_transplant_shopping_panel"
      aria-label={isEn ? 'Seed and transplant shopping list' : 'Seemne- ja istikunimekiri'}
      className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
    >
      {/* Header Row: Title, Scope Toggle, Export Controls */}
      <div className="px-3.5 py-3 border-b border-[var(--kulv-border,#C9BFA9)]/80 flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h4 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
            <Sprout size={15} className="text-[var(--kulv-primary,#385A40)] shrink-0" aria-hidden="true" />
            <span>{isEn ? 'Seed & Transplant Shopping List' : 'Seemne- ja istikunimekiri'}</span>
          </h4>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? report.regionLabelEn : report.regionLabelEt}
            {' · '}
            {report.year}
            {' · '}
            +{report.bufferPct}% {isEn ? 'germination buffer' : 'idanemisvaru'}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {showScopeToggle && activeBed && (
            <div
              role="group"
              aria-label={isEn ? 'Shopping list scope' : 'Nimekirja ulatus'}
              className="inline-flex items-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 p-0.5"
            >
              <button
                type="button"
                data-testid="seed_scope_bed_btn"
                aria-pressed={scope === 'bed'}
                onClick={() => setScope('bed')}
                className={`px-2.5 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors ${
                  scope === 'bed'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {isEn ? 'Current Bed' : 'Valitud peenar'}
              </button>
              <button
                type="button"
                data-testid="seed_scope_yard_btn"
                aria-pressed={scope === 'yard'}
                onClick={() => setScope('yard')}
                className={`px-2.5 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors ${
                  scope === 'yard'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {isEn ? `Entire Yard (${Math.max(1, allBeds.length)})` : `Kogu aed (${Math.max(1, allBeds.length)})`}
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="seed_copy_list_btn"
            disabled={report.items.length === 0}
            onClick={handleCopyList}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
          >
            {copyState === 'copied' ? (
              <>
                <Check size={14} className="text-[var(--kulv-primary,#385A40)]" aria-hidden="true" />
                <span>{isEn ? 'Copied' : 'Kopeeritud'}</span>
              </>
            ) : (
              <>
                <ClipboardList size={14} aria-hidden="true" />
                <span>{isEn ? 'Copy List' : 'Kopeeri nimekiri'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="seed_download_csv_btn"
            disabled={report.items.length === 0}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
          >
            <Download size={14} aria-hidden="true" />
            <span>{isEn ? 'Download CSV' : 'Laadi CSV'}</span>
          </button>
        </div>
      </div>

      {/* Filters & Buffer Strip */}
      <div className="px-3.5 py-2.5 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex items-center justify-between gap-2.5 flex-wrap bg-[var(--kulv-bg,#FAF6ED)]/40">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['all', 'spring', 'summer', 'autumn'] as SeasonWaveFilter[]).map((w) => (
            <button
              key={w}
              type="button"
              data-testid={`seed_wave_filter_${w}`}
              aria-pressed={waveFilter === w}
              onClick={() => setWaveFilter(w)}
              className={`px-2.5 py-1.5 min-h-[36px] rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                waveFilter === w
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {waveLabel(w)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            aria-label={isEn ? 'Propagation method filter' : 'Kasvatusviisi filter'}
            data-testid="seed_method_filter_select"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as SeedShoppingMethodFilter)}
            className="px-2.5 py-1.5 min-h-[36px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)]"
          >
            <option value="all">{isEn ? 'All Methods' : 'Kõik viisid'}</option>
            <option value="indoor_transplant">{isEn ? 'Indoor Starts' : 'Ettekasvatus'}</option>
            <option value="direct_sow">{isEn ? 'Direct Sow' : 'Otsekülv'}</option>
            <option value="sets_tubers">{isEn ? 'Sets & Tubers' : 'Tippsibul / küüned'}</option>
          </select>

          <div
            role="group"
            aria-label={isEn ? 'Germination safety buffer' : 'Idanemise ohutusvaru'}
            className="inline-flex items-center rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
          >
            {BUFFER_OPTIONS.map((pct) => (
              <button
                key={pct}
                type="button"
                data-testid={`seed_buffer_${pct}`}
                aria-pressed={bufferPct === pct}
                onClick={() => setBufferPct(pct)}
                className={`px-2 py-1.5 min-h-[36px] text-xs font-mono tabular-nums font-bold border-none cursor-pointer transition-colors ${
                  bufferPct === pct
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                +{pct}%
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4-Column Summary KPI Strip (Hairline Divided) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--kulv-border,#C9BFA9)]/60 border-b border-[var(--kulv-border,#C9BFA9)]/80">
        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Planned Plants' : 'Taimi kokku'}
          </div>
          <div
            data-testid="seed_kpi_total_plants"
            className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {report.totalPlants}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {report.uniqueCropCount} {isEn ? 'crops' : 'kultuuri'} · {report.plantedBedCount}/{report.bedCount}{' '}
            {isEn ? 'beds' : 'peenart'}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Seed Packets' : 'Seemnepakid'}
          </div>
          <div
            data-testid="seed_kpi_total_packets"
            className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {report.totalSeedPackets} {isEn ? 'pkts' : 'pakki'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {report.totalBufferedSeeds} {isEn ? 'seeds w/ buffer' : 'seemet varuga'}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Indoor Seedlings' : 'Istikud toas'}
          </div>
          <div
            data-testid="seed_kpi_total_plugs"
            className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {report.totalSeedlingPlugs} {isEn ? 'plugs' : 'istikut'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {report.estimatedTrays40Cell > 0
              ? `~${report.estimatedTrays40Cell} × 40-${isEn ? 'cell tray' : 'kassett'}`
              : isEn
                ? 'No indoor trays'
                : 'Ettekasvatuseta'}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Sets & Tubers' : 'Tippsibul / küüned'}
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5">
            {report.totalSetsOrTubers} {isEn ? 'pcs' : 'tk'}
          </div>
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Garlic, sets, potatoes' : 'Küüslauk, sibul, kartul'}
          </div>
        </div>
      </div>

      {/* View Switcher: Shopping Ledger vs Start Dates Schedule */}
      <div className="px-3.5 pt-2.5 border-b border-[var(--kulv-border,#C9BFA9)]/60 flex items-center gap-4">
        <button
          type="button"
          data-testid="seed_tab_ledger"
          aria-pressed={viewTab === 'ledger'}
          onClick={() => setViewTab('ledger')}
          className={`inline-flex items-center gap-1.5 pb-2.5 text-xs font-bold border-b-2 bg-transparent border-t-0 border-x-0 cursor-pointer whitespace-nowrap transition-colors ${
            viewTab === 'ledger'
              ? 'border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-primary,#385A40)]'
              : 'border-transparent text-[var(--kulv-text-muted,#5F675A)]'
          }`}
        >
          <Package size={14} aria-hidden="true" />
          <span>
            {isEn ? `Shopping Ledger (${report.items.length})` : `Ostunimekiri (${report.items.length})`}
          </span>
        </button>

        <button
          type="button"
          data-testid="seed_tab_schedule"
          aria-pressed={viewTab === 'schedule'}
          onClick={() => setViewTab('schedule')}
          className={`inline-flex items-center gap-1.5 pb-2.5 text-xs font-bold border-b-2 bg-transparent border-t-0 border-x-0 cursor-pointer whitespace-nowrap transition-colors ${
            viewTab === 'schedule'
              ? 'border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-primary,#385A40)]'
              : 'border-transparent text-[var(--kulv-text-muted,#5F675A)]'
          }`}
        >
          <CalendarClock size={14} aria-hidden="true" />
          <span>
            {isEn
              ? `Start Dates Schedule (${report.schedule.length})`
              : `Külvi- ja istutusajad (${report.schedule.length})`}
          </span>
        </button>
      </div>

      {/* Main Ledger / Schedule Body */}
      {report.items.length === 0 ? (
        <div
          data-testid="seed_shopping_empty_state"
          className="px-3.5 py-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)]"
        >
          {isEn
            ? 'No planted crops match the current scope and filters. Place plants in your beds or apply a 3-Wave Succession Preset to calculate seed packets and indoor start dates.'
            : 'Valitud vaates ja filtritega istutatud kultuure veel pole. Lisa peenardesse taimed või kasuta 3-laine järelkülvi malli seemnepakke ja ettekasvatusaegu arvutamiseks.'}
        </div>
      ) : viewTab === 'ledger' ? (
        <div className="px-3.5 py-2.5 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/70 text-[11px] text-[var(--kulv-text-muted,#5F675A)] text-left">
                <th className="py-1.5 pr-2 font-semibold">{isEn ? 'Crop & Beds' : 'Kultuur ja peenrad'}</th>
                <th className="py-1.5 px-2 font-semibold text-right">{isEn ? 'Plants' : 'Taimi'}</th>
                <th className="py-1.5 px-2 font-semibold text-right">
                  {isEn ? `Qty (+${report.bufferPct}%)` : `Kogus (+${report.bufferPct}%)`}
                </th>
                <th className="py-1.5 px-2 font-semibold text-right">{isEn ? 'Buy Est.' : 'Osta'}</th>
                <th className="py-1.5 pl-2 font-semibold text-right">{isEn ? 'Key Dates' : 'Kuupäevad'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/40">
              {report.items.map((item) => {
                const name = isEn ? item.plantNameEn : item.plantName;
                const methodText =
                  item.method === 'indoor_transplant'
                    ? isEn
                      ? 'Indoor start'
                      : 'Ettekasvatus'
                    : item.method === 'sets_tubers'
                      ? isEn
                        ? 'Sets / cloves'
                        : 'Tippsibul / küüned'
                      : isEn
                        ? 'Direct sow'
                        : 'Otsekülv';

                return (
                  <tr key={item.plantId} data-testid={`seed_ledger_row_${item.plantId}`}>
                    <td className="py-2 pr-2 text-[var(--kulv-text,#2A2E24)]">
                      <div className="font-bold flex items-center gap-1.5">
                        <span aria-hidden="true">{item.plantIcon}</span>
                        <span>{name}</span>
                      </div>
                      <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                        {methodText} · {item.bedNames.join(', ')}
                      </div>
                    </td>

                    <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                      {item.totalPlants}
                    </td>

                    <td className="py-2 px-2 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                      {item.method === 'sets_tubers'
                        ? `${item.bufferedQuantity} ${isEn ? 'pcs' : 'tk'}`
                        : item.method === 'indoor_transplant'
                          ? `${item.seedlingPlugs} ${isEn ? 'plugs' : 'ist.'} / ${item.bufferedQuantity} s`
                          : `${item.bufferedQuantity} ${isEn ? 'seeds' : 'seemet'}`}
                    </td>

                    <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                      {item.packetsNeeded > 0 ? (
                        <div>
                          <span>
                            {item.packetsNeeded} {isEn ? 'pkt' : 'pakk'}
                          </span>
                          <div className="text-[10px] font-normal text-[var(--kulv-text-muted,#5F675A)]">
                            {item.seedsPerPacket}/{isEn ? 'pkt' : 'pk'}
                          </div>
                        </div>
                      ) : (
                        <span>
                          {item.bufferedQuantity} {isEn ? 'pcs' : 'tk'}
                        </span>
                      )}
                    </td>

                    <td className="py-2 pl-2 text-right font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                      {item.earliestIndoorStart ? (
                        <div>
                          <div className="font-semibold text-[var(--kulv-primary,#385A40)]">
                            {isEn ? 'In:' : 'Toas:'}{' '}
                            {isEn ? item.earliestIndoorStart.labelEn : item.earliestIndoorStart.labelEt}
                          </div>
                          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                            {isEn ? 'Out:' : 'Õue:'}{' '}
                            {isEn ? item.earliestOutdoorAction.labelEn : item.earliestOutdoorAction.labelEt}
                          </div>
                        </div>
                      ) : (
                        <span>
                          {isEn ? item.earliestOutdoorAction.labelEn : item.earliestOutdoorAction.labelEt}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          data-testid="seed_schedule_table"
          className="px-3.5 py-2.5 overflow-x-auto"
        >
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/70 text-[11px] text-[var(--kulv-text-muted,#5F675A)] text-left">
                <th className="py-1.5 pr-2 font-semibold">{isEn ? 'Date' : 'Kuupäev'}</th>
                <th className="py-1.5 px-2 font-semibold">{isEn ? 'Action' : 'Tegevus'}</th>
                <th className="py-1.5 px-2 font-semibold">{isEn ? 'Crop & Bed' : 'Kultuur ja peenar'}</th>
                <th className="py-1.5 pl-2 font-semibold text-right">{isEn ? 'Quantity' : 'Kogus'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/40">
              {report.schedule.map((step) => {
                const name = isEn ? step.plantNameEn : step.plantName;
                const unit =
                  step.unitKind === 'plugs'
                    ? isEn
                      ? 'plugs'
                      : 'istikut'
                    : step.unitKind === 'sets'
                      ? isEn
                        ? 'pcs'
                        : 'tk'
                      : isEn
                        ? 'seeds'
                        : 'seemet';
                return (
                  <tr key={step.id}>
                    <td className="py-2 pr-2 font-mono tabular-nums font-bold text-[var(--kulv-primary,#385A40)] whitespace-nowrap">
                      {isEn ? step.actionDate.labelEn : step.actionDate.labelEt}
                    </td>
                    <td className="py-2 px-2 font-semibold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                      {actionLabel(step.actionType)}
                    </td>
                    <td className="py-2 px-2 text-[var(--kulv-text,#2A2E24)]">
                      <span aria-hidden="true">{step.plantIcon}</span>{' '}
                      <span className="font-semibold">{name}</span>
                      <span className="text-[var(--kulv-text-muted,#5F675A)]"> · {step.bedName}</span>
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                      {step.quantity} {unit}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

import React, { useMemo, useState } from 'react';
import { GardenBed } from '../../../types';
import {
  buildYardMaterialsBom,
  downloadYardBomCsv,
  formatYardBomShoppingList
} from '../../../logic/yardMaterialsBomEngine';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  Droplets,
  Hammer,
  Layers,
  Shield
} from 'lucide-react';
import { EstonianSeedStoreLinks } from '../../monetization/EstonianSeedStoreLinks';

interface YardMaterialsBomPanelProps {
  activeBed: GardenBed;
  allBeds: GardenBed[];
  language: 'et' | 'en';
}

export const YardMaterialsBomPanel: React.FC<YardMaterialsBomPanelProps> = ({
  activeBed,
  allBeds,
  language
}) => {
  const isEn = language === 'en';
  const [scope, setScope] = useState<'bed' | 'yard'>('bed');
  const [showPerBed, setShowPerBed] = useState(true);
  const [copyState, setCopyState] = useState<'idle' | 'copied'>('idle');

  const scopedBeds = useMemo(() => {
    if (scope === 'yard' && allBeds.length > 0) {
      return allBeds;
    }
    return [activeBed];
  }, [scope, allBeds, activeBed]);

  const report = useMemo(() => buildYardMaterialsBom(scopedBeds, scope), [scopedBeds, scope]);

  const handleDownloadCsv = () => {
    downloadYardBomCsv(report, language);
  };

  const handleCopyShoppingList = async () => {
    const text = formatYardBomShoppingList(report, language);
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

  const totalCovers =
    report.covers.coldFrames + report.covers.greenhouses + report.covers.fleeceTunnels;

  return (
    <section
      data-testid="yard_materials_bom_panel"
      aria-label={isEn ? 'Materials and soil bill of materials' : 'Materjalide ja mulla ostunimekiri'}
      className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
    >
      {/* Header: Scope Toggle + Export Actions */}
      <div className="px-3.5 py-3 border-b border-[var(--kulv-border,#C9BFA9)]/80 flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h4 className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
            {isEn ? 'Materials & Soil List' : 'Materjalide nimekiri'}
          </h4>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {report.bedCount} {isEn ? (report.bedCount === 1 ? 'bed' : 'beds') : report.bedCount === 1 ? 'peenar' : 'peenart'}
            {' · '}
            {report.totalNetAreaM2.toFixed(2)} m² {isEn ? 'net soil' : 'kasvupinda'}
            {report.totalCutoutCount > 0 &&
              ` · -${report.totalCutoutAreaM2.toFixed(2)} m² (${report.totalCutoutCount} ${
                isEn ? 'cutouts' : 'ava'
              })`}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Scope Segmented Switch */}
          <div
            role="group"
            aria-label={isEn ? 'Materials list scope' : 'Materjalide nimekirja ulatus'}
            className="inline-flex items-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 p-0.5"
          >
            <button
              type="button"
              data-testid="bom_scope_bed_btn"
              aria-pressed={scope === 'bed'}
              onClick={() => setScope('bed')}
              className={`px-3 py-1.5 min-h-[44px] sm:min-h-[34px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                scope === 'bed'
                  ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {isEn ? 'Current Bed' : 'Valitud peenar'}
            </button>
            <button
              type="button"
              data-testid="bom_scope_yard_btn"
              aria-pressed={scope === 'yard'}
              onClick={() => setScope('yard')}
              className={`px-3 py-1.5 min-h-[44px] sm:min-h-[34px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                scope === 'yard'
                  ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              {isEn ? `Entire Yard (${Math.max(1, allBeds.length)})` : `Kogu aed (${Math.max(1, allBeds.length)})`}
            </button>
          </div>

          {/* Copy Shopping List */}
          <button
            type="button"
            data-testid="bom_copy_list_btn"
            onClick={handleCopyShoppingList}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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

          {/* Download RFC 4180 CSV */}
          <button
            type="button"
            data-testid="bom_download_csv_btn"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Download size={14} aria-hidden="true" />
            <span>{isEn ? 'Download CSV' : 'Laadi CSV'}</span>
          </button>
        </div>
      </div>

      {/* Key Totals Strip (Hairline Divided, Zero Nested Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--kulv-border,#C9BFA9)]/60 border-b border-[var(--kulv-border,#C9BFA9)]/80 bg-[var(--kulv-bg,#FAF6ED)]/55">
        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Soil & Organic Fill' : 'Muld ja täide'}
          </div>
          <div
            data-testid="bom_total_soil_liters"
            className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {report.totalSoilLiters} L · {report.totalSoilM3.toFixed(2)} m³
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            ~{report.totalBags50L} × 50L · ~{report.totalWheelbarrows80L} {isEn ? 'barrows' : 'käru'}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Wall & Retaining' : 'Seinad ja tugimüürid'}
          </div>
          <div
            data-testid="bom_total_wall_area"
            className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {report.totalWallSurfaceM2.toFixed(2)} m²
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {report.totalWallLinearM.toFixed(2)} m {isEn ? 'total run' : 'jooksvat m'}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Drip / Soaker Line' : 'Tilk- / imbvoolik'}
          </div>
          <div
            data-testid="bom_total_irrigation_m"
            className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {report.totalIrrigationLengthM > 0 ? `${report.totalIrrigationLengthM.toFixed(1)} m` : '0 m'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {report.irrigatedBedCount} {isEn ? 'irrigated' : 'kastetavat'}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Protective Covers' : 'Kaitsekatted'}
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5">
            {totalCovers} {isEn ? 'units' : 'tk'}
          </div>
          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
            {totalCovers > 0
              ? [
                  report.covers.coldFrames > 0
                    ? `${report.covers.coldFrames} ${isEn ? 'cold frame' : 'külmraam'}`
                    : null,
                  report.covers.greenhouses > 0
                    ? `${report.covers.greenhouses} ${isEn ? 'greenhouse' : 'kasvuhoone'}`
                    : null,
                  report.covers.fleeceTunnels > 0
                    ? `${report.covers.fleeceTunnels} ${isEn ? 'fleece' : 'katteloor'}`
                    : null
                ]
                  .filter(Boolean)
                  .join(' · ')
              : isEn
                ? 'Open-air beds'
                : 'Avamaapeenrad'}
          </div>
        </div>
      </div>

      {/* Ledger Tables */}
      <div className="divide-y divide-[var(--kulv-border,#C9BFA9)]/70">
        {/* 1. Soil & Organic Fill Table */}
        <div className="px-3.5 py-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)] mb-2">
            <Layers size={14} className="text-[var(--kulv-primary,#385A40)]" aria-hidden="true" />
            <span>{isEn ? 'Soil & Organic Fill Layers' : 'Mulla- ja täitekihid'}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/70 text-[11px] text-[var(--kulv-text-muted,#5F675A)] text-left">
                  <th className="py-1.5 pr-2 font-semibold">{isEn ? 'Layer' : 'Kiht'}</th>
                  <th className="py-1.5 px-2 font-semibold text-right">{isEn ? 'Volume' : 'Maht'}</th>
                  <th className="py-1.5 px-2 font-semibold text-right">{isEn ? '50 L Bags' : '50 L kotid'}</th>
                  <th className="py-1.5 pl-2 font-semibold text-right">{isEn ? '80 L Barrows' : '80 L kärud'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/40">
                {report.soilLayers.map((layer) => (
                  <tr key={layer.type}>
                    <td className="py-1.5 pr-2 font-medium text-[var(--kulv-text,#2A2E24)]">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/15"
                          style={{ backgroundColor: layer.color }}
                          aria-hidden="true"
                        />
                        <span>{isEn ? layer.labelEn : layer.labelEt}</span>
                      </span>
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                      {layer.volumeLiters} L ({layer.volumeM3.toFixed(2)} m³)
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                      {layer.bags50L}
                    </td>
                    <td className="py-1.5 pl-2 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                      {layer.wheelbarrows80L}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 2. Wall & Structural Materials Table */}
        <div className="px-3.5 py-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-text,#2A2E24)] mb-2">
            <Hammer size={14} className="text-[var(--kulv-primary,#385A40)]" aria-hidden="true" />
            <span>{isEn ? 'Walls, Retaining & Glazing' : 'Seinad, tugimüürid ja klaas'}</span>
          </div>

          {report.wallMaterials.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/70 text-[11px] text-[var(--kulv-text-muted,#5F675A)] text-left">
                    <th className="py-1.5 pr-2 font-semibold">{isEn ? 'Material' : 'Materjal'}</th>
                    <th className="py-1.5 px-2 font-semibold text-right">{isEn ? 'Surface' : 'Pindala'}</th>
                    <th className="py-1.5 px-2 font-semibold text-right">{isEn ? 'Perimeter Run' : 'Ümbermõõt'}</th>
                    <th className="py-1.5 pl-2 font-semibold text-right">{isEn ? 'Est. Boards' : 'Laudu (~2m)'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/40">
                  {report.wallMaterials.map((wall) => (
                    <tr key={wall.material}>
                      <td className="py-1.5 pr-2 font-medium text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? wall.labelEn : wall.labelEt}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                        {wall.wallSurfaceAreaM2.toFixed(2)} m²
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                        {wall.linearRunM.toFixed(2)} m
                      </td>
                      <td className="py-1.5 pl-2 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                        {wall.estimatedBoards2m > 0 ? `~${wall.estimatedBoards2m}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? 'Unframed ground or mounded bed — no rigid wall framing required.'
                : 'Raamita maapinna- või kühmpeenar — eraldi seinamaterjali pole vaja.'}
            </p>
          )}
        </div>

        {/* 3. Irrigation & Covers Summary */}
        <div className="px-3.5 py-3 flex items-center justify-between gap-3 flex-wrap text-xs">
          <div className="flex items-center gap-2 text-[var(--kulv-text,#2A2E24)]">
            <Droplets size={14} className="text-[#2B7A9E] shrink-0" aria-hidden="true" />
            <span>
              <strong>{isEn ? 'Irrigation:' : 'Kastmine:'}</strong>{' '}
              {report.totalIrrigationLengthM > 0
                ? isEn
                  ? `${report.totalIrrigationLengthM.toFixed(1)} m drip/soaker line (${report.irrigatedBedCount} beds, 35 cm spacing + 10%)`
                  : `${report.totalIrrigationLengthM.toFixed(1)} m tilk-/imbvoolikut (${report.irrigatedBedCount} peenart, 35 cm vahe + 10%)`
                : isEn
                  ? 'Manual watering (no drip lines enabled)'
                  : 'Käsitsi kastmine (tilkvoolikut pole lisatud)'}
            </span>
          </div>

          {totalCovers > 0 && (
            <div className="flex items-center gap-1.5 font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
              <Shield size={13} aria-hidden="true" />
              <span>
                {report.covers.coldFrames > 0 &&
                  `${report.covers.coldFrames} ${isEn ? 'cold frame' : 'külmraam'}`}
                {report.covers.coldFrames > 0 && (report.covers.greenhouses > 0 || report.covers.fleeceTunnels > 0)
                  ? ' · '
                  : ''}
                {report.covers.greenhouses > 0 &&
                  `${report.covers.greenhouses} ${isEn ? 'greenhouse' : 'kasvuhoone'}`}
                {report.covers.greenhouses > 0 && report.covers.fleeceTunnels > 0 ? ' · ' : ''}
                {report.covers.fleeceTunnels > 0 &&
                  `${report.covers.fleeceTunnels} ${isEn ? 'fleece' : 'katteloor'}`}
              </span>
            </div>
          )}
        </div>

        {/* 4. Per-Bed Breakdown (Yard Mode) */}
        {scope === 'yard' && report.perBed.length > 0 && (
          <div className="px-3.5 py-3">
            <button
              type="button"
              data-testid="bom_toggle_per_bed_btn"
              onClick={() => setShowPerBed((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-bold text-[var(--kulv-text,#2A2E24)] bg-transparent border-none p-0 cursor-pointer min-h-[44px] sm:min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] rounded-md"
            >
              <span>
                {isEn
                  ? `Per-Bed Breakdown (${report.perBed.length})`
                  : `Jaotus peenarde kaupa (${report.perBed.length})`}
              </span>
              {showPerBed ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
            </button>

            {showPerBed && (
              <div className="overflow-x-auto mt-2">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/70 text-[11px] text-[var(--kulv-text-muted,#5F675A)] text-left">
                      <th className="py-1.5 pr-2 font-semibold">{isEn ? 'Bed' : 'Peenar'}</th>
                      <th className="py-1.5 px-2 font-semibold text-right">{isEn ? 'Net Area' : 'Pindala'}</th>
                      <th className="py-1.5 px-2 font-semibold text-right">{isEn ? 'Soil Fill' : 'Muld'}</th>
                      <th className="py-1.5 pl-2 font-semibold text-right">{isEn ? 'Wall' : 'Sein'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/40">
                    {report.perBed.map((row) => (
                      <tr key={row.bedId}>
                        <td className="py-1.5 pr-2 text-[var(--kulv-text,#2A2E24)]">
                          <div className="font-semibold">{row.bedName}</div>
                          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                            {isEn ? row.structureLabelEn : row.structureLabelEt}
                            {row.cutoutCount > 0 &&
                              ` · -${row.cutoutAreaM2.toFixed(2)} m² (${row.cutoutCount} ${
                                isEn ? 'cutout' : 'ava'
                              })`}
                          </div>
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                          {row.netAreaM2.toFixed(2)} m²
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                          {row.totalVolumeLiters} L
                        </td>
                        <td className="py-1.5 pl-2 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                          {row.wallSurfaceAreaM2 > 0 ? `${row.wallSurfaceAreaM2.toFixed(2)} m²` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 5. High-Ticket Estonian Materials & Soil Store Links */}
        <div
          data-testid="bom_affiliate_materials_section"
          className="px-3.5 py-3"
        >
          <EstonianSeedStoreLinks
            cropQuery={report.totalWallSurfaceM2 > 0 ? 'kõrgpeenar kasvuturvas' : 'kasvuturvas kompost'}
            language={language}
            medium="yard_bom"
            category="materials"
            storeIds={['bauhof', 'krauta', 'gardest']}
            useAffiliateRedirect
            headingOverride={
              isEn
                ? 'Check soil, compost & raised-bed timber prices in Estonia'
                : 'Vaata mulla, komposti ja kõrgpeenra materjalide hindu Eestis'
            }
          />
        </div>
      </div>
    </section>
  );
};

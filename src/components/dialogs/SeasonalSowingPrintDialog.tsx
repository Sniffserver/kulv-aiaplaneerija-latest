import React, { useEffect, useRef, useState } from 'react';
import { Plant, GardenBed } from '../../types';
import { generateSeasonalSowingCSV } from '../../logic/csvExport';
import { ESTONIAN_REGIONS, EstonianFrostEngine } from '../../logic/estonianFrostEngine';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { Printer, Download, X, Calendar, Sprout, ShieldCheck, Snowflake, Sun, Home, Leaf } from 'lucide-react';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';

type SowingFilterId = 'all' | 'indoor' | 'direct' | 'transplant';

interface SeasonalSowingPrintDialogProps {
  isOpen: boolean;
  onClose: () => void;
  plants: Plant[];
  beds: GardenBed[];
  language?: 'et' | 'en';
}

export const SeasonalSowingPrintDialog: React.FC<SeasonalSowingPrintDialogProps> = ({
  isOpen,
  onClose,
  plants,
  beds,
  language = 'et'
}) => {
  const { selectedRegion } = useCropRotationStore();
  const regionProfile = ESTONIAN_REGIONS[selectedRegion] || ESTONIAN_REGIONS.central;
  const frostData = EstonianFrostEngine.getAdjustedFrostDates(selectedRegion, 'none');

  const [activeFilter, setActiveFilter] = useState<SowingFilterId>('all');
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const filterRefs = useRef<Partial<Record<SowingFilterId, HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const frame = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filterOrder: SowingFilterId[] = ['all', 'indoor', 'direct', 'transplant'];
  const handleFilterKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = filterOrder.indexOf(activeFilter);
    if (idx === -1) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % filterOrder.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + filterOrder.length) % filterOrder.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = filterOrder.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      const target = filterOrder[nextIdx];
      setActiveFilter(target);
      filterRefs.current[target]?.focus();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    const csvContent = generateSeasonalSowingCSV(plants, beds, { language });
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `KULV_kulvikava_${new Date().getFullYear()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Filter plants based on sowing method
  const filteredPlants = plants.filter((p) => {
    if (activeFilter === 'indoor') return !!p.weeksBeforeFrostSowIndoors;
    if (activeFilter === 'direct') return !p.weeksBeforeFrostSowIndoors && !!p.optimalSowDateStart;
    if (activeFilter === 'transplant') return !!p.optimalPlantOutDate;
    return true;
  });

  // Find beds for plant
  const getBedsForPlant = (plantId: string): string => {
    const matching = beds.filter((b) =>
      b.plantings?.some((p) => p.plantId === plantId || p.plantName?.toLowerCase() === plantId.toLowerCase())
    );
    return matching.map((b) => b.name).join(', ');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-sowing-title"
      data-testid="seasonal_sowing_print_dialog"
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-[rgba(20,24,18,0.72)] backdrop-blur-[4px] p-4"
      onClick={onClose}
    >
      {/* Print-specific stylesheet */}
      <style>{`
        @page {
          margin: 12mm;
        }
        @media print {
          body * {
            visibility: hidden !important;
          }
          #seasonal-sowing-printable, #seasonal-sowing-printable * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #seasonal-sowing-printable {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: #FFFFFF !important;
            color: #1A1E18 !important;
            padding: 16px !important;
            margin: 0 !important;
            box-shadow: none !important;
            border: none !important;
            overflow: visible !important;
            max-height: none !important;
          }
          .no-print {
            display: none !important;
          }
          table {
            page-break-inside: auto;
            width: 100%;
            border-collapse: collapse;
          }
          thead {
            display: table-header-group;
          }
          tr {
            break-inside: avoid;
            page-break-inside: avoid;
            page-break-after: auto;
          }
          th, td {
            border: 1px solid #CFC7B8 !important;
            padding: 6px 8px !important;
            font-size: 9.5pt !important;
          }
        }
      `}</style>

      <div
        id="seasonal-sowing-printable"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1040px] max-h-[92vh] rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header with Actions */}
        <div className="no-print px-5 py-4 border-b border-[var(--kulv-border,#C9BFA9)] flex items-center justify-between flex-wrap gap-3 bg-[var(--kulv-surface,#FFFDF8)]">
          <div>
            <h2
              id="print-sowing-title"
              className="font-serif-display m-0 text-xl font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {language === 'en'
                ? 'Seasonal Sowing Schedule & Field Guide'
                : 'Hooajaline külvikava & aiatööde kalender'}
            </h2>
            <div className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] mt-0.5">
              {language === 'en'
                ? `Region: ${regionProfile.nameEn} (${regionProfile.hardinessZone}) · Frost-free: ${frostData.springFrostMMDD} – ${frostData.autumnFrostMMDD}`
                : `Agrokliima vöönd: ${regionProfile.nameEt} (${regionProfile.hardinessZone}) · Öökülmavaba periood: ${frostData.springFrostMMDD} – ${frostData.autumnFrostMMDD} (${frostData.frostFreeDays} päeva)`}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handlePrint}
              data-testid="print_sowing_schedule_btn"
              className="min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
            >
              <Printer size={15} aria-hidden="true" />
              <span>{language === 'en' ? 'Print / PDF' : 'Prindi / PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              data-testid="download_sowing_csv_btn"
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Download size={15} aria-hidden="true" />
              <span>{language === 'en' ? 'Export CSV' : 'Ekspordi CSV'}</span>
            </button>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              data-testid="sowing_print_close_btn"
              aria-label={language === 'en' ? 'Close dialog' : 'Sulge aken'}
              className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Method filter buttons (screen only) */}
        <div
          role="group"
          aria-label={language === 'en' ? 'Sowing method filter' : 'Külviviisi filter'}
          onKeyDown={handleFilterKeyDown}
          className="no-print px-5 py-2.5 bg-[var(--kulv-surface-muted,#F4EEDF)] border-b border-[var(--kulv-border,#C9BFA9)] flex items-center gap-2 overflow-x-auto"
        >
          <span className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)] shrink-0">
            {language === 'en' ? 'Method filter:' : 'Külviviis:'}
          </span>
          {(
            [
              {
                id: 'all',
                icon: null,
                labelEt: `Kõik kultuurid (${plants.length})`,
                labelEn: `All Crops (${plants.length})`
              },
              {
                id: 'indoor',
                icon: <Home size={12} aria-hidden="true" className="shrink-0" />,
                labelEt: `Ettekasvatus (${plants.filter((p) => p.weeksBeforeFrostSowIndoors).length})`,
                labelEn: `Indoor Sowing (${plants.filter((p) => p.weeksBeforeFrostSowIndoors).length})`
              },
              {
                id: 'direct',
                icon: <Sprout size={12} aria-hidden="true" className="shrink-0" />,
                labelEt: `Otsekülv (${plants.filter((p) => !p.weeksBeforeFrostSowIndoors && p.optimalSowDateStart).length})`,
                labelEn: `Direct Sowing (${plants.filter((p) => !p.weeksBeforeFrostSowIndoors && p.optimalSowDateStart).length})`
              },
              {
                id: 'transplant',
                icon: <Leaf size={12} aria-hidden="true" className="shrink-0" />,
                labelEt: `Istutus (${plants.filter((p) => p.optimalPlantOutDate).length})`,
                labelEn: `Transplanting (${plants.filter((p) => p.optimalPlantOutDate).length})`
              }
            ] as Array<{ id: SowingFilterId; icon: React.ReactNode; labelEt: string; labelEn: string }>
          ).map((f) => {
            const isSelected = activeFilter === f.id;
            return (
              <button
                key={f.id}
                ref={(el) => {
                  filterRefs.current[f.id] = el;
                }}
                type="button"
                aria-pressed={isSelected}
                data-testid={`sowing_filter_${f.id}`}
                onClick={() => setActiveFilter(f.id)}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  isSelected
                    ? 'border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary,#4F6B45)] font-bold'
                    : 'border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] font-medium hover:border-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                {f.icon}
                <span>{language === 'en' ? f.labelEn : f.labelEt}</span>
              </button>
            );
          })}
        </div>

        {/* Printable Content Body */}
        <div
          style={{
            padding: '20px',
            overflowY: 'auto',
            flex: 1,
            backgroundColor: 'var(--kulv-surface, #FFFDF8)'
          }}
        >
          {/* Printable Header */}
          <div style={{ marginBottom: '16px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                borderBottom: '2px solid var(--kulv-primary, #385A40)',
                paddingBottom: '6px',
                marginBottom: '8px'
              }}
            >
              <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--kulv-primary, #385A40)' }}>
                KÜLV — {language === 'en' ? 'Seasonal Sowing Calendar' : 'Hooajaline külvikava & agrotehniline juhend'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                {language === 'en' ? 'Generated' : 'Koostatud'}:{' '}
                {new Date().toLocaleDateString(language === 'en' ? 'en-US' : 'et-EE')}
              </div>
            </div>
            <div
              data-testid="sowing_print_climate_summary"
              className="text-[11px] text-[var(--kulv-text,#2A2E24)] leading-relaxed"
            >
              <strong>{language === 'en' ? 'Climate Region' : 'Agrokliima vöönd'}:</strong>{' '}
              {language === 'en' ? regionProfile.nameEn : regionProfile.nameEt} (
              <span className="font-mono tabular-nums">{regionProfile.hardinessZone}</span>) ·{' '}
              <strong>{language === 'en' ? 'Spring Frost Target' : 'Kevadine öökülm'}:</strong>{' '}
              <span className="font-mono tabular-nums">{frostData.springFrostMMDD}</span> ·{' '}
              <strong>{language === 'en' ? 'Autumn Frost Target' : 'Sügisene öökülm'}:</strong>{' '}
              <span className="font-mono tabular-nums">{frostData.autumnFrostMMDD}</span> ·{' '}
              <strong>{language === 'en' ? 'Frost-Free Days' : 'Öökülmavaba periood'}:</strong>{' '}
              <span className="font-mono tabular-nums">{frostData.frostFreeDays}</span>{' '}
              {language === 'en' ? 'days' : 'päeva'}
            </div>
          </div>

          {/* Sowing Table */}
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '12px',
              textAlign: 'left'
            }}
          >
            <thead>
              <tr
                style={{
                  backgroundColor: 'var(--kulv-surface-muted, #F4EEDF)',
                  borderBottom: '1.5px solid var(--kulv-border, #C9BFA9)'
                }}
              >
                <th style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                  {language === 'en' ? 'Crop & Cultivar' : 'Kultuur & Sordid'}
                </th>
                <th style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                  {language === 'en' ? 'Family' : 'Sugukond'}
                </th>
                <th style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                  {language === 'en' ? 'Indoor Sowing' : 'Ettekasvatus toas'}
                </th>
                <th style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                  {language === 'en' ? 'Direct Sowing' : 'Otsekülv avamaale'}
                </th>
                <th style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                  {language === 'en' ? 'Plant Out' : 'Istutus avamaale'}
                </th>
                <th style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                  {language === 'en' ? 'Maturity / Harvest' : 'Valmimine & Saak'}
                </th>
                <th style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                  {language === 'en' ? 'Spacing' : 'Vahe (cm)'}
                </th>
                <th style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>
                  {language === 'en' ? 'Bed' : 'Peenar'}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredPlants.map((plant, idx) => {
                const displayName = language === 'en' && plant.nameEn ? plant.nameEn : plant.name;
                const bedAllocation = getBedsForPlant(plant.id);
                const isEven = idx % 2 === 0;

                return (
                  <tr
                    key={plant.id}
                    style={{
                      borderBottom: '1px solid var(--kulv-border, #EAE4D5)',
                      backgroundColor: isEven ? 'var(--kulv-surface, #FFFDF8)' : 'var(--kulv-surface-muted, #FAF7EE)'
                    }}
                  >
                    <td style={{ padding: '8px 10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <BotanicalPlantIcon
                          plantId={plant.id}
                          plantName={displayName}
                          size={22}
                          className="dark:brightness-100"
                        />
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--kulv-text, #2A2E24)' }}>{displayName}</div>
                          {plant.scientificName && (
                            <div
                              style={{
                                fontSize: '10px',
                                color: 'var(--kulv-text-muted, #5F675A)',
                                fontStyle: 'italic'
                              }}
                            >
                              {plant.scientificName}
                            </div>
                          )}
                          {plant.varieties && plant.varieties.length > 0 && (
                            <div style={{ fontSize: '10px', color: 'var(--kulv-text-muted, #5F675A)' }}>
                              {plant.varieties.slice(0, 2).join(', ')}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '8px 10px', color: 'var(--kulv-text-muted, #5F675A)', fontSize: '11px' }}>
                      {plant.family}
                    </td>
                    <td style={{ padding: '8px 10px', fontSize: '11px' }}>
                      {plant.weeksBeforeFrostSowIndoors ? (
                        <span style={{ fontWeight: 600, color: 'var(--kulv-primary, #4F6B45)' }}>
                          {language === 'en'
                            ? `${plant.weeksBeforeFrostSowIndoors} wks before frost`
                            : `${plant.weeksBeforeFrostSowIndoors} ndl enne öökülma`}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: '8px 10px', fontSize: '11px' }}>
                      {plant.optimalSowDateStart ? (
                        <span style={{ fontWeight: 600, color: 'var(--kulv-accent, #C76D3A)' }}>
                          {plant.optimalSowDateStart}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: '8px 10px', fontSize: '11px' }}>
                      {plant.optimalPlantOutDate ? (
                        <span>{plant.optimalPlantOutDate}</span>
                      ) : (
                        <span style={{ color: 'var(--kulv-text-muted, #5F675A)' }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: '8px 10px', fontSize: '11px' }}>
                      <div>{plant.optimalHarvestDate || '—'}</div>
                      {plant.daysToMaturity && (
                        <div className="text-[10px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          ~{plant.daysToMaturity} {language === 'en' ? 'days' : 'päeva'}
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-[11px] font-mono tabular-nums">
                      {plant.spacingCm ? `${plant.spacingCm}×${plant.rowSpacingCm || plant.spacingCm}` : '—'}
                    </td>
                    <td style={{ padding: '8px 10px', fontSize: '11px' }}>
                      {bedAllocation ? (
                        <span style={{ fontWeight: 600, color: 'var(--kulv-primary, #4F6B45)' }}>{bedAllocation}</span>
                      ) : (
                        <span style={{ color: 'var(--kulv-text-muted, #5F675A)', fontStyle: 'italic' }}>
                          {language === 'en' ? 'Unassigned' : 'Määramata'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer (Screen only) */}
        <div className="no-print px-5 py-3 border-t border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#F4EEDF)] flex justify-between items-center gap-3">
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {language === 'en'
              ? `Showing ${filteredPlants.length} crops · Printable field notebook layout`
              : `Kuvatakse ${filteredPlants.length} kultuuri · Väljatrükitav aiapäeviku formaat`}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer transition-colors hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {language === 'en' ? 'Close' : 'Sulge'}
          </button>
        </div>
      </div>
    </div>
  );
};

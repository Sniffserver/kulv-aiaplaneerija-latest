import React, { useEffect, useRef, useState } from 'react';
import { useYardStore } from '../../stores/yardStore';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { useGarden } from '../../context/GardenContext';
import { BOTANICAL_FAMILY_DETAILS } from '../../logic/cropRotationEngine';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import {
  Printer,
  X,
  MapPin,
  Calendar,
  Compass,
  FileText,
  CheckCircle2,
  Info,
  ShieldCheck,
  Leaf,
  Tag
} from 'lucide-react';

interface GardenBinderPrintDialogProps {
  isOpen: boolean;
  onClose: () => void;
  language?: 'et' | 'en';
  initialMode?: 'binder' | 'labels';
}

export const GardenBinderPrintDialog: React.FC<GardenBinderPrintDialogProps> = ({
  isOpen,
  onClose,
  language = 'et',
  initialMode = 'binder'
}) => {
  const plan = useYardStore((s) => s.plan);
  const { beds, plants } = useGarden();
  const { successionSlots, selectedYear, selectedRegion } = useCropRotationStore();
  const printContentRef = useRef<HTMLDivElement>(null);
  const [printMode, setPrintMode] = useState<'binder' | 'labels'>(initialMode);
  const [includeCareNotes, setIncludeCareNotes] = useState(true);
  const isEn = language === 'en';

  useEffect(() => {
    if (!isOpen) return;
    setPrintMode(initialMode);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, initialMode, onClose]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  // Calculate total cultivated bed area
  const totalCultivatedAreaM2 = beds.reduce((acc, b) => acc + b.width * b.length, 0);
  const activeEntities = (plan.entities || []).filter((e) => !e.deletedAt);

  // Group succession slots by bed
  const slotsByBed = beds.map((b) => {
    const bSlots = successionSlots.filter((s) => s.bedId === b.id && s.year === (selectedYear || 2026));
    return {
      bed: b,
      slots: bSlots
    };
  });

  // Calculate unique plant species in the garden
  const plannedPlantIds = new Set<string>();
  successionSlots.forEach((s) => plannedPlantIds.add(s.plantId));
  beds.forEach((b) => b.plantings.forEach((p) => plannedPlantIds.add(p.plantId)));

  const activePlants = plants.filter((p) => plannedPlantIds.has(p.id));

  // Date formatted
  const printDate = new Date().toLocaleDateString(language === 'en' ? 'en-US' : 'et-EE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // SVG Scaled Plan for Print
  const maxDim = Math.max(plan.widthM, plan.lengthM, 20);
  const svgPrintW = 520;
  const scale = (svgPrintW - 40) / maxDim;
  const yardPxW = plan.widthM * scale;
  const yardPxL = plan.lengthM * scale;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="garden_binder_dialog_title"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(25, 30, 24, 0.75)',
        backdropFilter: 'blur(4px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #garden_binder_printable, #garden_binder_printable * {
            visibility: visible !important;
          }
          #garden_binder_printable {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            color: #1a1a1a !important;
          }
          .binder-page {
            page-break-after: always !important;
            break-after: page !important;
            min-height: 98vh !important;
            padding: 24mm 18mm !important;
            box-sizing: border-box !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div
        className="w-full max-w-[960px] max-h-[92vh] rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Control Bar (Hidden during print) */}
        <div className="no-print px-4 sm:px-5 py-3.5 bg-[var(--kulv-surface-muted,#EFE6D4)] border-b border-[var(--kulv-border,#C9BFA9)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {printMode === 'labels' ? (
              <Tag size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            ) : (
              <FileText size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            )}
            <h2
              id="garden_binder_dialog_title"
              className="font-serif-display m-0 text-base sm:text-lg font-bold text-[var(--kulv-text,#2A2E24)] truncate"
            >
              {printMode === 'labels'
                ? isEn
                  ? 'Waterproof Bed Stake Labels (A4)'
                  : 'Veekindlad peenrasildid (A4 väljalõige)'
                : isEn
                  ? 'Printable Garden Binder & Map'
                  : 'Trükitav aia täisköide ja plaan'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Mode Switcher: Binder vs Bed Labels */}
            <div
              role="tablist"
              aria-label={isEn ? 'Print layout mode' : 'Trükirežiim'}
              className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={printMode === 'binder'}
                data-testid="print_mode_binder_tab"
                onClick={() => setPrintMode('binder')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg border-none text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  printMode === 'binder'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <FileText size={14} aria-hidden="true" />
                <span>{isEn ? 'Garden Map & Binder' : 'Aiaplaan ja köide'}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={printMode === 'labels'}
                data-testid="print_mode_labels_tab"
                onClick={() => setPrintMode('labels')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg border-none text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  printMode === 'labels'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <Tag size={14} aria-hidden="true" />
                <span>{isEn ? 'Bed Stake Labels' : 'Peenrasildid'}</span>
              </button>
            </div>

            {printMode === 'labels' && (
              <button
                type="button"
                aria-pressed={includeCareNotes}
                data-testid="print_labels_care_toggle"
                onClick={() => setIncludeCareNotes((v) => !v)}
                className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {includeCareNotes
                  ? isEn
                    ? 'Spacing & maturity: On'
                    : 'Vahed ja küpsus: Sees'
                  : isEn
                    ? 'Spacing & maturity: Off'
                    : 'Vahed ja küpsus: Väljas'}
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              data-testid="binder_print_action_btn"
              className="min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Printer size={16} aria-hidden="true" />
              <span>{isEn ? 'Print / Save PDF' : 'Trüki / Salvesta PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close print studio' : 'Sulge trükiaken'}
              className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Document Body (high-contrast paper surface for ink accuracy) */}
        <div
          ref={printContentRef}
          id="garden_binder_printable"
          style={{
            overflowY: 'auto',
            padding: '24px 28px',
            backgroundColor: '#FAFAF8',
            color: '#22251F',
            fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif"
          }}
        >
          {printMode === 'labels' ? (
            <section data-testid="waterproof_bed_labels_sheet" className="binder-page">
              <div
                style={{
                  borderBottom: '2px solid #2B3A26',
                  paddingBottom: '12px',
                  marginBottom: '20px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  flexWrap: 'wrap',
                  gap: '8px'
                }}
              >
                <div>
                  <h3
                    className="font-serif-display"
                    style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#1C2419' }}
                  >
                    {isEn
                      ? `Waterproof Bed & Crop Stake Labels · ${selectedYear || 2026}`
                      : `Veekindlad peenra- ja taimesildid · ${selectedYear || 2026}`}
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#555C4F' }}>
                    {isEn
                      ? 'Cut along dashed guides and laminate or slip into weatherproof stake sleeves.'
                      : 'Lõika mööda katkendjooni ning lamineeri või aseta veekindlasse silditaskusse.'}
                  </p>
                </div>
                <div style={{ fontSize: '11px', fontFamily: 'monospace', color: '#4F6B45', fontWeight: 700 }}>
                  {beds.length} {isEn ? 'beds' : 'peenart'} · {printDate}
                </div>
              </div>

              {beds.length === 0 ? (
                <div
                  style={{
                    border: '1px dashed #9CA395',
                    borderRadius: '10px',
                    padding: '32px',
                    textAlign: 'center',
                    color: '#555C4F',
                    fontSize: '13px'
                  }}
                >
                  {isEn
                    ? 'Add at least one garden bed first to generate cut-out bed labels.'
                    : 'Lisa esmalt vähemalt üks peenar, et koostada väljalõigatavad peenrasildid.'}
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                    gap: '14px'
                  }}
                >
                  {beds.map((bed) => {
                    const uniquePlantIds = Array.from(new Set(bed.plantings.map((p) => p.plantId)));
                    const bedPlants = uniquePlantIds
                      .map((pid) => plants.find((pl) => pl.id === pid))
                      .filter((pl): pl is NonNullable<typeof pl> => Boolean(pl));

                    return (
                      <article
                        key={bed.id}
                        style={{
                          border: '1.5px dashed #4F6B45',
                          borderRadius: '10px',
                          backgroundColor: '#FFFFFF',
                          padding: '14px',
                          breakInside: 'avoid',
                          pageBreakInside: 'avoid',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px'
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '8px',
                            borderBottom: '1px solid #DDD6C7',
                            paddingBottom: '8px'
                          }}
                        >
                          <div>
                            <div
                              className="font-serif-display"
                              style={{ fontSize: '16px', fontWeight: 800, color: '#1C2419' }}
                            >
                              {bed.name}
                            </div>
                            <div
                              style={{
                                fontSize: '11px',
                                fontFamily: 'monospace',
                                color: '#555C4F',
                                marginTop: '2px'
                              }}
                            >
                              {bed.width.toFixed(1)} × {bed.length.toFixed(1)} m ·{' '}
                              {(bed.width * bed.length).toFixed(1)} m²
                            </div>
                          </div>
                          <span
                            style={{
                              fontSize: '10px',
                              fontFamily: 'monospace',
                              fontWeight: 700,
                              color: '#2B3A26'
                            }}
                          >
                            KÜLV {selectedYear || 2026}
                          </span>
                        </div>

                        {bedPlants.length === 0 ? (
                          <div style={{ fontSize: '12px', color: '#6A7264', fontStyle: 'italic' }}>
                            {isEn ? 'Open bed — ready for seasonal sowing' : 'Vaba peenar — valmis külviks'}
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {bedPlants.slice(0, 6).map((pl) => (
                              <div
                                key={pl.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '8px',
                                  fontSize: '12px'
                                }}
                              >
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: '#1C2419' }}>
                                  <BotanicalPlantIcon plantId={pl.id} plantName={pl.name} size={16} ariaHidden />
                                  <span>{pl.name}</span>
                                </span>
                                {includeCareNotes && (
                                  <span style={{ fontSize: '10.5px', fontFamily: 'monospace', color: '#555C4F' }}>
                                    {pl.spacingCm} cm · {pl.daysToMaturity} {isEn ? 'd' : 'p'}
                                  </span>
                                )}
                              </div>
                            ))}
                            {bedPlants.length > 6 && (
                              <div style={{ fontSize: '11px', color: '#555C4F' }}>
                                +{bedPlants.length - 6} {isEn ? 'more crops' : 'kultuuri veel'}
                              </div>
                            )}
                          </div>
                        )}

                        <div
                          style={{
                            marginTop: 'auto',
                            paddingTop: '6px',
                            borderTop: '1px dotted #C9BFA9',
                            fontSize: '10.5px',
                            color: '#555C4F',
                            display: 'flex',
                            justifyContent: 'space-between'
                          }}
                        >
                          <span>
                            {isEn ? 'Sown / Planted:' : 'Külvatud:'} ___________
                          </span>
                          <span>
                            {isEn ? 'Sun:' : 'Päike:'} {(bed.calculatedSunHours ?? 7.5).toFixed(1)}h
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          ) : (
            <>
          {/* ================= PAGE 1: COVER & CADASTRAL DOSSIER ================= */}
          <section className="binder-page" style={{ marginBottom: '40px' }}>
            {/* Header Header */}
            <div style={{ borderBottom: '2px solid #2B3A26', paddingBottom: '16px', marginBottom: '24px' }}>
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: '#4F6B45',
                  marginBottom: '4px'
                }}
              >
                KÜLV · PÕHJAMAINE AIAPLANEERIJA · {selectedYear || 2026}
              </div>
              <h1
                className="font-serif-display"
                style={{
                  fontSize: '28px',
                  margin: 0,
                  fontWeight: 800,
                  color: '#1C2419'
                }}
              >
                {plan.name || 'Minu aia krundiplaan ja viljavahelduse köide'}
              </h1>
              <div style={{ fontSize: '13px', color: '#555C4F', marginTop: '6px' }}>
                Dokument koostatud: <strong>{printDate}</strong> · Piirkond:{' '}
                <strong>
                  {selectedRegion === 'north_coast'
                    ? 'Põhjarannik'
                    : selectedRegion === 'islands'
                      ? 'Saared'
                      : selectedRegion === 'southeast'
                        ? 'Kagu-Eesti'
                        : 'Kesk-Eesti'}
                </strong>
              </div>
            </div>

            {/* Cadastral & Metric Dossier Box */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '12px',
                backgroundColor: '#F3EFE6',
                border: '1px solid #C9BFA9',
                borderRadius: '8px',
                padding: '12px 16px',
                marginBottom: '24px'
              }}
            >
              <div>
                <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                  Katastritunnus
                </div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#2B3A26' }}>
                  {plan.cadastralCode || 'Määramata'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                  Ametlik Pindala
                </div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#2B3A26' }}>
                  {plan.cadastralAreaM2
                    ? `${plan.cadastralAreaM2.toLocaleString('et-EE')} m²`
                    : `${plan.widthM * plan.lengthM} m²`}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                  Krundi mõõtmed
                </div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#2B3A26' }}>
                  {plan.widthM} m × {plan.lengthM} m
                </div>
              </div>
              <div>
                <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                  Haritav peenrapind
                </div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#2B3A26' }}>
                  {totalCultivatedAreaM2.toFixed(1)} m² ({beds.length} tk)
                </div>
              </div>
            </div>

            {/* SVG Parcel Map Graphic */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                backgroundColor: '#FFFFFF',
                border: '1px solid #D5CEBE',
                borderRadius: '10px',
                padding: '16px',
                marginBottom: '24px'
              }}
            >
              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#555C4F' }}>
                  KRUNDIPLAAN & OBJEKTIDE PAIGUTUS
                </span>
                <span style={{ fontSize: '11px', color: '#555C4F' }}>Põhi: {plan.northAngleDeg || 0}°</span>
              </div>

              <svg
                width={svgPrintW}
                height={Math.round(yardPxL + 30)}
                style={{
                  backgroundColor: '#EDF2E8',
                  border: '1px solid #A8B89F',
                  borderRadius: '6px'
                }}
              >
                {/* Cadastral Polygon */}
                {plan.boundaryPolygon && plan.boundaryPolygon.length >= 3 && (
                  <polygon
                    points={plan.boundaryPolygon.map((p) => `${p.x * scale},${p.y * scale}`).join(' ')}
                    fill="rgba(79, 107, 69, 0.15)"
                    stroke="#385A40"
                    strokeWidth={2}
                    strokeDasharray="4 2"
                  />
                )}

                {/* Entities */}
                {activeEntities.map((e) => (
                  <g
                    key={e.id}
                    transform={`translate(${e.x * scale}, ${e.y * scale}) rotate(${e.rotation || 0}, ${(e.width * scale) / 2}, ${(e.length * scale) / 2})`}
                  >
                    <rect
                      width={e.width * scale}
                      height={e.length * scale}
                      fill={e.category === 'bed' ? '#A3B899' : '#D1C7B7'}
                      stroke="#4F6B45"
                      strokeWidth={1}
                      rx={2}
                    />
                    <text
                      x={(e.width * scale) / 2}
                      y={(e.length * scale) / 2 + 3}
                      fontSize={Math.max(8, Math.min(12, e.width * scale * 0.4))}
                      textAnchor="middle"
                      fill="#252A22"
                      fontWeight={700}
                    >
                      {e.name}
                    </text>
                  </g>
                ))}

                {/* Compass Rose */}
                <g transform={`translate(${svgPrintW - 25}, 25)`}>
                  <circle r={14} fill="#FFFFFF" stroke="#C9BFA9" strokeWidth={1} />
                  <line x1={0} y1={10} x2={0} y2={-10} stroke="#B4233A" strokeWidth={1.5} />
                  <polygon points="0,-10 3,-4 -3,-4" fill="#B4233A" />
                  <text y={-11} textAnchor="middle" fontSize={7} fontWeight={800} fill="#B4233A">
                    N
                  </text>
                </g>
              </svg>

              <div style={{ marginTop: '8px', fontSize: '11px', color: '#6A7264' }}>
                Mõõtkava: 1m ≈ {Math.round(scale)}px · Kaardil on kujutatud ametlik krundipiir ja aiaplaneering
              </div>
            </div>
          </section>

          {/* ================= PAGE 2: BED INVENTORY & SUCCESSION ================= */}
          <section className="binder-page" style={{ marginBottom: '40px' }}>
            <div style={{ borderBottom: '2px solid #2B3A26', paddingBottom: '12px', marginBottom: '20px' }}>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#4F6B45'
                }}
              >
                LISA 1 · TÄIELIK INVENTUUR
              </div>
              <h2
                className="font-serif-display"
                style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#1C2419' }}
              >
                Peenarde detailpass ja järjestikülvid ({selectedYear || 2026})
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {slotsByBed.map(({ bed, slots }) => (
                <div
                  key={bed.id}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #D5CEBE',
                    borderRadius: '8px',
                    padding: '12px 16px'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      borderBottom: '1px solid #EFEAE0',
                      paddingBottom: '6px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '15px' }}>
                        {bed.type === 'greenhouse' ? '🏡' : bed.type === 'pot' ? '🪴' : '🪵'}
                      </span>
                      <strong style={{ fontSize: '14px', color: '#252A22' }}>{bed.name}</strong>
                      <span style={{ fontSize: '12px', color: '#6A7264' }}>
                        ({bed.width}m × {bed.length}m · {bed.coverType === 'greenhouse' ? 'Kasvuhoone' : 'Avamaa'})
                      </span>
                    </div>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#4F6B45' }}>
                      Pindala: {(bed.width * bed.length).toFixed(1)} m²
                    </span>
                  </div>

                  {slots.length > 0 ? (
                    <table style={{ width: '100%', fontSize: '12px', marginTop: '8px', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ color: '#6A7264', textAlign: 'left', borderBottom: '1px solid #EAE5D9' }}>
                          <th style={{ padding: '4px 6px' }}>Faas</th>
                          <th style={{ padding: '4px 6px' }}>Kultuur ja sort</th>
                          <th style={{ padding: '4px 6px' }}>Sugukond</th>
                          <th style={{ padding: '4px 6px' }}>Külv (DOY)</th>
                          <th style={{ padding: '4px 6px' }}>Koristus</th>
                        </tr>
                      </thead>
                      <tbody>
                        {slots.map((s) => {
                          const fam = BOTANICAL_FAMILY_DETAILS[s.botanicalFamily];
                          return (
                            <tr key={s.id} style={{ borderBottom: '1px dotted #EAE5D9' }}>
                              <td style={{ padding: '4px 6px', fontWeight: 600 }}>
                                {s.seasonSlot === 'early_spring'
                                  ? 'Kevad'
                                  : s.seasonSlot === 'autumn_late'
                                    ? 'Sügis'
                                    : 'Põhikultuur'}
                              </td>
                              <td style={{ padding: '4px 6px' }}>
                                <strong>{s.plantName}</strong> {s.variety && `(${s.variety})`}
                              </td>
                              <td style={{ padding: '4px 6px', color: '#555C4F' }}>
                                {fam ? fam.nameEt : s.botanicalFamily}
                              </td>
                              <td style={{ padding: '4px 6px' }}>{s.sowDate}</td>
                              <td style={{ padding: '4px 6px' }}>{s.harvestDate}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <div style={{ fontSize: '12px', color: '#888F82', fontStyle: 'italic', marginTop: '6px' }}>
                      Peenrale pole veel lisatud aktiivseid järjestikülvi faase.
                    </div>
                  )}

                  {/* Visual Bed Layout Strip with Soil Fill & Botanical Vector Stamps */}
                  {bed.plantings && bed.plantings.length > 0 && (
                    <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px dashed #E5DFD3' }}>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: '#4F6B45', marginBottom: '6px' }}>
                        Külviasetus peenras ({bed.plantings.length} taime):
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '6px',
                          backgroundColor: '#5A4638',
                          border: '2px solid #79634F',
                          borderRadius: '8px',
                          padding: '8px'
                        }}
                      >
                        {bed.plantings.map((p) => (
                          <div
                            key={p.id}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              backgroundColor: '#6A5344',
                              border: '1px solid #8A715F',
                              borderRadius: '6px',
                              padding: '2px 6px',
                              color: '#FFFDF8',
                              fontSize: '11px'
                            }}
                          >
                            <BotanicalPlantIcon plantId={p.plantId} plantName={p.plantName} size={16} ariaHidden />
                            <span style={{ fontWeight: 600 }}>{p.plantName}</span>
                            <span style={{ fontSize: '9px', color: '#D5C7B7' }}>
                              ({p.gridX + 1},{p.gridY + 1})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* ================= PAGE 3: COMPANION PLANTING MATRIX ================= */}
          <section className="binder-page" style={{ marginBottom: '40px' }}>
            <div style={{ borderBottom: '2px solid #2B3A26', paddingBottom: '12px', marginBottom: '20px' }}>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#4F6B45'
                }}
              >
                LISA 2 · BIOLOOGILINE KOOSTÖÖ
              </div>
              <h2
                className="font-serif-display"
                style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#1C2419' }}
              >
                Seltsilistaimede maatriks ja viljavahelduse reeglid
              </h2>
            </div>

            <table
              style={{
                width: '100%',
                fontSize: '12px',
                borderCollapse: 'collapse',
                backgroundColor: '#FFFFFF',
                border: '1px solid #D5CEBE',
                borderRadius: '8px',
                overflow: 'hidden'
              }}
            >
              <thead>
                <tr
                  style={{
                    backgroundColor: '#F3EFE6',
                    color: '#2B3A26',
                    textAlign: 'left',
                    borderBottom: '1.5px solid #C9BFA9'
                  }}
                >
                  <th style={{ padding: '8px 10px' }}>Taim / Kultuur</th>
                  <th style={{ padding: '8px 10px' }}>Sugukond</th>
                  <th style={{ padding: '8px 10px', color: '#276749' }}>Head seltsilised (Soodustavad kasvu)</th>
                  <th style={{ padding: '8px 10px', color: '#B4233A' }}>Ebasoovitavad naabrid (Väldi!)</th>
                </tr>
              </thead>
              <tbody>
                {activePlants.slice(0, 14).map((p) => {
                  return (
                    <tr key={p.id} style={{ borderBottom: '1px solid #EAE5D9' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 700 }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <BotanicalPlantIcon plantId={p.id} plantName={p.name} size={18} ariaHidden />
                          <span>{p.name}</span>
                        </div>
                      </td>
                      <td style={{ padding: '8px 10px', color: '#555C4F' }}>{p.family}</td>
                      <td style={{ padding: '8px 10px', color: '#276749' }}>
                        {p.companionsGood && p.companionsGood.length > 0
                          ? p.companionsGood.join(', ')
                          : 'Sobib enamikuga'}
                      </td>
                      <td style={{ padding: '8px 10px', color: '#B4233A' }}>
                        {p.companionsBad && p.companionsBad.length > 0 ? p.companionsBad.join(', ') : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Rotation principles callout */}
            <div
              style={{
                marginTop: '20px',
                padding: '14px 18px',
                backgroundColor: '#F3EFE6',
                border: '1px solid #C9BFA9',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#252A22'
              }}
            >
              <strong style={{ display: 'block', marginBottom: '4px', color: '#2B3A26' }}>
                4-aastase viljavahelduse kuldreeglid:
              </strong>
              <span>
                1. Ära istuta maavitsalisi (tomat, kartul, paprika) samale peenrale varem kui 3-4 aasta pärast. <br />
                2. Ristõieliste (kapsad, redis, rukola) vaheaeg peab nuutrite vältimiseks olema vähemalt 4 aastat.{' '}
                <br />
                3. Liblikõielised (hernes, aeduba) rikastavad mulda loodusliku lämmastikuga enne toitainerikkaid
                kultuure.
              </span>
            </div>
          </section>

          {/* ================= PAGE 4: SOWING & HARVEST CALENDAR ================= */}
          <section className="binder-page">
            <div style={{ borderBottom: '2px solid #2B3A26', paddingBottom: '12px', marginBottom: '20px' }}>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#4F6B45'
                }}
              >
                LISA 3 · TEGEVUSKAVA
              </div>
              <h2
                className="font-serif-display"
                style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#1C2419' }}
              >
                Hooajaline külvi- ja koristuskalender
              </h2>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
              {[
                {
                  month: 'Märts',
                  task: 'Külva toas ette: tomat, paprika, tšilli, porrulauk. Kontrolli seemnete idanevust.'
                },
                {
                  month: 'Aprill',
                  task: 'Külva kasvuhoonesse: redis, spinat, till, salat. Pane kartulid valguse kätte idanema.'
                },
                {
                  month: 'Mai',
                  task: 'Külva avamaale: porgand, peet, hernes, sibul. Mai lõpus istuta karastatud taimed kasvuhoonesse.'
                },
                {
                  month: 'Juuni',
                  task: 'Pärast öökülmaohu möödumist (ca 10. juuni) istuta avamaale kõrvitsad, kurgid ja oad. Rohi ja multši.'
                },
                {
                  month: 'Juuli',
                  task: 'Varajase saagi koristus (küüslauk, varajane kartul). Külva teine ring: redis, aasia salatid, sügisspinat.'
                },
                {
                  month: 'August - September',
                  task: 'Põhisaagi koristus (tomat, sibul, porgand, peet). Külva tühjenevatele peenardele haljasväetis (keerispea, rukis).'
                }
              ].map((m) => (
                <div
                  key={m.month}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #D5CEBE',
                    borderRadius: '8px',
                    padding: '12px',
                    fontSize: '12px'
                  }}
                >
                  <strong style={{ display: 'block', fontSize: '14px', color: '#2B3A26', marginBottom: '4px' }}>
                    {m.month}
                  </strong>
                  <span style={{ color: '#555C4F' }}>{m.task}</span>
                </div>
              ))}
            </div>

            <div
              style={{
                marginTop: '30px',
                textAlign: 'center',
                fontSize: '11px',
                color: '#888F82',
                borderTop: '1px solid #EAE5D9',
                paddingTop: '16px'
              }}
            >
              KÜLV · Põhjamaine aiaplaneerimise süsteem · Väljatrükk kehtib hooajaks {selectedYear || 2026}
            </div>
          </section>

          {/* ================= PAGE 5: 4-YEAR CROP ROTATION WORKSHEET & FIELD LOG ================= */}
          <section className="binder-page">
            <div style={{ borderBottom: '2px solid #2B3A26', paddingBottom: '12px', marginBottom: '20px' }}>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#4F6B45'
                }}
              >
                LISA 4 · VÄLIPASS & PÄEVIK
              </div>
              <h2
                className="font-serif-display"
                style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#1C2419' }}
              >
                4-aastane viljavahelduse välipass ja vaatlused ({selectedYear || 2026}–{(selectedYear || 2026) + 3})
              </h2>
              <div style={{ fontSize: '12px', color: '#555C4F', marginTop: '4px' }}>
                Kanna siia käsitsi tegelikud külvid, komposti lisamised ja saagivaatlused aias töötamisel.
              </div>
            </div>

            <table
              style={{
                width: '100%',
                fontSize: '11px',
                borderCollapse: 'collapse',
                backgroundColor: '#FFFFFF',
                border: '1.5px solid #2B3A26',
                borderRadius: '4px',
                overflow: 'hidden',
                marginBottom: '20px'
              }}
            >
              <thead>
                <tr style={{ backgroundColor: '#F3EFE6', color: '#1C2419', borderBottom: '2px solid #2B3A26' }}>
                  <th style={{ padding: '8px 10px', textAlign: 'left', width: '22%' }}>Peenar / Asukoht</th>
                  <th style={{ padding: '8px 8px', textAlign: 'left', width: '18%' }}>
                    Aasta 1 ({selectedYear || 2026})
                  </th>
                  <th style={{ padding: '8px 8px', textAlign: 'left', width: '18%' }}>
                    Aasta 2 ({(selectedYear || 2026) + 1})
                  </th>
                  <th style={{ padding: '8px 8px', textAlign: 'left', width: '18%' }}>
                    Aasta 3 ({(selectedYear || 2026) + 2})
                  </th>
                  <th style={{ padding: '8px 8px', textAlign: 'left', width: '24%' }}>Välipäevik & Märkmed</th>
                </tr>
              </thead>
              <tbody>
                {beds.map((b, idx) => {
                  const bSlots = successionSlots.filter((s) => s.bedId === b.id && s.year === (selectedYear || 2026));
                  const currentCropStr =
                    bSlots.length > 0
                      ? bSlots.map((s) => s.plantName).join(', ')
                      : b.plantings.length > 0
                        ? b.plantings.map((p) => p.plantName).slice(0, 2).join(', ')
                        : 'Vaba peenar';

                  return (
                    <tr
                      key={b.id}
                      style={{
                        borderBottom: '1px solid #D5CEBE',
                        backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#FAF8F4'
                      }}
                    >
                      <td style={{ padding: '10px 10px', verticalAlign: 'top' }}>
                        <strong style={{ display: 'block', color: '#2B3A26', fontSize: '12px' }}>{b.name}</strong>
                        <span style={{ fontSize: '10px', color: '#6A7264' }}>
                          {b.width}m × {b.length}m ({b.type === 'greenhouse' ? 'Kasvuhoone' : 'Avamaa'})
                        </span>
                      </td>
                      <td style={{ padding: '10px 8px', verticalAlign: 'top', color: '#2B3A26', fontWeight: 600 }}>
                        {currentCropStr}
                      </td>
                      <td
                        style={{
                          padding: '10px 8px',
                          verticalAlign: 'top',
                          borderLeft: '1px dotted #D5CEBE',
                          color: '#888F82'
                        }}
                      >
                        <div style={{ height: '22px', borderBottom: '1px dashed #C9BFA9' }} />
                      </td>
                      <td
                        style={{
                          padding: '10px 8px',
                          verticalAlign: 'top',
                          borderLeft: '1px dotted #D5CEBE',
                          color: '#888F82'
                        }}
                      >
                        <div style={{ height: '22px', borderBottom: '1px dashed #C9BFA9' }} />
                      </td>
                      <td
                        style={{
                          padding: '10px 8px',
                          verticalAlign: 'top',
                          borderLeft: '1px dotted #D5CEBE',
                          color: '#888F82'
                        }}
                      >
                        <div style={{ height: '22px', borderBottom: '1px dashed #C9BFA9' }} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Field Notes Section */}
            <div
              style={{
                backgroundColor: '#F3EFE6',
                border: '1px solid #C9BFA9',
                borderRadius: '8px',
                padding: '14px 16px',
                marginBottom: '20px'
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#2B3A26', marginBottom: '8px' }}>
                HOOAJA KOKKUVÕTE JA VÄETAMISE PÄEVIK:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', fontSize: '11px' }}>
                  <span style={{ color: '#555C4F', minWidth: '140px' }}>Kevadine kompost / lupjamine:</span>
                  <div style={{ flex: 1, borderBottom: '1px dotted #999', minHeight: '14px' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', fontSize: '11px' }}>
                  <span style={{ color: '#555C4F', minWidth: '140px' }}>Viimane kevadine öökülm:</span>
                  <div style={{ flex: 1, borderBottom: '1px dotted #999', minHeight: '14px' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', fontSize: '11px' }}>
                  <span style={{ color: '#555C4F', minWidth: '140px' }}>Esimene sügisene öökülm:</span>
                  <div style={{ flex: 1, borderBottom: '1px dotted #999', minHeight: '14px' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', fontSize: '11px' }}>
                  <span style={{ color: '#555C4F', minWidth: '140px' }}>Parim saagikus / tähelepanek:</span>
                  <div style={{ flex: 1, borderBottom: '1px dotted #999', minHeight: '14px' }} />
                </div>
              </div>
            </div>

            <div
              style={{
                textAlign: 'center',
                fontSize: '11px',
                color: '#888F82',
                borderTop: '1px solid #EAE5D9',
                paddingTop: '12px'
              }}
            >
              KÜLV · Põhjamaine aiaplaneerimise süsteem · Väljatrükk köidetav aianduskausta (A4 formaat)
            </div>
          </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

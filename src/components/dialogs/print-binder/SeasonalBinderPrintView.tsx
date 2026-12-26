import React from 'react';
import { Flower2, Home, LayoutGrid } from 'lucide-react';
import type { GardenBed, Plant, YardPlan } from '../../../types';
import type { BedSuccessionSlot } from '../../../types/rotation';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';
import type { BedHealthIssueRecord } from '../../../logic/bedHealthLogEngine';
import type { BinderPageKey } from '../GardenBinderPrintDialog';

export interface SeasonalBinderPrintViewProps {
  isEn: boolean;
  activeYear: number;
  printDate: string;
  selectedRegion: string | undefined;
  plan: YardPlan;
  beds: GardenBed[];
  successionSlots: BedSuccessionSlot[];
  slotsByBed: Array<{ bed: GardenBed; slots: BedSuccessionSlot[] }>;
  activePlants: Plant[];
  totalCultivatedAreaM2: number;
  selectedBinderPages: Record<BinderPageKey, boolean>;
  selectedBinderPageCount: number;
  restoreAllBinderPages: () => void;
  getRegionLabel: (region: string | undefined) => string;
  getCoverLabel: (coverType: string | undefined, bedType?: string) => string;
  getFamilyLabel: (familyKey: string | undefined) => string;
  getPlantDisplayName: (plantId: string | undefined, fallbackName: string) => string;
  seasonalCalendarCards: Array<{ month: string; task: string }>;
  bedHealthIssues?: BedHealthIssueRecord[];
}

export const SeasonalBinderPrintView: React.FC<SeasonalBinderPrintViewProps> = ({
  isEn,
  activeYear,
  printDate,
  selectedRegion,
  plan,
  beds,
  successionSlots,
  slotsByBed,
  activePlants,
  totalCultivatedAreaM2,
  selectedBinderPages,
  selectedBinderPageCount,
  restoreAllBinderPages,
  getRegionLabel,
  getCoverLabel,
  getFamilyLabel,
  getPlantDisplayName,
  seasonalCalendarCards,
  bedHealthIssues = []
}) => {
  if (selectedBinderPageCount === 0) {
    return (
      <section
        data-testid="binder_empty_selection_state"
        style={{
          border: '1px dashed #9CA395',
          borderRadius: '12px',
          padding: '40px 20px',
          textAlign: 'center',
          color: '#555C4F',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px'
        }}
      >
        <p style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: '#1C2419' }}>
          {isEn
            ? 'Select at least one binder page above to preview and print.'
            : 'Vali ülevalt vähemalt üks aiamapi leht eelvaate ja printimise jaoks.'}
        </p>
        <button
          type="button"
          data-testid="binder_restore_all_pages_btn"
          onClick={restoreAllBinderPages}
          className="no-print min-h-[44px] px-4 py-2 rounded-xl border border-[#4F6B45] bg-white text-[#2B3A26] text-xs font-bold cursor-pointer"
        >
          {isEn ? 'Restore all 5 binder pages' : 'Taasta kõik 5 aiamapi lehte'}
        </button>
      </section>
    );
  }

  const activeEntities = (plan.entities || []).filter((e) => !e.deletedAt);
  const maxDim = Math.max(plan.widthM, plan.lengthM, 20);
  const svgPrintW = 520;
  const scale = (svgPrintW - 40) / maxDim;
  const yardPxL = plan.lengthM * scale;

  return (
    <>
      {/* ================= PAGE 1: COVER & CADASTRAL DOSSIER ================= */}
      {selectedBinderPages.cover && (
        <section data-testid="binder_page_cover" className="binder-page" style={{ marginBottom: '40px' }}>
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
              {isEn
                ? `KÜLV · NORDIC GARDEN PLANNER · ${activeYear}`
                : `KÜLV · PÕHJAMAINE AIAPLANEERIJA · ${activeYear}`}
            </div>
            <h1
              className="font-serif-display"
              style={{
                fontSize: '26px',
                margin: 0,
                fontWeight: 800,
                color: '#1C2419'
              }}
            >
              {plan.name ||
                (isEn ? 'My Seasonal Garden Map & Binder' : 'Minu aia krundiplaan ja aiamapp')}
            </h1>
            <div style={{ fontSize: '13px', color: '#555C4F', marginTop: '6px' }}>
              {isEn ? 'Prepared:' : 'Dokument koostatud:'} <strong>{printDate}</strong> ·{' '}
              {isEn ? 'Region:' : 'Piirkond:'} <strong>{getRegionLabel(selectedRegion)}</strong>
            </div>
          </div>

          {/* Cadastral & Metric Dossier Box */}
          <div
            className="print-dossier-grid grid grid-cols-2 sm:grid-cols-4 gap-3"
            style={{
              backgroundColor: '#F3EFE6',
              border: '1px solid #C9BFA9',
              borderRadius: '8px',
              padding: '12px 16px',
              marginBottom: '24px'
            }}
          >
            <div>
              <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                {isEn ? 'Cadastral ID' : 'Katastritunnus'}
              </div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#2B3A26', fontVariantNumeric: 'tabular-nums' }}>
                {plan.cadastralCode || (isEn ? 'Not set' : 'Määramata')}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                {isEn ? 'Official Area' : 'Ametlik pindala'}
              </div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#2B3A26', fontVariantNumeric: 'tabular-nums' }}>
                {plan.cadastralAreaM2
                  ? `${plan.cadastralAreaM2.toLocaleString(isEn ? 'en-US' : 'et-EE')} m²`
                  : `${plan.widthM * plan.lengthM} m²`}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                {isEn ? 'Plot Dimensions' : 'Krundi mõõtmed'}
              </div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#2B3A26', fontVariantNumeric: 'tabular-nums' }}>
                {plan.widthM} m × {plan.lengthM} m
              </div>
            </div>
            <div>
              <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                {isEn ? 'Cultivated Area' : 'Haritav peenrapind'}
              </div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#2B3A26', fontVariantNumeric: 'tabular-nums' }}>
                {totalCultivatedAreaM2.toFixed(1)} m² ({beds.length} {isEn ? 'beds' : 'tk'})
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
              marginBottom: '24px',
              overflowX: 'auto'
            }}
          >
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', marginBottom: '8px', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#555C4F' }}>
                {isEn ? 'PLOT MAP & BED LAYOUT' : 'KRUNDIPLAAN & OBJEKTIDE PAIGUTUS'}
              </span>
              <span style={{ fontSize: '11px', color: '#555C4F', fontVariantNumeric: 'tabular-nums' }}>
                {isEn ? 'North:' : 'Põhi:'} {plan.northAngleDeg || 0}°
              </span>
            </div>

            <svg
              viewBox={`0 0 ${svgPrintW} ${Math.round(yardPxL + 30)}`}
              className="w-full max-w-[520px] h-auto block"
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

            <div style={{ marginTop: '8px', fontSize: '11px', color: '#6A7264', fontVariantNumeric: 'tabular-nums' }}>
              {isEn
                ? `Scale: 1 m ≈ ${Math.round(scale)} px · Official parcel boundary and seasonal bed layout`
                : `Mõõtkava: 1 m ≈ ${Math.round(scale)} px · Kaardil on kujutatud ametlik krundipiir ja aiaplaneering`}
            </div>
          </div>
        </section>
      )}

      {/* ================= PAGE 2: BED INVENTORY & SUCCESSION ================= */}
      {selectedBinderPages.inventory && (
        <section data-testid="binder_page_inventory" className="binder-page" style={{ marginBottom: '40px' }}>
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
              {isEn ? 'ANNEX 1 · COMPLETE INVENTORY' : 'LISA 1 · TÄIELIK INVENTUUR'}
            </div>
            <h2
              className="font-serif-display"
              style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#1C2419' }}
            >
              {isEn
                ? `Bed Passport & Succession Plantings (${activeYear})`
                : `Peenarde detailpass ja järjestikülvid (${activeYear})`}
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
                    flexWrap: 'wrap',
                    gap: '6px',
                    borderBottom: '1px solid #EFEAE0',
                    paddingBottom: '6px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span className="inline-flex items-center text-[#4F6B45]" aria-hidden="true">
                      {bed.type === 'greenhouse' ? (
                        <Home size={15} />
                      ) : bed.type === 'pot' ? (
                        <Flower2 size={15} />
                      ) : (
                        <LayoutGrid size={15} />
                      )}
                    </span>
                    <strong style={{ fontSize: '14px', color: '#252A22' }}>{bed.name}</strong>
                    <span style={{ fontSize: '12px', color: '#6A7264', fontVariantNumeric: 'tabular-nums' }}>
                      ({bed.width} m × {bed.length} m · {getCoverLabel(bed.coverType, bed.type)})
                    </span>
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#4F6B45', fontVariantNumeric: 'tabular-nums' }}>
                    {isEn ? 'Area:' : 'Pindala:'} {(bed.width * bed.length).toFixed(1)} m²
                  </span>
                </div>

                {slots.length > 0 ? (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', fontSize: '12px', marginTop: '8px', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ color: '#6A7264', textAlign: 'left', borderBottom: '1px solid #EAE5D9' }}>
                          <th style={{ padding: '4px 6px' }}>{isEn ? 'Phase' : 'Faas'}</th>
                          <th style={{ padding: '4px 6px' }}>{isEn ? 'Crop & Variety' : 'Kultuur ja sort'}</th>
                          <th style={{ padding: '4px 6px' }}>{isEn ? 'Family' : 'Sugukond'}</th>
                          <th style={{ padding: '4px 6px' }}>{isEn ? 'Sow' : 'Külv'}</th>
                          <th style={{ padding: '4px 6px' }}>{isEn ? 'Harvest' : 'Koristus'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {slots.map((s) => (
                          <tr key={s.id} style={{ borderBottom: '1px dotted #EAE5D9' }}>
                            <td style={{ padding: '4px 6px', fontWeight: 600 }}>
                              {s.seasonSlot === 'early_spring'
                                ? isEn
                                  ? 'Spring'
                                  : 'Kevad'
                                : s.seasonSlot === 'autumn_late'
                                  ? isEn
                                    ? 'Autumn'
                                    : 'Sügis'
                                  : isEn
                                    ? 'Main crop'
                                    : 'Põhikultuur'}
                            </td>
                            <td style={{ padding: '4px 6px' }}>
                              <strong>{getPlantDisplayName(s.plantId, s.plantName)}</strong>{' '}
                              {s.variety && `(${s.variety})`}
                            </td>
                            <td style={{ padding: '4px 6px', color: '#555C4F' }}>
                              {getFamilyLabel(s.botanicalFamily)}
                            </td>
                            <td style={{ padding: '4px 6px', fontVariantNumeric: 'tabular-nums' }}>{s.sowDate}</td>
                            <td style={{ padding: '4px 6px', fontVariantNumeric: 'tabular-nums' }}>{s.harvestDate}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div style={{ fontSize: '12px', color: '#555C4F', fontStyle: 'italic', marginTop: '6px' }}>
                    {isEn
                      ? 'No active succession phases scheduled for this bed yet.'
                      : 'Peenrale pole veel lisatud aktiivseid järelkülvi etappe.'}
                  </div>
                )}

                {/* Visual Bed Layout Strip with Soil Fill & Botanical Vector Stamps */}
                {bed.plantings && bed.plantings.length > 0 && (
                  <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px dashed #E5DFD3' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#4F6B45', marginBottom: '6px', fontVariantNumeric: 'tabular-nums' }}>
                      {isEn
                        ? `Planted bed map (${bed.plantings.length} ${bed.plantings.length === 1 ? 'placement' : 'placements'}):`
                        : `Külviasetus peenras (${bed.plantings.length} ${bed.plantings.length === 1 ? 'taim' : 'taime'}):`}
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
                      {bed.plantings.map((p) => {
                        const cropLabel = getPlantDisplayName(p.plantId, p.plantName);
                        return (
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
                            <BotanicalPlantIcon plantId={p.plantId} plantName={cropLabel} size={16} ariaHidden />
                            <span style={{ fontWeight: 600 }}>{cropLabel}</span>
                            <span style={{ fontSize: '9px', color: '#D5C7B7', fontVariantNumeric: 'tabular-nums' }}>
                              ({p.gridX + 1},{p.gridY + 1})
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ================= PAGE 3: COMPANION PLANTING MATRIX ================= */}
      {selectedBinderPages.companions && (
        <section data-testid="binder_page_companions" className="binder-page" style={{ marginBottom: '40px' }}>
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
              {isEn ? 'ANNEX 2 · BIOLOGICAL SYNERGY' : 'LISA 2 · BIOLOOGILINE KOOSTÖÖ'}
            </div>
            <h2
              className="font-serif-display"
              style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#1C2419' }}
            >
              {isEn
                ? 'Companion Planting Matrix & Rotation Rules'
                : 'Seltsilistaimede tabel ja külvikorra reeglid'}
            </h2>
          </div>

          <div style={{ overflowX: 'auto' }}>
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
                  <th style={{ padding: '8px 10px' }}>{isEn ? 'Crop' : 'Taim / Kultuur'}</th>
                  <th style={{ padding: '8px 10px' }}>{isEn ? 'Family' : 'Sugukond'}</th>
                  <th style={{ padding: '8px 10px', color: '#276749' }}>
                    {isEn ? 'Beneficial Companions' : 'Head seltsilised (soodustavad kasvu)'}
                  </th>
                  <th style={{ padding: '8px 10px', color: '#B4233A' }}>
                    {isEn ? 'Avoid Neighbors' : 'Ebasoovitavad naabrid (väldi!)'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {activePlants.slice(0, 14).map((p) => {
                  const cropLabel = isEn && p.nameEn ? p.nameEn : p.name;
                  return (
                    <tr key={p.id} style={{ borderBottom: '1px solid #EAE5D9' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 700 }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <BotanicalPlantIcon plantId={p.id} plantName={cropLabel} size={18} ariaHidden />
                          <span>{cropLabel}</span>
                        </div>
                      </td>
                      <td style={{ padding: '8px 10px', color: '#555C4F' }}>{getFamilyLabel(p.family)}</td>
                      <td style={{ padding: '8px 10px', color: '#276749' }}>
                        {p.companionsGood && p.companionsGood.length > 0
                          ? p.companionsGood.join(', ')
                          : isEn
                            ? 'Compatible with most crops'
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
          </div>

          {/* Rotation principles callout */}
          <div
            style={{
              marginTop: '20px',
              padding: '14px 18px',
              backgroundColor: '#F3EFE6',
              border: '1px solid #C9BFA9',
              borderRadius: '8px',
              fontSize: '12px',
              color: '#252A22',
              lineHeight: 1.55
            }}
          >
            <strong style={{ display: 'block', marginBottom: '4px', color: '#2B3A26' }}>
              {isEn ? '4-Year Crop Rotation Core Rules:' : '4-aastase külvikorra põhireeglid:'}
            </strong>
            {isEn ? (
              <span>
                1. Avoid planting nightshades (tomato, potato, pepper) in the same bed for 3–4 years. <br />
                2. Keep a minimum 4-year break for brassicas (cabbage, radish, rocket) to prevent clubroot. <br />
                3. Legumes (peas, bush beans) fix atmospheric nitrogen ahead of heavy-feeding crops.
              </span>
            ) : (
              <span>
                1. Ära istuta maavitsalisi (tomat, kartul, paprika) samale peenrale varem kui 3–4 aasta pärast. <br />
                2. Ristõieliste (kapsad, redis, rukola) vaheaeg peab nuutrite vältimiseks olema vähemalt 4 aastat.{' '}
                <br />
                3. Liblikõielised (hernes, aeduba) rikastavad mulda loodusliku lämmastikuga enne toitainerikkaid
                kultuure.
              </span>
            )}
          </div>
        </section>
      )}

      {/* ================= PAGE 4: SOWING & HARVEST CALENDAR ================= */}
      {selectedBinderPages.calendar && (
        <section data-testid="binder_page_calendar" className="binder-page" style={{ marginBottom: '40px' }}>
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
              {isEn ? 'ANNEX 3 · SEASONAL ACTION PLAN' : 'LISA 3 · TEGEVUSKAVA'}
            </div>
            <h2
              className="font-serif-display"
              style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#1C2419' }}
            >
              {isEn ? 'Seasonal Sowing & Harvest Calendar' : 'Hooajaline külvi- ja koristuskalender'}
            </h2>
          </div>

          <div className="print-calendar-grid grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {seasonalCalendarCards.map((m) => (
              <div
                key={m.month}
                style={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #D5CEBE',
                  borderRadius: '8px',
                  padding: '12px',
                  fontSize: '12px',
                  lineHeight: 1.5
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
              color: '#555C4F',
              borderTop: '1px solid #EAE5D9',
              paddingTop: '16px'
            }}
          >
            {isEn
              ? `KÜLV · Nordic Garden Planning System · Seasonal sheet for ${activeYear}`
              : `KÜLV · Põhjamaine aiaplaneerimise süsteem · Väljatrükk kehtib hooajaks ${activeYear}`}
          </div>
        </section>
      )}

      {/* ================= PAGE 5: 4-YEAR CROP ROTATION WORKSHEET & FIELD LOG ================= */}
      {selectedBinderPages.field_log && (
        <section data-testid="binder_page_field_log" className="binder-page">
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
              {isEn ? 'ANNEX 4 · FIELD PASSPORT & LOG' : 'LISA 4 · VÄLIPASS JA PÄEVIK'}
            </div>
            <h2
              className="font-serif-display"
              style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#1C2419' }}
            >
              {isEn
                ? `4-Year Crop Rotation Field Passport (${activeYear}–${activeYear + 3})`
                : `4-aastane külvikorra välipass ja vaatlused (${activeYear}–${activeYear + 3})`}
            </h2>
            <div style={{ fontSize: '12px', color: '#555C4F', marginTop: '4px' }}>
              {isEn
                ? 'Record actual sowing dates, compost applications, and harvest observations by hand while working outdoors.'
                : 'Kanna siia käsitsi tegelikud külvid, komposti lisamised ja saagivaatlused aias töötamisel.'}
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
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
                  <th style={{ padding: '8px 10px', textAlign: 'left', width: '22%' }}>
                    {isEn ? 'Bed / Location' : 'Peenar / Asukoht'}
                  </th>
                  <th style={{ padding: '8px 8px', textAlign: 'left', width: '18%', fontVariantNumeric: 'tabular-nums' }}>
                    {isEn ? `Year 1 (${activeYear})` : `Aasta 1 (${activeYear})`}
                  </th>
                  <th style={{ padding: '8px 8px', textAlign: 'left', width: '18%', fontVariantNumeric: 'tabular-nums' }}>
                    {isEn ? `Year 2 (${activeYear + 1})` : `Aasta 2 (${activeYear + 1})`}
                  </th>
                  <th style={{ padding: '8px 8px', textAlign: 'left', width: '18%', fontVariantNumeric: 'tabular-nums' }}>
                    {isEn ? `Year 3 (${activeYear + 2})` : `Aasta 3 (${activeYear + 2})`}
                  </th>
                  <th style={{ padding: '8px 8px', textAlign: 'left', width: '24%' }}>
                    {isEn ? 'Field Notes' : 'Välipäevik & märkmed'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {beds.map((b, idx) => {
                  const bSlots = successionSlots.filter((s) => s.bedId === b.id && s.year === activeYear);
                  const currentCropStr =
                    bSlots.length > 0
                      ? bSlots.map((s) => getPlantDisplayName(s.plantId, s.plantName)).join(', ')
                      : b.plantings.length > 0
                        ? b.plantings
                            .map((p) => getPlantDisplayName(p.plantId, p.plantName))
                            .slice(0, 2)
                            .join(', ')
                        : isEn
                          ? 'Open bed'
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
                        <span style={{ fontSize: '10px', color: '#6A7264', fontVariantNumeric: 'tabular-nums' }}>
                          {b.width} m × {b.length} m ({getCoverLabel(b.coverType, b.type)})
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
                          color: '#555C4F'
                        }}
                      >
                        <div style={{ height: '22px', borderBottom: '1px dashed #C9BFA9' }} />
                      </td>
                      <td
                        style={{
                          padding: '10px 8px',
                          verticalAlign: 'top',
                          borderLeft: '1px dotted #D5CEBE',
                          color: '#555C4F'
                        }}
                      >
                        <div style={{ height: '22px', borderBottom: '1px dashed #C9BFA9' }} />
                      </td>
                      <td
                        style={{
                          padding: '10px 8px',
                          verticalAlign: 'top',
                          borderLeft: '1px dotted #D5CEBE',
                          color: '#555C4F'
                        }}
                      >
                        <div style={{ height: '22px', borderBottom: '1px dashed #C9BFA9' }} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Active Pest & Treatment Watchlist */}
          {bedHealthIssues.length > 0 && (
            <div
              data-testid="binder_field_log_health_watchlist"
              style={{
                backgroundColor: '#FFFFFF',
                border: '1.5px solid #8C1D18',
                borderRadius: '8px',
                padding: '12px 14px',
                marginBottom: '18px'
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#8C1D18', marginBottom: '8px', letterSpacing: '0.03em' }}>
                {isEn
                  ? 'ACTIVE PEST, DISEASE & TREATMENT WATCHLIST:'
                  : 'AKTIIVSED KAHJURID, HAIGUSED JA RAVITEGEVUSED:'}
              </div>
              <table style={{ width: '100%', fontSize: '11px', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #D5CEBE', textAlign: 'left', color: '#4E5648' }}>
                    <th style={{ padding: '4px 6px 6px 0' }}>{isEn ? 'Bed / Crop' : 'Peenar / Taim'}</th>
                    <th style={{ padding: '4px 6px 6px 6px' }}>{isEn ? 'Issue / Source' : 'Probleem / Allikas'}</th>
                    <th style={{ padding: '4px 6px 6px 6px' }}>{isEn ? 'Treatment' : 'Ravi'}</th>
                    <th style={{ padding: '4px 0 6px 6px', width: '24%' }}>{isEn ? 'Follow-up Note' : 'Järelkontroll'}</th>
                  </tr>
                </thead>
                <tbody>
                  {bedHealthIssues.slice(0, 6).map((issue) => (
                    <tr key={issue.id} style={{ borderBottom: '1px solid #EAE5D9' }}>
                      <td style={{ padding: '6px 6px 6px 0', verticalAlign: 'top', fontWeight: 600, color: '#2B3A26' }}>
                        {issue.bedName || (isEn ? 'Garden' : 'Aed')}
                        {issue.plantName ? ` · ${issue.plantName}` : ''}
                      </td>
                      <td style={{ padding: '6px', verticalAlign: 'top', color: '#22251F' }}>
                        {issue.title}{' '}
                        <span style={{ fontSize: '10px', color: '#555C4F' }}>
                          ({issue.source === 'clinic' ? (isEn ? 'Clinic' : 'Kliinik') : (isEn ? 'Log' : 'Vaatlus')})
                        </span>
                      </td>
                      <td style={{ padding: '6px', verticalAlign: 'top', color: '#3B4236' }}>
                        {issue.linkedTaskTitle
                          ? `${issue.treatmentStatus === 'done' ? '✓ ' : '• '}${issue.linkedTaskTitle}`
                          : isEn
                            ? 'Needs task'
                            : 'Vajab ravitööd'}
                      </td>
                      <td style={{ padding: '6px 0 6px 6px', verticalAlign: 'bottom' }}>
                        <div style={{ borderBottom: '1px dashed #9CA395', height: '16px' }} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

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
              {isEn
                ? 'SEASON SUMMARY & SOIL FEEDING LOG:'
                : 'HOOAJA KOKKUVÕTE JA VÄETAMISE PÄEVIK:'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {(isEn
                ? [
                    'Spring compost / liming:',
                    'Last spring frost date:',
                    'First autumn frost date:',
                    'Top harvest / field observation:'
                  ]
                : [
                    'Kevadine kompost / lupjamine:',
                    'Viimane kevadine öökülm:',
                    'Esimene sügisene öökülm:',
                    'Parim saagikus / tähelepanek:'
                  ]
              ).map((label) => (
                <div key={label} style={{ display: 'flex', alignItems: 'baseline', gap: '8px', fontSize: '11px' }}>
                  <span style={{ color: '#555C4F', minWidth: '150px' }}>{label}</span>
                  <div style={{ flex: 1, borderBottom: '1px dotted #999', minHeight: '14px' }} />
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              textAlign: 'center',
              fontSize: '11px',
              color: '#555C4F',
              borderTop: '1px solid #EAE5D9',
              paddingTop: '12px'
            }}
          >
            {isEn
              ? 'KÜLV · Nordic Garden Planning System · Punched for A4 seasonal garden binder'
              : 'KÜLV · Põhjamaine aiaplaneerimise süsteem · Väljatrükk köidetav aianduskausta (A4 formaat)'}
          </div>
        </section>
      )}
    </>
  );
};

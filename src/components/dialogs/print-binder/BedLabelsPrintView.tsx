import React from 'react';
import type { GardenBed, Plant } from '../../../types';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';
import type { BedLabelDensity } from '../GardenBinderPrintDialog';

export interface BedLabelsPrintViewProps {
  isEn: boolean;
  activeYear: number;
  printDate: string;
  safeBedsCount: number;
  filteredLabelBeds: GardenBed[];
  plants: Plant[];
  labelDensity: BedLabelDensity;
  includeCareNotes: boolean;
  getCoverLabel: (coverType: string | undefined, bedType?: string) => string;
  getFamilyLabel: (familyKey: string | undefined) => string;
  onShowAllBeds: () => void;
}

export const BedLabelsPrintView: React.FC<BedLabelsPrintViewProps> = ({
  isEn,
  activeYear,
  printDate,
  safeBedsCount,
  filteredLabelBeds,
  plants,
  labelDensity,
  includeCareNotes,
  getCoverLabel,
  getFamilyLabel,
  onShowAllBeds
}) => {
  return (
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
              ? `Waterproof Bed & Crop Stake Labels · ${activeYear}`
              : `Veekindlad peenra- ja taimesildid · ${activeYear}`}
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#555C4F' }}>
            {isEn
              ? 'Cut along dashed guides and laminate or slip into weatherproof stake sleeves.'
              : 'Lõika mööda katkendjooni ning lamineeri või aseta veekindlasse silditaskusse.'}
          </p>
        </div>
        <div
          style={{
            fontSize: '11px',
            fontFamily: 'monospace',
            fontVariantNumeric: 'tabular-nums',
            color: '#4F6B45',
            fontWeight: 700
          }}
        >
          {filteredLabelBeds.length} {isEn ? 'beds' : 'peenart'} ·{' '}
          {labelDensity === 'compact'
            ? isEn
              ? '3-col strips'
              : '3 veergu'
            : isEn
              ? '2-col cards'
              : '2 veergu'}{' '}
          · {printDate}
        </div>
      </div>

      {filteredLabelBeds.length === 0 ? (
        <div
          data-testid="print_labels_empty_state"
          style={{
            border: '1px dashed #9CA395',
            borderRadius: '10px',
            padding: '32px 20px',
            textAlign: 'center',
            color: '#555C4F',
            fontSize: '13px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '12px'
          }}
        >
          <div>
            {safeBedsCount === 0
              ? isEn
                ? 'Add at least one garden bed first to generate cut-out bed labels.'
                : 'Lisa esmalt vähemalt üks peenar, et koostada väljalõigatavad peenrasildid.'
              : isEn
                ? 'No beds match the selected filter.'
                : 'Valitud filtriga ei sobi ükski peenar.'}
          </div>
          {safeBedsCount > 0 && (
            <button
              type="button"
              onClick={onShowAllBeds}
              className="no-print min-h-[44px] px-4 py-2 rounded-xl border border-[#4F6B45] bg-white text-[#2B3A26] text-xs font-bold cursor-pointer"
            >
              {isEn ? 'Show all beds' : 'Näita kõiki peenraid'}
            </button>
          )}
        </div>
      ) : (
        <div
          data-testid="print_labels_grid"
          data-density={labelDensity}
          className={
            labelDensity === 'compact'
              ? 'print-labels-grid-compact grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5'
              : 'print-labels-grid-standard grid grid-cols-1 sm:grid-cols-2 gap-3.5'
          }
        >
          {filteredLabelBeds.map((bed) => {
            const uniquePlantIds = Array.from(new Set(bed.plantings.map((p) => p.plantId)));
            const bedPlants = uniquePlantIds
              .map((pid) => plants.find((pl) => pl.id === pid))
              .filter((pl): pl is NonNullable<typeof pl> => Boolean(pl));
            const isCompact = labelDensity === 'compact';
            const maxCropsShown = isCompact ? 4 : 6;

            return (
              <article
                key={bed.id}
                data-testid={`bed_label_card_${bed.id}`}
                style={{
                  border: '1.5px dashed #4F6B45',
                  borderRadius: isCompact ? '8px' : '10px',
                  backgroundColor: '#FFFFFF',
                  padding: isCompact ? '10px' : '14px',
                  breakInside: 'avoid',
                  pageBreakInside: 'avoid',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: isCompact ? '6px' : '8px'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '8px',
                    borderBottom: '1px solid #DDD6C7',
                    paddingBottom: isCompact ? '6px' : '8px'
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      className="font-serif-display"
                      style={{
                        fontSize: isCompact ? '14px' : '16px',
                        fontWeight: 800,
                        color: '#1C2419'
                      }}
                    >
                      {bed.name}
                    </div>
                    <div
                      style={{
                        fontSize: isCompact ? '10px' : '11px',
                        fontFamily: 'monospace',
                        fontVariantNumeric: 'tabular-nums',
                        color: '#555C4F',
                        marginTop: '2px'
                      }}
                    >
                      {bed.width.toFixed(1)} × {bed.length.toFixed(1)} m ·{' '}
                      {(bed.width * bed.length).toFixed(1)} m² ·{' '}
                      {getCoverLabel(bed.coverType, bed.type)}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: '10px',
                      fontFamily: 'monospace',
                      fontVariantNumeric: 'tabular-nums',
                      fontWeight: 700,
                      color: '#2B3A26',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    KÜLV {activeYear}
                  </span>
                </div>

                {bedPlants.length === 0 ? (
                  <div style={{ fontSize: '12px', color: '#6A7264', fontStyle: 'italic' }}>
                    {isEn ? 'Open bed — ready for seasonal sowing' : 'Vaba peenar — valmis külviks'}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: isCompact ? '4px' : '6px' }}>
                    {bedPlants.slice(0, maxCropsShown).map((pl) => {
                      const cropLabel = isEn && pl.nameEn ? pl.nameEn : pl.name;
                      return (
                        <div
                          key={pl.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '6px',
                            fontSize: isCompact ? '11px' : '12px'
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 700, color: '#1C2419', minWidth: 0 }}>
                            <BotanicalPlantIcon plantId={pl.id} plantName={cropLabel} size={isCompact ? 14 : 16} ariaHidden />
                            <span>{cropLabel}</span>
                          </span>
                          {includeCareNotes && (
                            <span
                              style={{
                                fontSize: isCompact ? '9.5px' : '10.5px',
                                fontFamily: 'monospace',
                                fontVariantNumeric: 'tabular-nums',
                                color: '#555C4F',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {pl.spacingCm} cm · {pl.daysToMaturity} {isEn ? 'd' : 'p'}
                              {!isCompact && pl.family ? ` · ${getFamilyLabel(pl.family)}` : ''}
                            </span>
                          )}
                        </div>
                      );
                    })}
                    {bedPlants.length > maxCropsShown && (
                      <div style={{ fontSize: '10.5px', color: '#555C4F' }}>
                        +{bedPlants.length - maxCropsShown} {isEn ? 'more crops' : 'kultuuri veel'}
                      </div>
                    )}
                  </div>
                )}

                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: '6px',
                    borderTop: '1px dotted #C9BFA9',
                    fontSize: isCompact ? '9.5px' : '10.5px',
                    fontVariantNumeric: 'tabular-nums',
                    color: '#555C4F',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '6px'
                  }}
                >
                  <span>
                    {isEn ? 'Sown:' : 'Külvatud:'} ________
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
  );
};

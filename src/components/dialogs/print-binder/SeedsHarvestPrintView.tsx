import React from 'react';
import type { GardenBed, Plant } from '../../../types';
import type { CustomShoppingItem } from '../../../types/seedInventory';
import type { buildYardYieldReport } from '../../../logic/harvestAnalytics';
import type { reconcileSeedShopping } from '../../../logic/seedInventoryEngine';

export interface SeedsHarvestPrintViewProps {
  isEn: boolean;
  activeYear: number;
  locationName?: string;
  printDate: string;
  beds: GardenBed[];
  safePlants: Plant[];
  totalCultivatedAreaM2: number;
  yieldReport: ReturnType<typeof buildYardYieldReport>;
  seedSummary: ReturnType<typeof reconcileSeedShopping>;
  customItems: CustomShoppingItem[];
}

export const SeedsHarvestPrintView: React.FC<SeedsHarvestPrintViewProps> = ({
  isEn,
  activeYear,
  locationName,
  printDate,
  beds,
  safePlants,
  totalCultivatedAreaM2,
  yieldReport,
  seedSummary,
  customItems
}) => {
  return (
    <section data-testid="seeds_harvest_field_sheet" className="binder-page">
      {/* Field Sheet Masthead */}
      <div
        style={{
          borderBottom: '2px solid #2B3A26',
          paddingBottom: '12px',
          marginBottom: '18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: '10px'
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: '#4F6B45', textTransform: 'uppercase' }}>
            {isEn ? `KÜLV · Field Sheet ${activeYear}` : `KÜLV · Välitabel ${activeYear}`}
          </div>
          <h3
            className="font-serif-display"
            style={{ margin: '4px 0 0 0', fontSize: '22px', fontWeight: 800, color: '#1C2419' }}
          >
            {isEn ? 'Bed Summary, Seed Checklist & Harvest Sheet' : 'Peenarde, seemnete ja saagi välitabel'}
          </h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#4E5648' }}>
            {(locationName || (isEn ? 'Nordic Garden' : 'Põhjamaine aed'))} · {printDate}
          </p>
        </div>
        <div style={{ textAlign: 'right', fontSize: '11px', color: '#4E5648', fontFamily: 'monospace' }}>
          <div>{beds.length} {isEn ? 'beds' : 'peenart'} · {totalCultivatedAreaM2.toFixed(1)} m²</div>
          <div>{yieldReport.totalWeightKg.toFixed(2)} kg {isEn ? 'harvested' : 'koristatud'}</div>
        </div>
      </div>

      {/* 4-Cell Summary Strip */}
      <div
        className="print-avoid-break"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          border: '1px solid #C9BFA9',
          borderRadius: '8px',
          backgroundColor: '#FFFFFF',
          marginBottom: '18px'
        }}
      >
        {[
          {
            label: isEn ? 'Cultivated Area' : 'Kasvupind',
            value: `${totalCultivatedAreaM2.toFixed(1)} m²`,
            sub: `${beds.length} ${isEn ? 'beds' : 'peenart'}`
          },
          {
            label: isEn ? 'Seed Vault Stock' : 'Seemnepank',
            value: `${seedSummary.vaultUsablePackets}`,
            sub: isEn ? 'usable packets' : 'kasutuskõlblikku pakki'
          },
          {
            label: isEn ? 'To-Buy Items' : 'Ostunimekiri',
            value: `${seedSummary.totalToBuyItems}`,
            sub: `${seedSummary.coveredCount}/${seedSummary.totalPlannedCrops} ${isEn ? 'covered' : 'olemas'}`
          },
          {
            label: isEn ? `${activeYear} Harvest` : `${activeYear} saak`,
            value: `${yieldReport.totalWeightKg.toFixed(2)} kg`,
            sub: `${yieldReport.totalHarvests} ${isEn ? 'entries' : 'kirjet'}`
          }
        ].map((stat, idx) => (
          <div
            key={stat.label}
            style={{
              padding: '10px 12px',
              borderLeft: idx > 0 ? '1px solid #E5DFD2' : 'none'
            }}
          >
            <div style={{ fontSize: '10px', fontWeight: 700, color: '#5F675A', textTransform: 'uppercase' }}>
              {stat.label}
            </div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: '#1C2419', fontFamily: 'monospace', marginTop: '2px' }}>
              {stat.value}
            </div>
            <div style={{ fontSize: '10px', color: '#5F675A', fontFamily: 'monospace' }}>{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Section 1: Active Bed Crop Summary */}
      <div className="print-avoid-break" style={{ marginBottom: '20px' }}>
        <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 800, color: '#2B3A26', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {isEn ? '1. Bed Layouts & Planted Crops' : '1. Peenarde jaotus ja kultuurid'}
        </h4>
        {beds.length === 0 ? (
          <p style={{ margin: 0, fontSize: '12px', color: '#5F675A' }}>
            {isEn ? 'No garden beds created yet.' : 'Aias pole veel ühtegi peenart.'}
          </p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', backgroundColor: '#FFFFFF', border: '1px solid #C9BFA9' }}>
            <thead>
              <tr style={{ backgroundColor: '#F3EFE6', borderBottom: '1px solid #C9BFA9', textAlign: 'left' }}>
                <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26' }}>{isEn ? 'Bed' : 'Peenar'}</th>
                <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>{isEn ? 'Size' : 'Mõõdud'}</th>
                <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26' }}>{isEn ? 'Planted Crops' : 'Kultuurid'}</th>
              </tr>
            </thead>
            <tbody>
              {beds.map((bed) => {
                const crops = Array.from(
                  new Set(
                    (bed.plantings || []).map((c) => {
                      const found = safePlants.find((p) => p.id === c.plantId);
                      return isEn && found?.nameEn ? found.nameEn : c.plantName;
                    })
                  )
                );
                return (
                  <tr key={bed.id} style={{ borderBottom: '1px solid #EAE5D9' }}>
                    <td style={{ padding: '7px 10px', fontWeight: 700, color: '#1C2419' }}>{bed.name}</td>
                    <td style={{ padding: '7px 10px', fontFamily: 'monospace', color: '#4E5648', whiteSpace: 'nowrap' }}>
                      {bed.length.toFixed(1)}×{bed.width.toFixed(1)} m ({(bed.length * bed.width).toFixed(1)} m²)
                    </td>
                    <td style={{ padding: '7px 10px', color: '#2A2E24' }}>
                      {crops.length > 0
                        ? crops.join(', ')
                        : isEn
                          ? 'Open / unplanted'
                          : 'Istutamata'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Section 2: Seed Vault & Shopping Checklist */}
      <div className="print-avoid-break" style={{ marginBottom: '20px' }}>
        <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 800, color: '#2B3A26', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {isEn ? '2. Seed List & Nursery Checklist' : '2. Seemnete nimekiri ja ostukontroll'}
        </h4>
        {seedSummary.items.length === 0 && customItems.length === 0 ? (
          <p style={{ margin: 0, fontSize: '12px', color: '#5F675A' }}>
            {isEn
              ? 'Add crops to your beds or packets to your Seed Vault to generate a sowing checklist.'
              : 'Lisa peenardesse kultuure või seemnepanka pakke, et koostada külvi- ja ostunimekiri.'}
          </p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', backgroundColor: '#FFFFFF', border: '1px solid #C9BFA9' }}>
            <thead>
              <tr style={{ backgroundColor: '#F3EFE6', borderBottom: '1px solid #C9BFA9', textAlign: 'left' }}>
                <th style={{ padding: '7px 8px', width: '28px', textAlign: 'center' }}>✓</th>
                <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26' }}>{isEn ? 'Crop / Item' : 'Kultuur / tarvik'}</th>
                <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>{isEn ? 'Need' : 'Vaja'}</th>
                <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>{isEn ? 'In Stock' : 'Laos'}</th>
                <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>{isEn ? 'To Buy' : 'Osta'}</th>
              </tr>
            </thead>
            <tbody>
              {seedSummary.items.map((item) => {
                const unitLabel = item.unitKind === 'sets' ? (isEn ? 'sets' : 'tk') : (isEn ? 'pkt' : 'pakk');
                const isDone = item.checked || item.stockStatus === 'covered';
                return (
                  <tr key={item.checkKey} style={{ borderBottom: '1px solid #EAE5D9' }}>
                    <td style={{ padding: '6px 8px', textAlign: 'center', fontFamily: 'monospace', fontWeight: 700 }}>
                      {isDone ? '[x]' : '[ ]'}
                    </td>
                    <td style={{ padding: '6px 10px', fontWeight: 600, color: '#1C2419' }}>
                      {isEn ? item.demand.plantNameEn || item.demand.plantName : item.demand.plantName}
                    </td>
                    <td style={{ padding: '6px 10px', fontFamily: 'monospace', color: '#4E5648' }}>
                      {item.neededUnits} {unitLabel}
                    </td>
                    <td style={{ padding: '6px 10px', fontFamily: 'monospace', color: '#4E5648' }}>
                      {item.usableStockPackets}
                    </td>
                    <td style={{ padding: '6px 10px', fontFamily: 'monospace', fontWeight: 700, color: item.plannedBuyUnits > 0 ? '#8F3E14' : '#3E5637' }}>
                      {item.plannedBuyUnits > 0 ? `${item.plannedBuyUnits} ${unitLabel}` : isEn ? 'Ready' : 'Olemas'}
                    </td>
                  </tr>
                );
              })}
              {customItems.map((ci) => (
                <tr key={ci.id} style={{ borderBottom: '1px solid #EAE5D9' }}>
                  <td style={{ padding: '6px 8px', textAlign: 'center', fontFamily: 'monospace', fontWeight: 700 }}>
                    {ci.checked ? '[x]' : '[ ]'}
                  </td>
                  <td style={{ padding: '6px 10px', fontWeight: 600, color: '#1C2419' }}>{ci.name}</td>
                  <td style={{ padding: '6px 10px', fontFamily: 'monospace', color: '#4E5648' }}>{ci.quantity} {ci.unit}</td>
                  <td style={{ padding: '6px 10px', fontFamily: 'monospace', color: '#4E5648' }}>—</td>
                  <td style={{ padding: '6px 10px', fontFamily: 'monospace', fontWeight: 700, color: ci.checked ? '#3E5637' : '#8F3E14' }}>
                    {ci.checked ? (isEn ? 'Bought' : 'Ostetud') : `${ci.quantity} ${ci.unit}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Section 3: Season Harvest Yield Ledger & Paper Tally Rows */}
      <div className="print-avoid-break">
        <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 800, color: '#2B3A26', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {isEn ? `3. ${activeYear} Harvest Yield Ledger` : `3. ${activeYear}. a saagi arvestusleht`}
        </h4>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', backgroundColor: '#FFFFFF', border: '1px solid #C9BFA9' }}>
          <thead>
            <tr style={{ backgroundColor: '#F3EFE6', borderBottom: '1px solid #C9BFA9', textAlign: 'left' }}>
              <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26' }}>{isEn ? 'Bed' : 'Peenar'}</th>
              <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>{isEn ? 'Logged (kg)' : 'Saak (kg)'}</th>
              <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>{isEn ? 'Target %' : 'Eesmärk %'}</th>
              <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>kg/m²</th>
              <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26' }}>{isEn ? 'Top Crop / Field Notes' : 'Põhikultuur / märkmed'}</th>
            </tr>
          </thead>
          <tbody>
            {yieldReport.bedSummaries.map((row) => (
              <tr key={row.bedId} style={{ borderBottom: '1px solid #EAE5D9' }}>
                <td style={{ padding: '7px 10px', fontWeight: 700, color: '#1C2419' }}>{row.bedName}</td>
                <td style={{ padding: '7px 10px', fontFamily: 'monospace', color: '#1C2419' }}>
                  {row.totalWeightKg.toFixed(2)} kg
                </td>
                <td style={{ padding: '7px 10px', fontFamily: 'monospace', color: '#4E5648' }}>
                  {row.targetProgressPct !== null ? `${row.targetProgressPct}%` : '—'}
                </td>
                <td style={{ padding: '7px 10px', fontFamily: 'monospace', color: '#4E5648' }}>
                  {row.yieldPerSqmKg.toFixed(2)}
                </td>
                <td style={{ padding: '7px 10px', color: '#4E5648' }}>
                  {row.byPlant[0] ? `${row.byPlant[0].plantName} (${row.byPlant[0].totalWeightKg.toFixed(1)} kg)` : '____________________'}
                </td>
              </tr>
            ))}
            <tr style={{ backgroundColor: '#F3EFE6', fontWeight: 800 }}>
              <td style={{ padding: '7px 10px', color: '#1C2419' }}>{isEn ? 'Yard Total' : 'Aed kokku'}</td>
              <td style={{ padding: '7px 10px', fontFamily: 'monospace', color: '#1C2419' }}>
                {yieldReport.totalWeightKg.toFixed(2)} kg
              </td>
              <td style={{ padding: '7px 10px', fontFamily: 'monospace', color: '#1C2419' }}>
                {yieldReport.targetProgressPct !== null ? `${yieldReport.targetProgressPct}%` : '—'}
              </td>
              <td style={{ padding: '7px 10px', fontFamily: 'monospace', color: '#1C2419' }}>
                {yieldReport.avgYieldPerSqmKg.toFixed(2)}
              </td>
              <td style={{ padding: '7px 10px', fontFamily: 'monospace', color: '#4E5648' }}>
                {yieldReport.totalHarvests} {isEn ? 'harvest logs' : 'saagikirjet'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
};

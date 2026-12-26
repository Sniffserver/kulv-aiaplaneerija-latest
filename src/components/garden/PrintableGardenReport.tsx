import React from 'react';
import { useGarden } from '../../context/GardenContext';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import {
  formatDimensionsM,
  formatLocaleDate,
  formatLocaleNumber,
  formatLocalizedCount
} from '../../i18n/localeFormat';
import { buildBedHealthLog } from '../../logic/bedHealthLogEngine';

export const PrintableGardenReport: React.FC = () => {
  const { beds, plants, journal, tasks, language } = useGarden();
  const isEn = language === 'en';
  const currentYear = new Date().getFullYear();
  const yearHarvests = (journal || []).filter(
    (entry) => entry.category === 'harvest' && entry.date?.startsWith(`${currentYear}-`)
  );
  const bedHealth = buildBedHealthLog({
    journal: journal || [],
    tasks: tasks || [],
    beds,
    plants,
    language,
    selectedYear: currentYear,
    maxIssues: 8
  });
  const totalHarvestKg = yearHarvests.reduce((sum, entry) => {
    if (typeof entry.harvestWeightKg === 'number') return sum + entry.harvestWeightKg;
    if (typeof entry.yieldAmount === 'number') {
      if (entry.yieldUnit === 'g') return sum + entry.yieldAmount / 1000;
      if (entry.yieldUnit === 'kg') return sum + entry.yieldAmount;
    }
    return sum;
  }, 0);

  return (
    <div className="printable-report" style={{ display: 'none', padding: '24px', backgroundColor: '#FFFFFF', color: '#1F241B', fontFamily: 'serif' }}>
      <div style={{ borderBottom: '2px solid #3E5637', paddingBottom: '12px', marginBottom: '20px' }}>
        <h2 style={{ margin: 0, fontSize: '24px', color: '#2B3A26' }}>
          {isEn ? 'KÜLV — Garden Plan & Plant Inventory' : 'KÜLV — Aiaplaan ja taimede pass'}
        </h2>
        <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#4E5648' }}>
          {isEn ? 'Printable field binder sheet' : 'Trükitav aiamapi leht'} · {formatLocaleDate(new Date(), language)}
        </p>
      </div>

      <h2 style={{ fontSize: '18px', color: '#2B3A26', borderBottom: '1px solid #C9BFA9', paddingBottom: '6px' }}>
        {isEn ? 'Garden Beds & Crop Coordinates' : 'Peenrad ja kultuuride asetus'}
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
        {beds.map((bed) => (
          <div
            key={bed.id}
            className="printable-report-card"
            style={{
              border: '1.5px solid #8E826E',
              borderRadius: '8px',
              padding: '12px',
              backgroundColor: '#FAF7F0'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px' }}>
              <strong style={{ fontSize: '15px', color: '#2B3A26' }}>{bed.name}</strong>
              <span style={{ fontSize: '12px', color: '#4E5648', fontFamily: 'monospace' }}>
                {formatDimensionsM(bed.width, bed.length, language)} ({formatLocaleNumber(bed.width * bed.length, language, 1)} m²)
              </span>
            </div>

            {bed.plantings.length > 0 ? (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #D5CEBE',
                  padding: '8px',
                  borderRadius: '6px'
                }}
              >
                {bed.plantings.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      backgroundColor: '#F7F3EA',
                      border: '1px solid #C9BFA9',
                      borderRadius: '4px',
                      padding: '2px 6px',
                      color: '#1F241B',
                      fontSize: '11px'
                    }}
                  >
                    <BotanicalPlantIcon plantId={p.plantId} plantName={p.plantName} size={16} ariaHidden />
                    <span style={{ fontWeight: 600 }}>{p.plantName}</span>
                    <span style={{ fontSize: '10px', color: '#4E5648', fontFamily: 'monospace' }}>
                      ({p.gridX + 1},{p.gridY + 1})
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '12px', color: '#5F675A', fontStyle: 'italic' }}>
                {isEn ? 'No crops planted yet.' : 'Peenras pole veel aktiivseid kultuure.'}
              </div>
            )}
          </div>
        ))}
      </div>

      {yearHarvests.length > 0 && (
        <div className="printable-report-card" style={{ marginBottom: '24px' }}>
          <h2 style={{ fontSize: '18px', color: '#2B3A26', borderBottom: '1px solid #C9BFA9', paddingBottom: '6px' }}>
            {isEn ? `${currentYear} Harvest Summary` : `${currentYear}. aasta saagi kokkuvõte`}
          </h2>
          <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#2A2E24', fontFamily: 'monospace' }}>
            {formatLocalizedCount(yearHarvests.length, language, {
              etSingular: 'saagikirje',
              etPartitive: 'saagikirjet',
              enSingular: 'logged harvest',
              enPlural: 'logged harvests'
            })}{' '}
            · {formatLocaleNumber(totalHarvestKg, language, 2)} kg {isEn ? 'total' : 'kokku'}
          </p>
        </div>
      )}

      {bedHealth.issues.length > 0 && (
        <div className="printable-report-card" style={{ marginBottom: '24px' }}>
          <h2 style={{ fontSize: '18px', color: '#2B3A26', borderBottom: '1px solid #C9BFA9', paddingBottom: '6px' }}>
            {isEn ? `${currentYear} Pest & Treatment Log` : `${currentYear}. aasta kahjurite ja ravi logi`}
          </h2>
          <ul style={{ margin: '8px 0 0 18px', padding: 0, fontSize: '12px', color: '#22251F', lineHeight: 1.45 }}>
            {bedHealth.issues.map((issue) => (
              <li key={issue.id} style={{ marginBottom: '4px' }}>
                <strong>{issue.bedName ? `${issue.bedName}: ` : ''}{issue.title}</strong> ({issue.date})
                {issue.linkedTaskTitle
                  ? ` — ${issue.treatmentStatus === 'done' ? (isEn ? 'Done:' : 'Tehtud:') : (isEn ? 'Scheduled:' : 'Planeeritud:')} ${issue.linkedTaskTitle}`
                  : isEn
                    ? ' — Needs follow-up task'
                    : ' — Vajab ravitööd'}
              </li>
            ))}
          </ul>
        </div>
      )}

      <h2 style={{ fontSize: '18px', color: '#2B3A26', borderBottom: '1px solid #C9BFA9', paddingBottom: '6px' }}>
        {isEn ? 'Plant Catalog' : 'Taimestik'}
      </h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '8px' }}>
        {plants.map((plant) => (
          <div
            key={plant.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 8px',
              border: '1px solid #C9BFA9',
              borderRadius: '6px',
              fontSize: '12px'
            }}
          >
            <BotanicalPlantIcon plantId={plant.id} plantName={plant.name} size={18} ariaHidden />
            <div>
              <div style={{ fontWeight: 700 }}>{isEn ? plant.nameEn || plant.name : plant.name}</div>
              <div style={{ fontSize: '10px', color: '#4E5648', fontFamily: 'monospace' }}>
                {plant.family} · {plant.spacingCm} cm
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

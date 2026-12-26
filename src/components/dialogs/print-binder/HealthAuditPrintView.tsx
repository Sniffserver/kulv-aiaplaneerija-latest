import React, { useState } from 'react';
import { AlertTriangle, ArrowUpRight, Bug, Check, CheckCircle2, Plus, Stethoscope } from 'lucide-react';
import { SOIL_CHARACTERISTICS } from '../../../logic/irrigationAdvisor';
import type { buildSeasonalGardenHealthReport } from '../../../logic/gardenHealthReportEngine';
import type { BedHealthIssueRecord } from '../../../logic/bedHealthLogEngine';

export interface HealthAuditPrintViewProps {
  isEn: boolean;
  printDate: string;
  healthReport: ReturnType<typeof buildSeasonalGardenHealthReport>;
  onClose: () => void;
  onJumpToRotation?: () => void;
  onJumpToSeeds?: () => void;
  onJumpToWatering?: () => void;
  onJumpToGarden?: () => void;
  onJumpToPlantClinic?: (opts?: { bedId?: string | null; plantId?: string | null }) => void;
  onAddTreatmentTask?: (issue: BedHealthIssueRecord) => void;
}

export const HealthAuditPrintView: React.FC<HealthAuditPrintViewProps> = ({
  isEn,
  printDate,
  healthReport,
  onClose,
  onJumpToRotation,
  onJumpToSeeds,
  onJumpToWatering,
  onJumpToGarden,
  onJumpToPlantClinic,
  onAddTreatmentTask
}) => {
  const [addedTaskIssueIds, setAddedTaskIssueIds] = useState<string[]>([]);

  const handleAddTask = (issue: BedHealthIssueRecord) => {
    if (!onAddTreatmentTask || addedTaskIssueIds.includes(issue.id)) return;
    onAddTreatmentTask(issue);
    setAddedTaskIssueIds((prev) => [...prev, issue.id]);
  };

  return (
    <section data-testid="seasonal_health_report_sheet" className="binder-page">
      {/* Report Masthead */}
      <div
        style={{
          borderBottom: '2px solid #2B3A26',
          paddingBottom: '14px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: '10px'
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: '#4F6B45', textTransform: 'uppercase' }}>
            {isEn ? `KÜLV · Season ${healthReport.year}` : `KÜLV · Hooaeg ${healthReport.year}`}
          </div>
          <h3
            className="font-serif-display"
            style={{ margin: '4px 0 0 0', fontSize: '22px', fontWeight: 800, color: '#1C2419' }}
          >
            {isEn ? 'Seasonal Garden Health & Agronomy Report' : 'Hooaja aia tervise- ja agronoomiaraport'}
          </h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#4E5648' }}>
            {(healthReport.locationName || (isEn ? 'Nordic Garden' : 'Põhjamaine aed'))} ·{' '}
            {isEn
              ? SOIL_CHARACTERISTICS[healthReport.soilType].nameEn
              : SOIL_CHARACTERISTICS[healthReport.soilType].name}{' '}
            · {printDate}
          </p>
        </div>

        <div
          style={{
            fontSize: '12px',
            color: '#2B3A26',
            fontVariantNumeric: 'tabular-nums',
            textAlign: 'right'
          }}
        >
          <strong>
            {healthReport.overview.bedCount} {isEn ? 'beds' : 'peenart'}
          </strong>{' '}
          · {healthReport.overview.totalAreaM2.toFixed(1)} m² ·{' '}
          {healthReport.overview.uniqueCropCount} {isEn ? 'crops' : 'kultuuri'}
        </div>
      </div>

      {/* Priority Action Checklist */}
      <div
        style={{
          backgroundColor: '#F3EFE6',
          border: '1px solid #C9BFA9',
          borderRadius: '10px',
          padding: '14px 16px',
          marginBottom: '20px'
        }}
      >
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            color: '#2B3A26',
            marginBottom: '10px'
          }}
        >
          {isEn ? 'Priority Next Actions' : 'Prioriteetsed järgmised sammud'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {healthReport.priorityActions.map((action) => {
            const jumpHandler =
              action.area === 'health'
                ? onJumpToPlantClinic
                  ? () => onJumpToPlantClinic()
                  : undefined
                : action.area === 'rotation'
                  ? onJumpToRotation
                  : action.area === 'seeds'
                    ? onJumpToSeeds
                    : action.area === 'watering'
                      ? onJumpToWatering
                      : onJumpToGarden;
            return (
              <div
                key={action.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '12px',
                  paddingTop: '8px',
                  borderTop: '1px solid #DDD5C4'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', minWidth: 0 }}>
                  {action.severity === 'high' ? (
                    <AlertTriangle size={15} style={{ color: '#9E3219', flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                  ) : (
                    <CheckCircle2 size={15} style={{ color: '#355E3B', flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                  )}
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#1C2419' }}>
                      {action.title}
                    </div>
                    <div style={{ fontSize: '12px', color: '#4E5648', marginTop: '2px' }}>
                      {action.detail}
                    </div>
                  </div>
                </div>
                {jumpHandler && (
                  <button
                    type="button"
                    className="no-print min-h-[44px] px-3 py-1.5 rounded-xl border border-[#C9BFA9] bg-white text-[#2B3A26] text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                    onClick={() => {
                      onClose();
                      jumpHandler();
                    }}
                  >
                    <span>{isEn ? 'Open' : 'Ava'}</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4-Domain Agronomy Audit Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '14px',
          marginBottom: '20px'
        }}
      >
        {/* 1. Crop Rotation */}
        <div
          data-testid="health_section_rotation"
          style={{
            border: '1px solid #C9BFA9',
            borderRadius: '10px',
            padding: '14px',
            backgroundColor: '#FFFFFF'
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#4F6B45' }}>
            {isEn ? '1. Multi-Year Crop Rotation' : '1. Külvikorra audit'}
          </div>
          <div style={{ marginTop: '6px', fontSize: '14px', fontWeight: 700, color: '#1C2419', fontVariantNumeric: 'tabular-nums' }}>
            {healthReport.rotation.conflictBedsCount} {isEn ? 'conflicts' : 'konflikti'} ·{' '}
            {healthReport.rotation.cautionBedsCount} {isEn ? 'caution' : 'tähelepanu'} ·{' '}
            {healthReport.rotation.safeBedsCount} {isEn ? 'safe' : 'korras'}
          </div>
          <div style={{ marginTop: '4px', fontSize: '12px', color: '#4E5648', fontVariantNumeric: 'tabular-nums' }}>
            {isEn
              ? `Bed history coverage: ${healthReport.rotation.historyCoveragePct}%`
              : `Peenarde ajaloo kaetus: ${healthReport.rotation.historyCoveragePct}%`}
          </div>
          {healthReport.rotation.alerts.length > 0 ? (
            <ul style={{ margin: '10px 0 0 16px', padding: 0, fontSize: '12px', color: '#2A2E24', lineHeight: 1.45 }}>
              {healthReport.rotation.alerts.slice(0, 4).map((a, idx) => (
                <li key={`${a.bedId}-${idx}`} style={{ marginBottom: '4px' }}>
                  <strong>{a.bedName}:</strong> {a.message}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: '10px 0 0 0', fontSize: '12px', color: '#355E3B' }}>
              {isEn
                ? 'No multi-year family repetition conflicts detected.'
                : 'Sugukondade korduvuse konflikte ei leitud.'}
            </p>
          )}
        </div>

        {/* 2. Companion Planting */}
        <div
          data-testid="health_section_companions"
          style={{
            border: '1px solid #C9BFA9',
            borderRadius: '10px',
            padding: '14px',
            backgroundColor: '#FFFFFF'
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#4F6B45' }}>
            {isEn ? '2. Companion Planting Balance' : '2. Seltsilistaimede tasakaal'}
          </div>
          <div style={{ marginTop: '6px', fontSize: '14px', fontWeight: 700, color: '#1C2419', fontVariantNumeric: 'tabular-nums' }}>
            {healthReport.companions.beneficialPairsCount} {isEn ? 'beneficial' : 'toetavat'} ·{' '}
            {healthReport.companions.conflictPairsCount} {isEn ? 'incompatible' : 'sobimatut'}
          </div>
          {healthReport.companions.conflicts.length > 0 ? (
            <ul style={{ margin: '10px 0 0 16px', padding: 0, fontSize: '12px', color: '#2A2E24', lineHeight: 1.45 }}>
              {healthReport.companions.conflicts.slice(0, 4).map((c, idx) => (
                <li key={`${c.bedId}-${idx}`} style={{ marginBottom: '4px' }}>
                  <strong>{c.bedName}:</strong> {c.plantA} + {c.plantB} — {c.reason}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: '10px 0 0 0', fontSize: '12px', color: '#355E3B' }}>
              {isEn
                ? 'All adjacent planted neighbors are compatible.'
                : 'Kõik kõrvuti istutatud naabrid sobivad omavahel.'}
            </p>
          )}
        </div>

        {/* 3. Seed Vault & Shopping */}
        <div
          data-testid="health_section_seeds"
          style={{
            border: '1px solid #C9BFA9',
            borderRadius: '10px',
            padding: '14px',
            backgroundColor: '#FFFFFF'
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#4F6B45' }}>
            {isEn ? '3. Seed Vault & Readiness' : '3. Seemnevaru ja valmidus'}
          </div>
          <div style={{ marginTop: '6px', fontSize: '14px', fontWeight: 700, color: '#1C2419', fontVariantNumeric: 'tabular-nums' }}>
            {healthReport.seeds.usablePackets} {isEn ? 'usable packets' : 'kasutuskõlblikku pakki'} ·{' '}
            {healthReport.seeds.uncoveredCropsCount} {isEn ? 'to buy' : 'osta'}
          </div>
          <div style={{ marginTop: '4px', fontSize: '12px', color: '#4E5648', fontVariantNumeric: 'tabular-nums' }}>
            {isEn
              ? `Expiring this season: ${healthReport.seeds.expiringSoonCount} · Expired: ${healthReport.seeds.expiredCount}`
              : `Aegub sel hooajal: ${healthReport.seeds.expiringSoonCount} · Aegunud: ${healthReport.seeds.expiredCount}`}
          </div>
          {healthReport.seeds.uncoveredCropNames.length > 0 && (
            <p style={{ margin: '8px 0 0 0', fontSize: '12px', color: '#2A2E24' }}>
              <strong>{isEn ? 'Missing stock:' : 'Puuduv varu:'}</strong>{' '}
              {healthReport.seeds.uncoveredCropNames.join(', ')}
            </p>
          )}
          {healthReport.seeds.expiringPacketNames.length > 0 && (
            <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#8F3E14' }}>
              <strong>{isEn ? 'Check expiry:' : 'Kontrolli säilivust:'}</strong>{' '}
              {healthReport.seeds.expiringPacketNames.join(', ')}
            </p>
          )}
        </div>

        {/* 4. Water Balance & Harvest */}
        <div
          data-testid="health_section_hydration_harvest"
          style={{
            border: '1px solid #C9BFA9',
            borderRadius: '10px',
            padding: '14px',
            backgroundColor: '#FFFFFF'
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#4F6B45' }}>
            {isEn ? '4. Water Balance & Harvest Totals' : '4. Veebilanss ja saagi kokkuvõte'}
          </div>
          <div style={{ marginTop: '6px', fontSize: '14px', fontWeight: 700, color: '#1C2419', fontVariantNumeric: 'tabular-nums' }}>
            {healthReport.hydration.totalRain7Days.toFixed(1)} mm {isEn ? 'rain (7d)' : 'vihma (7p)'} · ~
            {healthReport.hydration.totalLitersNeeded} L
          </div>
          <div style={{ marginTop: '4px', fontSize: '12px', color: '#4E5648', fontVariantNumeric: 'tabular-nums' }}>
            {healthReport.hydration.bedsNeedingWaterCount} {isEn ? 'beds due' : 'peenart vajab vett'} ·{' '}
            {healthReport.hydration.greenhouseBedCount} {isEn ? 'rain-shielded' : 'vihmavarjus'}
          </div>
          <div
            style={{
              marginTop: '10px',
              paddingTop: '8px',
              borderTop: '1px solid #EAE5D9',
              fontSize: '12px',
              color: '#2A2E24',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            <strong>{isEn ? 'Recorded season harvest:' : 'Hooaja salvestatud saak:'}</strong>{' '}
            {healthReport.harvest.totalSeasonKg.toFixed(1)} kg ({healthReport.harvest.harvestEntriesCount}{' '}
            {isEn ? 'logs' : 'kannet'})
            {healthReport.harvest.topCropName && (
              <span>
                {' '}
                · {isEn ? 'Top crop:' : 'Parim saak:'} {healthReport.harvest.topCropName} (
                {healthReport.harvest.topCropKg.toFixed(1)} kg)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 5. Active Pest, Disease & Plant Clinic Treatment Log */}
      <div
        data-testid="health_section_pest_treatment"
        style={{
          border: '1px solid #C9BFA9',
          borderRadius: '10px',
          padding: '14px 16px',
          backgroundColor: '#FFFFFF',
          marginBottom: '20px'
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '10px'
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#4F6B45', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Bug size={13} aria-hidden="true" />
              <span>{isEn ? '5. Pest, Disease & Treatment Log' : '5. Kahjurite, haiguste ja ravi päevik'}</span>
            </div>
            <div style={{ marginTop: '4px', fontSize: '13px', fontWeight: 700, color: '#1C2419', fontVariantNumeric: 'tabular-nums' }}>
              {healthReport.bedHealth.activeIssuesCount}{' '}
              {isEn
                ? healthReport.bedHealth.activeIssuesCount === 1 ? 'recorded issue' : 'recorded issues'
                : healthReport.bedHealth.activeIssuesCount === 1 ? 'salvestatud probleem' : 'salvestatud probleemi'}{' '}
              · {healthReport.bedHealth.clinicDiagnosesCount}{' '}
              {isEn ? 'Clinic diagnoses' : 'kliiniku diagnoosi'} ·{' '}
              {healthReport.bedHealth.openTreatmentTasksCount}{' '}
              {isEn ? 'open treatments' : 'ootel ravitegevust'}
            </div>
          </div>

          {onJumpToPlantClinic && (
            <button
              type="button"
              data-testid="health_open_plant_clinic_btn"
              onClick={() => {
                onClose();
                onJumpToPlantClinic();
              }}
              className="no-print min-h-[44px] px-3 py-1.5 rounded-xl border border-[#4F6B45] bg-[#F3EFE6] text-[#2B3A26] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <Stethoscope size={14} aria-hidden="true" />
              <span>{isEn ? 'Open Plant Clinic' : 'Ava taimekliinik'}</span>
            </button>
          )}
        </div>

        {healthReport.bedHealth.issues.length === 0 ? (
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#355E3B' }}>
            {isEn
              ? 'No pest or disease problems logged this season.'
              : 'Sel hooajal pole ühtegi kahjuri- ega haigusprobleemi registreeritud.'}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {healthReport.bedHealth.issues.slice(0, 8).map((issue) => {
              const localTaskAdded = addedTaskIssueIds.includes(issue.id);
              const isOpen = issue.treatmentStatus === 'open' || localTaskAdded;
              const isDone = issue.treatmentStatus === 'done' && !localTaskAdded;
              return (
                <div
                  key={issue.id}
                  data-testid={`health_issue_row_${issue.id}`}
                  style={{
                    borderTop: '1px solid #EAE5D9',
                    paddingTop: '10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: '10px'
                  }}
                >
                  <div style={{ minWidth: '200px', flex: '1 1 260px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <strong style={{ fontSize: '13px', color: '#1C2419' }}>{issue.title}</strong>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '4px',
                          backgroundColor: issue.source === 'clinic' ? '#E4F2F6' : '#FBEAE7',
                          color: issue.source === 'clinic' ? '#1E4A5A' : '#8C1D18',
                          textTransform: 'uppercase',
                          letterSpacing: '0.03em'
                        }}
                      >
                        {issue.source === 'clinic'
                          ? isEn
                            ? 'Clinic'
                            : 'Kliinik'
                          : isEn
                            ? 'Field note'
                            : 'Vaatlus'}
                      </span>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '4px',
                          backgroundColor: isDone ? '#E2ECE3' : isOpen ? '#FAF1DC' : '#F3EFE6',
                          color: isDone ? '#243D2B' : isOpen ? '#7A4A0B' : '#555C4F'
                        }}
                      >
                        {isDone
                          ? isEn
                            ? 'Treated'
                            : 'Ravitud'
                          : isOpen
                            ? isEn
                              ? 'Treatment scheduled'
                              : 'Ravi planeeritud'
                            : isEn
                              ? 'Needs task'
                              : 'Vajab tööd'}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#555C4F', marginTop: '3px', fontVariantNumeric: 'tabular-nums' }}>
                      {issue.date || '—'}
                      {issue.bedName ? ` · ${issue.bedName}` : ''}
                      {issue.plantName ? ` · ${issue.plantName}` : ''}
                      {issue.linkedTaskTitle ? ` · ${isEn ? 'Task:' : 'Töö:'} ${issue.linkedTaskTitle}` : ''}
                    </div>
                    {issue.summary && (
                      <div style={{ fontSize: '12px', color: '#3B4236', marginTop: '3px', lineHeight: 1.4 }}>
                        {issue.summary}
                      </div>
                    )}
                  </div>

                  <div className="no-print flex items-center gap-1.5 shrink-0">
                    {onAddTreatmentTask && issue.treatmentStatus === 'none' && (
                      <button
                        type="button"
                        data-testid={`health_add_task_${issue.id}`}
                        disabled={localTaskAdded}
                        onClick={() => handleAddTask(issue)}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[#4F6B45] bg-[#4F6B45] disabled:bg-[#E2ECE3] disabled:text-[#243D2B] disabled:border-[#C9BFA9] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        {localTaskAdded ? (
                          <Check size={14} aria-hidden="true" />
                        ) : (
                          <Plus size={14} aria-hidden="true" />
                        )}
                        <span>
                          {localTaskAdded
                            ? isEn
                              ? 'Task added'
                              : 'Töö lisatud'
                            : isEn
                              ? 'Add treatment task'
                              : 'Lisa ravitöö'}
                        </span>
                      </button>
                    )}

                    {onJumpToPlantClinic && (
                      <button
                        type="button"
                        data-testid={`health_clinic_issue_${issue.id}`}
                        onClick={() => {
                          onClose();
                          onJumpToPlantClinic({
                            bedId: issue.bedId,
                            plantId: issue.plantId
                          });
                        }}
                        className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[#C9BFA9] bg-white text-[#2B3A26] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                      >
                        <Stethoscope size={13} aria-hidden="true" />
                        <span>{isEn ? 'Diagnose' : 'Kliinik'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
          ? `KÜLV · Seasonal Garden Health Report (${healthReport.year}) · Ready for A4 PDF export`
          : `KÜLV · Hooaja aia terviseraport (${healthReport.year}) · A4 PDF väljatrükk`}
      </div>
    </section>
  );
};

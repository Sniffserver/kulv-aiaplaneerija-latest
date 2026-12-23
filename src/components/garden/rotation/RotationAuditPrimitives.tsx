import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  History,
  ShieldAlert,
  Sparkles
} from 'lucide-react';
import type { BotanicalFamilyId, RotationConflictAlert } from '../../../types/rotation';
import type { BedRotationStatus } from '../../../logic/yardRotationAuditEngine';
import { BOTANICAL_FAMILY_DETAILS } from '../../../logic/cropRotationEngine';

export function familyDisplayName(family: BotanicalFamilyId, isEn: boolean): string {
  const info = BOTANICAL_FAMILY_DETAILS[family];
  if (!info) return family;
  return isEn ? info.nameEn : info.nameEt;
}

export const StatusDisplay: React.FC<{ status: BedRotationStatus; isEn: boolean }> = ({ status, isEn }) => {
  if (status === 'conflict') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-danger-text,#8C1D18)] whitespace-nowrap">
        <AlertTriangle size={14} aria-hidden="true" className="shrink-0" />
        <span>{isEn ? 'Conflict' : 'Konflikt'}</span>
      </span>
    );
  }
  if (status === 'caution') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-warning-text,#92400E)] whitespace-nowrap">
        <ShieldAlert size={14} aria-hidden="true" className="shrink-0" />
        <span>{isEn ? 'Caution' : 'Ettevaatust'}</span>
      </span>
    );
  }
  if (status === 'synergy') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-primary,#4F6B45)] whitespace-nowrap">
        <Sparkles size={14} aria-hidden="true" className="shrink-0" />
        <span>{isEn ? 'Nitrogen boost' : 'Lämmastiku tugi'}</span>
      </span>
    );
  }
  if (status === 'no_history') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
        <History size={14} aria-hidden="true" className="shrink-0" />
        <span>{isEn ? 'No history' : 'Ajalugu puudub'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kulv-primary,#4F6B45)] whitespace-nowrap">
      <CheckCircle2 size={14} aria-hidden="true" className="shrink-0" />
      <span>{isEn ? 'Safe' : 'Korras'}</span>
    </span>
  );
};

export const AlertDetailList: React.FC<{ alerts: RotationConflictAlert[]; isEn: boolean }> = ({
  alerts,
  isEn
}) => {
  if (alerts.length === 0) {
    return (
      <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)]">
        {isEn
          ? 'No botanical rotation conflicts detected for this season.'
          : 'Sellel hooajal külvikorra konflikte ei ole.'}
      </p>
    );
  }

  return (
    <ul className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/70">
      {alerts.map((alert) => {
        const isDanger = alert.severity === 'danger';
        const isWarn = alert.severity === 'warning';
        const isGood = alert.severity === 'good';
        const headingClass = isDanger
          ? 'text-[var(--kulv-danger-text,#8C1D18)]'
          : isWarn
            ? 'text-[var(--kulv-warning-text,#92400E)]'
            : isGood
              ? 'text-[var(--kulv-primary,#4F6B45)]'
              : 'text-[var(--kulv-text,#2A2E24)]';

        return (
          <li key={alert.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
            <div className={`text-xs font-bold flex items-center gap-1.5 ${headingClass}`}>
              {isDanger && <AlertTriangle size={13} aria-hidden="true" className="shrink-0" />}
              {isWarn && <ShieldAlert size={13} aria-hidden="true" className="shrink-0" />}
              {isGood && <Sparkles size={13} aria-hidden="true" className="shrink-0" />}
              <span>{isEn ? alert.titleEn : alert.titleEt}</span>
            </div>
            <p className="m-0 text-xs text-[var(--kulv-text,#2A2E24)] leading-relaxed">
              {isEn ? alert.messageEn : alert.messageEt}
            </p>
            <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] leading-relaxed">
              <strong className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Action: ' : 'Soovitus: '}
              </strong>
              {isEn ? alert.recommendationEn : alert.recommendationEt}
            </p>
            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
              {alert.evidence.source}
              {alert.breakYearsRequired > 0 && (
                <>
                  {' · '}
                  <span className="font-mono tabular-nums">
                    {isEn
                      ? `Min break: ${alert.breakYearsRequired} yrs`
                      : `Min paus: ${alert.breakYearsRequired} a`}
                  </span>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
};

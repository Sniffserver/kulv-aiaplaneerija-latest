import React from 'react';
import type { SeedPacket } from '../../../types';
import type { SeedActionScheduleItem, SeedActionType } from '../../../logic/seedTransplantShoppingEngine';
import { getPlantVaultSummary } from '../../../logic/seedInventoryEngine';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';

export interface SeedScheduleTabPanelProps {
  isEn: boolean;
  schedule: SeedActionScheduleItem[];
  packets: SeedPacket[];
  selectedYear: number;
  actionLabel: (action: SeedActionType) => string;
}

export const SeedScheduleTabPanel: React.FC<SeedScheduleTabPanelProps> = ({
  isEn,
  schedule,
  packets,
  selectedYear,
  actionLabel
}) => {
  return (
    <div data-testid="seed_schedule_table" className="px-3.5 py-2.5 overflow-x-auto">
      {schedule.length === 0 ? (
        <div className="py-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)]">
          {isEn
            ? 'No sowing dates scheduled for the current scope.'
            : 'Valitud vaates pole veel planeeritud külviaegu.'}
        </div>
      ) : (
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/70 text-[11px] text-[var(--kulv-text-muted,#5F675A)] text-left">
              <th className="py-1.5 pr-2 font-semibold">{isEn ? 'Date' : 'Kuupäev'}</th>
              <th className="py-1.5 px-2 font-semibold">{isEn ? 'Action' : 'Tegevus'}</th>
              <th className="py-1.5 px-2 font-semibold">{isEn ? 'Crop & Bed' : 'Taim ja peenar'}</th>
              <th className="py-1.5 px-2 font-semibold">{isEn ? 'Vault' : 'Seemnevaru'}</th>
              <th className="py-1.5 pl-2 font-semibold text-right">{isEn ? 'Quantity' : 'Kogus'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/40">
            {schedule.map((step) => {
              const name = isEn ? step.plantNameEn : step.plantName;
              const vaultSummary = getPlantVaultSummary(
                step.plantId,
                step.plantName,
                step.plantNameEn,
                packets,
                selectedYear
              );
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
                    <span className="inline-flex items-center gap-1.5">
                      <BotanicalPlantIcon plantId={step.plantId} plantName={name} size={16} ariaHidden />
                      <span className="font-semibold">{name}</span>
                      <span className="text-[var(--kulv-text-muted,#5F675A)]"> · {step.bedName}</span>
                    </span>
                  </td>
                  <td className="py-2 px-2 whitespace-nowrap text-[11px]">
                    {vaultSummary.usablePackets > 0 ? (
                      <span className="font-semibold font-mono tabular-nums text-[var(--kulv-primary-strong,#243D2B)]">
                        {isEn
                          ? `In Stock (${vaultSummary.usablePackets})`
                          : `Olemas (${vaultSummary.usablePackets})`}
                      </span>
                    ) : (
                      <span className="font-semibold text-[var(--kulv-warning-text,#7A4B00)]">
                        {isEn ? 'Need to Buy' : 'Vaja osta'}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pl-2 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                    {step.quantity} {unit}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
};

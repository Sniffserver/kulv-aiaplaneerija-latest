import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Edit3,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Sprout,
  Trash2,
  Warehouse,
  X
} from 'lucide-react';
import type {
  CustomShoppingCategory,
  GardenBed,
  GrowingCycle,
  Plant,
  SeedPacket,
  SeedViabilityStatus
} from '../../../types';
import type { PacketViabilityInfo } from '../../../logic/seedInventoryEngine';
import {
  getPacketBedPlacements,
  resolvePacketCatalogPlant
} from '../../../logic/seedToBedLinker';
import { getActiveCyclesForSeedPacket } from '../../../logic/cycleToBedEngine';
import { getStageLabel } from '../../../logic/growingCycleEngine';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';

export type VaultViabilityFilter = 'all' | 'fresh' | 'low_stock' | 'expiring_soon' | 'expired';

export interface EvaluatedVaultPacket {
  packet: SeedPacket;
  viability: PacketViabilityInfo;
}

export interface SeedVaultTabPanelProps {
  isEn: boolean;
  packets: SeedPacket[];
  filteredVaultPackets: EvaluatedVaultPacket[];
  restockCandidatePackets: EvaluatedVaultPacket[];
  vaultStatusCounts: Record<VaultViabilityFilter, number>;
  vaultViabilityFilter: VaultViabilityFilter;
  onChangeViabilityFilter: (filter: VaultViabilityFilter) => void;
  vaultQuery: string;
  onChangeVaultQuery: (query: string) => void;
  customItems: Array<{ name: string }>;
  onAddCustomItem: (input: {
    name: string;
    category: CustomShoppingCategory;
    quantity: number;
    unit: string;
  }) => void;
  onAdjustPacketCount: (packetId: string, delta: number) => void;
  onDeletePacket: (packetId: string) => void;
  onOpenAddPacket: () => void;
  onOpenEditPacket: (packet: SeedPacket) => void;
  viabilityToneClass: (status: SeedViabilityStatus) => string;
  showNotice: (message: string) => void;
  beds?: GardenBed[];
  allPlants?: Plant[];
  growingCycles?: GrowingCycle[];
  onOpenGrowingCycles?: () => void;
  onPlantInBed?: (
    plant: Plant,
    bedId?: string,
    varietyMeta?: { varietyName?: string; seedPacketId?: string }
  ) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]';

export const SeedVaultTabPanel: React.FC<SeedVaultTabPanelProps> = ({
  isEn,
  packets,
  filteredVaultPackets,
  restockCandidatePackets,
  vaultStatusCounts,
  vaultViabilityFilter,
  onChangeViabilityFilter,
  vaultQuery,
  onChangeVaultQuery,
  customItems,
  onAddCustomItem,
  onAdjustPacketCount,
  onDeletePacket,
  onOpenAddPacket,
  onOpenEditPacket,
  viabilityToneClass,
  showNotice,
  beds = [],
  allPlants = [],
  growingCycles = [],
  onOpenGrowingCycles,
  onPlantInBed
}) => {
  const [choosingBedForPacketId, setChoosingBedForPacketId] = useState<string | null>(null);

  const packetContextById = useMemo(() => {
    const map = new Map<
      string,
      {
        resolvedPlant: Plant | null;
        placements: ReturnType<typeof getPacketBedPlacements>;
        activeCycles: GrowingCycle[];
      }
    >();
    for (const { packet } of filteredVaultPackets) {
      const resolvedPlant = resolvePacketCatalogPlant(packet, allPlants);
      const placements = getPacketBedPlacements(packet, beds, allPlants);
      const activeCycles = getActiveCyclesForSeedPacket(packet, growingCycles, allPlants);
      map.set(packet.id, { resolvedPlant, placements, activeCycles });
    }
    return map;
  }, [filteredVaultPackets, beds, allPlants, growingCycles]);

  const unplantedUsableCount = useMemo(() => {
    let count = 0;
    for (const { packet, viability } of filteredVaultPackets) {
      if (!viability.isUsable || packet.packetsRemaining <= 0) continue;
      const ctx = packetContextById.get(packet.id);
      if (ctx?.resolvedPlant && ctx.placements.length === 0) {
        count += 1;
      }
    }
    return count;
  }, [filteredVaultPackets, packetContextById]);

  const getOrderedBedsForPlant = (plant: Plant): GardenBed[] => {
    if (!plant.isGreenhouseCrop) return beds;
    return [...beds].sort((a, b) => {
      const aGh = a.type === 'greenhouse' || a.coverType === 'greenhouse' ? 0 : 1;
      const bGh = b.type === 'greenhouse' || b.coverType === 'greenhouse' ? 0 : 1;
      return aGh - bGh;
    });
  };

  const handlePlantPacketClick = (packet: SeedPacket, resolvedPlant: Plant) => {
    if (!onPlantInBed) return;
    if (beds.length <= 1) {
      setChoosingBedForPacketId(null);
      onPlantInBed(resolvedPlant, beds[0]?.id, {
        varietyName: packet.variety?.trim() || undefined,
        seedPacketId: packet.id
      });
      return;
    }
    setChoosingBedForPacketId((prev) => (prev === packet.id ? null : packet.id));
  };

  const handleChooseBedForPacket = (packet: SeedPacket, resolvedPlant: Plant, bedId: string) => {
    if (!onPlantInBed) return;
    setChoosingBedForPacketId(null);
    onPlantInBed(resolvedPlant, bedId, {
      varietyName: packet.variety?.trim() || undefined,
      seedPacketId: packet.id
    });
  };

  return (
    <div data-testid="seed_vault_view" className="flex flex-col">
      {/* Streamlined Vault search & viability filter bar */}
      <div className="px-3.5 py-2.5 border-b border-[var(--kulv-border,#C9BFA9)]/60 flex items-center justify-between gap-2.5 flex-wrap bg-[var(--kulv-bg,#FAF6ED)]/40">
        <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto max-w-full pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {(
            [
              { id: 'all', et: 'Kõik', en: 'All' },
              { id: 'fresh', et: 'Värsked', en: 'Fresh' },
              { id: 'low_stock', et: 'Vähene varu', en: 'Low Stock' },
              { id: 'expiring_soon', et: 'Kasuta sel hooajal', en: 'Expiring Soon' },
              { id: 'expired', et: 'Aegunud', en: 'Expired' }
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              data-testid={`vault_filter_${f.id}`}
              aria-pressed={vaultViabilityFilter === f.id}
              onClick={() => onChangeViabilityFilter(f.id)}
              className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${FOCUS_RING} ${
                vaultViabilityFilter === f.id
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
              }`}
            >
              <span>{isEn ? f.en : f.et}</span>
              <span className="font-mono tabular-nums text-[11px] opacity-80">
                {vaultStatusCounts[f.id]}
              </span>
            </button>
          ))}

          {restockCandidatePackets.length > 0 && (
            <button
              type="button"
              data-testid="vault_restock_shopping_btn"
              onClick={() => {
                const existingNames = new Set(customItems.map((i) => i.name.toLowerCase()));
                let added = 0;
                for (const { packet } of restockCandidatePackets) {
                  const cropLabel = isEn && packet.cropNameEn ? packet.cropNameEn : packet.cropName;
                  const label = packet.variety ? `${cropLabel} (${packet.variety})` : cropLabel;
                  if (existingNames.has(label.toLowerCase())) continue;
                  onAddCustomItem({
                    name: label,
                    category: 'seeds',
                    quantity: 1,
                    unit: isEn ? 'pkt' : 'pakk'
                  });
                  existingNames.add(label.toLowerCase());
                  added += 1;
                }
                showNotice(
                  added > 0
                    ? isEn
                      ? `Added ${added} replacement seed ${added === 1 ? 'packet' : 'packets'} to your shopping list.`
                      : `Lisati ${added} asenduspakki sinu ostunimekirja.`
                    : isEn
                      ? 'All low-stock and expired seeds are already on your shopping list.'
                      : 'Kõik vähese varuga ja aegunud seemned on juba ostunimekirjas.'
                );
              }}
              className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)] cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${FOCUS_RING}`}
            >
              <ShoppingCart size={13} aria-hidden="true" />
              <span>
                {isEn
                  ? `Restock ${restockCandidatePackets.length} to list`
                  : `Lisa ${restockCandidatePackets.length} ostunimekirja`}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 min-h-[44px] pl-3 pr-1 rounded-lg border border-[var(--kulv-border-control,#8C826E)] bg-[var(--kulv-surface,#FFFDF8)] flex-1 sm:flex-none sm:w-64 min-w-0 focus-within:border-[var(--kulv-primary,#4F6B45)]">
          <Search size={14} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
          <input
            type="text"
            aria-label={isEn ? 'Search seed vault' : 'Otsi seemnevarust'}
            data-testid="vault_search_input"
            value={vaultQuery}
            onChange={(e) => onChangeVaultQuery(e.target.value)}
            placeholder={isEn ? 'Search crop, variety, brand...' : 'Otsi taime, sorti või tootjat...'}
            className="w-full min-w-0 min-h-[44px] border-none bg-transparent text-base sm:text-xs text-[var(--kulv-text,#2A2E24)] outline-none"
          />
          {vaultQuery.length > 0 && (
            <button
              type="button"
              data-testid="vault_search_clear_btn"
              onClick={() => onChangeVaultQuery('')}
              aria-label={isEn ? 'Clear seed vault search' : 'Tühjenda seemnevaru otsing'}
              className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer shrink-0 ${FOCUS_RING}`}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Quiet contextual readiness cue when owned packets are waiting to be planted */}
      {onPlantInBed && unplantedUsableCount > 0 && (
        <div
          data-testid="vault_unplanted_cue"
          className="px-3.5 py-2 border-b border-[var(--kulv-border,#C9BFA9)]/50 bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text-muted,#5F675A)] flex items-center gap-2"
        >
          <Sprout size={14} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
          <span>
            {isEn
              ? `${unplantedUsableCount} usable seed ${unplantedUsableCount === 1 ? 'packet is' : 'packets are'} not placed in a bed yet — tap Plant in bed to jump straight into a bed ready to place.`
              : `${unplantedUsableCount} kasutusvalmis ${unplantedUsableCount === 1 ? 'seemnepakk ootab' : 'seemnepakki ootab'} peenrasse paigutamist — vali „Istuta peenrasse“, et sort otse mullapesale panna.`}
          </span>
        </div>
      )}

      {filteredVaultPackets.length === 0 ? (
        <div
          data-testid="seed_vault_empty_state"
          className="px-4 py-8 text-center flex flex-col items-center gap-3"
        >
          <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] max-w-md">
            {packets.length === 0
              ? isEn
                ? 'Your Seed Vault is empty. Add your seed packets to track germination longevity and jump straight into planting them in your beds.'
                : 'Sinu seemnevaru on tühi. Lisa olemasolevad seemnepakid, et jälgida idanevust ja paigutada sordid otse peenardesse.'
              : isEn
                ? 'No seed packets match the current search or viability filter.'
                : 'Valitud otsingu või filtriga seemnepakke ei leitud.'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (packets.length === 0) {
                onOpenAddPacket();
              } else {
                onChangeVaultQuery('');
                onChangeViabilityFilter('all');
              }
            }}
            className={`min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold cursor-pointer ${FOCUS_RING}`}
          >
            {packets.length === 0
              ? isEn
                ? 'Add First Seed Packet'
                : 'Lisa esimene seemnepakk'
              : isEn
                ? 'Reset Filters'
                : 'Lähtesta filtrid'}
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Vault Ledger Table */}
          <div className="hidden md:block px-3.5 py-2.5 overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/70 text-[11px] text-[var(--kulv-text-muted,#5F675A)] text-left">
                  <th className="py-2 pr-2 font-semibold">{isEn ? 'Crop, Variety & Beds' : 'Taim, sort ja peenrad'}</th>
                  <th className="py-2 px-2 font-semibold">{isEn ? 'Viability' : 'Idanevus'}</th>
                  <th className="py-2 px-2 font-semibold text-right">{isEn ? 'Expiry' : 'Säilivus'}</th>
                  <th className="py-2 px-2 font-semibold text-right">{isEn ? 'Packets' : 'Pakke'}</th>
                  <th className="py-2 pl-2 font-semibold text-right">{isEn ? 'Actions' : 'Tegevused'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/40">
                {filteredVaultPackets.map(({ packet, viability }) => {
                  const cropLabel = isEn && packet.cropNameEn ? packet.cropNameEn : packet.cropName;
                  const ctx = packetContextById.get(packet.id);
                  const resolvedPlant = ctx?.resolvedPlant || null;
                  const placements = ctx?.placements || [];
                  const activeCycles = ctx?.activeCycles || [];
                  const primaryCycle = activeCycles[0] || null;
                  const canPlant = Boolean(
                    onPlantInBed && resolvedPlant && viability.isUsable && packet.packetsRemaining > 0
                  );
                  const isChoosingBed = choosingBedForPacketId === packet.id && resolvedPlant !== null;

                  return (
                    <React.Fragment key={packet.id}>
                      <tr data-testid={`vault_row_${packet.id}`}>
                        <td className="py-2.5 pr-2 text-[var(--kulv-text,#2A2E24)]">
                          <div className="font-bold flex items-center gap-1.5">
                            <BotanicalPlantIcon plantId={packet.plantId} plantName={packet.cropName} size={18} ariaHidden />
                            <span>
                              {cropLabel}
                              {packet.variety ? ` · ${packet.variety}` : ''}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex items-center gap-1.5 flex-wrap mt-0.5">
                            {placements.length > 0 ? (
                              <span
                                data-testid={`vault_placement_status_${packet.id}`}
                                className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]"
                              >
                                {isEn ? 'In bed' : 'Plaanis'}:{' '}
                                {placements.map((p) => `${p.bedName} (${p.count})`).join(', ')}
                              </span>
                            ) : resolvedPlant ? (
                              <span data-testid={`vault_placement_status_${packet.id}`}>
                                {isEn ? 'Not in a bed yet' : 'Peenrasse määramata'}
                              </span>
                            ) : null}
                            {primaryCycle && (
                              <>
                                {resolvedPlant && <span aria-hidden="true">·</span>}
                                {onOpenGrowingCycles ? (
                                  <button
                                    type="button"
                                    data-testid={`vault_cycle_status_${packet.id}`}
                                    onClick={onOpenGrowingCycles}
                                    className={`underline underline-offset-2 font-semibold text-[var(--kulv-accent-strong,#8F3E14)] bg-transparent border-0 p-0 text-[11px] cursor-pointer ${FOCUS_RING}`}
                                  >
                                    {isEn ? 'Cycle' : 'Tsükkel'}:{' '}
                                    {getStageLabel(primaryCycle.stage, isEn ? 'en' : 'et')}
                                  </button>
                                ) : (
                                  <span
                                    data-testid={`vault_cycle_status_${packet.id}`}
                                    className="font-semibold text-[var(--kulv-accent-strong,#8F3E14)]"
                                  >
                                    {isEn ? 'Cycle' : 'Tsükkel'}:{' '}
                                    {getStageLabel(primaryCycle.stage, isEn ? 'en' : 'et')}
                                  </span>
                                )}
                              </>
                            )}
                            {[packet.brand, packet.storageLocation].filter(Boolean).length > 0 && (
                              <>
                                {(resolvedPlant || primaryCycle) && <span aria-hidden="true">·</span>}
                                <span>
                                  {[packet.brand, packet.storageLocation].filter(Boolean).join(' · ')}
                                </span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <div className={viabilityToneClass(viability.status)}>
                            {isEn ? viability.labelEn : viability.labelEt}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                            ~{viability.estimatedGerminationPct}% · {packet.seedsPerPacket}/{isEn ? 'pkt' : 'pk'}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                          <div className="font-semibold">{packet.expiryYear}</div>
                          <div className="text-[10px] text-[var(--kulv-text-muted,#5F675A)]">
                            {isEn ? 'Bought' : 'Ostetud'} {packet.purchaseYear}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={isEn ? `Use one packet of ${cropLabel}` : `Vähenda pakke: ${cropLabel}`}
                              data-testid={`vault_dec_${packet.id}`}
                              disabled={packet.packetsRemaining <= 0}
                              onClick={() => {
                                onAdjustPacketCount(packet.id, -1);
                                const remaining = Math.max(0, packet.packetsRemaining - 1);
                                showNotice(
                                  isEn
                                    ? `${cropLabel}: ${remaining} packet${remaining === 1 ? '' : 's'} left in vault.`
                                    : `${cropLabel}: seemnevarus alles ${remaining} ${remaining === 1 ? 'pakk' : 'pakki'}.`
                                );
                              }}
                              className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${FOCUS_RING}`}
                            >
                              <Minus size={13} aria-hidden="true" />
                            </button>
                            <span
                              data-testid={`vault_qty_${packet.id}`}
                              className="min-w-[2rem] text-center font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]"
                            >
                              {packet.packetsRemaining}
                            </span>
                            <button
                              type="button"
                              aria-label={isEn ? `Add one packet of ${cropLabel}` : `Lisa pakk: ${cropLabel}`}
                              data-testid={`vault_inc_${packet.id}`}
                              onClick={() => {
                                onAdjustPacketCount(packet.id, 1);
                                const nextCount = packet.packetsRemaining + 1;
                                showNotice(
                                  isEn
                                    ? `${cropLabel}: ${nextCount} packet${nextCount === 1 ? '' : 's'} in vault.`
                                    : `${cropLabel}: seemnevarus nüüd ${nextCount} ${nextCount === 1 ? 'pakk' : 'pakki'}.`
                                );
                              }}
                              className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer ${FOCUS_RING}`}
                            >
                              <Plus size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canPlant && resolvedPlant && (
                              <button
                                type="button"
                                data-testid={`vault_plant_bed_${packet.id}`}
                                aria-expanded={beds.length > 1 ? isChoosingBed : undefined}
                                onClick={() => handlePlantPacketClick(packet, resolvedPlant)}
                                className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                                  isChoosingBed
                                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                                    : 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)]/80 hover:bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)] hover:text-[var(--kulv-button-text,#FFFFFF)]'
                                }`}
                              >
                                <span>{isEn ? 'Plant in bed' : 'Istuta peenrasse'}</span>
                                <ArrowRight size={13} aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={isEn ? `Edit ${cropLabel}` : `Muuda: ${cropLabel}`}
                              data-testid={`vault_edit_${packet.id}`}
                              onClick={() => onOpenEditPacket(packet)}
                              className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer ${FOCUS_RING}`}
                            >
                              <Edit3 size={14} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={isEn ? `Delete ${cropLabel}` : `Kustuta: ${cropLabel}`}
                              data-testid={`vault_delete_${packet.id}`}
                              onClick={() => {
                                onDeletePacket(packet.id);
                                showNotice(
                                  isEn
                                    ? `Removed ${cropLabel} from Seed Vault.`
                                    : `Eemaldatud seemnevarust: ${cropLabel}.`
                                );
                              }}
                              className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] cursor-pointer transition-colors ${FOCUS_RING}`}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Inline Bed Picker Row when gardener has 2+ beds */}
                      {isChoosingBed && resolvedPlant && (
                        <tr data-testid={`vault_bed_chooser_${packet.id}`} className="bg-[var(--kulv-bg,#FAF6ED)]/85">
                          <td colSpan={5} className="px-3 py-2.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                                  {isEn
                                    ? `Choose bed for ${cropLabel}${packet.variety ? ` (${packet.variety})` : ''}:`
                                    : `Vali peenar (${cropLabel}${packet.variety ? ` · ${packet.variety}` : ''}):`}
                                </span>
                                {getOrderedBedsForPlant(resolvedPlant).map((bed) => {
                                  const isGh = bed.type === 'greenhouse' || bed.coverType === 'greenhouse';
                                  return (
                                    <button
                                      key={bed.id}
                                      type="button"
                                      data-testid={`vault_choose_bed_${packet.id}_${bed.id}`}
                                      onClick={() => handleChooseBedForPacket(packet, resolvedPlant, bed.id)}
                                      className={`min-h-[44px] px-3 rounded-lg border border-[var(--kulv-primary,#4F6B45)]/70 bg-[var(--kulv-surface,#FFFDF8)] hover:bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                                    >
                                      {isGh && <Warehouse size={12} aria-hidden="true" />}
                                      <span>{bed.name}</span>
                                      <ArrowRight size={12} aria-hidden="true" />
                                    </button>
                                  );
                                })}
                              </div>
                              <button
                                type="button"
                                onClick={() => setChoosingBedForPacketId(null)}
                                aria-label={isEn ? 'Cancel bed selection' : 'Sulge peenra valik'}
                                className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING}`}
                              >
                                <X size={14} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Vault Cards (< md) */}
          <div className="md:hidden divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
            {filteredVaultPackets.map(({ packet, viability }) => {
              const cropLabel = isEn && packet.cropNameEn ? packet.cropNameEn : packet.cropName;
              const ctx = packetContextById.get(packet.id);
              const resolvedPlant = ctx?.resolvedPlant || null;
              const placements = ctx?.placements || [];
              const activeCycles = ctx?.activeCycles || [];
              const primaryCycle = activeCycles[0] || null;
              const canPlant = Boolean(
                onPlantInBed && resolvedPlant && viability.isUsable && packet.packetsRemaining > 0
              );
              const isChoosingBed = choosingBedForPacketId === packet.id && resolvedPlant !== null;

              return (
                <div
                  key={packet.id}
                  data-testid={`vault_mobile_card_${packet.id}`}
                  className="p-3.5 flex flex-col gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
                        <BotanicalPlantIcon plantId={packet.plantId} plantName={packet.cropName} size={18} ariaHidden />
                        <span className="truncate">
                          {cropLabel}
                          {packet.variety ? ` · ${packet.variety}` : ''}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span className={viabilityToneClass(viability.status)}>
                          {isEn ? viability.labelEn : viability.labelEt}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {isEn ? 'Best before' : 'Kuni'} {packet.expiryYear}
                        </span>
                      </div>
                      {(resolvedPlant || primaryCycle) && (
                        <div className="text-xs mt-0.5 text-[var(--kulv-text-muted,#5F675A)] flex items-center gap-1.5 flex-wrap">
                          {placements.length > 0 ? (
                            <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                              {isEn ? 'In bed' : 'Plaanis'}:{' '}
                              {placements.map((p) => `${p.bedName} (${p.count})`).join(', ')}
                            </span>
                          ) : resolvedPlant ? (
                            <span>{isEn ? 'Not in a bed yet' : 'Peenrasse määramata'}</span>
                          ) : null}
                          {primaryCycle && (
                            <>
                              {resolvedPlant && <span aria-hidden="true">·</span>}
                              {onOpenGrowingCycles ? (
                                <button
                                  type="button"
                                  onClick={onOpenGrowingCycles}
                                  className={`underline underline-offset-2 font-semibold text-[var(--kulv-accent-strong,#8F3E14)] bg-transparent border-0 p-0 text-xs cursor-pointer ${FOCUS_RING}`}
                                >
                                  {isEn ? 'Cycle' : 'Tsükkel'}:{' '}
                                  {getStageLabel(primaryCycle.stage, isEn ? 'en' : 'et')}
                                </button>
                              ) : (
                                <span className="font-semibold text-[var(--kulv-accent-strong,#8F3E14)]">
                                  {isEn ? 'Cycle' : 'Tsükkel'}:{' '}
                                  {getStageLabel(primaryCycle.stage, isEn ? 'en' : 'et')}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={isEn ? `Edit ${cropLabel}` : `Muuda: ${cropLabel}`}
                        onClick={() => onOpenEditPacket(packet)}
                        className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING}`}
                      >
                        <Edit3 size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={isEn ? `Delete ${cropLabel}` : `Kustuta: ${cropLabel}`}
                        onClick={() => {
                          onDeletePacket(packet.id);
                          showNotice(
                            isEn
                              ? `Removed ${cropLabel} from Seed Vault.`
                              : `Eemaldatud seemnevarust: ${cropLabel}.`
                          );
                        }}
                        className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    {canPlant && resolvedPlant ? (
                      <button
                        type="button"
                        data-testid={`vault_mobile_plant_bed_${packet.id}`}
                        aria-expanded={beds.length > 1 ? isChoosingBed : undefined}
                        onClick={() => handlePlantPacketClick(packet, resolvedPlant)}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                          isChoosingBed
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                            : 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                        }`}
                      >
                        <span>{isEn ? 'Plant in bed' : 'Istuta peenrasse'}</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                        {[packet.brand, packet.storageLocation].filter(Boolean).join(' · ')}
                      </span>
                    )}

                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={packet.packetsRemaining <= 0}
                        aria-label={isEn ? `Decrease packets for ${cropLabel}` : `Vähenda pakke: ${cropLabel}`}
                        onClick={() => {
                          onAdjustPacketCount(packet.id, -1);
                          const remaining = Math.max(0, packet.packetsRemaining - 1);
                          showNotice(
                            isEn
                              ? `${cropLabel}: ${remaining} packet${remaining === 1 ? '' : 's'} left in vault.`
                              : `${cropLabel}: seemnevarus alles ${remaining} ${remaining === 1 ? 'pakk' : 'pakki'}.`
                          );
                        }}
                        className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${FOCUS_RING}`}
                      >
                        <Minus size={15} aria-hidden="true" />
                      </button>
                      <span className="min-w-[3.2rem] text-center font-mono tabular-nums text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                        {packet.packetsRemaining} {isEn ? 'pkt' : 'pakk'}
                      </span>
                      <button
                        type="button"
                        aria-label={isEn ? `Increase packets for ${cropLabel}` : `Suurenda pakke: ${cropLabel}`}
                        onClick={() => {
                          onAdjustPacketCount(packet.id, 1);
                          const nextCount = packet.packetsRemaining + 1;
                          showNotice(
                            isEn
                              ? `${cropLabel}: ${nextCount} packet${nextCount === 1 ? '' : 's'} in vault.`
                              : `${cropLabel}: seemnevarus nüüd ${nextCount} ${nextCount === 1 ? 'pakk' : 'pakki'}.`
                          );
                        }}
                        className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer ${FOCUS_RING}`}
                      >
                        <Plus size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Mobile inline bed chooser when gardener has 2+ beds */}
                  {isChoosingBed && resolvedPlant && (
                    <div
                      data-testid={`vault_mobile_bed_chooser_${packet.id}`}
                      className="pt-2 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-col gap-1.5"
                    >
                      <div className="text-xs font-semibold text-[var(--kulv-text,#2A2E24)]">
                        {isEn ? 'Choose a bed to open:' : 'Vali peenar istutamiseks:'}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {getOrderedBedsForPlant(resolvedPlant).map((bed) => {
                          const isGh = bed.type === 'greenhouse' || bed.coverType === 'greenhouse';
                          return (
                            <button
                              key={bed.id}
                              type="button"
                              onClick={() => handleChooseBedForPacket(packet, resolvedPlant, bed.id)}
                              className={`min-h-[44px] px-3 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${FOCUS_RING}`}
                            >
                              {isGh && <Warehouse size={13} aria-hidden="true" />}
                              <span>{bed.name}</span>
                              <ArrowRight size={13} aria-hidden="true" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

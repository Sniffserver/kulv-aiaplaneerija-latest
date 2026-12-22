import React, { useEffect, useMemo, useState } from 'react';
import {
  CustomShoppingCategory,
  GardenBed,
  Plant,
  SeasonWaveFilter,
  SeedPacket,
  SeedViabilityStatus
} from '../../../types';
import { useCropRotationStore } from '../../../stores/cropRotationStore';
import { useSeedInventoryStore } from '../../../stores/seedInventoryStore';
import {
  buildSeedShoppingReport,
  SeedActionType,
  SeedBufferPct,
  SeedShoppingMethodFilter
} from '../../../logic/seedTransplantShoppingEngine';
import {
  downloadReconciledShoppingCsv,
  downloadSeedVaultCsv,
  evaluatePacketViability,
  formatReconciledShoppingClipboardText,
  getCustomCategoryLabel,
  getPlantVaultSummary,
  getStockStatusLabel,
  reconcileSeedShopping
} from '../../../logic/seedInventoryEngine';
import { SeedPacketEditorSheet } from '../../dialogs/SeedPacketEditorSheet';
import { EstonianSeedStoreLinks } from '../../monetization/EstonianSeedStoreLinks';
import {
  buildEstonianStoreBaskets,
  computeRecommendedStarterSupplies
} from '../../../logic/estonianStoreShoppingEngine';
import { BotanicalPlantIcon } from '../../icons/BotanicalPlantIcon';
import { normalizeEstonianSearch } from '../../../logic/quickJumpEngine';
import { lazyWithRetry } from '../../../lib/lazyWithRetry';
import {
  Archive,
  CalendarClock,
  Check,
  ClipboardList,
  Download,
  Edit3,
  Minus,
  Package,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Sprout,
  Store,
  Trash2,
  X
} from 'lucide-react';

const EstonianStoreBasketsView = lazyWithRetry(() =>
  import('./EstonianStoreBasketsView').then((m) => ({
    default: m.EstonianStoreBasketsView
  }))
);

export type SeedPlannerTab = 'ledger' | 'vault' | 'schedule';

interface SeedTransplantShoppingPanelProps {
  activeBed?: GardenBed;
  allBeds: GardenBed[];
  allPlants: Plant[];
  language: 'et' | 'en';
  defaultScope?: 'bed' | 'yard';
  showScopeToggle?: boolean;
  initialTab?: SeedPlannerTab;
  tabRequestNonce?: number;
  headingLevel?: 2 | 3 | 4;
}

const BUFFER_OPTIONS: SeedBufferPct[] = [10, 20, 35];

export const SeedTransplantShoppingPanel: React.FC<SeedTransplantShoppingPanelProps> = ({
  activeBed,
  allBeds,
  allPlants,
  language,
  defaultScope = 'bed',
  showScopeToggle = true,
  initialTab = 'ledger',
  tabRequestNonce,
  headingLevel = 4
}) => {
  const isEn = language === 'en';
  const TitleHeading: React.ElementType = headingLevel === 2 ? 'h2' : headingLevel === 3 ? 'h3' : 'h4';
  const SubHeading: React.ElementType = headingLevel === 2 ? 'h3' : headingLevel === 3 ? 'h4' : 'h5';
  const selectedRegion = useCropRotationStore((s) => s.selectedRegion);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);

  const packets = useSeedInventoryStore((s) => s.packets);
  const shoppingChecks = useSeedInventoryStore((s) => s.shoppingChecks);
  const customItems = useSeedInventoryStore((s) => s.customItems);
  const addPacket = useSeedInventoryStore((s) => s.addPacket);
  const updatePacket = useSeedInventoryStore((s) => s.updatePacket);
  const adjustPacketCount = useSeedInventoryStore((s) => s.adjustPacketCount);
  const deletePacket = useSeedInventoryStore((s) => s.deletePacket);
  const toggleShoppingCheck = useSeedInventoryStore((s) => s.toggleShoppingCheck);
  const setShoppingQuantity = useSeedInventoryStore((s) => s.setShoppingQuantity);
  const setShoppingPrice = useSeedInventoryStore((s) => s.setShoppingPrice);
  const addCustomItem = useSeedInventoryStore((s) => s.addCustomItem);
  const toggleCustomItem = useSeedInventoryStore((s) => s.toggleCustomItem);
  const deleteCustomItem = useSeedInventoryStore((s) => s.deleteCustomItem);
  const clearPurchasedCustomItems = useSeedInventoryStore((s) => s.clearPurchasedCustomItems);
  const movePurchasedSeedsToVault = useSeedInventoryStore((s) => s.movePurchasedSeedsToVault);
  const preferredEstonianStore = useSeedInventoryStore((s) => s.preferredEstonianStore);
  const setPreferredEstonianStore = useSeedInventoryStore((s) => s.setPreferredEstonianStore);

  const [scope, setScope] = useState<'bed' | 'yard'>(activeBed ? defaultScope : 'yard');
  const [waveFilter, setWaveFilter] = useState<SeasonWaveFilter>('all');
  const [methodFilter, setMethodFilter] = useState<SeedShoppingMethodFilter>('all');
  const [bufferPct, setBufferPct] = useState<SeedBufferPct>(20);
  const [viewTab, setViewTab] = useState<SeedPlannerTab>(initialTab);
  const [ledgerViewMode, setLedgerViewMode] = useState<'crops' | 'stores'>('crops');
  const [copyState, setCopyState] = useState<'idle' | 'copied'>('idle');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Shopping list filter
  const [onlyNeedToBuy, setOnlyNeedToBuy] = useState<boolean>(false);

  // Custom item quick-add form state
  const [customName, setCustomName] = useState<string>('');
  const [customCategory, setCustomCategory] = useState<CustomShoppingCategory>('supplies');
  const [customQty, setCustomQty] = useState<number>(1);
  const [customUnit, setCustomUnit] = useState<string>(isEn ? 'pcs' : 'tk');
  const [customPrice, setCustomPrice] = useState<string>('');

  // Vault filter & search state
  const [vaultQuery, setVaultQuery] = useState<string>('');
  const [vaultViabilityFilter, setVaultViabilityFilter] = useState<
    'all' | SeedViabilityStatus | 'low_stock'
  >('all');

  // Seed Packet Editor Sheet state
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);
  const [editingPacket, setEditingPacket] = useState<SeedPacket | null>(null);
  const [prefillPlant, setPrefillPlant] = useState<Plant | null>(null);

  useEffect(() => {
    setViewTab(initialTab);
  }, [initialTab, tabRequestNonce]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const scopedBeds = useMemo(() => {
    if (scope === 'bed' && activeBed) {
      return [activeBed];
    }
    return allBeds.length > 0 ? allBeds : activeBed ? [activeBed] : [];
  }, [scope, activeBed, allBeds]);

  const report = useMemo(
    () =>
      buildSeedShoppingReport({
        beds: scopedBeds,
        allPlants,
        regionId: selectedRegion,
        year: selectedYear,
        scope,
        waveFilter,
        methodFilter,
        bufferPct
      }),
    [scopedBeds, allPlants, selectedRegion, selectedYear, scope, waveFilter, methodFilter, bufferPct]
  );

  const reconciled = useMemo(
    () =>
      reconcileSeedShopping({
        report,
        packets,
        shoppingChecks,
        customItems,
        referenceYear: selectedYear
      }),
    [report, packets, shoppingChecks, customItems, selectedYear]
  );

  const storePlan = useMemo(
    () =>
      buildEstonianStoreBaskets({
        reconciled,
        customItems,
        preference: preferredEstonianStore
      }),
    [reconciled, customItems, preferredEstonianStore]
  );

  const recommendedSupplies = useMemo(
    () =>
      computeRecommendedStarterSupplies({
        beds: scopedBeds,
        report,
        existingCustomItems: customItems
      }),
    [scopedBeds, report, customItems]
  );

  const visibleShoppingItems = useMemo(() => {
    if (!onlyNeedToBuy) return reconciled.items;
    return reconciled.items.filter((row) => row.plannedBuyUnits > 0);
  }, [reconciled.items, onlyNeedToBuy]);

  const evaluatedVaultPackets = useMemo(
    () =>
      packets.map((packet) => ({
        packet,
        viability: evaluatePacketViability(packet, selectedYear)
      })),
    [packets, selectedYear]
  );

  const vaultStatusCounts = useMemo(
    () => ({
      all: evaluatedVaultPackets.length,
      fresh: evaluatedVaultPackets.filter(({ viability }) => viability.status === 'fresh').length,
      low_stock: evaluatedVaultPackets.filter(
        ({ packet, viability }) => viability.status !== 'expired' && packet.packetsRemaining <= 1
      ).length,
      expiring_soon: evaluatedVaultPackets.filter(
        ({ viability }) => viability.status === 'expiring_soon'
      ).length,
      expired: evaluatedVaultPackets.filter(({ viability }) => viability.status === 'expired').length
    }),
    [evaluatedVaultPackets]
  );

  const restockCandidatePackets = useMemo(
    () =>
      evaluatedVaultPackets.filter(
        ({ packet, viability }) => viability.status === 'expired' || packet.packetsRemaining <= 1
      ),
    [evaluatedVaultPackets]
  );

  const filteredVaultPackets = useMemo(() => {
    const q = normalizeEstonianSearch(vaultQuery);
    return evaluatedVaultPackets.filter(({ packet, viability }) => {
      if (vaultViabilityFilter === 'low_stock') {
        if (viability.status === 'expired' || packet.packetsRemaining > 1) return false;
      } else if (vaultViabilityFilter !== 'all' && viability.status !== vaultViabilityFilter) {
        return false;
      }
      if (!q) return true;
      const fields = [
        packet.cropName,
        packet.cropNameEn || '',
        packet.variety,
        packet.brand || '',
        packet.storageLocation || '',
        packet.notes || ''
      ];
      return fields.some((field) => normalizeEstonianSearch(field).includes(q));
    });
  }, [evaluatedVaultPackets, vaultQuery, vaultViabilityFilter]);

  const checkedSeedRows = useMemo(
    () => reconciled.items.filter((row) => row.checked && row.plannedBuyUnits > 0),
    [reconciled.items]
  );

  const handleDownloadCsv = () => {
    if (viewTab === 'vault') {
      downloadSeedVaultCsv(packets, selectedYear, language);
    } else {
      downloadReconciledShoppingCsv(reconciled, customItems, language);
    }
  };

  const handleCopyList = async () => {
    const text = formatReconciledShoppingClipboardText(reconciled, customItems, language);
    let copied = false;

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied && typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        copied = true;
      } catch {
        copied = false;
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (copied) {
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2400);
    }
  };

  const handleMovePurchasedToVault = () => {
    if (checkedSeedRows.length === 0) return;
    const movedPackets = movePurchasedSeedsToVault(
      checkedSeedRows.map((row) => ({
        checkKey: row.checkKey,
        plantId: row.demand.plantId,
        cropName: row.demand.plantName,
        cropNameEn: row.demand.plantNameEn,
        plantIcon: row.demand.plantIcon,
        family: row.demand.family,
        packetsBought: row.plannedBuyUnits,
        seedsPerPacket: row.demand.seedsPerPacket || 50
      })),
      selectedYear
    );
    if (movedPackets > 0) {
      showNotice(
        isEn
          ? `Moved ${movedPackets} purchased packet${movedPackets === 1 ? '' : 's'} into your Seed Vault.`
          : `Lisati ${movedPackets} ostetud pakki sinu seemnevarusse.`
      );
    }
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    const parsedPrice = customPrice.trim() ? Number(customPrice.replace(',', '.')) : undefined;
    addCustomItem({
      name: trimmed,
      category: customCategory,
      quantity: Math.max(1, Math.round(customQty)),
      unit: customUnit.trim() || (isEn ? 'pcs' : 'tk'),
      unitPriceEur:
        parsedPrice !== undefined && Number.isFinite(parsedPrice) && parsedPrice >= 0
          ? parsedPrice
          : undefined
    });
    setCustomName('');
    setCustomQty(1);
    setCustomPrice('');
    showNotice(
      isEn ? `Added "${trimmed}" to shopping list.` : `Lisati "${trimmed}" ostunimekirja.`
    );
  };

  const handleAddRecommendedSupplies = () => {
    if (recommendedSupplies.length === 0) return;
    for (const supply of recommendedSupplies) {
      addCustomItem({
        name: isEn ? supply.nameEn : supply.nameEt,
        category: supply.category,
        quantity: supply.quantity,
        unit: isEn ? supply.unitEn : supply.unitEt,
        unitPriceEur: supply.unitPriceEur
      });
    }
    showNotice(
      isEn
        ? `Added ${recommendedSupplies.length} recommended starter supplies to your Estonian store baskets.`
        : `Lisati ${recommendedSupplies.length} soovitatud külvitarvikut Eesti poodide ostukorvidesse.`
    );
  };

  const handlePrintShoppingList = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleOpenAddPacket = (plant?: Plant) => {
    setEditingPacket(null);
    setPrefillPlant(plant || null);
    setSheetOpen(true);
  };

  const handleOpenEditPacket = (packet: SeedPacket) => {
    setPrefillPlant(null);
    setEditingPacket(packet);
    setSheetOpen(true);
  };

  const handleSavePacket = (packetData: Omit<SeedPacket, 'id' | 'updatedAt'>, editingId?: string) => {
    if (editingId) {
      updatePacket(editingId, packetData);
      showNotice(isEn ? 'Seed packet updated.' : 'Seemnepakk uuendatud.');
    } else {
      addPacket(packetData);
      showNotice(
        isEn
          ? `Added ${packetData.cropNameEn || packetData.cropName} to Seed Vault.`
          : `Lisatud seemnevarusse: ${packetData.cropName}.`
      );
    }
  };

  const actionLabel = (action: SeedActionType): string => {
    if (action === 'indoor_sow') return isEn ? 'Start Indoors' : 'Külv toas';
    if (action === 'transplant_out') return isEn ? 'Transplant Out' : 'Istutus õue';
    if (action === 'plant_sets') return isEn ? 'Plant Sets' : 'Mahapanek';
    return isEn ? 'Direct Sow' : 'Otsekülv';
  };

  const waveLabel = (w: SeasonWaveFilter): string => {
    if (w === 'all') return isEn ? 'All Waves' : 'Kõik lained';
    if (w === 'spring') return isEn ? 'Spring' : 'Kevad';
    if (w === 'summer') return isEn ? 'Summer' : 'Suvi';
    return isEn ? 'Autumn' : 'Sügis';
  };

  const viabilityToneClass = (status: SeedViabilityStatus): string => {
    if (status === 'expired') return 'text-red-700 dark:text-red-300 font-bold';
    if (status === 'expiring_soon') return 'text-amber-700 dark:text-amber-300 font-bold';
    if (status === 'aging') return 'text-[var(--kulv-text,#2A2E24)] font-semibold';
    return 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#8AB580)] font-semibold';
  };

  const stockToneClass = (status: ReconciledSeedShoppingStatus): string => {
    if (status === 'covered') return 'text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#8AB580)] font-bold';
    if (status === 'partial') return 'text-amber-700 dark:text-amber-300 font-bold';
    if (status === 'expired_only') return 'text-red-700 dark:text-red-300 font-bold';
    return 'text-[var(--kulv-text-muted,#5F675A)] font-semibold';
  };

  return (
    <section
      data-testid="seed_transplant_shopping_panel"
      aria-label={isEn ? 'Seed inventory and shopping list planner' : 'Seemnevaru ja ostunimekiri'}
      className="kulv-print-document rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
    >
      {/* Header Row: Title, Scope Toggle, Export & Add Packet Controls */}
      <div className="px-3.5 py-3 border-b border-[var(--kulv-border,#C9BFA9)]/80 flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex flex-col gap-0.5 min-w-0">
          <TitleHeading className="m-0 text-sm font-bold text-[var(--kulv-text,#2A2E24)] flex items-center gap-1.5">
            <Sprout size={15} className="text-[var(--kulv-primary,#385A40)] shrink-0" aria-hidden="true" />
            <span>{isEn ? 'Seed Inventory & Shopping Planner' : 'Seemnevaru ja ostunimekiri'}</span>
          </TitleHeading>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? report.regionLabelEn : report.regionLabelEt}
            {' · '}
            {report.year}
            {' · '}
            +{report.bufferPct}% {isEn ? 'germination buffer' : 'idanemisvaru'}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {showScopeToggle && activeBed && (
            <div
              role="group"
              aria-label={isEn ? 'Shopping list scope' : 'Nimekirja ulatus'}
              className="inline-flex items-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 p-0.5"
            >
              <button
                type="button"
                data-testid="seed_scope_bed_btn"
                aria-pressed={scope === 'bed'}
                onClick={() => setScope('bed')}
                className={`px-2.5 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors ${
                  scope === 'bed'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {isEn ? 'Current Bed' : 'Valitud peenar'}
              </button>
              <button
                type="button"
                data-testid="seed_scope_yard_btn"
                aria-pressed={scope === 'yard'}
                onClick={() => setScope('yard')}
                className={`px-2.5 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors ${
                  scope === 'yard'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {isEn ? `Entire Yard (${Math.max(1, allBeds.length)})` : `Kogu aed (${Math.max(1, allBeds.length)})`}
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="seed_add_packet_btn"
            onClick={() => handleOpenAddPacket()}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus size={14} aria-hidden="true" />
            <span>{isEn ? 'Add Packet' : 'Lisa pakk'}</span>
          </button>

          <button
            type="button"
            data-testid="seed_copy_list_btn"
            disabled={reconciled.items.length === 0 && customItems.length === 0}
            onClick={handleCopyList}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
          >
            {copyState === 'copied' ? (
              <>
                <Check size={14} className="text-[var(--kulv-primary,#385A40)]" aria-hidden="true" />
                <span>{isEn ? 'Copied' : 'Kopeeritud'}</span>
              </>
            ) : (
              <>
                <ClipboardList size={14} aria-hidden="true" />
                <span>{isEn ? 'Copy List' : 'Kopeeri'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="seed_download_csv_btn"
            disabled={viewTab === 'vault' ? packets.length === 0 : reconciled.items.length === 0 && customItems.length === 0}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 kulv-no-print"
          >
            <Download size={14} aria-hidden="true" />
            <span>{isEn ? 'CSV' : 'CSV'}</span>
          </button>

          <button
            type="button"
            data-testid="seed_print_list_btn"
            disabled={reconciled.items.length === 0 && customItems.length === 0 && packets.length === 0}
            onClick={handlePrintShoppingList}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 kulv-no-print"
          >
            <Printer size={14} aria-hidden="true" />
            <span>{isEn ? 'Print' : 'Prindi'}</span>
          </button>
        </div>
      </div>

      {/* Live status feedback */}
      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          data-testid="seed_planner_status_notice"
          className="px-3.5 py-2 border-b border-[var(--kulv-primary,#4F6B45)]/35 bg-[var(--kulv-primary-soft,#E2ECE3)]/55 text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#E5EAD8)] flex items-center gap-2"
        >
          <Check size={14} aria-hidden="true" className="shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Filters & Buffer Strip (relevant for Shopping List & Schedule) */}
      {viewTab !== 'vault' && (
        <div className="px-3.5 py-2.5 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex items-center justify-between gap-2.5 flex-wrap bg-[var(--kulv-bg,#FAF6ED)]/40 kulv-no-print">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'spring', 'summer', 'autumn'] as SeasonWaveFilter[]).map((w) => (
              <button
                key={w}
                type="button"
                data-testid={`seed_wave_filter_${w}`}
                aria-pressed={waveFilter === w}
                onClick={() => setWaveFilter(w)}
                className={`px-2.5 py-1.5 min-h-[40px] sm:min-h-[36px] rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  waveFilter === w
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {waveLabel(w)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              aria-label={isEn ? 'Propagation method filter' : 'Kasvatusviisi filter'}
              data-testid="seed_method_filter_select"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value as SeedShoppingMethodFilter)}
              className="px-2.5 py-1.5 min-h-[44px] sm:min-h-[36px] rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <option value="all">{isEn ? 'All Methods' : 'Kõik viisid'}</option>
              <option value="indoor_transplant">{isEn ? 'Indoor Starts' : 'Ettekasvatus'}</option>
              <option value="direct_sow">{isEn ? 'Direct Sow' : 'Otsekülv'}</option>
              <option value="sets_tubers">{isEn ? 'Sets & Tubers' : 'Tippsibul / küüned'}</option>
            </select>

            <div
              role="group"
              aria-label={isEn ? 'Germination safety buffer' : 'Idanemise ohutusvaru'}
              className="inline-flex items-center rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
            >
              {BUFFER_OPTIONS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  data-testid={`seed_buffer_${pct}`}
                  aria-pressed={bufferPct === pct}
                  onClick={() => setBufferPct(pct)}
                  className={`px-2.5 py-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-mono tabular-nums font-bold border-none cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    bufferPct === pct
                      ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  +{pct}%
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4-Column Summary KPI Strip (Hairline Divided) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--kulv-border,#C9BFA9)]/60 border-b border-[var(--kulv-border,#C9BFA9)]/80">
        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Planned Plants' : 'Taimi kokku'}
          </div>
          <div
            data-testid="seed_kpi_total_plants"
            className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {report.totalPlants}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {report.uniqueCropCount} {isEn ? 'crops' : 'kultuuri'} · {report.plantedBedCount}/{report.bedCount}{' '}
            {isEn ? 'beds' : 'peenart'}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'To Buy / Needed' : 'Osta / vaja'}
          </div>
          <div
            data-testid="seed_kpi_total_packets"
            className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {reconciled.totalToBuyItems} {isEn ? 'to buy' : 'osta'} · {report.totalSeedPackets}{' '}
            {isEn ? 'pkts' : 'pakki'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {reconciled.coveredCount} {isEn ? 'covered by vault' : 'varuga kaetud'}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Seed Vault Stock' : 'Seemnevarus'}
          </div>
          <div
            data-testid="seed_kpi_vault_packets"
            className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {reconciled.vaultUsablePackets} {isEn ? 'usable pkts' : 'kehtivat pakki'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {reconciled.vaultExpiringSoonCount > 0 || reconciled.vaultExpiredCount > 0
              ? isEn
                ? `${reconciled.vaultExpiringSoonCount} expiring · ${reconciled.vaultExpiredCount} expired`
                : `${reconciled.vaultExpiringSoonCount} aegumas · ${reconciled.vaultExpiredCount} aegunud`
              : isEn
                ? 'All packets fresh'
                : 'Kõik pakid värsked'}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
            {isEn ? 'Indoor Starts & Budget' : 'Istikud ja eelarve'}
          </div>
          <div
            data-testid="seed_kpi_total_plugs"
            className="text-sm font-bold font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] mt-0.5"
          >
            {report.totalSeedlingPlugs} {isEn ? 'plugs' : 'istikut'}
            {reconciled.estimatedBudgetEur > 0
              ? ` · €${reconciled.estimatedBudgetEur.toFixed(2)}`
              : storePlan.grandEstimatedTotalEur > 0
                ? ` · ~€${storePlan.grandEstimatedTotalEur.toFixed(2)}`
                : ''}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
            {report.estimatedTrays40Cell > 0
              ? `~${report.estimatedTrays40Cell} × 40-${isEn ? 'cell tray' : 'kassett'}`
              : isEn
                ? `${reconciled.purchasedCount} checked off`
                : `${reconciled.purchasedCount} ostetud`}
          </div>
        </div>
      </div>

      {/* 3-Mode Workspace Tabs: Shopping List | Seed Vault | Start Dates Schedule */}
      <div
        role="tablist"
        aria-label={isEn ? 'Seed planner views' : 'Seemneplaneerija vaated'}
        className="px-3.5 pt-2 border-b border-[var(--kulv-border,#C9BFA9)]/60 flex items-center gap-4 overflow-x-auto"
      >
        <button
          type="button"
          role="tab"
          data-testid="seed_tab_ledger"
          aria-selected={viewTab === 'ledger'}
          onClick={() => setViewTab('ledger')}
          className={`inline-flex items-center gap-1.5 min-h-[44px] pb-2 text-xs font-bold border-b-2 bg-transparent border-t-0 border-x-0 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
            viewTab === 'ledger'
              ? 'border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-primary,#385A40)]'
              : 'border-transparent text-[var(--kulv-text-muted,#5F675A)]'
          }`}
        >
          <ShoppingCart size={14} aria-hidden="true" />
          <span>
            {isEn
              ? `Shopping List (${reconciled.totalToBuyItems})`
              : `Ostunimekiri (${reconciled.totalToBuyItems})`}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          data-testid="seed_tab_vault"
          aria-selected={viewTab === 'vault'}
          onClick={() => setViewTab('vault')}
          className={`inline-flex items-center gap-1.5 min-h-[44px] pb-2 text-xs font-bold border-b-2 bg-transparent border-t-0 border-x-0 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
            viewTab === 'vault'
              ? 'border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-primary,#385A40)]'
              : 'border-transparent text-[var(--kulv-text-muted,#5F675A)]'
          }`}
        >
          <Archive size={14} aria-hidden="true" />
          <span>
            {isEn ? `My Seed Vault (${packets.length})` : `Minu seemnevaru (${packets.length})`}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          data-testid="seed_tab_schedule"
          aria-selected={viewTab === 'schedule'}
          onClick={() => setViewTab('schedule')}
          className={`inline-flex items-center gap-1.5 min-h-[44px] pb-2 text-xs font-bold border-b-2 bg-transparent border-t-0 border-x-0 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
            viewTab === 'schedule'
              ? 'border-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-primary,#385A40)]'
              : 'border-transparent text-[var(--kulv-text-muted,#5F675A)]'
          }`}
        >
          <CalendarClock size={14} aria-hidden="true" />
          <span>
            {isEn
              ? `Sowing Schedule (${report.schedule.length})`
              : `Külvi- ja istutusajad (${report.schedule.length})`}
          </span>
        </button>
      </div>

      {/* Calm 1-Line Reactive Workflow Guide */}
      <div
        data-testid="seed_vault_step_helper"
        className="px-3.5 py-2 border-b border-[var(--kulv-border,#C9BFA9)]/50 bg-[var(--kulv-bg,#FAF6ED)]/45 text-[11px] text-[var(--kulv-text-muted,#5F675A)] leading-relaxed kulv-no-print"
      >
        {viewTab === 'ledger'
          ? isEn
            ? '1. Review missing crops or switch to Estonian stores · 2. Check off bought packets · 3. Move checked items to your vault in one tap.'
            : '1. Vaata puuduvad taimed või võrdle Eesti poode · 2. Märgi ostetud seemned · 3. Lisa ostetud ühe klõpsuga seemnevarusse.'
          : viewTab === 'vault'
            ? isEn
              ? '1. Search or filter by freshness · 2. Adjust packet counts as you sow · 3. Use expiring packets first.'
              : '1. Otsi või filtreeri säilivuse järgi · 2. Kohanda pakkide arvu külvi järel · 3. Kasuta aeguvad pakid esimesena.'
            : isEn
              ? 'Chronological sowing and transplant milestones paired with your current seed vault stock.'
              : 'Külvi- ja istutusajad järjekorras koos märkega, kas seemned on varus olemas.'}
      </div>

      {/* TAB 1: GAP-RECONCILED INTERACTIVE SHOPPING LIST */}
      {viewTab === 'ledger' && (
        <div data-testid="seed_shopping_list_view" className="flex flex-col">
          {/* Shopping controls bar: View Mode Toggle (By Crop / By Estonian Store) + Filter + Move Purchased to Vault */}
          <div className="px-3.5 py-2.5 border-b border-[var(--kulv-border,#C9BFA9)]/60 flex items-center justify-between gap-2.5 flex-wrap kulv-no-print">
            <div className="flex items-center gap-2 flex-wrap">
              <div
                role="group"
                aria-label={isEn ? 'Shopping list grouping' : 'Ostunimekirja vaade'}
                className="inline-flex items-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 p-0.5"
              >
                <button
                  type="button"
                  data-testid="seed_ledger_mode_crops"
                  aria-pressed={ledgerViewMode === 'crops'}
                  onClick={() => setLedgerViewMode('crops')}
                  className={`px-3 py-1.5 min-h-[44px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors ${
                    ledgerViewMode === 'crops'
                      ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  {isEn ? 'By Crop' : 'Taimede järgi'}
                </button>
                <button
                  type="button"
                  data-testid="seed_ledger_mode_stores"
                  aria-pressed={ledgerViewMode === 'stores'}
                  onClick={() => setLedgerViewMode('stores')}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[44px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-none transition-colors ${
                    ledgerViewMode === 'stores'
                      ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  <Store size={13} aria-hidden="true" />
                  <span>
                    {isEn
                      ? `By Estonian Store (${storePlan.totalStoresWithItems})`
                      : `Eesti poodide järgi (${storePlan.totalStoresWithItems})`}
                  </span>
                </button>
              </div>

              {ledgerViewMode === 'crops' && (
                <>
                  <button
                    type="button"
                    data-testid="seed_filter_only_missing_btn"
                    aria-pressed={onlyNeedToBuy}
                    onClick={() => setOnlyNeedToBuy((prev) => !prev)}
                    className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                      onlyNeedToBuy
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {isEn
                      ? `Only items to buy (${reconciled.toBuyCropCount})`
                      : `Ainult juurde ostetavad (${reconciled.toBuyCropCount})`}
                  </button>
                  <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                    {reconciled.coveredCount} {isEn ? 'already in vault' : 'juba seemnevarus'}
                  </span>
                </>
              )}
            </div>

            {checkedSeedRows.length > 0 && (
              <button
                type="button"
                data-testid="seed_move_purchased_to_vault_btn"
                onClick={handleMovePurchasedToVault}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Package size={14} aria-hidden="true" />
                <span>
                  {isEn
                    ? `Move ${checkedSeedRows.length} Purchased to Vault`
                    : `Lisa ${checkedSeedRows.length} ostetud varusse`}
                </span>
              </button>
            )}
          </div>

          {ledgerViewMode === 'stores' ? (
            <React.Suspense
              fallback={
                <div
                  aria-hidden="true"
                  className="p-4 min-h-[160px] animate-pulse motion-reduce:animate-none"
                />
              }
            >
              <EstonianStoreBasketsView
                plan={storePlan}
                year={selectedYear}
                language={language}
                preferredStore={preferredEstonianStore}
                onChangePreferredStore={setPreferredEstonianStore}
                onToggleCropCheck={toggleShoppingCheck}
                onToggleCustomCheck={toggleCustomItem}
                recommendedSupplies={recommendedSupplies}
                onAddRecommendedSupplies={handleAddRecommendedSupplies}
              />
            </React.Suspense>
          ) : visibleShoppingItems.length === 0 ? (
            <div
              data-testid="seed_shopping_empty_state"
              className="px-3.5 py-6 text-center text-xs text-[var(--kulv-text-muted,#5F675A)]"
            >
              {reconciled.items.length > 0 && onlyNeedToBuy
                ? isEn
                  ? 'Every planned crop is already covered by your Seed Vault.'
                  : 'Kõik planeeritud taimed on sinu seemnevaruga kaetud.'
                : isEn
                  ? 'No planted crops match the current scope and filters. Place plants in your beds or add custom garden supplies below.'
                  : 'Valitud vaates istutatud taimi veel pole. Lisa peenardesse taimed või lisa allpool käsitsi aiatooteid.'}
            </div>
          ) : (
            <>
              {/* Desktop Ledger Table (md+) */}
              <div className="hidden md:block px-3.5 py-2.5 overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--kulv-border,#C9BFA9)]/70 text-[11px] text-[var(--kulv-text-muted,#5F675A)] text-left">
                      <th className="py-2 pr-2 font-semibold w-10">
                        <span className="sr-only">{isEn ? 'Purchased' : 'Ostetud'}</span>
                      </th>
                      <th className="py-2 pr-2 font-semibold">{isEn ? 'Crop & Stock Status' : 'Taim ja varu seis'}</th>
                      <th className="py-2 px-2 font-semibold text-right">{isEn ? 'Needed' : 'Vaja'}</th>
                      <th className="py-2 px-2 font-semibold text-right">{isEn ? 'In Vault' : 'Varus'}</th>
                      <th className="py-2 px-2 font-semibold text-right">{isEn ? 'To Buy' : 'Osta'}</th>
                      <th className="py-2 px-2 font-semibold text-right">{isEn ? 'Unit €' : 'Hind €'}</th>
                      <th className="py-2 pl-2 font-semibold text-right">{isEn ? 'Key Dates' : 'Kuupäevad'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/40">
                    {visibleShoppingItems.map((row) => {
                      const item = row.demand;
                      const name = isEn ? item.plantNameEn : item.plantName;
                      const unitShort = row.unitKind === 'sets' ? (isEn ? 'pcs' : 'tk') : isEn ? 'pkt' : 'pakk';
                      const matchedPlant = allPlants.find((p) => p.id === item.plantId);

                      return (
                        <tr
                          key={item.plantId}
                          data-testid={`seed_ledger_row_${item.plantId}`}
                          className={row.checked ? 'opacity-65' : ''}
                        >
                          <td className="py-2 pr-2 align-middle">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={row.checked}
                              aria-label={
                                isEn ? `Mark ${name} as purchased` : `Märgi ${name} ostetuks`
                              }
                              data-testid={`seed_check_${item.plantId}`}
                              onClick={() => toggleShoppingCheck(row.checkKey)}
                              className={`w-10 h-10 inline-flex items-center justify-center rounded-lg border cursor-pointer transition-colors ${
                                row.checked
                                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-transparent'
                              }`}
                            >
                              <Check size={15} aria-hidden="true" />
                            </button>
                          </td>

                          <td className="py-2 pr-2 text-[var(--kulv-text,#2A2E24)]">
                            <div className={`font-bold flex items-center gap-1.5 ${row.checked ? 'line-through' : ''}`}>
                              <BotanicalPlantIcon plantId={item.plantId} plantName={name} size={18} />
                              <span>{name}</span>
                            </div>
                            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex items-center gap-1.5 flex-wrap mt-0.5">
                              <span className={stockToneClass(row.stockStatus)}>
                                {getStockStatusLabel(row.stockStatus, language)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.bedNames.join(', ')}</span>
                              {row.expiredStockPackets > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-red-700 dark:text-red-300 font-semibold">
                                    {row.expiredStockPackets} {isEn ? 'expired' : 'aegunud'}
                                  </span>
                                </>
                              )}
                            </div>
                            <EstonianSeedStoreLinks
                              cropQuery={item.plantName}
                              language={language}
                              medium="shopping_list"
                              compact
                            />
                          </td>

                          <td className="py-2 px-2 text-right font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)] whitespace-nowrap">
                            <div>
                              {row.neededUnits} {unitShort}
                            </div>
                            <div className="text-[10px]">
                              {item.totalPlants} {isEn ? 'plants' : 'taime'}
                            </div>
                          </td>

                          <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                              {row.usableStockPackets} {isEn ? 'pkt' : 'pakk'}
                            </div>
                            {matchedPlant && (
                              <button
                                type="button"
                                onClick={() => handleOpenAddPacket(matchedPlant)}
                                className="text-[11px] font-semibold text-[var(--kulv-primary,#385A40)] bg-transparent border-none p-0 cursor-pointer underline-offset-2 hover:underline"
                              >
                                {isEn ? '+ Log stock' : '+ Lisa varu'}
                              </button>
                            )}
                          </td>

                          <td className="py-2 px-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={isEn ? `Decrease buy quantity for ${name}` : `Vähenda ostukogust: ${name}`}
                                onClick={() =>
                                  setShoppingQuantity(row.checkKey, Math.max(0, row.plannedBuyUnits - 1))
                                }
                                className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                              >
                                <Minus size={14} aria-hidden="true" />
                              </button>
                              <span
                                data-testid={`seed_buy_qty_${item.plantId}`}
                                className="min-w-[2.5rem] text-center font-mono tabular-nums font-bold text-[var(--kulv-text,#2A2E24)]"
                              >
                                {row.plannedBuyUnits}
                              </span>
                              <button
                                type="button"
                                aria-label={isEn ? `Increase buy quantity for ${name}` : `Suurenda ostukogust: ${name}`}
                                onClick={() => setShoppingQuantity(row.checkKey, row.plannedBuyUnits + 1)}
                                className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer hover:border-[var(--kulv-primary,#4F6B45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                              >
                                <Plus size={14} aria-hidden="true" />
                              </button>
                            </div>
                          </td>

                          <td className="py-2 px-2 text-right whitespace-nowrap">
                            <input
                              type="number"
                              step="0.10"
                              min="0"
                              aria-label={isEn ? `Unit price in EUR for ${name}` : `Ühikuhind eurodes: ${name}`}
                              placeholder="0.00"
                              value={row.unitPriceEur ?? ''}
                              onChange={(e) => {
                                const raw = e.target.value;
                                setShoppingPrice(row.checkKey, raw === '' ? undefined : Number(raw));
                              }}
                              className="w-20 sm:w-16 min-h-[44px] sm:min-h-[34px] text-right px-2 py-1.5 font-mono tabular-nums rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text,#2A2E24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                            />
                          </td>

                          <td className="py-2 pl-2 text-right font-mono tabular-nums text-[var(--kulv-text,#2A2E24)] whitespace-nowrap">
                            {item.earliestIndoorStart ? (
                              <div>
                                <div className="font-semibold text-[var(--kulv-primary,#385A40)]">
                                  {isEn ? 'In:' : 'Toas:'}{' '}
                                  {isEn ? item.earliestIndoorStart.labelEn : item.earliestIndoorStart.labelEt}
                                </div>
                                <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                                  {isEn ? 'Out:' : 'Õue:'}{' '}
                                  {isEn ? item.earliestOutdoorAction.labelEn : item.earliestOutdoorAction.labelEt}
                                </div>
                              </div>
                            ) : (
                              <span>
                                {isEn ? item.earliestOutdoorAction.labelEn : item.earliestOutdoorAction.labelEt}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Touch Cards (< md) */}
              <div className="md:hidden divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
                {visibleShoppingItems.map((row) => {
                  const item = row.demand;
                  const name = isEn ? item.plantNameEn : item.plantName;
                  const unitShort = row.unitKind === 'sets' ? (isEn ? 'pcs' : 'tk') : isEn ? 'pkt' : 'pakk';

                  return (
                    <div
                      key={item.plantId}
                      data-testid={`seed_mobile_row_${item.plantId}`}
                      className={`p-3.5 flex flex-col gap-2.5 ${row.checked ? 'opacity-65' : ''}`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={row.checked}
                          aria-label={isEn ? `Mark ${name} as purchased` : `Märgi ${name} ostetuks`}
                          data-testid={`seed_mobile_check_${item.plantId}`}
                          onClick={() => toggleShoppingCheck(row.checkKey)}
                          className={`min-w-[44px] min-h-[44px] shrink-0 inline-flex items-center justify-center rounded-xl border cursor-pointer transition-colors ${
                            row.checked
                              ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                              : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-transparent'
                          }`}
                        >
                          <Check size={16} aria-hidden="true" />
                        </button>

                        <div className="flex-1 min-w-0">
                          <div className={`text-sm font-bold text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 ${row.checked ? 'line-through' : ''}`}>
                            <BotanicalPlantIcon plantId={item.plantId} plantName={name} size={18} />
                            <span>{name}</span>
                          </div>
                          <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span className={stockToneClass(row.stockStatus)}>
                              {getStockStatusLabel(row.stockStatus, language)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {isEn ? 'Need' : 'Vaja'} {row.neededUnits} · {isEn ? 'Vault' : 'Varus'}{' '}
                              {row.usableStockPackets}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pl-[56px]">
                        <span className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                          {isEn ? 'To buy:' : 'Osta:'}
                        </span>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={isEn ? `Decrease buy quantity for ${name}` : `Vähenda kogust: ${name}`}
                            onClick={() =>
                              setShoppingQuantity(row.checkKey, Math.max(0, row.plannedBuyUnits - 1))
                            }
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                          >
                            <Minus size={15} aria-hidden="true" />
                          </button>
                          <span className="min-w-[3.5rem] text-center font-mono tabular-nums text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                            {row.plannedBuyUnits} {unitShort}
                          </span>
                          <button
                            type="button"
                            aria-label={isEn ? `Increase buy quantity for ${name}` : `Suurenda kogust: ${name}`}
                            onClick={() => setShoppingQuantity(row.checkKey, row.plannedBuyUnits + 1)}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                          >
                            <Plus size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Custom Garden Supplies & Nursery Items Section */}
          <div className="border-t border-[var(--kulv-border,#C9BFA9)]/80 px-3.5 py-3.5 bg-[var(--kulv-bg,#FAF6ED)]/35 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <SubHeading className="m-0 text-xs font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Extra Garden & Nursery Items' : 'Lisatarvikud ja aiakeskuse ostud'}
              </SubHeading>
              {customItems.some((i) => i.checked) && (
                <button
                  type="button"
                  onClick={clearPurchasedCustomItems}
                  className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-none cursor-pointer"
                >
                  {isEn ? 'Clear purchased' : 'Eemalda ostetud'}
                </button>
              )}
            </div>

            <form
              onSubmit={handleAddCustomItem}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
            >
              <input
                type="text"
                aria-label={isEn ? 'Custom shopping item name' : 'Lisatoote nimetus'}
                data-testid="custom_shopping_name_input"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={
                  isEn
                    ? 'Add seedling soil, labels, trays, perlite...'
                    : 'Lisa külvimuld, sildid, kassetid, perliit...'
                }
                className="sm:col-span-5 min-h-[44px] px-3 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text,#2A2E24)]"
              />
              <select
                aria-label={isEn ? 'Item category' : 'Toote kategooria'}
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as CustomShoppingCategory)}
                className="sm:col-span-2 min-h-[44px] px-2.5 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text,#2A2E24)]"
              >
                <option value="supplies">{isEn ? 'Supplies' : 'Tarvikud'}</option>
                <option value="soil">{isEn ? 'Soil' : 'Muld'}</option>
                <option value="seedlings">{isEn ? 'Seedlings' : 'Istikud'}</option>
                <option value="seeds">{isEn ? 'Seeds' : 'Seemned'}</option>
              </select>
              <div className="sm:col-span-3 flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={99}
                  aria-label={isEn ? 'Quantity' : 'Kogus'}
                  value={customQty}
                  onChange={(e) => setCustomQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-16 min-h-[44px] px-2 py-2 font-mono tabular-nums rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text,#2A2E24)]"
                />
                <input
                  type="text"
                  aria-label={isEn ? 'Unit' : 'Ühik'}
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                  className="w-16 min-h-[44px] px-2 py-2 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text,#2A2E24)]"
                />
                <input
                  type="number"
                  step="0.10"
                  min={0}
                  aria-label={isEn ? 'Price EUR' : 'Hind eurodes'}
                  placeholder="€"
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  className="flex-1 min-w-0 min-h-[44px] px-2 py-2 font-mono tabular-nums rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs text-[var(--kulv-text,#2A2E24)]"
                />
              </div>
              <button
                type="submit"
                data-testid="custom_shopping_add_btn"
                className="sm:col-span-2 min-h-[44px] px-3 py-2 rounded-lg border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Add Item' : 'Lisa ost'}
              </button>
            </form>

            {customItems.length > 0 && (
              <ul className="m-0 p-0 list-none divide-y divide-[var(--kulv-border,#C9BFA9)]/50 border-t border-[var(--kulv-border,#C9BFA9)]/50">
                {customItems.map((item) => (
                  <li
                    key={item.id}
                    data-testid={`custom_shopping_item_${item.id}`}
                    className={`py-2 flex items-center justify-between gap-2 ${item.checked ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={item.checked}
                        aria-label={
                          isEn ? `Mark ${item.name} as purchased` : `Märgi ${item.name} ostetuks`
                        }
                        onClick={() => toggleCustomItem(item.id)}
                        className={`min-w-[44px] min-h-[44px] shrink-0 inline-flex items-center justify-center rounded-lg border cursor-pointer ${
                          item.checked
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-transparent'
                        }`}
                      >
                        <Check size={15} aria-hidden="true" />
                      </button>
                      <div className="min-w-0">
                        <div className={`text-xs font-bold text-[var(--kulv-text,#2A2E24)] truncate ${item.checked ? 'line-through' : ''}`}>
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
                          {getCustomCategoryLabel(item.category, language)} · {item.quantity} {item.unit}
                          {item.unitPriceEur && item.unitPriceEur > 0
                            ? ` · €${(item.unitPriceEur * item.quantity).toFixed(2)}`
                            : ''}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={isEn ? `Delete ${item.name}` : `Kustuta ${item.name}`}
                      onClick={() => deleteCustomItem(item.id)}
                      className="min-w-[44px] min-h-[44px] shrink-0 inline-flex items-center justify-center rounded-lg border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] cursor-pointer transition-colors"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PERSONAL SEED VAULT INVENTORY */}
      {viewTab === 'vault' && (
        <div data-testid="seed_vault_view" className="flex flex-col">
          {/* Vault search & viability filter bar */}
          <div className="px-3.5 py-2.5 border-b border-[var(--kulv-border,#C9BFA9)]/60 flex items-center justify-between gap-2.5 flex-wrap bg-[var(--kulv-bg,#FAF6ED)]/40">
            <div className="flex items-center gap-1.5 flex-wrap">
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
                  onClick={() => setVaultViabilityFilter(f.id)}
                  className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] ${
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
                      addCustomItem({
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
                  className="min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[#E8F2E4] cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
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

            <div className="flex items-center gap-1.5 min-h-[44px] pl-3 pr-1 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] flex-1 sm:flex-none sm:w-64 min-w-0 focus-within:border-[var(--kulv-primary,#4F6B45)]">
              <Search size={14} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
              <input
                type="text"
                aria-label={isEn ? 'Search seed vault' : 'Otsi seemnevarust'}
                data-testid="vault_search_input"
                value={vaultQuery}
                onChange={(e) => setVaultQuery(e.target.value)}
                placeholder={isEn ? 'Search crop, variety, brand...' : 'Otsi taime, sorti või tootjat...'}
                className="w-full min-w-0 min-h-[40px] border-none bg-transparent text-xs text-[var(--kulv-text,#2A2E24)] outline-none"
              />
              {vaultQuery.length > 0 && (
                <button
                  type="button"
                  data-testid="vault_search_clear_btn"
                  onClick={() => setVaultQuery('')}
                  aria-label={isEn ? 'Clear seed vault search' : 'Tühjenda seemnevaru otsing'}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md border-none bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {filteredVaultPackets.length === 0 ? (
            <div
              data-testid="seed_vault_empty_state"
              className="px-4 py-8 text-center flex flex-col items-center gap-3"
            >
              <p className="m-0 text-xs text-[var(--kulv-text-muted,#5F675A)] max-w-md">
                {packets.length === 0
                  ? isEn
                    ? 'Your Seed Vault is empty. Add your seed packets to track germination longevity and automatically subtract usable stock from your shopping list.'
                    : 'Sinu seemnevaru on tühi. Lisa olemasolevad seemnepakid, et jälgida idanevust ja arvutada täpne ostunimekiri.'
                  : isEn
                    ? 'No seed packets match the current search or viability filter.'
                    : 'Valitud otsingu või filtriga seemnepakke ei leitud.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (packets.length === 0) {
                    handleOpenAddPacket();
                  } else {
                    setVaultQuery('');
                    setVaultViabilityFilter('all');
                  }
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold cursor-pointer"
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
                      <th className="py-2 pr-2 font-semibold">{isEn ? 'Crop & Variety' : 'Taim ja sort'}</th>
                      <th className="py-2 px-2 font-semibold">{isEn ? 'Viability' : 'Idanevus'}</th>
                      <th className="py-2 px-2 font-semibold text-right">{isEn ? 'Expiry' : 'Säilivus'}</th>
                      <th className="py-2 px-2 font-semibold text-right">{isEn ? 'Packets' : 'Pakke'}</th>
                      <th className="py-2 pl-2 font-semibold text-right">{isEn ? 'Actions' : 'Tegevused'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/40">
                    {filteredVaultPackets.map(({ packet, viability }) => {
                      const cropLabel = isEn && packet.cropNameEn ? packet.cropNameEn : packet.cropName;
                      return (
                        <tr key={packet.id} data-testid={`vault_row_${packet.id}`}>
                          <td className="py-2.5 pr-2 text-[var(--kulv-text,#2A2E24)]">
                            <div className="font-bold flex items-center gap-1.5">
                              <BotanicalPlantIcon plantId={packet.plantId} plantName={packet.cropName} size={18} ariaHidden />
                              <span>
                                {cropLabel}
                                {packet.variety ? ` · ${packet.variety}` : ''}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                              {[packet.brand, packet.storageLocation, packet.notes]
                                .filter(Boolean)
                                .join(' · ') || (isEn ? 'Stored in vault' : 'Seemnevarus')}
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
                                  adjustPacketCount(packet.id, -1);
                                  const remaining = Math.max(0, packet.packetsRemaining - 1);
                                  showNotice(
                                    isEn
                                      ? `${cropLabel}: ${remaining} packet${remaining === 1 ? '' : 's'} left in vault.`
                                      : `${cropLabel}: seemnevarus alles ${remaining} ${remaining === 1 ? 'pakk' : 'pakki'}.`
                                  );
                                }}
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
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
                                  adjustPacketCount(packet.id, 1);
                                  const nextCount = packet.packetsRemaining + 1;
                                  showNotice(
                                    isEn
                                      ? `${cropLabel}: ${nextCount} packet${nextCount === 1 ? '' : 's'} in vault.`
                                      : `${cropLabel}: seemnevarus nüüd ${nextCount} ${nextCount === 1 ? 'pakk' : 'pakki'}.`
                                  );
                                }}
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
                              >
                                <Plus size={13} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={isEn ? `Edit ${cropLabel}` : `Muuda: ${cropLabel}`}
                                data-testid={`vault_edit_${packet.id}`}
                                onClick={() => handleOpenEditPacket(packet)}
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                              >
                                <Edit3 size={14} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={isEn ? `Delete ${cropLabel}` : `Kustuta: ${cropLabel}`}
                                data-testid={`vault_delete_${packet.id}`}
                                onClick={() => {
                                  deletePacket(packet.id);
                                  showNotice(
                                    isEn
                                      ? `Removed ${cropLabel} from Seed Vault.`
                                      : `Eemaldatud seemnevarust: ${cropLabel}.`
                                  );
                                }}
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] cursor-pointer transition-colors"
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Vault Cards (< md) */}
              <div className="md:hidden divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
                {filteredVaultPackets.map(({ packet, viability }) => {
                  const cropLabel = isEn && packet.cropNameEn ? packet.cropNameEn : packet.cropName;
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
                            <span>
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
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={isEn ? `Edit ${cropLabel}` : `Muuda: ${cropLabel}`}
                            onClick={() => handleOpenEditPacket(packet)}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                          >
                            <Edit3 size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={isEn ? `Delete ${cropLabel}` : `Kustuta: ${cropLabel}`}
                            onClick={() => {
                              deletePacket(packet.id);
                              showNotice(
                                isEn
                                  ? `Removed ${cropLabel} from Seed Vault.`
                                  : `Eemaldatud seemnevarust: ${cropLabel}.`
                              );
                            }}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-danger-text,#8C1D18)] cursor-pointer transition-colors"
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                          {[packet.brand, packet.storageLocation].filter(Boolean).join(' · ')}
                        </span>
                        <div className="inline-flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={packet.packetsRemaining <= 0}
                            aria-label={isEn ? `Decrease packets for ${cropLabel}` : `Vähenda pakke: ${cropLabel}`}
                            onClick={() => {
                              adjustPacketCount(packet.id, -1);
                              const remaining = Math.max(0, packet.packetsRemaining - 1);
                              showNotice(
                                isEn
                                  ? `${cropLabel}: ${remaining} packet${remaining === 1 ? '' : 's'} left in vault.`
                                  : `${cropLabel}: seemnevarus alles ${remaining} ${remaining === 1 ? 'pakk' : 'pakki'}.`
                              );
                            }}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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
                              adjustPacketCount(packet.id, 1);
                              const nextCount = packet.packetsRemaining + 1;
                              showNotice(
                                isEn
                                  ? `${cropLabel}: ${nextCount} packet${nextCount === 1 ? '' : 's'} in vault.`
                                  : `${cropLabel}: seemnevarus nüüd ${nextCount} ${nextCount === 1 ? 'pakk' : 'pakki'}.`
                              );
                            }}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] cursor-pointer"
                          >
                            <Plus size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: CHRONOLOGICAL START DATES SCHEDULE (WITH VAULT READINESS) */}
      {viewTab === 'schedule' && (
        <div data-testid="seed_schedule_table" className="px-3.5 py-2.5 overflow-x-auto">
          {report.schedule.length === 0 ? (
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
                {report.schedule.map((step) => {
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
                          <span className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#8AB580)]">
                            {isEn
                              ? `In Stock (${vaultSummary.usablePackets})`
                              : `Olemas (${vaultSummary.usablePackets})`}
                          </span>
                        ) : (
                          <span className="font-semibold text-amber-700 dark:text-amber-300">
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
      )}

      {/* Slide-over Seed Packet Editor Sheet */}
      {sheetOpen && (
        <SeedPacketEditorSheet
          isOpen={sheetOpen}
          onClose={() => setSheetOpen(false)}
          allPlants={allPlants}
          referenceYear={selectedYear}
          language={language}
          editingPacket={editingPacket}
          initialPlant={prefillPlant}
          onSave={handleSavePacket}
        />
      )}
    </section>
  );
};

type ReconciledSeedShoppingStatus = 'covered' | 'partial' | 'missing' | 'expired_only';

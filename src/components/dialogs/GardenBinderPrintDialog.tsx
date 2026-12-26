import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useYardStore } from '../../stores/yardStore';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { useGarden } from '../../context/GardenContext';
import { BOTANICAL_FAMILY_DETAILS } from '../../logic/cropRotationEngine';
import { buildSeasonalGardenHealthReport } from '../../logic/gardenHealthReportEngine';
import { buildSuggestedTreatmentTaskTitle, type BedHealthIssueRecord } from '../../logic/bedHealthLogEngine';
import { getTodayInTimeZone } from '../../logic/dateTime';
import { buildYardYieldReport } from '../../logic/harvestAnalytics';
import { buildSeedShoppingReport } from '../../logic/seedTransplantShoppingEngine';
import { reconcileSeedShopping } from '../../logic/seedInventoryEngine';
import type { SoilType } from '../../logic/irrigationAdvisor';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import {
  Printer,
  X,
  FileText,
  Tag,
  ClipboardCheck,
  Package
} from 'lucide-react';
import { SeedsHarvestPrintView } from './print-binder/SeedsHarvestPrintView';
import { HealthAuditPrintView } from './print-binder/HealthAuditPrintView';
import { BedLabelsPrintView } from './print-binder/BedLabelsPrintView';
import { SeasonalBinderPrintView } from './print-binder/SeasonalBinderPrintView';

export type GardenPrintMode = 'binder' | 'labels' | 'health' | 'seeds_harvest';
export type BinderPageKey = 'cover' | 'inventory' | 'companions' | 'calendar' | 'field_log';
export type BedLabelFilterMode = 'all' | 'planted' | 'custom';
export type BedLabelDensity = 'standard' | 'compact';

const ALL_BINDER_PAGES: BinderPageKey[] = ['cover', 'inventory', 'companions', 'calendar', 'field_log'];

interface GardenBinderPrintDialogProps {
  isOpen: boolean;
  onClose: () => void;
  language?: 'et' | 'en';
  initialMode?: GardenPrintMode;
  onJumpToRotation?: () => void;
  onJumpToSeeds?: () => void;
  onJumpToWatering?: () => void;
  onJumpToGarden?: () => void;
  onJumpToPlantClinic?: (opts?: { bedId?: string | null; plantId?: string | null }) => void;
}

export const GardenBinderPrintDialog: React.FC<GardenBinderPrintDialogProps> = ({
  isOpen,
  onClose,
  language = 'et',
  initialMode = 'binder',
  onJumpToRotation,
  onJumpToSeeds,
  onJumpToWatering,
  onJumpToGarden,
  onJumpToPlantClinic
}) => {
  const plan = useYardStore((s) => s.plan);
  const { beds, plants, journal, tasks, weather, settings, addTask } = useGarden();
  const successionSlots = useCropRotationStore((s) => s.successionSlots);
  const historyRecords = useCropRotationStore((s) => s.historyRecords);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);
  const selectedRegion = useCropRotationStore((s) => s.selectedRegion);
  const packets = useSeedInventoryStore((s) => s.packets);
  const shoppingChecks = useSeedInventoryStore((s) => s.shoppingChecks);
  const customItems = useSeedInventoryStore((s) => s.customItems);
  const printContentRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<Partial<Record<GardenPrintMode, HTMLButtonElement | null>>>({});
  const [printMode, setPrintMode] = useState<GardenPrintMode>(initialMode);
  const [includeCareNotes, setIncludeCareNotes] = useState(true);
  const [selectedBinderPages, setSelectedBinderPages] = useState<Record<BinderPageKey, boolean>>({
    cover: true,
    inventory: true,
    companions: true,
    calendar: true,
    field_log: true
  });
  const [labelFilter, setLabelFilter] = useState<BedLabelFilterMode>('all');
  const [labelDensity, setLabelDensity] = useState<BedLabelDensity>('standard');
  const [customLabelBedIds, setCustomLabelBedIds] = useState<string[]>([]);
  const isEn = language === 'en';
  const activeYear = selectedYear || new Date().getFullYear();

  const printModesOrder: GardenPrintMode[] = ['binder', 'labels', 'health', 'seeds_harvest'];

  const handlePrintModeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = printModesOrder.indexOf(printMode);
    if (idx === -1) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % printModesOrder.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + printModesOrder.length) % printModesOrder.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = printModesOrder.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      const target = printModesOrder[nextIdx];
      setPrintMode(target);
      tabRefs.current[target]?.focus();
    }
  };

  const healthReport = useMemo(
    () =>
      isOpen
        ? buildSeasonalGardenHealthReport({
            beds,
            plants,
            journal,
            tasks,
            dailyForecast: weather?.dailyForecast || [],
            successionSlots,
            historyRecords,
            packets,
            shoppingChecks,
            customItems,
            selectedYear: activeYear,
            selectedRegion: selectedRegion || 'north_coast',
            soilType: (settings?.soilType as SoilType) || 'loam',
            locationName: settings?.locationName || '',
            language
          })
        : null,
    [
      isOpen,
      beds,
      plants,
      journal,
      tasks,
      weather?.dailyForecast,
      successionSlots,
      historyRecords,
      packets,
      shoppingChecks,
      customItems,
      activeYear,
      selectedRegion,
      settings?.soilType,
      settings?.locationName,
      language
    ]
  )!;

  const safeBeds = beds || [];
  const safePlants = plants || [];
  const safeJournal = journal || [];

  const yieldReport = useMemo(
    () =>
      isOpen
        ? buildYardYieldReport({
            beds: safeBeds,
            journal: safeJournal,
            allPlants: safePlants,
            year: activeYear
          })
        : null,
    [isOpen, safeBeds, safeJournal, safePlants, activeYear]
  )!;

  const seedSummary = useMemo(() => {
    if (!isOpen) return null;
    const shoppingReport = buildSeedShoppingReport({
      beds: safeBeds,
      allPlants: safePlants,
      regionId: selectedRegion || 'north_coast',
      year: activeYear
    });
    return reconcileSeedShopping({
      report: shoppingReport,
      packets: packets || [],
      shoppingChecks: shoppingChecks || {},
      customItems: customItems || [],
      referenceYear: activeYear
    });
  }, [isOpen, safeBeds, safePlants, selectedRegion, activeYear, packets, shoppingChecks, customItems])!;

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocusTrap({
    isOpen,
    containerRef: dialogRef,
    onClose,
    initialFocusRef: closeBtnRef
  });

  useEffect(() => {
    if (!isOpen) return;
    setPrintMode(initialMode);
    setCustomLabelBedIds((prev) =>
      prev.length > 0 ? prev.filter((id) => safeBeds.some((b) => b.id === id)) : safeBeds.map((b) => b.id)
    );
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const getPlantDisplayName = (plantId: string | undefined, fallbackName: string): string => {
    const found = plantId ? safePlants.find((p) => p.id === plantId) : undefined;
    if (isEn) {
      return found?.nameEn || fallbackName || found?.name || 'Plant';
    }
    return found?.name || fallbackName || 'Taim';
  };

  const getRegionLabel = (region: string | undefined): string => {
    if (region === 'north_coast') return isEn ? 'North Coast' : 'Põhjarannik';
    if (region === 'islands') return isEn ? 'Islands' : 'Saared';
    if (region === 'southeast') return isEn ? 'Southeast Estonia' : 'Kagu-Eesti';
    return isEn ? 'Central Estonia' : 'Kesk-Eesti';
  };

  const getCoverLabel = (coverType: string | undefined, bedType?: string): string => {
    if (coverType === 'greenhouse' || bedType === 'greenhouse') {
      return isEn ? 'Greenhouse' : 'Kasvuhoone';
    }
    if (coverType === 'coldFrame' || coverType === 'cold_frame') {
      return isEn ? 'Cold frame' : 'Külmlava';
    }
    if (coverType === 'fleece' || coverType === 'tunnel') {
      return isEn ? 'Fleece / Tunnel' : 'Katteloor';
    }
    return isEn ? 'Open air' : 'Avamaa';
  };

  const getFamilyLabel = (familyKey: string | undefined): string => {
    if (!familyKey) return '—';
    const fam = BOTANICAL_FAMILY_DETAILS[familyKey as keyof typeof BOTANICAL_FAMILY_DETAILS];
    if (fam) return isEn ? fam.nameEn : fam.nameEt;
    return familyKey;
  };

  const toggleBinderPage = (page: BinderPageKey) => {
    setSelectedBinderPages((prev) => ({ ...prev, [page]: !prev[page] }));
  };

  const restoreAllBinderPages = () => {
    setSelectedBinderPages({
      cover: true,
      inventory: true,
      companions: true,
      calendar: true,
      field_log: true
    });
  };

  const selectedBinderPageCount = ALL_BINDER_PAGES.filter((p) => selectedBinderPages[p]).length;

  const filteredLabelBeds = safeBeds.filter((bed) => {
    if (labelFilter === 'planted') return (bed.plantings || []).length > 0;
    if (labelFilter === 'custom') return customLabelBedIds.includes(bed.id);
    return true;
  });

  const isPrintDisabled =
    (printMode === 'binder' && selectedBinderPageCount === 0) ||
    (printMode === 'labels' && filteredLabelBeds.length === 0);

  const binderPageOptions: Array<{ key: BinderPageKey; label: string }> = [
    { key: 'cover', label: isEn ? '1. Cover & Map' : '1. Kaanepass ja kaart' },
    { key: 'inventory', label: isEn ? '2. Bed Inventory' : '2. Peenarde pass' },
    { key: 'companions', label: isEn ? '3. Companions' : '3. Seltsilistaimed' },
    { key: 'calendar', label: isEn ? '4. Sowing Calendar' : '4. Külvikalender' },
    { key: 'field_log', label: isEn ? '5. 4-Year Field Log' : '5. 4-aastane välipass' }
  ];

  const seasonalCalendarCards = isEn
    ? [
        {
          month: 'March',
          task: 'Start indoors: tomato, sweet pepper, chilli, leek. Test germination of older seed packets.'
        },
        {
          month: 'April',
          task: 'Sow in unheated greenhouse: radish, spinach, dill, lettuce. Begin chitting seed potatoes in bright light.'
        },
        {
          month: 'May',
          task: 'Direct sow outdoors: carrot, beetroot, pea, onion sets. Transplant hardened seedlings to the greenhouse late May.'
        },
        {
          month: 'June',
          task: 'After the last spring frost (~June 10), plant squash, cucumbers, and beans outdoors. Weed and mulch beds.'
        },
        {
          month: 'July',
          task: 'Harvest early crops (garlic, early potatoes). Sow second succession: radish, Asian greens, autumn spinach.'
        },
        {
          month: 'August – September',
          task: 'Main harvest (tomatoes, onions, carrots, beets). Sow green manure (phacelia, winter rye) on cleared beds.'
        }
      ]
    : [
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
          month: 'August – September',
          task: 'Põhisaagi koristus (tomat, sibul, porgand, peet). Külva tühjenevatele peenardele haljasväetis (keerispea, rukis).'
        }
      ];

  // Calculate total cultivated bed area
  const totalCultivatedAreaM2 = beds.reduce((acc, b) => acc + b.width * b.length, 0);

  // Group succession slots by bed
  const slotsByBed = beds.map((b) => {
    const bSlots = successionSlots.filter((s) => s.bedId === b.id && s.year === activeYear);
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

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="garden_binder_dialog_title"
      className="kulv-print-overlay fixed inset-0 z-[1200] flex items-center justify-center bg-[rgba(25,30,24,0.75)] backdrop-blur-[4px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="kulv-print-shell w-full max-w-[960px] h-full sm:h-auto max-h-screen sm:max-h-[92vh] rounded-none sm:rounded-2xl border-0 sm:border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Control Bar (Hidden during print) */}
        <div className="no-print px-4 sm:px-5 py-3 bg-[var(--kulv-surface-muted,#EFE6D4)] border-b border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {printMode === 'labels' ? (
              <Tag size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            ) : printMode === 'health' ? (
              <ClipboardCheck size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            ) : printMode === 'seeds_harvest' ? (
              <Package size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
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
                : printMode === 'health'
                  ? isEn
                    ? 'Seasonal Garden Health Report (PDF)'
                    : 'Hooaja aia terviseraport (PDF)'
                  : printMode === 'seeds_harvest'
                    ? isEn
                      ? 'Seeds, Beds & Harvest Field Sheet'
                      : 'Seemnete, peenarde ja saagi välitabel'
                    : isEn
                      ? 'Printable Garden Binder & Map'
                      : 'Prinditav aiamapp ja plaan'}
            </h2>
          </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isPrintDisabled}
                onClick={handlePrint}
                data-testid="binder_print_action_btn"
                className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] disabled:opacity-50 disabled:cursor-not-allowed text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] focus-visible:ring-offset-2"
              >
                <Printer size={16} aria-hidden="true" />
                <span>{isEn ? 'Print / Save PDF' : 'Prindi / Salvesta PDF'}</span>
              </button>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                data-testid="binder_close_btn"
                aria-label={isEn ? 'Close print studio' : 'Sulge prindiaken'}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Segmented Mode Switcher: Binder vs Bed Labels vs Health Report vs Seeds & Harvest */}
            <div
              role="tablist"
              aria-label={isEn ? 'Print layout mode' : 'Prindirežiim'}
              onKeyDown={handlePrintModeKeyDown}
              className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-x-auto max-w-full"
            >
              <button
                ref={(el) => {
                  tabRefs.current.binder = el;
                }}
                id="print-mode-tab-binder"
                type="button"
                role="tab"
                aria-selected={printMode === 'binder'}
                aria-controls="garden_binder_printable"
                tabIndex={printMode === 'binder' ? 0 : -1}
                data-testid="print_mode_binder_tab"
                onClick={() => setPrintMode('binder')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg border-none text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  printMode === 'binder'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <FileText size={14} aria-hidden="true" />
                <span>{isEn ? 'Garden Map & Binder' : 'Aiaplaan ja mapp'}</span>
              </button>
              <button
                ref={(el) => {
                  tabRefs.current.labels = el;
                }}
                id="print-mode-tab-labels"
                type="button"
                role="tab"
                aria-selected={printMode === 'labels'}
                aria-controls="garden_binder_printable"
                tabIndex={printMode === 'labels' ? 0 : -1}
                data-testid="print_mode_labels_tab"
                onClick={() => setPrintMode('labels')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg border-none text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  printMode === 'labels'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <Tag size={14} aria-hidden="true" />
                <span>{isEn ? 'Bed Stake Labels' : 'Peenrasildid'}</span>
              </button>
              <button
                ref={(el) => {
                  tabRefs.current.health = el;
                }}
                id="print-mode-tab-health"
                type="button"
                role="tab"
                aria-selected={printMode === 'health'}
                aria-controls="garden_binder_printable"
                tabIndex={printMode === 'health' ? 0 : -1}
                data-testid="print_mode_health_tab"
                onClick={() => setPrintMode('health')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg border-none text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  printMode === 'health'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <ClipboardCheck size={14} aria-hidden="true" />
                <span>{isEn ? 'Health Report' : 'Terviseraport'}</span>
              </button>
              <button
                ref={(el) => {
                  tabRefs.current.seeds_harvest = el;
                }}
                id="print-mode-tab-seeds_harvest"
                type="button"
                role="tab"
                aria-selected={printMode === 'seeds_harvest'}
                aria-controls="garden_binder_printable"
                tabIndex={printMode === 'seeds_harvest' ? 0 : -1}
                data-testid="print_mode_seeds_harvest_tab"
                onClick={() => setPrintMode('seeds_harvest')}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg border-none text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  printMode === 'seeds_harvest'
                    ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <Package size={14} aria-hidden="true" />
                <span>{isEn ? 'Seeds & Harvest' : 'Seemned ja saak'}</span>
              </button>
            </div>
          </div>

          {/* Secondary Mode Options: Binder Page Selection OR Bed Stake Label Filters */}
          {printMode === 'binder' && (
            <div
              data-testid="binder_pages_toolbar"
              className="pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {binderPageOptions.map((opt) => (
                  <label
                    key={opt.key}
                    className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-medium text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap"
                  >
                    <input
                      type="checkbox"
                      data-testid={`binder_page_toggle_${opt.key}`}
                      checked={selectedBinderPages[opt.key]}
                      onChange={() => toggleBinderPage(opt.key)}
                      className="w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] cursor-pointer"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  data-testid="binder_selected_page_count"
                  className="text-xs font-mono tabular-nums text-[var(--kulv-text-muted,#5F675A)]"
                >
                  {selectedBinderPageCount} / 5 {isEn ? 'pages' : 'lk'}
                </span>
                {selectedBinderPageCount < 5 && (
                  <button
                    type="button"
                    data-testid="binder_select_all_pages_btn"
                    onClick={restoreAllBinderPages}
                    className="min-h-[44px] px-2.5 py-1 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-primary-strong,#3B5233)] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    {isEn ? 'Select all' : 'Vali kõik'}
                  </button>
                )}
              </div>
            </div>
          )}

          {printMode === 'labels' && (
            <div
              data-testid="print_labels_toolbar"
              className="pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/60 flex flex-col gap-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                {/* Bed Filter Segmented Control */}
                <div
                  role="group"
                  aria-label={isEn ? 'Filter beds for labels' : 'Peenarde filter siltidele'}
                  className="inline-flex items-center gap-1 p-0.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]"
                >
                  {(
                    [
                      { id: 'all', label: isEn ? `All (${safeBeds.length})` : `Kõik (${safeBeds.length})` },
                      {
                        id: 'planted',
                        label: isEn
                          ? `Planted (${safeBeds.filter((b) => (b.plantings || []).length > 0).length})`
                          : `Istutatud (${safeBeds.filter((b) => (b.plantings || []).length > 0).length})`
                      },
                      { id: 'custom', label: isEn ? 'Choose beds' : 'Vali peenrad' }
                    ] as Array<{ id: BedLabelFilterMode; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={labelFilter === opt.id}
                      data-testid={`print_labels_filter_${opt.id}`}
                      onClick={() => {
                        setLabelFilter(opt.id);
                        if (opt.id === 'custom' && customLabelBedIds.length === 0) {
                          setCustomLabelBedIds(safeBeds.map((b) => b.id));
                        }
                      }}
                      className={`min-h-[44px] px-2.5 py-1 rounded-lg border-none text-xs cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                        labelFilter === opt.id
                          ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                          : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Layout Density Segmented Control */}
                <div
                  role="group"
                  aria-label={isEn ? 'Label sheet density' : 'Siltide paigutustihedus'}
                  className="inline-flex items-center gap-1 p-0.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]"
                >
                  <button
                    type="button"
                    aria-pressed={labelDensity === 'standard'}
                    data-testid="print_labels_density_standard"
                    onClick={() => setLabelDensity('standard')}
                    className={`min-h-[44px] px-2.5 py-1 rounded-lg border-none text-xs cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      labelDensity === 'standard'
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                        : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {isEn ? '2-col cards' : '2 veergu (kaardid)'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={labelDensity === 'compact'}
                    data-testid="print_labels_density_compact"
                    onClick={() => setLabelDensity('compact')}
                    className={`min-h-[44px] px-2.5 py-1 rounded-lg border-none text-xs cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      labelDensity === 'compact'
                        ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                        : 'bg-transparent text-[var(--kulv-text-muted,#5F675A)] font-semibold hover:text-[var(--kulv-text,#2A2E24)]'
                    }`}
                  >
                    {isEn ? '3-col strips' : '3 veergu (ribad)'}
                  </button>
                </div>

                {/* Spacing & Maturity Care Cue Toggle */}
                <button
                  type="button"
                  aria-pressed={includeCareNotes}
                  data-testid="print_labels_care_toggle"
                  onClick={() => setIncludeCareNotes((v) => !v)}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {includeCareNotes
                    ? isEn
                      ? 'Spacing & maturity: On'
                      : 'Vahed ja küpsus: Sees'
                    : isEn
                      ? 'Spacing & maturity: Off'
                      : 'Vahed ja küpsus: Väljas'}
                </button>
              </div>

              {labelFilter === 'custom' && safeBeds.length > 0 && (
                <div
                  data-testid="print_labels_custom_bed_picker"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {safeBeds.map((bed) => {
                    const checked = customLabelBedIds.includes(bed.id);
                    return (
                      <label
                        key={bed.id}
                        className="min-h-[44px] px-2.5 py-1 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-medium text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap"
                      >
                        <input
                          type="checkbox"
                          data-testid={`print_label_bed_toggle_${bed.id}`}
                          checked={checked}
                          onChange={() => {
                            setCustomLabelBedIds((prev) =>
                              prev.includes(bed.id)
                                ? prev.filter((id) => id !== bed.id)
                                : [...prev, bed.id]
                            );
                          }}
                          className="w-4 h-4 accent-[var(--kulv-primary,#4F6B45)] cursor-pointer"
                        />
                        <span>{bed.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Printable Document Body (high-contrast paper surface for ink accuracy) */}
        <div
          ref={printContentRef}
          id="garden_binder_printable"
          role="tabpanel"
          aria-labelledby={`print-mode-tab-${printMode}`}
          className="px-4 py-4 sm:px-7 sm:py-6"
          style={{
            overflowY: 'auto',
            backgroundColor: '#FAFAF8',
            color: '#22251F',
            fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif"
          }}
        >
          {printMode === 'seeds_harvest' ? (
            <SeedsHarvestPrintView
              isEn={isEn}
              activeYear={activeYear}
              locationName={settings?.locationName}
              printDate={printDate}
              beds={beds}
              safePlants={safePlants}
              totalCultivatedAreaM2={totalCultivatedAreaM2}
              yieldReport={yieldReport}
              seedSummary={seedSummary}
              customItems={customItems}
            />
          ) : printMode === 'health' ? (
            <HealthAuditPrintView
              isEn={isEn}
              printDate={printDate}
              healthReport={healthReport}
              onClose={onClose}
              onJumpToRotation={onJumpToRotation}
              onJumpToSeeds={onJumpToSeeds}
              onJumpToWatering={onJumpToWatering}
              onJumpToGarden={onJumpToGarden}
              onJumpToPlantClinic={onJumpToPlantClinic}
              onAddTreatmentTask={
                addTask
                  ? (issue: BedHealthIssueRecord) => {
                      const dueDate = getTodayInTimeZone(weather?.timezone);
                      addTask(buildSuggestedTreatmentTaskTitle(issue, language), dueDate, 'general', {
                        plantId: issue.plantId,
                        bedId: issue.bedId,
                        bedName: issue.bedName,
                        source: 'manual'
                      });
                    }
                  : undefined
              }
            />
          ) : printMode === 'labels' ? (
            <BedLabelsPrintView
              isEn={isEn}
              activeYear={activeYear}
              printDate={printDate}
              safeBedsCount={safeBeds.length}
              filteredLabelBeds={filteredLabelBeds}
              plants={plants}
              labelDensity={labelDensity}
              includeCareNotes={includeCareNotes}
              getCoverLabel={getCoverLabel}
              getFamilyLabel={getFamilyLabel}
              onShowAllBeds={() => setLabelFilter('all')}
            />
          ) : (
            <SeasonalBinderPrintView
              isEn={isEn}
              activeYear={activeYear}
              printDate={printDate}
              selectedRegion={selectedRegion}
              plan={plan}
              beds={beds}
              successionSlots={successionSlots}
              slotsByBed={slotsByBed}
              activePlants={activePlants}
              totalCultivatedAreaM2={totalCultivatedAreaM2}
              selectedBinderPages={selectedBinderPages}
              selectedBinderPageCount={selectedBinderPageCount}
              restoreAllBinderPages={restoreAllBinderPages}
              getRegionLabel={getRegionLabel}
              getCoverLabel={getCoverLabel}
              getFamilyLabel={getFamilyLabel}
              getPlantDisplayName={getPlantDisplayName}
              seasonalCalendarCards={seasonalCalendarCards}
              bedHealthIssues={healthReport?.bedHealth.issues ?? []}
            />
          )}
        </div>
      </div>
    </div>
  );
};

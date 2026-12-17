import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useYardStore } from '../../stores/yardStore';
import { useCropRotationStore } from '../../stores/cropRotationStore';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import { useGarden } from '../../context/GardenContext';
import { BOTANICAL_FAMILY_DETAILS } from '../../logic/cropRotationEngine';
import { buildSeasonalGardenHealthReport } from '../../logic/gardenHealthReportEngine';
import { buildYardYieldReport } from '../../logic/harvestAnalytics';
import { buildSeedShoppingReport } from '../../logic/seedTransplantShoppingEngine';
import { reconcileSeedShopping } from '../../logic/seedInventoryEngine';
import { SOIL_CHARACTERISTICS, SoilType } from '../../logic/irrigationAdvisor';
import { BotanicalPlantIcon } from '../icons/BotanicalPlantIcon';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import {
  Printer,
  X,
  MapPin,
  Calendar,
  Compass,
  FileText,
  CheckCircle2,
  Info,
  ShieldCheck,
  Leaf,
  Tag,
  ClipboardCheck,
  ArrowUpRight,
  AlertTriangle,
  Home,
  Flower2,
  LayoutGrid,
  Package
} from 'lucide-react';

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
}

export const GardenBinderPrintDialog: React.FC<GardenBinderPrintDialogProps> = ({
  isOpen,
  onClose,
  language = 'et',
  initialMode = 'binder',
  onJumpToRotation,
  onJumpToSeeds,
  onJumpToWatering,
  onJumpToGarden
}) => {
  const plan = useYardStore((s) => s.plan);
  const { beds, plants, journal, weather, settings } = useGarden();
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
  const activeEntities = (plan.entities || []).filter((e) => !e.deletedAt);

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

  // SVG Scaled Plan for Print
  const maxDim = Math.max(plan.widthM, plan.lengthM, 20);
  const svgPrintW = 520;
  const scale = (svgPrintW - 40) / maxDim;
  const yardPxL = plan.lengthM * scale;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="garden_binder_dialog_title"
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-[rgba(25,30,24,0.75)] backdrop-blur-[4px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[960px] h-full sm:h-auto max-h-screen sm:max-h-[92vh] rounded-none sm:rounded-2xl border-0 sm:border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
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
                    className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-medium text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap"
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
                    className="min-h-[40px] px-2.5 py-1 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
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
                      className={`min-h-[40px] px-2.5 py-1 rounded-lg border-none text-xs cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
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
                    className={`min-h-[40px] px-2.5 py-1 rounded-lg border-none text-xs cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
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
                    className={`min-h-[40px] px-2.5 py-1 rounded-lg border-none text-xs cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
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
                <div data-testid="print_labels_custom_bed_picker" className="flex flex-wrap items-center gap-1.5">
                  {safeBeds.map((bed) => {
                    const checked = customLabelBedIds.includes(bed.id);
                    return (
                      <label
                        key={bed.id}
                        className="min-h-[40px] px-2.5 py-1 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-medium text-[var(--kulv-text,#2A2E24)] inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap"
                      >
                        <input
                          type="checkbox"
                          data-testid={`print_label_bed_toggle_${bed.id}`}
                          checked={checked}
                          onChange={() => {
                            setCustomLabelBedIds((prev) =>
                              prev.includes(bed.id) ? prev.filter((id) => id !== bed.id) : [...prev, bed.id]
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
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: '#4F6B45',
                      textTransform: 'uppercase'
                    }}
                  >
                    {isEn ? `KÜLV · Field Sheet ${activeYear}` : `KÜLV · Välitabel ${activeYear}`}
                  </div>
                  <h3
                    className="font-serif-display"
                    style={{ margin: '4px 0 0 0', fontSize: '22px', fontWeight: 800, color: '#1C2419' }}
                  >
                    {isEn ? 'Bed Summary, Seed Checklist & Harvest Sheet' : 'Peenarde, seemnete ja saagi välitabel'}
                  </h3>
                  <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#4E5648' }}>
                    {settings?.locationName || (isEn ? 'Nordic Garden' : 'Põhjamaine aed')} · {printDate}
                  </p>
                </div>
                <div style={{ textAlign: 'right', fontSize: '11px', color: '#4E5648', fontFamily: 'monospace' }}>
                  <div>
                    {beds.length} {isEn ? 'beds' : 'peenart'} · {totalCultivatedAreaM2.toFixed(1)} m²
                  </div>
                  <div>
                    {yieldReport.totalWeightKg.toFixed(2)} kg {isEn ? 'harvested' : 'koristatud'}
                  </div>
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
                    <div
                      style={{
                        fontSize: '16px',
                        fontWeight: 800,
                        color: '#1C2419',
                        fontFamily: 'monospace',
                        marginTop: '2px'
                      }}
                    >
                      {stat.value}
                    </div>
                    <div style={{ fontSize: '10px', color: '#5F675A', fontFamily: 'monospace' }}>{stat.sub}</div>
                  </div>
                ))}
              </div>

              {/* Section 1: Active Bed Crop Summary */}
              <div className="print-avoid-break" style={{ marginBottom: '20px' }}>
                <h4
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '13px',
                    fontWeight: 800,
                    color: '#2B3A26',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                >
                  {isEn ? '1. Bed Layouts & Planted Crops' : '1. Peenarde jaotus ja kultuurid'}
                </h4>
                {beds.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '12px', color: '#5F675A' }}>
                    {isEn ? 'No garden beds created yet.' : 'Aias pole veel ühtegi peenart.'}
                  </p>
                ) : (
                  <table
                    style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      fontSize: '11.5px',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #C9BFA9'
                    }}
                  >
                    <thead>
                      <tr style={{ backgroundColor: '#F3EFE6', borderBottom: '1px solid #C9BFA9', textAlign: 'left' }}>
                        <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26' }}>
                          {isEn ? 'Bed' : 'Peenar'}
                        </th>
                        <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>
                          {isEn ? 'Size' : 'Mõõdud'}
                        </th>
                        <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26' }}>
                          {isEn ? 'Planted Crops' : 'Kultuurid'}
                        </th>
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
                            <td
                              style={{
                                padding: '7px 10px',
                                fontFamily: 'monospace',
                                color: '#4E5648',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {bed.length.toFixed(1)}×{bed.width.toFixed(1)} m ({(bed.length * bed.width).toFixed(1)}{' '}
                              m²)
                            </td>
                            <td style={{ padding: '7px 10px', color: '#2A2E24' }}>
                              {crops.length > 0 ? crops.join(', ') : isEn ? 'Open / unplanted' : 'Istutamata'}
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
                <h4
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '13px',
                    fontWeight: 800,
                    color: '#2B3A26',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                >
                  {isEn ? '2. Seed List & Nursery Checklist' : '2. Seemnete nimekiri ja ostukontroll'}
                </h4>
                {seedSummary.items.length === 0 && customItems.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '12px', color: '#5F675A' }}>
                    {isEn
                      ? 'Add crops to your beds or packets to your Seed Vault to generate a sowing checklist.'
                      : 'Lisa peenardesse kultuure või seemnepanka pakke, et koostada külvi- ja ostunimekiri.'}
                  </p>
                ) : (
                  <table
                    style={{
                      width: '100%',
                      borderCollapse: 'collapse',
                      fontSize: '11.5px',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #C9BFA9'
                    }}
                  >
                    <thead>
                      <tr style={{ backgroundColor: '#F3EFE6', borderBottom: '1px solid #C9BFA9', textAlign: 'left' }}>
                        <th style={{ padding: '7px 8px', width: '28px', textAlign: 'center' }}>✓</th>
                        <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26' }}>
                          {isEn ? 'Crop / Item' : 'Kultuur / tarvik'}
                        </th>
                        <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>
                          {isEn ? 'Need' : 'Vaja'}
                        </th>
                        <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>
                          {isEn ? 'In Stock' : 'Laos'}
                        </th>
                        <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>
                          {isEn ? 'To Buy' : 'Osta'}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {seedSummary.items.map((item) => {
                        const unitLabel = item.unitKind === 'sets' ? (isEn ? 'sets' : 'tk') : isEn ? 'pkt' : 'pakk';
                        const isDone = item.checked || item.stockStatus === 'covered';
                        return (
                          <tr key={item.checkKey} style={{ borderBottom: '1px solid #EAE5D9' }}>
                            <td
                              style={{
                                padding: '6px 8px',
                                textAlign: 'center',
                                fontFamily: 'monospace',
                                fontWeight: 700
                              }}
                            >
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
                            <td
                              style={{
                                padding: '6px 10px',
                                fontFamily: 'monospace',
                                fontWeight: 700,
                                color: item.plannedBuyUnits > 0 ? '#8F3E14' : '#3E5637'
                              }}
                            >
                              {item.plannedBuyUnits > 0
                                ? `${item.plannedBuyUnits} ${unitLabel}`
                                : isEn
                                  ? 'Ready'
                                  : 'Olemas'}
                            </td>
                          </tr>
                        );
                      })}
                      {customItems.map((ci) => (
                        <tr key={ci.id} style={{ borderBottom: '1px solid #EAE5D9' }}>
                          <td
                            style={{
                              padding: '6px 8px',
                              textAlign: 'center',
                              fontFamily: 'monospace',
                              fontWeight: 700
                            }}
                          >
                            {ci.checked ? '[x]' : '[ ]'}
                          </td>
                          <td style={{ padding: '6px 10px', fontWeight: 600, color: '#1C2419' }}>{ci.name}</td>
                          <td style={{ padding: '6px 10px', fontFamily: 'monospace', color: '#4E5648' }}>
                            {ci.quantity} {ci.unit}
                          </td>
                          <td style={{ padding: '6px 10px', fontFamily: 'monospace', color: '#4E5648' }}>—</td>
                          <td
                            style={{
                              padding: '6px 10px',
                              fontFamily: 'monospace',
                              fontWeight: 700,
                              color: ci.checked ? '#3E5637' : '#8F3E14'
                            }}
                          >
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
                <h4
                  style={{
                    margin: '0 0 8px 0',
                    fontSize: '13px',
                    fontWeight: 800,
                    color: '#2B3A26',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                >
                  {isEn ? `3. ${activeYear} Harvest Yield Ledger` : `3. ${activeYear}. a saagi arvestusleht`}
                </h4>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '11.5px',
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #C9BFA9'
                  }}
                >
                  <thead>
                    <tr style={{ backgroundColor: '#F3EFE6', borderBottom: '1px solid #C9BFA9', textAlign: 'left' }}>
                      <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26' }}>
                        {isEn ? 'Bed' : 'Peenar'}
                      </th>
                      <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>
                        {isEn ? 'Logged (kg)' : 'Saak (kg)'}
                      </th>
                      <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>
                        {isEn ? 'Target %' : 'Eesmärk %'}
                      </th>
                      <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26', fontFamily: 'monospace' }}>
                        kg/m²
                      </th>
                      <th style={{ padding: '7px 10px', fontWeight: 700, color: '#2B3A26' }}>
                        {isEn ? 'Top Crop / Field Notes' : 'Põhikultuur / märkmed'}
                      </th>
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
                          {row.byPlant[0]
                            ? `${row.byPlant[0].plantName} (${row.byPlant[0].totalWeightKg.toFixed(1)} kg)`
                            : '____________________'}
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
          ) : printMode === 'health' ? (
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
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: '#4F6B45',
                      textTransform: 'uppercase'
                    }}
                  >
                    {isEn ? `KÜLV · Season ${healthReport.year}` : `KÜLV · Hooaeg ${healthReport.year}`}
                  </div>
                  <h3
                    className="font-serif-display"
                    style={{ margin: '4px 0 0 0', fontSize: '22px', fontWeight: 800, color: '#1C2419' }}
                  >
                    {isEn ? 'Seasonal Garden Health & Agronomy Report' : 'Hooaja aia tervise- ja agronoomiaraport'}
                  </h3>
                  <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#4E5648' }}>
                    {healthReport.locationName || (isEn ? 'Nordic Garden' : 'Põhjamaine aed')} ·{' '}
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
                  · {healthReport.overview.totalAreaM2.toFixed(1)} m² · {healthReport.overview.uniqueCropCount}{' '}
                  {isEn ? 'crops' : 'kultuuri'}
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
                      action.area === 'rotation'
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
                            <AlertTriangle
                              size={15}
                              style={{ color: '#9E3219', flexShrink: 0, marginTop: '2px' }}
                              aria-hidden="true"
                            />
                          ) : (
                            <CheckCircle2
                              size={15}
                              style={{ color: '#355E3B', flexShrink: 0, marginTop: '2px' }}
                              aria-hidden="true"
                            />
                          )}
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#1C2419' }}>{action.title}</div>
                            <div style={{ fontSize: '12px', color: '#4E5648', marginTop: '2px' }}>{action.detail}</div>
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
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: '#4F6B45'
                    }}
                  >
                    {isEn ? '1. Multi-Year Crop Rotation' : '1. Viljavahelduse audit'}
                  </div>
                  <div
                    style={{
                      marginTop: '6px',
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#1C2419',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {healthReport.rotation.conflictBedsCount} {isEn ? 'conflicts' : 'konflikti'} ·{' '}
                    {healthReport.rotation.cautionBedsCount} {isEn ? 'caution' : 'tähelepanu'} ·{' '}
                    {healthReport.rotation.safeBedsCount} {isEn ? 'safe' : 'korras'}
                  </div>
                  <div
                    style={{ marginTop: '4px', fontSize: '12px', color: '#4E5648', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {isEn
                      ? `Bed history coverage: ${healthReport.rotation.historyCoveragePct}%`
                      : `Peenarde ajaloo kaetus: ${healthReport.rotation.historyCoveragePct}%`}
                  </div>
                  {healthReport.rotation.alerts.length > 0 ? (
                    <ul
                      style={{
                        margin: '10px 0 0 16px',
                        padding: 0,
                        fontSize: '12px',
                        color: '#2A2E24',
                        lineHeight: 1.45
                      }}
                    >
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
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: '#4F6B45'
                    }}
                  >
                    {isEn ? '2. Companion Planting Balance' : '2. Seltsilistaimede tasakaal'}
                  </div>
                  <div
                    style={{
                      marginTop: '6px',
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#1C2419',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {healthReport.companions.beneficialPairsCount} {isEn ? 'beneficial' : 'toetavat'} ·{' '}
                    {healthReport.companions.conflictPairsCount} {isEn ? 'incompatible' : 'sobimatut'}
                  </div>
                  {healthReport.companions.conflicts.length > 0 ? (
                    <ul
                      style={{
                        margin: '10px 0 0 16px',
                        padding: 0,
                        fontSize: '12px',
                        color: '#2A2E24',
                        lineHeight: 1.45
                      }}
                    >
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
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: '#4F6B45'
                    }}
                  >
                    {isEn ? '3. Seed Vault & Readiness' : '3. Seemnevaru ja valmidus'}
                  </div>
                  <div
                    style={{
                      marginTop: '6px',
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#1C2419',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {healthReport.seeds.usablePackets} {isEn ? 'usable packets' : 'kasutuskõlblikku pakki'} ·{' '}
                    {healthReport.seeds.uncoveredCropsCount} {isEn ? 'to buy' : 'osta'}
                  </div>
                  <div
                    style={{ marginTop: '4px', fontSize: '12px', color: '#4E5648', fontVariantNumeric: 'tabular-nums' }}
                  >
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
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: '#4F6B45'
                    }}
                  >
                    {isEn ? '4. Water Balance & Harvest Totals' : '4. Veebilanss ja saagi kokkuvõte'}
                  </div>
                  <div
                    style={{
                      marginTop: '6px',
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#1C2419',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {healthReport.hydration.totalRain7Days.toFixed(1)} mm {isEn ? 'rain (7d)' : 'vihma (7p)'} · ~
                    {healthReport.hydration.totalLitersNeeded} L
                  </div>
                  <div
                    style={{ marginTop: '4px', fontSize: '12px', color: '#4E5648', fontVariantNumeric: 'tabular-nums' }}
                  >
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
          ) : printMode === 'labels' ? (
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
                    {safeBeds.length === 0
                      ? isEn
                        ? 'Add at least one garden bed first to generate cut-out bed labels.'
                        : 'Lisa esmalt vähemalt üks peenar, et koostada väljalõigatavad peenrasildid.'
                      : isEn
                        ? 'No beds match the selected filter.'
                        : 'Valitud filtriga ei sobi ükski peenar.'}
                  </div>
                  {safeBeds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setLabelFilter('all')}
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
                              {bed.width.toFixed(1)} × {bed.length.toFixed(1)} m · {(bed.width * bed.length).toFixed(1)}{' '}
                              m² · {getCoverLabel(bed.coverType, bed.type)}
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
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      fontWeight: 700,
                                      color: '#1C2419',
                                      minWidth: 0
                                    }}
                                  >
                                    <BotanicalPlantIcon
                                      plantId={pl.id}
                                      plantName={cropLabel}
                                      size={isCompact ? 14 : 16}
                                      ariaHidden
                                    />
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
                          <span>{isEn ? 'Sown:' : 'Külvatud:'} ________</span>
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
          ) : selectedBinderPageCount === 0 ? (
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
          ) : (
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
                      {plan.name || (isEn ? 'My Seasonal Garden Map & Binder' : 'Minu aia krundiplaan ja aiamapp')}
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
                      <div
                        style={{
                          fontSize: '14px',
                          fontWeight: 800,
                          color: '#2B3A26',
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {plan.cadastralCode || (isEn ? 'Not set' : 'Määramata')}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                        {isEn ? 'Official Area' : 'Ametlik pindala'}
                      </div>
                      <div
                        style={{
                          fontSize: '14px',
                          fontWeight: 800,
                          color: '#2B3A26',
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {plan.cadastralAreaM2
                          ? `${plan.cadastralAreaM2.toLocaleString(isEn ? 'en-US' : 'et-EE')} m²`
                          : `${plan.widthM * plan.lengthM} m²`}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                        {isEn ? 'Plot Dimensions' : 'Krundi mõõtmed'}
                      </div>
                      <div
                        style={{
                          fontSize: '14px',
                          fontWeight: 800,
                          color: '#2B3A26',
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {plan.widthM} m × {plan.lengthM} m
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, color: '#6A7264' }}>
                        {isEn ? 'Cultivated Area' : 'Haritav peenrapind'}
                      </div>
                      <div
                        style={{
                          fontSize: '14px',
                          fontWeight: 800,
                          color: '#2B3A26',
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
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
                    <div
                      style={{
                        width: '100%',
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: '8px',
                        gap: '8px'
                      }}
                    >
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

                    <div
                      style={{
                        marginTop: '8px',
                        fontSize: '11px',
                        color: '#6A7264',
                        fontVariantNumeric: 'tabular-nums'
                      }}
                    >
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
                          <span
                            style={{
                              fontSize: '12px',
                              fontWeight: 600,
                              color: '#4F6B45',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {isEn ? 'Area:' : 'Pindala:'} {(bed.width * bed.length).toFixed(1)} m²
                          </span>
                        </div>

                        {slots.length > 0 ? (
                          <div style={{ overflowX: 'auto' }}>
                            <table
                              style={{ width: '100%', fontSize: '12px', marginTop: '8px', borderCollapse: 'collapse' }}
                            >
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
                                    <td style={{ padding: '4px 6px', fontVariantNumeric: 'tabular-nums' }}>
                                      {s.sowDate}
                                    </td>
                                    <td style={{ padding: '4px 6px', fontVariantNumeric: 'tabular-nums' }}>
                                      {s.harvestDate}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div style={{ fontSize: '12px', color: '#555C4F', fontStyle: 'italic', marginTop: '6px' }}>
                            {isEn
                              ? 'No active succession phases scheduled for this bed yet.'
                              : 'Peenrale pole veel lisatud aktiivseid järjestikülvi faase.'}
                          </div>
                        )}

                        {/* Visual Bed Layout Strip with Soil Fill & Botanical Vector Stamps */}
                        {bed.plantings && bed.plantings.length > 0 && (
                          <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px dashed #E5DFD3' }}>
                            <div
                              style={{
                                fontSize: '11px',
                                fontWeight: 700,
                                color: '#4F6B45',
                                marginBottom: '6px',
                                fontVariantNumeric: 'tabular-nums'
                              }}
                            >
                              {isEn
                                ? `Planted bed map (${bed.plantings.length} placements):`
                                : `Külviasetus peenras (${bed.plantings.length} taime):`}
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
                                    <BotanicalPlantIcon
                                      plantId={p.plantId}
                                      plantName={cropLabel}
                                      size={16}
                                      ariaHidden
                                    />
                                    <span style={{ fontWeight: 600 }}>{cropLabel}</span>
                                    <span
                                      style={{ fontSize: '9px', color: '#D5C7B7', fontVariantNumeric: 'tabular-nums' }}
                                    >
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
                        2. Keep a minimum 4-year break for brassicas (cabbage, radish, rocket) to prevent clubroot.{' '}
                        <br />
                        3. Legumes (peas, bush beans) fix atmospheric nitrogen ahead of heavy-feeding crops.
                      </span>
                    ) : (
                      <span>
                        1. Ära istuta maavitsalisi (tomat, kartul, paprika) samale peenrale varem kui 3–4 aasta pärast.{' '}
                        <br />
                        2. Ristõieliste (kapsad, redis, rukola) vaheaeg peab nuutrite vältimiseks olema vähemalt 4
                        aastat. <br />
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
                          <th
                            style={{
                              padding: '8px 8px',
                              textAlign: 'left',
                              width: '18%',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {isEn ? `Year 1 (${activeYear})` : `Aasta 1 (${activeYear})`}
                          </th>
                          <th
                            style={{
                              padding: '8px 8px',
                              textAlign: 'left',
                              width: '18%',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {isEn ? `Year 2 (${activeYear + 1})` : `Aasta 2 (${activeYear + 1})`}
                          </th>
                          <th
                            style={{
                              padding: '8px 8px',
                              textAlign: 'left',
                              width: '18%',
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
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
                                <strong style={{ display: 'block', color: '#2B3A26', fontSize: '12px' }}>
                                  {b.name}
                                </strong>
                                <span
                                  style={{ fontSize: '10px', color: '#6A7264', fontVariantNumeric: 'tabular-nums' }}
                                >
                                  {b.width} m × {b.length} m ({getCoverLabel(b.coverType, b.type)})
                                </span>
                              </td>
                              <td
                                style={{ padding: '10px 8px', verticalAlign: 'top', color: '#2B3A26', fontWeight: 600 }}
                              >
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
                      {isEn ? 'SEASON SUMMARY & SOIL FEEDING LOG:' : 'HOOAJA KOKKUVÕTE JA VÄETAMISE PÄEVIK:'}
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
                        <div
                          key={label}
                          style={{ display: 'flex', alignItems: 'baseline', gap: '8px', fontSize: '11px' }}
                        >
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
          )}
        </div>
      </div>
    </div>
  );
};

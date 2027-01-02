import React, { Suspense, useState, useMemo, useEffect, useDeferredValue } from 'react';
import { useGarden } from '../context/GardenContext';
import { useTablistNavigation } from '../hooks/useTablistNavigation';
import { Plant } from '../types';
import { PlantCard } from '../components/PlantCard';
import { EmptyState } from '../components/common/EmptyState';
import { PlantsEmptyIllustration } from '../components/common/EmptyStateIllustrations';
import { BotanicalSprigAccent } from '../components/common/BotanicalOrnaments';
import {
  Search,
  Plus,
  X,
  SlidersHorizontal,
  Sun,
  Droplets,
  Sprout,
  Calendar,
  ArrowUpDown,
  RotateCcw,
  BookOpen,
  GitCompareArrows,
  Layers,
  MapPin,
  Sparkles,
  Check,
  Package,
  ChevronDown
} from 'lucide-react';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import { normalizeEstonianSearch } from '../logic/quickJumpEngine';
import { PlantingCalendar } from '../logic/plantingCalendar';
import { DEFAULT_GARDEN_TIMEZONE, getTodayPartsInTimeZone } from '../logic/dateTime';
import {
  formatShortPlantSowingWindow,
  getMonthLabel,
  getMonthlyPlantActivity,
  isEasyNordicCrop
} from '../logic/seasonalActivityEngine';
import { useComfortPreferences } from '../hooks/useComfortPreferences';
import { HerbariumPlateFrame } from '../components/common/HerbariumPlateFrame';
import { getEstonianVarietiesForPlant } from '../data/estonianVarieties';
import { useSeedInventoryStore } from '../stores/seedInventoryStore';
import { useCropRotationStore } from '../stores/cropRotationStore';
import {
  buildPlantCatalogStatus,
  buildQuickSeedPacketDraft,
  isPlantInShoppingList,
  summarizeSeedVaultForCatalog
} from '../logic/plantCatalogStatus';
import { evaluatePacketViability } from '../logic/seedInventoryEngine';
import { formatEtCount } from '../i18n/estonianGrammar';
import type { SeedPacket, SeedViabilityStatus } from '../types';
import {
  SeedVaultTabPanel,
  type EvaluatedVaultPacket,
  type VaultViabilityFilter
} from '../components/garden/bed-designer/SeedVaultTabPanel';
import { SeedPacketEditorSheet } from '../components/dialogs/SeedPacketEditorSheet';

const CompanionMatrixExplorer = lazyWithRetry(() =>
  import('../components/plants/CompanionMatrixExplorer').then((m) => ({ default: m.CompanionMatrixExplorer }))
);
const NordicGuildsExplorer = lazyWithRetry(() =>
  import('../components/plants/NordicGuildsExplorer').then((m) => ({ default: m.NordicGuildsExplorer }))
);

const PlantsPanelFallback: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-6 space-y-3 animate-pulse motion-reduce:animate-none"
  >
    <div className="h-5 w-48 rounded-lg bg-[var(--kulv-surface-muted,#EFE6D4)]" />
    <div className="h-28 w-full rounded-xl bg-[var(--kulv-surface-muted,#EFE6D4)]/70" />
  </div>
);

interface PlantsCatalogScreenProps {
  onSelectPlant: (plant: Plant) => void;
  onOpenAddCustomPlant: () => void;
  onPlantInBed?: (plant: Plant) => void;
  hidePrimaryAddButton?: boolean;
}

type PlantsScreenMode = 'catalog' | 'vault' | 'matrix' | 'guilds';
type IntentFilter = 'all' | 'sow_now' | 'in_vault' | 'in_garden' | 'easy';

type SunFilter = 'all' | 'full' | 'partial' | 'shade';
type WaterFilter = 'all' | 'low' | 'medium' | 'high';
type SowMethodFilter = 'all' | 'indoor' | 'direct';
type SowTimingFilter = 'all' | 'early-spring' | 'late-spring' | 'summer' | 'autumn';
type SortOption = 'name-asc' | 'name-desc' | 'days-asc' | 'days-desc' | 'sow-asc';

const vaultViabilityToneClass = (status: SeedViabilityStatus): string => {
  if (status === 'expired') return 'text-[var(--kulv-danger-text,#8C1D18)] font-bold';
  if (status === 'expiring_soon') return 'text-[var(--kulv-warning-text,#7A4B00)] font-bold';
  if (status === 'aging') return 'text-[var(--kulv-text,#2A2E24)] font-semibold';
  return 'text-[var(--kulv-primary-strong,#243D2B)] font-semibold';
};

export const PlantsCatalogScreen: React.FC<PlantsCatalogScreenProps> = ({
  onSelectPlant,
  onOpenAddCustomPlant,
  onPlantInBed,
  hidePrimaryAddButton = false
}) => {
  const { plants, beds, settings, language } = useGarden();
  const seedPackets = useSeedInventoryStore((s) => s.packets);
  const customShoppingItems = useSeedInventoryStore((s) => s.customItems);
  const addSeedPacket = useSeedInventoryStore((s) => s.addPacket);
  const updateSeedPacket = useSeedInventoryStore((s) => s.updatePacket);
  const adjustSeedPacketCount = useSeedInventoryStore((s) => s.adjustPacketCount);
  const deleteSeedPacket = useSeedInventoryStore((s) => s.deletePacket);
  const addCustomShoppingItem = useSeedInventoryStore((s) => s.addCustomItem);
  const selectedYear = useCropRotationStore((s) => s.selectedYear);
  const comfortPrefs = useComfortPreferences();
  const [recentVaultIds, setRecentVaultIds] = useState<string[]>([]);
  const recentVaultIdSet = useMemo(() => new Set(recentVaultIds), [recentVaultIds]);
  const [quickToast, setQuickToast] = useState<string | null>(null);

  const [screenMode, setScreenMode] = useState<PlantsScreenMode>('catalog');
  const [showSecondaryViews, setShowSecondaryViews] = useState(false);
  const [vaultViabilityFilter, setVaultViabilityFilter] = useState<VaultViabilityFilter>('all');
  const [vaultQuery, setVaultQuery] = useState('');
  const [isPacketSheetOpen, setIsPacketSheetOpen] = useState(false);
  const [editingPacket, setEditingPacket] = useState<SeedPacket | null>(null);

  const handleScreenModeTabKeyDown = useTablistNavigation(
    ['catalog', 'vault'] as const,
    screenMode === 'vault' ? 'vault' : 'catalog',
    (mode) => {
      setScreenMode(mode);
      setShowSecondaryViews(false);
    }
  );
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [intentFilter, setIntentFilter] = useState<IntentFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Faceted filters
  const [sunFilter, setSunFilter] = useState<SunFilter>('all');
  const [waterFilter, setWaterFilter] = useState<WaterFilter>('all');
  const [sowMethodFilter, setSowMethodFilter] = useState<SowMethodFilter>('all');
  const [sowTimingFilter, setSowTimingFilter] = useState<SowTimingFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('name-asc');

  useEffect(() => {
    if (comfortPrefs.calmFocusMode) {
      setShowAdvancedFilters(false);
    }
  }, [comfortPrefs.calmFocusMode]);

  const todayParts = useMemo(
    () => getTodayPartsInTimeZone(DEFAULT_GARDEN_TIMEZONE),
    []
  );
  const currentMonthShort = useMemo(
    () => getMonthLabel(todayParts.month, language, 'short'),
    [todayParts.month, language]
  );

  const plantedPlantIds = useMemo(() => {
    const ids = new Set<string>();
    for (const bed of beds || []) {
      for (const planting of bed.plantings || []) {
        if (planting.plantId) ids.add(planting.plantId);
      }
    }
    return ids;
  }, [beds]);

  const plantMetaById = useMemo(() => {
    const springFrostDate = settings?.springFrostDate || '05-20';
    const map = new Map<
      string,
      {
        sowingWindowLabel: string;
        isSowOrPlantNow: boolean;
        isInGarden: boolean;
        isEasy: boolean;
        usablePackets: number;
        expiringSoonPackets: number;
        expiredPackets: number;
        inShoppingList: boolean;
      }
    >();

    for (const plant of plants) {
      const timeline = PlantingCalendar.calculateTimeline(plant, springFrostDate, todayParts.year, 'none');
      const activity = getMonthlyPlantActivity(timeline, todayParts.month);
      const quickStatus = buildPlantCatalogStatus({
        plant,
        beds: beds || [],
        seedPackets,
        customShoppingItems,
        referenceYear: selectedYear,
        isSowOrPlantNow: activity.isSowOrPlantNow
      });
      map.set(plant.id, {
        sowingWindowLabel: formatShortPlantSowingWindow(timeline, language),
        isSowOrPlantNow: activity.isSowOrPlantNow,
        isInGarden: plantedPlantIds.has(plant.id),
        isEasy: isEasyNordicCrop(plant),
        usablePackets: quickStatus.usablePackets,
        expiringSoonPackets: quickStatus.expiringSoonPackets,
        expiredPackets: quickStatus.expiredPackets,
        inShoppingList: quickStatus.inShoppingList
      });
    }
    return map;
  }, [
    plants,
    beds,
    seedPackets,
    customShoppingItems,
    selectedYear,
    settings?.springFrostDate,
    todayParts.year,
    todayParts.month,
    language,
    plantedPlantIds
  ]);

  const vaultSummary = useMemo(
    () => summarizeSeedVaultForCatalog(seedPackets, selectedYear),
    [seedPackets, selectedYear]
  );

  const evaluatedVaultPackets = useMemo<EvaluatedVaultPacket[]>(
    () =>
      seedPackets.map((packet) => ({
        packet,
        viability: evaluatePacketViability(packet, selectedYear)
      })),
    [seedPackets, selectedYear]
  );

  const vaultStatusCounts = useMemo<Record<VaultViabilityFilter, number>>(() => {
    let fresh = 0;
    let low_stock = 0;
    let expiring_soon = 0;
    let expired = 0;
    for (const { packet, viability } of evaluatedVaultPackets) {
      if (viability.status === 'expired') {
        expired += 1;
      } else if (viability.status === 'expiring_soon') {
        expiring_soon += 1;
        if (packet.packetsRemaining <= 1) low_stock += 1;
      } else {
        fresh += 1;
        if (packet.packetsRemaining <= 1) low_stock += 1;
      }
    }
    return {
      all: evaluatedVaultPackets.length,
      fresh,
      low_stock,
      expiring_soon,
      expired
    };
  }, [evaluatedVaultPackets]);

  const filteredVaultPackets = useMemo(() => {
    const q = normalizeEstonianSearch(vaultQuery);
    return evaluatedVaultPackets.filter(({ packet, viability }) => {
      if (vaultViabilityFilter === 'fresh' && viability.status !== 'fresh' && viability.status !== 'aging') {
        return false;
      }
      if (
        vaultViabilityFilter === 'low_stock' &&
        (viability.status === 'expired' || packet.packetsRemaining > 1)
      ) {
        return false;
      }
      if (vaultViabilityFilter === 'expiring_soon' && viability.status !== 'expiring_soon') {
        return false;
      }
      if (vaultViabilityFilter === 'expired' && viability.status !== 'expired') {
        return false;
      }
      if (!q) return true;
      return (
        normalizeEstonianSearch(packet.cropName).includes(q) ||
        normalizeEstonianSearch(packet.cropNameEn || '').includes(q) ||
        normalizeEstonianSearch(packet.variety || '').includes(q) ||
        normalizeEstonianSearch(packet.brand || '').includes(q)
      );
    });
  }, [evaluatedVaultPackets, vaultViabilityFilter, vaultQuery]);

  const restockCandidatePackets = useMemo(
    () =>
      evaluatedVaultPackets.filter(
        ({ packet, viability }) =>
          viability.status === 'expired' ||
          viability.status === 'expiring_soon' ||
          packet.packetsRemaining <= 1
      ),
    [evaluatedVaultPackets]
  );

  const showCatalogNotice = (message: string) => {
    setQuickToast(message);
    window.setTimeout(() => {
      setQuickToast((current) => (current === message ? null : current));
    }, 3600);
  };

  const handleQuickAddToVault = (plant: Plant) => {
    const draft = buildQuickSeedPacketDraft(plant, todayParts.year);
    addSeedPacket(draft);
    const label = language === 'en' && plant.nameEn ? plant.nameEn : plant.name;
    setRecentVaultIds((prev) => (prev.includes(plant.id) ? prev : [...prev, plant.id]));
    showCatalogNotice(
      language === 'en'
        ? `Added ${label} to Seed Vault (1 packet).`
        : `Lisatud ${formatEtCount(1, 'pakk', 'pakki')} (${label}) seemnevarusse.`
    );
    window.setTimeout(() => {
      setRecentVaultIds((prev) => prev.filter((id) => id !== plant.id));
    }, 2400);
  };

  const handleQuickAddToShoppingList = (plant: Plant) => {
    const label = language === 'en' && plant.nameEn ? plant.nameEn : plant.name;
    if (isPlantInShoppingList(plant, customShoppingItems)) {
      showCatalogNotice(
        language === 'en'
          ? `${label} seeds are already on your shopping list.`
          : `${label} seemned on juba ostunimekirjas.`
      );
      return;
    }
    addCustomShoppingItem({
      name: label,
      category: 'seeds',
      quantity: 1,
      unit: language === 'en' ? 'pkt' : 'pakk'
    });
    showCatalogNotice(
      language === 'en'
        ? `Added ${label} seeds to your shopping list.`
        : `Lisatud ${label} seemned ostunimekirja.`
    );
  };

  const intentCounts = useMemo(() => {
    let sowNow = 0;
    let inVault = 0;
    let inGarden = 0;
    let easy = 0;
    for (const plant of plants) {
      const meta = plantMetaById.get(plant.id);
      if (meta?.isSowOrPlantNow) sowNow += 1;
      if ((meta?.usablePackets ?? 0) > 0) inVault += 1;
      if (meta?.isInGarden) inGarden += 1;
      if (meta?.isEasy) easy += 1;
    }
    return {
      all: plants.length,
      sow_now: sowNow,
      in_vault: inVault,
      in_garden: inGarden,
      easy
    };
  }, [plants, plantMetaById]);

  const categories = [
    { id: 'all', labelEt: 'Kõik', labelEn: 'All' },
    { id: 'greenhouse', labelEt: 'Kasvuhoone', labelEn: 'Greenhouse' },
    { id: 'medicinal', labelEt: 'Ravimtaimed', labelEn: 'Medicinal Herbs' },
    { id: 'veg', labelEt: 'Köögivili', labelEn: 'Vegetables' },
    { id: 'herb', labelEt: 'Ürdid', labelEn: 'Herbs' },
    { id: 'berry', labelEt: 'Marjad ja puuviljad', labelEn: 'Berries & Fruits' },
    { id: 'nordic', labelEt: 'Põhjamaised sordid', labelEn: 'Nordic Varieties' }
  ];

  const categoryCounts = useMemo(() => {
    return {
      all: plants.length,
      greenhouse: plants.filter((p) => Boolean(p.isGreenhouseCrop)).length,
      medicinal: plants.filter((p) => Boolean(p.isMedicinalHerb)).length,
      veg: plants.filter((p) => !p.family.includes('Lamiaceae') && !p.family.includes('Rosaceae')).length,
      herb: plants.filter(
        (p) =>
          p.family.includes('Lamiaceae') ||
          Boolean(p.isMedicinalHerb) ||
          ['till', 'basiilik', 'petersell', 'koriander'].includes(p.id)
      ).length,
      berry: plants.filter(
        (p) =>
          p.family.includes('Rosaceae') ||
          p.family.includes('Ericaceae') ||
          ['maasikas', 'mustikas', 'vaarikas', 'sõstar', 'pohl'].includes(p.id)
      ).length,
      nordic: plants.filter((p) => p.isNordicSuitable).length
    };
  }, [plants]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (intentFilter !== 'all') count++;
    if (selectedCategory !== 'all') count++;
    if (sunFilter !== 'all') count++;
    if (waterFilter !== 'all') count++;
    if (sowMethodFilter !== 'all') count++;
    if (sowTimingFilter !== 'all') count++;
    return count;
  }, [intentFilter, selectedCategory, sunFilter, waterFilter, sowMethodFilter, sowTimingFilter]);

  const handleResetFilters = () => {
    setIntentFilter('all');
    setSelectedCategory('all');
    setSunFilter('all');
    setWaterFilter('all');
    setSowMethodFilter('all');
    setSowTimingFilter('all');
    setSearchQuery('');
    setSortBy('name-asc');
  };

  const filteredPlants = useMemo(() => {
    const q = normalizeEstonianSearch(deferredSearchQuery);
    const list = plants.filter((plant) => {
      // 1. Diacritic-insensitive Text Search (including Estonian Variety Registry cultivars & traits)
      const registryVarieties = getEstonianVarietiesForPlant(plant.id);
      const matchesQuery =
        !q ||
        normalizeEstonianSearch(plant.name).includes(q) ||
        (plant.nameEn && normalizeEstonianSearch(plant.nameEn).includes(q)) ||
        normalizeEstonianSearch(plant.family).includes(q) ||
        normalizeEstonianSearch(plant.scientificName).includes(q) ||
        (plant.varieties && plant.varieties.some((v) => normalizeEstonianSearch(v).includes(q))) ||
        registryVarieties.some(
          (v) =>
            normalizeEstonianSearch(v.name).includes(q) ||
            normalizeEstonianSearch(v.breederEt).includes(q) ||
            normalizeEstonianSearch(v.traitsEt).includes(q)
        );

      if (!matchesQuery) return false;

      // 2. Quick Intent Filter
      const meta = plantMetaById.get(plant.id);
      if (intentFilter === 'sow_now' && !meta?.isSowOrPlantNow) return false;
      if (intentFilter === 'in_vault' && (meta?.usablePackets ?? 0) <= 0) return false;
      if (intentFilter === 'in_garden' && !meta?.isInGarden) return false;
      if (intentFilter === 'easy' && !meta?.isEasy) return false;

      // 3. Category Filter
      let matchesCategory = true;
      if (selectedCategory === 'greenhouse') {
        matchesCategory = Boolean(plant.isGreenhouseCrop);
      } else if (selectedCategory === 'medicinal') {
        matchesCategory = Boolean(plant.isMedicinalHerb);
      } else if (selectedCategory === 'veg') {
        matchesCategory = !plant.family.includes('Lamiaceae') && !plant.family.includes('Rosaceae');
      } else if (selectedCategory === 'herb') {
        matchesCategory =
          plant.family.includes('Lamiaceae') ||
          Boolean(plant.isMedicinalHerb) ||
          ['till', 'basiilik', 'petersell', 'koriander'].includes(plant.id);
      } else if (selectedCategory === 'berry') {
        matchesCategory =
          plant.family.includes('Rosaceae') ||
          plant.family.includes('Ericaceae') ||
          ['maasikas', 'mustikas', 'vaarikas', 'sõstar', 'pohl'].includes(plant.id);
      } else if (selectedCategory === 'nordic') {
        matchesCategory = plant.isNordicSuitable;
      }
      if (!matchesCategory) return false;

      // 4. Sun Exposure
      if (sunFilter !== 'all' && plant.sunNeed !== sunFilter) {
        return false;
      }

      // 5. Water Need
      if (waterFilter !== 'all' && plant.waterNeed !== waterFilter) {
        return false;
      }

      // 6. Sowing Method
      if (sowMethodFilter === 'indoor') {
        if (!plant.weeksBeforeFrostSowIndoors) return false;
      } else if (sowMethodFilter === 'direct') {
        if (plant.weeksBeforeFrostSowIndoors && plant.weeksBeforeFrostSowIndoors > 0) return false;
      }

      // 7. Sowing Timing (based on optimalSowDateStart MM-DD)
      if (sowTimingFilter !== 'all' && plant.optimalSowDateStart) {
        const month = parseInt(plant.optimalSowDateStart.slice(0, 2), 10);
        if (sowTimingFilter === 'early-spring' && !(month >= 2 && month <= 4)) return false;
        if (sowTimingFilter === 'late-spring' && month !== 5) return false;
        if (sowTimingFilter === 'summer' && !(month >= 6 && month <= 7)) return false;
        if (sowTimingFilter === 'autumn' && !(month >= 8 && month <= 10)) return false;
      }

      return true;
    });

    // Sort order
    return list.sort((a, b) => {
      const nameA = language === 'en' && a.nameEn ? a.nameEn : a.name;
      const nameB = language === 'en' && b.nameEn ? b.nameEn : b.name;

      switch (sortBy) {
        case 'name-asc':
          return nameA.localeCompare(nameB, 'et');
        case 'name-desc':
          return nameB.localeCompare(nameA, 'et');
        case 'days-asc':
          return (a.daysToMaturity || 999) - (b.daysToMaturity || 999);
        case 'days-desc':
          return (b.daysToMaturity || 0) - (a.daysToMaturity || 0);
        case 'sow-asc':
          return (a.optimalSowDateStart || '12-31').localeCompare(b.optimalSowDateStart || '12-31');
        default:
          return 0;
      }
    });
  }, [
    plants,
    deferredSearchQuery,
    intentFilter,
    plantMetaById,
    selectedCategory,
    sunFilter,
    waterFilter,
    sowMethodFilter,
    sowTimingFilter,
    sortBy,
    language
  ]);

  return (
    <div className="flex flex-col gap-3.5 sm:gap-5 p-3 sm:p-6 max-w-7xl mx-auto w-full">
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={quickToast ? undefined : 'sr-only'}
      >
        {quickToast && (
          <div
            data-testid="plants_catalog_feedback_toast"
            className="p-3 sm:px-4 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs sm:text-sm font-semibold flex items-center justify-between gap-2"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Check size={15} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{quickToast}</span>
            </span>
            <button
              type="button"
              onClick={() => setQuickToast(null)}
              className="min-h-[44px] px-2.5 rounded-lg border-0 bg-transparent text-xs font-semibold cursor-pointer text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]"
            >
              {language === 'en' ? 'Dismiss' : 'Sulge'}
            </button>
          </div>
        )}
      </div>

      {/* Modern Botanical Herbarium Encyclopedia Masthead */}
      <header className="relative overflow-hidden p-3.5 sm:p-5 rounded-2xl kulv-herbarium-surface border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3 sm:gap-4 kulv-organic-enter">
        <BotanicalSprigAccent variant="fern" position="top-right" />
        <div
          className={`relative z-10 grid grid-cols-1 gap-3.5 sm:gap-5 ${
            comfortPrefs.calmFocusMode ? '' : 'lg:grid-cols-12 lg:items-center'
          }`}
        >
          <div
            className={`min-w-0 flex flex-col gap-2.5 sm:gap-3.5 ${
              comfortPrefs.calmFocusMode ? 'w-full' : 'lg:col-span-8'
            }`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <h1
                  data-testid="plants_catalog_title"
                  className="font-serif-display text-balance m-0 text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--kulv-text,#2A2E24)]"
                >
                  {language === 'en' ? 'Plant Encyclopedia & Cultivars' : 'Taimed ja sordid'}
                </h1>
                <span className="font-mono text-xs font-medium tabular-nums text-[var(--kulv-text-muted,#5F675A)]">
                  · {plants.length} {language === 'en' ? 'species' : 'taime'}
                </span>
              </div>
              <p className="mt-1 mb-0 text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] max-w-2xl leading-relaxed">
                {language === 'en'
                  ? 'Nordic climate cultivars, Estonian heirloom varieties, frost requirements, and companion synergies.'
                  : 'Eesti ja Põhjamaade kliimasse sobivad sordid, külvi- ja saagiajad ning head naabrid.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {screenMode === 'vault' ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPacket(null);
                    setIsPacketSheetOpen(true);
                  }}
                  data-testid="catalog_vault_add_packet_btn"
                  className="kulv-spring-press min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)]"
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>{language === 'en' ? 'Add seed packet' : 'Lisa seemnepakk'}</span>
                </button>
              ) : !hidePrimaryAddButton ? (
                <button
                  type="button"
                  onClick={onOpenAddCustomPlant}
                  data-testid="fab_add_plant"
                  className="kulv-spring-press min-h-[44px] px-4 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs sm:text-[13px] font-semibold hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[var(--kulv-primary-hover,#3D5636)]"
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>{language === 'en' ? 'Add Plant' : 'Lisa taim'}</span>
                </button>
              ) : null}

              {/* Primary Mode Switcher: Catalog | Seed Vault + compact More switcher for Matrix & Guilds */}
              <div
                role="tablist"
                aria-label={language === 'en' ? 'Plant catalog views' : 'Taimede vaated'}
                onKeyDown={handleScreenModeTabKeyDown}
                className="kulv-segmented-control max-w-full"
              >
                <button
                  type="button"
                  role="tab"
                  tabIndex={screenMode === 'catalog' ? 0 : -1}
                  aria-selected={screenMode === 'catalog'}
                  data-testid="plants_tab_catalog"
                  onClick={() => {
                    setScreenMode('catalog');
                    setShowSecondaryViews(false);
                  }}
                  className={`kulv-segmented-control__item whitespace-nowrap ${
                    screenMode === 'catalog' ? 'kulv-segmented-control__item--active' : ''
                  }`}
                >
                  <BookOpen size={15} aria-hidden="true" />
                  <span>{language === 'en' ? 'Catalog' : 'Taimekogu'}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  tabIndex={screenMode === 'vault' ? 0 : -1}
                  aria-selected={screenMode === 'vault'}
                  data-testid="plants_tab_vault"
                  onClick={() => {
                    setScreenMode('vault');
                    setShowSecondaryViews(false);
                  }}
                  className={`kulv-segmented-control__item whitespace-nowrap ${
                    screenMode === 'vault' ? 'kulv-segmented-control__item--active' : ''
                  }`}
                >
                  <Package size={15} aria-hidden="true" />
                  <span>{language === 'en' ? 'Seed Vault' : 'Seemnevaru'}</span>
                  <span className="font-mono text-[11px] tabular-nums opacity-80">
                    {vaultSummary.totalPackets}
                  </span>
                </button>
              </div>

              <button
                type="button"
                data-testid="plants_secondary_views_toggle"
                aria-expanded={showSecondaryViews}
                onClick={() => setShowSecondaryViews((prev) => !prev)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  screenMode === 'matrix' || screenMode === 'guilds' || showSecondaryViews
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                <span>
                  {screenMode === 'matrix'
                    ? language === 'en'
                      ? 'Companions'
                      : 'Seltsilistaimed'
                    : screenMode === 'guilds'
                      ? language === 'en'
                        ? 'Guilds'
                        : 'Taimekooslused'
                      : language === 'en'
                        ? 'More views'
                        : 'Veel vaateid'}
                </span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={`transition-transform ${showSecondaryViews ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            {showSecondaryViews && (
              <div
                data-testid="plants_secondary_views_menu"
                className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--kulv-border,#C9BFA9)]/60"
              >
                <button
                  type="button"
                  data-testid="plants_tab_companion_matrix"
                  aria-pressed={screenMode === 'matrix'}
                  onClick={() => {
                    setScreenMode('matrix');
                    setShowSecondaryViews(false);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    screenMode === 'matrix'
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <GitCompareArrows size={14} aria-hidden="true" />
                  <span>{language === 'en' ? 'Companion Matrix' : 'Seltsilistaimed'}</span>
                </button>

                <button
                  type="button"
                  data-testid="plants_tab_nordic_guilds"
                  aria-pressed={screenMode === 'guilds'}
                  onClick={() => {
                    setScreenMode('guilds');
                    setShowSecondaryViews(false);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    screenMode === 'guilds'
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <Layers size={14} aria-hidden="true" />
                  <span>{language === 'en' ? 'Nordic Guilds' : 'Taimekooslused'}</span>
                </button>
              </div>
            )}
          </div>

          {!comfortPrefs.calmFocusMode && screenMode !== 'vault' && (
            <div className="hidden lg:block lg:col-span-4 w-full">
              <HerbariumPlateFrame
                plateId="plantLibrary"
                language={language}
                priority="high"
                testId="plants_herbarium_banner_plate"
                className="w-full"
              />
            </div>
          )}
        </div>
      </header>

      {screenMode === 'vault' ? (
        <section
          data-testid="plants_catalog_vault_panel"
          className="rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-[var(--kulv-border,#C9BFA9)]/70 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--kulv-text-muted,#5F675A)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35">
            <span className="font-semibold text-[var(--kulv-text,#2A2E24)] font-mono tabular-nums">
              {language === 'en'
                ? `${vaultSummary.totalPackets} ${vaultSummary.totalPackets === 1 ? 'packet' : 'packets'} owned`
                : `${formatEtCount(vaultSummary.totalPackets, 'pakk', 'pakki')} varus`}
            </span>
            {vaultSummary.expiringSoonCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[var(--kulv-warning-text,#7A4B00)] dark:text-amber-300 font-mono tabular-nums">
                  {language === 'en'
                    ? `${vaultSummary.expiringSoonCount} expiring soon`
                    : `${vaultSummary.expiringSoonCount} aegumas`}
                </span>
              </>
            )}
            {vaultSummary.expiredCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[var(--kulv-danger-text,#8C1D18)] dark:text-red-300 font-mono tabular-nums">
                  {language === 'en'
                    ? `${vaultSummary.expiredCount} expired`
                    : `${vaultSummary.expiredCount} aegunud`}
                </span>
              </>
            )}
          </div>

          <SeedVaultTabPanel
            isEn={language === 'en'}
            packets={seedPackets}
            filteredVaultPackets={filteredVaultPackets}
            restockCandidatePackets={restockCandidatePackets}
            vaultStatusCounts={vaultStatusCounts}
            vaultViabilityFilter={vaultViabilityFilter}
            onChangeViabilityFilter={setVaultViabilityFilter}
            vaultQuery={vaultQuery}
            onChangeVaultQuery={setVaultQuery}
            customItems={customShoppingItems}
            onAddCustomItem={addCustomShoppingItem}
            onAdjustPacketCount={adjustSeedPacketCount}
            onDeletePacket={deleteSeedPacket}
            onOpenAddPacket={() => {
              setEditingPacket(null);
              setIsPacketSheetOpen(true);
            }}
            onOpenEditPacket={(packet) => {
              setEditingPacket(packet);
              setIsPacketSheetOpen(true);
            }}
            viabilityToneClass={vaultViabilityToneClass}
            showNotice={showCatalogNotice}
            beds={beds || []}
            allPlants={plants}
            onPlantInBed={
              onPlantInBed
                ? (plant) => {
                    onPlantInBed(plant);
                  }
                : undefined
            }
          />
        </section>
      ) : screenMode === 'matrix' ? (
        <Suspense fallback={<PlantsPanelFallback />}>
          <CompanionMatrixExplorer plants={plants} language={language} onSelectPlant={onSelectPlant} />
        </Suspense>
      ) : screenMode === 'guilds' ? (
        <Suspense fallback={<PlantsPanelFallback />}>
          <NordicGuildsExplorer plants={plants} language={language} />
        </Suspense>
      ) : (
        <>
          {/* Unified Calm Search, Sort & Filter Drawer Toolbar */}
          <div className="flex flex-col gap-2.5 sm:gap-3 rounded-2xl bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border,#C9BFA9)] p-3 sm:p-3.5">
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
              {/* Search Field */}
              <div className="relative flex-1 min-w-0">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kulv-text-muted,#5F675A)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label={language === 'en' ? 'Search plants' : 'Otsi taimi'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    language === 'en'
                      ? 'Search plant, Estonian variety (e.g. Valve, Malle F1), or medicinal herb...'
                      : 'Otsi taime, Eesti sorti (nt Valve, Malle F1, Koit) või ravimtaime...'
                  }
                  data-testid="plant_search_field"
                  className="w-full min-h-[44px] pl-9 pr-11 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] text-xs sm:text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                />
                {searchQuery.length > 0 && (
                  <button
                    type="button"
                    data-testid="plant_search_clear_btn"
                    onClick={() => setSearchQuery('')}
                    aria-label={language === 'en' ? 'Clear search' : 'Tühjenda otsing'}
                    className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-transparent border-0 text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Sort Select + Filters Toggle */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 px-3 min-h-[44px] flex-1 sm:flex-initial focus-within:ring-2 focus-within:ring-[var(--kulv-focus,#4F6B45)]">
                  <ArrowUpDown
                    size={14}
                    className="text-[var(--kulv-text-muted,#5F675A)] shrink-0"
                    aria-hidden="true"
                  />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    aria-label={language === 'en' ? 'Sort plants' : 'Sorteeri taimi'}
                    className="bg-transparent border-0 outline-none text-xs font-semibold text-[var(--kulv-text,#2A2E24)] cursor-pointer min-h-[44px] py-2 w-full"
                  >
                    <option value="name-asc">{language === 'en' ? 'Name (A–Z)' : 'Nimi (A–Z)'}</option>
                    <option value="name-desc">{language === 'en' ? 'Name (Z–A)' : 'Nimi (Z–A)'}</option>
                    <option value="days-asc">
                      {language === 'en' ? 'Days to harvest (Shortest)' : 'Kasvupäevad (Kiireim saak)'}
                    </option>
                    <option value="days-desc">
                      {language === 'en' ? 'Days to harvest (Longest)' : 'Kasvupäevad (Pikim)'}
                    </option>
                    <option value="sow-asc">
                      {language === 'en' ? 'Sowing date (Earliest)' : 'Külviaeg (Varaseim)'}
                    </option>
                  </select>
                </div>

                <button
                  type="button"
                  aria-expanded={showAdvancedFilters}
                  onClick={() => setShowAdvancedFilters((prev) => !prev)}
                  data-testid="toggle_advanced_filters"
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    showAdvancedFilters || activeFilterCount > 0
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                  }`}
                >
                  <SlidersHorizontal size={15} aria-hidden="true" />
                  <span>{language === 'en' ? 'Filters' : 'Filtrid'}</span>
                  {activeFilterCount > 0 && (
                    <span className="font-mono tabular-nums font-bold">· {activeFilterCount}</span>
                  )}
                </button>
              </div>
            </div>

            {/* 1-Tap Quick Intent Filter Row (ADHD-friendly seasonal & personal shortcuts) */}
            <div
              role="group"
              aria-label={language === 'en' ? 'Quick plant intent filters' : 'Kiirfiltrid taimevalikuks'}
              className="flex items-center gap-1.5 overflow-x-auto snap-x snap-mandatory pb-0.5"
            >
              {[
                {
                  id: 'all' as const,
                  testId: 'plant_intent_all',
                  icon: null,
                  label: language === 'en' ? 'All crops' : 'Kõik taimed',
                  count: intentCounts.all
                },
                {
                  id: 'sow_now' as const,
                  testId: 'plant_intent_sow_now',
                  icon: <Sprout size={14} aria-hidden="true" />,
                  label:
                    language === 'en'
                      ? `Sow now (${currentMonthShort})`
                      : `Külva nüüd (${currentMonthShort})`,
                  count: intentCounts.sow_now
                },
                {
                  id: 'in_vault' as const,
                  testId: 'plant_intent_in_vault',
                  icon: <Package size={14} aria-hidden="true" />,
                  label: language === 'en' ? 'In vault' : 'Seemnevarus',
                  count: intentCounts.in_vault
                },
                {
                  id: 'in_garden' as const,
                  testId: 'plant_intent_in_garden',
                  icon: <MapPin size={14} aria-hidden="true" />,
                  label: language === 'en' ? 'In my garden' : 'Minu peenardes',
                  count: intentCounts.in_garden
                },
                {
                  id: 'easy' as const,
                  testId: 'plant_intent_easy',
                  icon: <Sparkles size={14} aria-hidden="true" />,
                  label: language === 'en' ? 'Easy to grow' : 'Lihtne kasvatada',
                  count: intentCounts.easy
                }
              ].map((intent) => {
                const isSelected = intentFilter === intent.id;
                return (
                  <button
                    key={intent.id}
                    type="button"
                    data-testid={intent.testId}
                    aria-pressed={isSelected}
                    onClick={() => setIntentFilter(intent.id)}
                    className={`snap-start min-h-[44px] px-3.5 rounded-xl text-xs whitespace-nowrap cursor-pointer border inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      isSelected
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)] font-semibold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-medium hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    {intent.icon}
                    <span>{intent.label}</span>
                    <span className="font-mono text-[11px] tabular-nums">{intent.count}</span>
                  </button>
                );
              })}
            </div>

            {/* Category Selector Row (collapsed behind Filters toggle by default for calmer scanning) */}
            {showAdvancedFilters && (
              <div
                className="flex items-center gap-1.5 overflow-x-auto snap-x snap-mandatory pb-0.5"
              >
              {categories.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                const count = categoryCounts[cat.id as keyof typeof categoryCounts] ?? 0;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-testid={`plant_category_${cat.id}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`snap-start min-h-[44px] px-3 rounded-xl text-xs whitespace-nowrap cursor-pointer border inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                      isSelected
                        ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-semibold'
                        : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-[var(--kulv-text,#2A2E24)] font-medium hover:border-[var(--kulv-primary,#4F6B45)]'
                    }`}
                  >
                    <span>{language === 'en' ? cat.labelEn : cat.labelEt}</span>
                    <span className="font-mono text-[11px] tabular-nums">{count}</span>
                  </button>
                );
              })}
              </div>
            )}

            {/* Advanced Faceted Filters Drawer */}
            {showAdvancedFilters && (
              <div className="pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/70 flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Sunlight Need */}
                  <div>
                    <label
                      htmlFor="plant-filter-sun"
                      className="flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] mb-1.5"
                    >
                      <Sun size={13} className="text-[var(--kulv-accent-strong,#8F3E14)]" aria-hidden="true" />
                      <span>{language === 'en' ? 'Sunlight' : 'Valgusvajadus'}</span>
                    </label>
                    <select
                      id="plant-filter-sun"
                      value={sunFilter}
                      onChange={(e) => setSunFilter(e.target.value as SunFilter)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs sm:text-[13px] text-[var(--kulv-text,#2A2E24)]"
                    >
                      <option value="all">{language === 'en' ? 'All sun conditions' : 'Kõik tingimused'}</option>
                      <option value="full">{language === 'en' ? 'Full Sun (6h+)' : 'Täispäike (6h+)'}</option>
                      <option value="partial">{language === 'en' ? 'Part Shade (3–6h)' : 'Poolvari (3–6h)'}</option>
                      <option value="shade">{language === 'en' ? 'Shade (<3h)' : 'Vari (<3h)'}</option>
                    </select>
                  </div>

                  {/* Water Need */}
                  <div>
                    <label
                      htmlFor="plant-filter-water"
                      className="flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] mb-1.5"
                    >
                      <Droplets size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                      <span>{language === 'en' ? 'Water Requirement' : 'Kastmisvajadus'}</span>
                    </label>
                    <select
                      id="plant-filter-water"
                      value={waterFilter}
                      onChange={(e) => setWaterFilter(e.target.value as WaterFilter)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs sm:text-[13px] text-[var(--kulv-text,#2A2E24)]"
                    >
                      <option value="all">{language === 'en' ? 'All water requirements' : 'Kõik kastmisvajadused'}</option>
                      <option value="low">{language === 'en' ? 'Low (drought-tolerant)' : 'Madal (põuakindel)'}</option>
                      <option value="medium">{language === 'en' ? 'Moderate' : 'Mõõdukas'}</option>
                      <option value="high">{language === 'en' ? 'High (moist soil)' : 'Kõrge (niiske muld)'}</option>
                    </select>
                  </div>

                  {/* Sowing Method */}
                  <div>
                    <label
                      htmlFor="plant-filter-sow-method"
                      className="flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] mb-1.5"
                    >
                      <Sprout size={13} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                      <span>{language === 'en' ? 'Sowing Method' : 'Külviviis'}</span>
                    </label>
                    <select
                      id="plant-filter-sow-method"
                      value={sowMethodFilter}
                      onChange={(e) => setSowMethodFilter(e.target.value as SowMethodFilter)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs sm:text-[13px] text-[var(--kulv-text,#2A2E24)]"
                    >
                      <option value="all">{language === 'en' ? 'All sowing methods' : 'Kõik külviviisid'}</option>
                      <option value="indoor">
                        {language === 'en' ? 'Indoor pre-grow' : 'Ettekasvatus toas/kasvuhoones'}
                      </option>
                      <option value="direct">
                        {language === 'en' ? 'Direct sow outdoors' : 'Otsekülv avamaale'}
                      </option>
                    </select>
                  </div>

                  {/* Sowing Timing Window */}
                  <div>
                    <label
                      htmlFor="plant-filter-sow-timing"
                      className="flex items-center gap-1.5 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] mb-1.5"
                    >
                      <Calendar size={13} className="text-[var(--kulv-text-muted,#5F675A)]" aria-hidden="true" />
                      <span>{language === 'en' ? 'Sowing Window' : 'Külviperiood'}</span>
                    </label>
                    <select
                      id="plant-filter-sow-timing"
                      value={sowTimingFilter}
                      onChange={(e) => setSowTimingFilter(e.target.value as SowTimingFilter)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-bg,#FAF6ED)] text-xs sm:text-[13px] text-[var(--kulv-text,#2A2E24)]"
                    >
                      <option value="all">{language === 'en' ? 'All seasons' : 'Kõik perioodid'}</option>
                      <option value="early-spring">
                        {language === 'en' ? 'Early Spring (Mar–Apr)' : 'Varakevad (Märts–Aprill)'}
                      </option>
                      <option value="late-spring">
                        {language === 'en' ? 'Late Spring (May)' : 'Hiliskevad (Mai)'}
                      </option>
                      <option value="summer">
                        {language === 'en' ? 'Summer (Jun–Jul)' : 'Suvi (Juuni–Juuli)'}
                      </option>
                      <option value="autumn">
                        {language === 'en' ? 'Autumn Sow (Aug–Oct)' : 'Sügiskülv (August–Oktoober)'}
                      </option>
                    </select>
                  </div>
                </div>

                {activeFilterCount > 0 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="min-h-[44px] px-3 rounded-lg bg-transparent border-0 text-xs font-semibold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      <span>{language === 'en' ? 'Reset all filters' : 'Lähtesta filtrid'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quiet Unboxed Result Count & Active Filters Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--kulv-text-muted,#5F675A)]">
            <span
              data-testid="plants_catalog_result_count"
              aria-live="polite"
              className="font-mono tabular-nums font-medium"
            >
              {language === 'en'
                ? `Showing ${filteredPlants.length} of ${plants.length} species`
                : `Kuvatakse ${filteredPlants.length} / ${plants.length} taime`}
            </span>

            {(activeFilterCount > 0 || searchQuery.trim().length > 0) && (
              <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
                {intentFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setIntentFilter('all')}
                    className="min-h-[44px] px-2 rounded-lg inline-flex items-center gap-1 bg-transparent border-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-accent-strong,#8F3E14)] cursor-pointer"
                    aria-label={language === 'en' ? 'Remove quick filter' : 'Eemalda kiirfilter'}
                  >
                    <span>
                      {intentFilter === 'sow_now'
                        ? language === 'en'
                          ? `Sow now (${currentMonthShort})`
                          : `Külva nüüd (${currentMonthShort})`
                        : intentFilter === 'in_vault'
                          ? language === 'en'
                            ? 'In vault'
                            : 'Seemnevarus'
                          : intentFilter === 'in_garden'
                            ? language === 'en'
                              ? 'In my garden'
                              : 'Minu peenardes'
                            : language === 'en'
                              ? 'Easy to grow'
                              : 'Lihtne kasvatada'}
                    </span>
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="min-h-[44px] px-2 rounded-lg inline-flex items-center gap-1 bg-transparent border-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-accent-strong,#8F3E14)] cursor-pointer"
                    aria-label={language === 'en' ? 'Remove category filter' : 'Eemalda kategooria filter'}
                  >
                    <span>
                      {categories.find((c) => c.id === selectedCategory)?.[language === 'en' ? 'labelEn' : 'labelEt']}
                    </span>
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
                {sunFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSunFilter('all')}
                    className="min-h-[44px] px-2 rounded-lg inline-flex items-center gap-1 bg-transparent border-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-accent-strong,#8F3E14)] cursor-pointer"
                    aria-label={language === 'en' ? 'Remove sunlight filter' : 'Eemalda valguse filter'}
                  >
                    <span>
                      {sunFilter === 'full'
                        ? language === 'en'
                          ? 'Full Sun'
                          : 'Täispäike'
                        : sunFilter === 'partial'
                          ? language === 'en'
                            ? 'Part Shade'
                            : 'Poolvari'
                          : language === 'en'
                            ? 'Shade'
                            : 'Vari'}
                    </span>
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
                {waterFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setWaterFilter('all')}
                    className="min-h-[44px] px-2 rounded-lg inline-flex items-center gap-1 bg-transparent border-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-accent-strong,#8F3E14)] cursor-pointer"
                    aria-label={language === 'en' ? 'Remove water filter' : 'Eemalda kastmise filter'}
                  >
                    <span>
                      {waterFilter === 'low'
                        ? language === 'en'
                          ? 'Low water'
                          : 'Madal vesi'
                        : waterFilter === 'medium'
                          ? language === 'en'
                            ? 'Moderate water'
                            : 'Mõõdukas vesi'
                          : language === 'en'
                            ? 'High water'
                            : 'Kõrge vesi'}
                    </span>
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
                {sowMethodFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSowMethodFilter('all')}
                    className="min-h-[44px] px-2 rounded-lg inline-flex items-center gap-1 bg-transparent border-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-accent-strong,#8F3E14)] cursor-pointer"
                    aria-label={language === 'en' ? 'Remove sowing method filter' : 'Eemalda külviviisi filter'}
                  >
                    <span>
                      {sowMethodFilter === 'indoor'
                        ? language === 'en'
                          ? 'Indoor pre-grow'
                          : 'Ettekasvatus'
                        : language === 'en'
                          ? 'Direct sow'
                          : 'Otsekülv'}
                    </span>
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
                {sowTimingFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSowTimingFilter('all')}
                    className="min-h-[44px] px-2 rounded-lg inline-flex items-center gap-1 bg-transparent border-0 text-xs font-semibold text-[var(--kulv-text,#2A2E24)] hover:text-[var(--kulv-accent-strong,#8F3E14)] cursor-pointer"
                    aria-label={language === 'en' ? 'Remove sowing window filter' : 'Eemalda külviperioodi filter'}
                  >
                    <span>
                      {sowTimingFilter === 'early-spring'
                        ? language === 'en'
                          ? 'Early Spring'
                          : 'Varakevad'
                        : sowTimingFilter === 'late-spring'
                          ? language === 'en'
                            ? 'Late Spring'
                            : 'Hiliskevad'
                          : sowTimingFilter === 'summer'
                            ? language === 'en'
                              ? 'Summer'
                              : 'Suvi'
                            : language === 'en'
                              ? 'Autumn Sow'
                              : 'Sügiskülv'}
                    </span>
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  data-testid="plants_catalog_clear_all_btn"
                  onClick={handleResetFilters}
                  className="min-h-[44px] px-2.5 rounded-lg bg-transparent border-0 text-xs font-semibold text-[var(--kulv-accent-strong,#8F3E14)] dark:text-[var(--kulv-accent,#E59B6E)] hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {language === 'en' ? 'Clear all' : 'Puhasta kõik'}
                </button>
              </div>
            )}
          </div>

          {/* Responsive Herbarium Grid */}
          {filteredPlants.length === 0 ? (
            <EmptyState
              illustration={<PlantsEmptyIllustration />}
              title={language === 'en' ? 'No matching plants found' : 'Ühtegi taime ei leitud'}
              description={
                language === 'en'
                  ? 'No plant species matched your search criteria or active filters.'
                  : 'Valitud filtrite või otsingusõnaga ei leitud ühtegi taime.'
              }
              actionLabel={language === 'en' ? 'Reset filters' : 'Tühjenda filtrid'}
              onAction={handleResetFilters}
              secondaryActionLabel={language === 'en' ? 'Add custom plant' : 'Lisa oma taim'}
              onSecondaryAction={onOpenAddCustomPlant}
              hint={
                language === 'en'
                  ? 'Tip: Search by Estonian, English, or Latin name, or add your own heirloom variety.'
                  : 'Vihje: Otsi eesti-, inglis- või ladinakeelse nime järgi või lisa oma pärandsort.'
              }
              testId="plants-catalog-empty"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
              {filteredPlants.map((plant) => {
                const meta = plantMetaById.get(plant.id);
                return (
                  <PlantCard
                    key={plant.id}
                    plant={plant}
                    sowingWindowLabel={meta?.sowingWindowLabel}
                    isSowOrPlantNow={meta?.isSowOrPlantNow}
                    usablePackets={meta?.usablePackets ?? 0}
                    expiringSoonPackets={meta?.expiringSoonPackets ?? 0}
                    expiredPackets={meta?.expiredPackets ?? 0}
                    inShoppingList={meta?.inShoppingList ?? false}
                    justAddedToVault={recentVaultIdSet.has(plant.id)}
                    onQuickAddToBed={onPlantInBed}
                    onQuickAddToVault={handleQuickAddToVault}
                    onQuickAddToShoppingList={handleQuickAddToShoppingList}
                    onClick={() => onSelectPlant(plant)}
                  />
                );
              })}
            </div>
          )}
        </>
      )}

      {isPacketSheetOpen && (
        <SeedPacketEditorSheet
          isOpen={isPacketSheetOpen}
          language={language}
          referenceYear={selectedYear}
          allPlants={plants}
          editingPacket={editingPacket}
          onClose={() => {
            setIsPacketSheetOpen(false);
            setEditingPacket(null);
          }}
          onSave={(draft, existingId) => {
            if (existingId) {
              updateSeedPacket(existingId, draft);
              showCatalogNotice(
                language === 'en' ? 'Seed packet updated.' : 'Seemnepakk uuendatud.'
              );
            } else {
              addSeedPacket(draft);
              showCatalogNotice(
                language === 'en' ? 'Added seed packet to vault.' : 'Seemnepakk lisatud varusse.'
              );
            }
            setIsPacketSheetOpen(false);
            setEditingPacket(null);
          }}
        />
      )}
    </div>
  );
};

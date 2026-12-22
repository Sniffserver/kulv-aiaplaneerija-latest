import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Cloud,
  Compass,
  Eye,
  FlaskConical,
  Focus,
  Grid,
  Home,
  Moon,
  Newspaper,
  Package,
  Plus,
  Printer,
  Search,
  Settings,
  Share2,
  ShoppingCart,
  Sparkles,
  Sprout,
  Stethoscope,
  Sun,
  X
} from 'lucide-react';
import type { GardenBed, Plant } from '../../types';
import type { ComfortPreferences } from '../../logic/comfortPreferences';
import {
  filterAndRankQuickJumpItems,
  type QuickJumpGroup,
  type QuickJumpItem
} from '../../logic/quickJumpEngine';
import type { NavigationScreen } from './AppShell';

export interface QuickJumpPaletteProps {
  isOpen: boolean;
  language: 'et' | 'en';
  isDarkMode: boolean;
  comfortPrefs: ComfortPreferences;
  beds: GardenBed[];
  plants: Plant[];
  isCloudAvailable: boolean;
  onClose: () => void;
  onNavigate: (screen: NavigationScreen) => void;
  onSelectBed?: (bedId: string) => void;
  onSelectPlant: (plant: Plant) => void;
  onOpenAddTask: () => void;
  onOpenAddBed: () => void;
  onOpenSeedPlanner: (tab: 'ledger' | 'vault') => void;
  onOpenPlantClinic: () => void;
  onOpenGardenAdvisor?: () => void;
  onOpenCareWorkspace?: (subTab: 'watering' | 'orchard' | 'soil') => void;
  onOpenSoilRecipes: () => void;
  onOpenBinder: () => void;
  onOpenShareGarden: () => void;
  onOpenSettings: () => void;
  onOpenDataSync?: () => void;
  onToggleDarkMode: () => void;
  onToggleCalmFocus: () => void;
  onToggleEasyRead: () => void;
  onToggleReducedMotion: () => void;
}

const GROUP_LABELS: Record<QuickJumpGroup, { et: string; en: string }> = {
  screens: { et: 'Vaated', en: 'Views' },
  tools: { et: 'Aiatööriistad ja kiirtoimingud', en: 'Garden Tools & Quick Actions' },
  comfort: { et: 'Fookus ja lugemismugavus', en: 'Focus & Sensory Comfort' },
  beds: { et: 'Sinu peenrad', en: 'Your Beds' },
  plants: { et: 'Taimekataloog', en: 'Plant Catalog' }
};

export const QuickJumpPalette: React.FC<QuickJumpPaletteProps> = ({
  isOpen,
  language,
  isDarkMode,
  comfortPrefs,
  beds,
  plants,
  isCloudAvailable,
  onClose,
  onNavigate,
  onSelectBed,
  onSelectPlant,
  onOpenAddTask,
  onOpenAddBed,
  onOpenSeedPlanner,
  onOpenPlantClinic,
  onOpenGardenAdvisor,
  onOpenCareWorkspace,
  onOpenSoilRecipes,
  onOpenBinder,
  onOpenShareGarden,
  onOpenSettings,
  onOpenDataSync,
  onToggleDarkMode,
  onToggleCalmFocus,
  onToggleEasyRead,
  onToggleReducedMotion
}) => {
  const isEn = language === 'en';
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const actionMap = useMemo(() => {
    const map = new Map<string, () => void>();
    map.set('screen:home', () => onNavigate('home'));
    map.set('screen:garden', () => onNavigate('garden'));
    map.set('screen:plants', () => onNavigate('plants'));
    map.set('screen:calendar', () => onNavigate('calendar'));
    map.set('screen:journal', () => onNavigate('journal'));
    map.set('screen:blog', () => onNavigate('blog'));

    map.set('tool:add_task', onOpenAddTask);
    map.set('tool:add_bed', onOpenAddBed);
    map.set('tool:shopping', () => onOpenSeedPlanner('ledger'));
    map.set('tool:vault', () => onOpenSeedPlanner('vault'));
    map.set('tool:clinic', onOpenPlantClinic);
    if (onOpenGardenAdvisor) {
      map.set('tool:advisor', onOpenGardenAdvisor);
    }
    if (onOpenCareWorkspace) {
      map.set('tool:soil_compost', () => onOpenCareWorkspace('soil'));
      map.set('tool:orchard_care', () => onOpenCareWorkspace('orchard'));
    }
    map.set('tool:soil', onOpenSoilRecipes);
    map.set('tool:binder', onOpenBinder);
    map.set('tool:share', onOpenShareGarden);
    map.set('tool:settings', onOpenSettings);
    if (onOpenDataSync) {
      map.set('tool:data_sync', onOpenDataSync);
    }

    map.set('comfort:calm_focus', onToggleCalmFocus);
    map.set('comfort:easy_read', onToggleEasyRead);
    map.set('comfort:reduced_motion', onToggleReducedMotion);
    map.set('comfort:theme', onToggleDarkMode);

    for (const bed of beds) {
      map.set(`bed:${bed.id}`, () => {
        if (onSelectBed) {
          onSelectBed(bed.id);
        } else {
          onNavigate('garden');
        }
      });
    }
    for (const plant of plants) {
      map.set(`plant:${plant.id}`, () => onSelectPlant(plant));
    }
    return map;
  }, [
    beds,
    plants,
    onNavigate,
    onSelectBed,
    onSelectPlant,
    onOpenAddTask,
    onOpenAddBed,
    onOpenSeedPlanner,
    onOpenPlantClinic,
    onOpenGardenAdvisor,
    onOpenCareWorkspace,
    onOpenSoilRecipes,
    onOpenBinder,
    onOpenShareGarden,
    onOpenSettings,
    onOpenDataSync,
    onToggleCalmFocus,
    onToggleEasyRead,
    onToggleReducedMotion,
    onToggleDarkMode
  ]);

  const allItems = useMemo<QuickJumpItem[]>(() => {
    const baseItems: QuickJumpItem[] = [
      {
        id: 'screen:home',
        group: 'screens',
        title: isEn ? 'Today (Home)' : 'Täna (Avaleht)',
        subtitle: isEn ? 'Daily focus, frost alerts & sowing digest' : 'Päeva fookus, öökülmahoiatused ja külvikokkuvõte',
        keywords: ['home', 'today', 'tana', 'avaleht', 'fookus', 'ookulm'],
        shortcut: 'Alt+1'
      },
      {
        id: 'screen:garden',
        group: 'screens',
        title: isEn ? 'Garden Map & Beds' : 'Aiaplaan ja peenrad',
        subtitle: isEn ? 'Bed layout, sun map & crop rotation' : 'Peenarde paigutus, päikesekaart ja külvikord',
        keywords: ['garden', 'beds', 'map', 'aed', 'peenrad', 'aiaplaan', 'kulvikord', 'viljavaheldus', 'polugoon'],
        shortcut: 'Alt+2'
      },
      {
        id: 'screen:plants',
        group: 'screens',
        title: isEn ? 'Plant Catalog' : 'Taimekataloog',
        subtitle: isEn ? 'Nordic crops, companions & spacing' : 'Põhjamaised taimed, seltsilistaimed ja vahekaugused',
        keywords: ['plants', 'catalog', 'taimed', 'kataloog', 'naabertaimed', 'seltsilistaimed'],
        shortcut: 'Alt+3'
      },
      {
        id: 'screen:calendar',
        group: 'screens',
        title: isEn ? 'Sowing Calendar & Seeds' : 'Külvikalender ja seemned',
        subtitle: isEn ? 'Weekly schedule, shopping list & watering' : 'Külviajad, ostunimekiri ja kastmisplaan',
        keywords: ['calendar', 'sowing', 'kalender', 'kulvikalender', 'kulv'],
        shortcut: 'Alt+4'
      },
      {
        id: 'screen:journal',
        group: 'screens',
        title: isEn ? 'Garden Journal & Plant Clinic' : 'Aiapäevik ja Taimekliinik',
        subtitle: isEn ? 'Field notes, harvest log & AI leaf diagnosis' : 'Vaatlused, saagipäevik ja AI lehediagnostika',
        keywords: ['journal', 'notes', 'paevik', 'vaatlused', 'saak'],
        shortcut: 'Alt+5'
      },
      {
        id: 'screen:blog',
        group: 'screens',
        title: isEn ? 'Guides & Articles' : 'Juhendid ja lood',
        subtitle: isEn ? 'Estonian growing tips & seasonal handbooks' : 'Eesti kasvatusnipid ja hooajajuhendid',
        keywords: ['guides', 'blog', 'juhendid', 'artiklid'],
        shortcut: 'Alt+6'
      },
      {
        id: 'tool:add_task',
        group: 'tools',
        title: isEn ? 'Add New Garden Task' : 'Lisa uus aiatöö',
        subtitle: isEn ? 'Schedule with custom date, category & bed' : 'Määra kuupäev, kategooria ja peenar',
        keywords: ['add', 'task', 'new', 'lisa', 'ulesanne', 'aiatoo']
      },
      {
        id: 'tool:shopping',
        group: 'tools',
        title: isEn ? 'Estonian Seed Shopping List' : 'Seemnete ostunimekiri',
        subtitle: isEn ? 'Grouped by Estonian garden stores' : 'Grupeeritud Eesti aiapoodide järgi',
        keywords: ['seeds', 'shop', 'basket', 'seemned', 'ostunimekiri', 'bauhof', 'hansaplant', 'hortes', 'seemnemaailm']
      },
      {
        id: 'tool:vault',
        group: 'tools',
        title: isEn ? 'Seed Vault Inventory' : 'Seemnevaru',
        subtitle: isEn ? 'Track owned packets & germination dates' : 'Olemasolevad seemnepakid ja aegumine',
        keywords: ['vault', 'packets', 'inventory', 'seemnevaru', 'pakid']
      },
      {
        id: 'tool:clinic',
        group: 'tools',
        title: isEn ? 'AI Plant Clinic' : 'AI Taimekliinik',
        subtitle: isEn ? 'Upload a leaf or pest photo for organic care' : 'Tuvasta taimehaigus või kahjur fotolt',
        keywords: ['clinic', 'ai', 'disease', 'pest', 'taimekliinik', 'haigus', 'kahjur']
      },
      ...(onOpenGardenAdvisor
        ? [
            {
              id: 'tool:advisor',
              group: 'tools' as const,
              title: isEn ? 'Nordic Garden Advisor (AI)' : 'Põhjamaine aianõustaja (AI)',
              subtitle: isEn
                ? 'Seasonal care, frost & companion guidance for your beds'
                : 'Hooaja hooldus, öökülmanõu ja seltsilistaimed sinu peenardele',
              keywords: ['advisor', 'ai', 'help', 'frost', 'companion', 'noustaja', 'abi', 'ookulm']
            }
          ]
        : []),
      ...(onOpenCareWorkspace
        ? [
            {
              id: 'tool:soil_compost',
              group: 'tools' as const,
              title: isEn ? 'Soil pH, Compost & Organic Fertilizers' : 'Muld, kompost ja maheväetised',
              subtitle: isEn
                ? 'Estonian pH diagnostics, C:N compost batches & organic recipes'
                : 'Eesti mulla pH, dolomiidijahu, komposti C:N ja maheväetised',
              keywords: [
                'soil',
                'ph',
                'compost',
                'lime',
                'dolomite',
                'fertilizer',
                'nettle',
                'ash',
                'muld',
                'kompost',
                'lubi',
                'dolomiit',
                'mahevaetis',
                'nogesevirts',
                'puutuhk'
              ]
            },
            {
              id: 'tool:orchard_care',
              group: 'tools' as const,
              title: isEn ? 'Orchard & Berry Bush Care' : 'Viljapuud ja marjapõõsad',
              subtitle: isEn
                ? 'Four-season Estonian pruning, whitewashing & harvest planner'
                : 'Eesti viljapuude lõikus, tüvede valgendamine ja püsikute hooldus',
              keywords: [
                'orchard',
                'fruit',
                'berry',
                'pruning',
                'apple',
                'viljapuud',
                'marjad',
                'marjapoosad',
                'ounapuu',
                'loikus',
                'pusikud'
              ]
            }
          ]
        : []),
      {
        id: 'tool:soil',
        group: 'tools',
        title: isEn ? 'Soil Recipes' : 'Mullaretseptid',
        subtitle: isEn ? 'Custom potting & raised bed soil mixes' : 'Istutus- ja kõrgpeenra mullasegud',
        keywords: ['soil', 'compost', 'muld', 'mullaretseptid', 'kompost']
      },
      {
        id: 'tool:binder',
        group: 'tools',
        title: isEn ? 'Print Garden Binder & Labels' : 'Prindi aiamapp ja sildid',
        subtitle: isEn ? 'A4 seasonal workbook & plant markers' : 'A4 töövihik ja peenrasildid',
        keywords: ['print', 'pdf', 'binder', 'prindi', 'aiamapp', 'kaust', 'aiavihik', 'sildid']
      },
      {
        id: 'tool:add_bed',
        group: 'tools',
        title: isEn ? 'Create New Garden Bed' : 'Lisa uus peenar',
        subtitle: isEn ? 'Add raised bed, greenhouse or container' : 'Kõrgpeenar, kasvuhoone või pott',
        keywords: ['bed', 'new', 'peenar', 'kasvuhoone']
      },
      ...(isCloudAvailable
        ? [
            {
              id: 'tool:share',
              group: 'tools' as const,
              title: isEn ? 'Share Read-Only Garden Plan' : 'Jaga aiaplaani lingiga',
              subtitle: isEn ? 'Create a snapshot link for family or neighbors' : 'Loo kirjutuskaitstud link perele või naabritele',
              keywords: ['share', 'link', 'jaga', 'link']
            }
          ]
        : []),
      ...(onOpenDataSync
        ? [
            {
              id: 'tool:data_sync',
              group: 'tools' as const,
              title: isEn ? 'Data, Cloud Sync & Backup' : 'Andmed, pilvesünkroonimine ja varukoopia',
              subtitle: isEn
                ? 'Sync coverage across devices, offline queue & JSON snapshots'
                : 'Seadmeteülene sünkroonimine, võrguta olek ja JSON-varukoopia',
              keywords: [
                'sync',
                'cloud',
                'backup',
                'json',
                'export',
                'restore',
                'offline',
                'data',
                'pilv',
                'sunkroon',
                'varukoopia',
                'andmed',
                'eksport',
                'taasta'
              ]
            }
          ]
        : []),
      {
        id: 'tool:settings',
        group: 'tools',
        title: isEn ? 'Settings, Frost Dates & Backup' : 'Seaded, öökülmad ja varukoopia',
        subtitle: isEn ? 'Location, palette, comfort modes & cloud sync' : 'Asukoht, palett, mugavusrežiimid ja pilvesünkroonimine',
        keywords: ['settings', 'backup', 'seaded', 'varukoopia', 'asukoht']
      },
      {
        id: 'comfort:calm_focus',
        group: 'comfort',
        title: isEn ? 'Toggle Calm Focus (One-Step Mode)' : 'Lülita rahulik fookus (üks samm korraga)',
        subtitle: isEn
          ? 'Hide extra dashboard panels & spotlight one task'
          : 'Peida lisapaneelid ja keskendu ühele aiatööle',
        keywords: ['adhd', 'calm', 'focus', 'rahulik', 'fookus', 'uks samm', 'timer'],
        activeLabel: comfortPrefs.calmFocusMode
          ? isEn
            ? 'On'
            : 'Sees'
          : isEn
            ? 'Off'
            : 'Väljas'
      },
      {
        id: 'comfort:easy_read',
        group: 'comfort',
        title: isEn ? 'Toggle Easy-Read Typography' : 'Lülita lihtne lugemisvaade (suurem kiri)',
        subtitle: isEn
          ? 'Larger comfortable text and airy line spacing'
          : 'Suurem kiri ja õhulisem reavahe kogu rakenduses',
        keywords: ['easy', 'read', 'font', 'size', 'adhd', 'dyslexia', 'mugav', 'lihtne', 'kiri', 'suurem', 'lugemisvaade'],
        activeLabel: comfortPrefs.easyReadMode
          ? isEn
            ? 'On'
            : 'Sees'
          : isEn
            ? 'Off'
            : 'Väljas'
      },
      {
        id: 'comfort:reduced_motion',
        group: 'comfort',
        title: isEn ? 'Toggle Still Mode (Reduced Motion)' : 'Lülita rahulik liikumine (vähem animatsioone)',
        subtitle: isEn
          ? 'Stop transitions and animations for sensory calm'
          : 'Peata animatsioonid rahulikuma ekraanipildi jaoks',
        keywords: ['still', 'motion', 'animation', 'adhd', 'sensory', 'rahulik', 'liikumine', 'animatsioon'],
        activeLabel: comfortPrefs.reducedMotion
          ? isEn
            ? 'On'
            : 'Sees'
          : isEn
            ? 'Off'
            : 'Väljas'
      },
      {
        id: 'comfort:theme',
        group: 'comfort',
        title: isDarkMode
          ? isEn
            ? 'Switch to Light Mode'
            : 'Lülitu heledasse režiimi'
          : isEn
            ? 'Switch to Dark Mode'
            : 'Lülitu tumedasse režiimi',
        subtitle: isEn ? 'Toggle Nordic daylight or pine night theme' : 'Vaheta päevase ja õhtuse režiimi vahel',
        keywords: ['dark', 'light', 'theme', 'tume', 'hele', 'teema']
      }
    ];

    const bedItems: QuickJumpItem[] = beds.map((bed) => ({
      id: `bed:${bed.id}`,
      group: 'beds',
      title: bed.name,
      subtitle: isEn
        ? `${bed.plantings.length} plantings · Open in Garden Map`
        : `${bed.plantings.length} istutust · Ava aiaplaanis`,
      keywords: ['bed', 'peenar', bed.name, bed.type || '']
    }));

    const plantItems: QuickJumpItem[] = plants.map((plant) => {
      const displayName = isEn && plant.nameEn ? plant.nameEn : plant.name;
      return {
        id: `plant:${plant.id}`,
        group: 'plants',
        title: displayName,
        subtitle: `${plant.family || ''}${plant.optimalSowDateStart ? ` · ${isEn ? 'Sow' : 'Külv'} ${plant.optimalSowDateStart}` : ''}`,
        keywords: [plant.name, plant.nameEn || '', plant.family || '']
      };
    });

    return [...baseItems, ...bedItems, ...plantItems];
  }, [isEn, isDarkMode, comfortPrefs, beds, plants, isCloudAvailable, onOpenGardenAdvisor, onOpenCareWorkspace, onOpenDataSync]);

  const filteredItems = useMemo(
    () => filterAndRankQuickJumpItems(allItems, query, 16),
    [allItems, query]
  );

  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const activeEl = optionRefs.current[activeIndex];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, isOpen, filteredItems.length]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    const previousFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }
    };
  }, [isOpen]);

  const executeItem = (item: QuickJumpItem) => {
    const fn = actionMap.get(item.id);
    onClose();
    if (fn) {
      fn();
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (filteredItems.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredItems.length);
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (filteredItems.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
      }
      return;
    }
    if (event.key === 'Home' && filteredItems.length > 0) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === 'End' && filteredItems.length > 0) {
      event.preventDefault();
      setActiveIndex(filteredItems.length - 1);
      return;
    }
    if (event.key === 'Enter' && filteredItems[activeIndex]) {
      event.preventDefault();
      executeItem(filteredItems[activeIndex]);
    }
  };

  if (!isOpen) return null;

  const renderIcon = (item: QuickJumpItem) => {
    if (item.id === 'screen:home') return <Home size={16} aria-hidden="true" />;
    if (item.id === 'screen:garden') return <Grid size={16} aria-hidden="true" />;
    if (item.id === 'screen:plants' || item.group === 'plants') return <Sprout size={16} aria-hidden="true" />;
    if (item.id === 'screen:calendar') return <Calendar size={16} aria-hidden="true" />;
    if (item.id === 'screen:journal') return <BookOpen size={16} aria-hidden="true" />;
    if (item.id === 'screen:blog') return <Newspaper size={16} aria-hidden="true" />;
    if (item.id === 'tool:add_task' || item.id === 'tool:add_bed') return <Plus size={16} aria-hidden="true" />;
    if (item.id === 'tool:shopping') return <ShoppingCart size={16} aria-hidden="true" />;
    if (item.id === 'tool:vault') return <Package size={16} aria-hidden="true" />;
    if (item.id === 'tool:clinic') return <Stethoscope size={16} aria-hidden="true" />;
    if (item.id === 'tool:advisor') return <Compass size={16} aria-hidden="true" />;
    if (item.id === 'tool:soil' || item.id === 'tool:soil_compost') return <FlaskConical size={16} aria-hidden="true" />;
    if (item.id === 'tool:orchard_care') return <Sprout size={16} aria-hidden="true" />;
    if (item.id === 'tool:binder') return <Printer size={16} aria-hidden="true" />;
    if (item.id === 'tool:share') return <Share2 size={16} aria-hidden="true" />;
    if (item.id === 'tool:data_sync') return <Cloud size={16} aria-hidden="true" />;
    if (item.id === 'tool:settings') return <Settings size={16} aria-hidden="true" />;
    if (item.id === 'comfort:calm_focus') return <Focus size={16} aria-hidden="true" />;
    if (item.id === 'comfort:easy_read') return <Eye size={16} aria-hidden="true" />;
    if (item.id === 'comfort:reduced_motion') return <Sparkles size={16} aria-hidden="true" />;
    if (item.id === 'comfort:theme') {
      return isDarkMode ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />;
    }
    return <ArrowRight size={16} aria-hidden="true" />;
  };

  // Group filtered items while preserving flat index for keyboard navigation
  let lastGroup: QuickJumpGroup | null = null;

  return (
    <div
      data-testid="quick_jump_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1200] bg-black/45 backdrop-blur-[2px] flex items-start justify-center p-4 sm:pt-[10vh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-jump-title"
        data-testid="quick_jump_palette"
        className="kulv-modal-enter w-full max-w-xl rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
      >
        <h2 id="quick-jump-title" className="sr-only">
          {isEn ? 'Quick Jump & Search' : 'Kiirhüpe ja otsing'}
        </h2>

        {/* Archival Vellum Search Input Header */}
        <div className="kulv-herbarium-surface px-4 py-3 border-b border-[var(--kulv-border,#C9BFA9)] flex items-center gap-2">
          <Search
            size={18}
            className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="quick-jump-listbox"
            aria-activedescendant={
              filteredItems[activeIndex]
                ? `quick-jump-option-${filteredItems[activeIndex].id.replace(/[:\s]/g, '_')}`
                : undefined
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="quick_jump_input"
            aria-label={
              isEn
                ? 'Search views, garden tools, plants, beds, or comfort modes'
                : 'Otsi vaateid, tööriistu, taimi, peenraid või mugavusrežiime'
            }
            placeholder={
              isEn
                ? 'Jump to any view, tool, plant, bed, or Calm Focus...'
                : 'Hüppa vaatesse, tööriista, taime, peenrasse või fookusrežiimi...'
            }
            className="flex-1 min-w-0 min-h-[44px] bg-transparent border-0 text-sm text-[var(--kulv-text,#2A2E24)] placeholder:text-[var(--kulv-text-muted,#5F675A)] focus:outline-none"
          />
          {query.length > 0 && (
            <button
              type="button"
              data-testid="quick_jump_clear_btn"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label={isEn ? 'Clear search' : 'Tühjenda otsing'}
              className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border-0 bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            data-testid="quick_jump_close_btn"
            aria-label={isEn ? 'Close Quick Jump' : 'Sulge kiirhüpe'}
            className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)]"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Ranked Results */}
        <div
          id="quick-jump-listbox"
          ref={listRef}
          role="listbox"
          aria-label={isEn ? 'Quick jump destinations' : 'Kiirhüppe tulemused'}
          className="overflow-y-auto p-2 flex flex-col gap-0.5"
        >
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--kulv-text-muted,#5F675A)]">
              {isEn
                ? `No matches for "${query}". Try "seed", "tomato", "clinic", or "calm".`
                : `Otsingule „${query}“ vasteid ei leitud. Proovi „seeme“, „tomat“, „kliinik“ või „fookus“.`}
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const showGroupHeader = item.group !== lastGroup;
              lastGroup = item.group;
              const isSelected = idx === activeIndex;
              const groupLabel = isEn ? GROUP_LABELS[item.group].en : GROUP_LABELS[item.group].et;
              const safeId = item.id.replace(/[:\s]/g, '_');

              return (
                <React.Fragment key={item.id}>
                  {showGroupHeader && (
                    <div className="px-3 pt-2.5 pb-1 text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                      {groupLabel}
                    </div>
                  )}
                  <button
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    id={`quick-jump-option-${safeId}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-testid={`quick_jump_item_${safeId}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => executeItem(item)}
                    className={`kulv-spring-press w-full min-h-[46px] px-3 py-2 rounded-xl border-0 text-left flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-primary,#4F6B45)] ${
                      isSelected
                        ? 'bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                        : 'bg-transparent text-[var(--kulv-text,#2A2E24)] hover:bg-[var(--kulv-surface-muted,#EFE6D4)]/70'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="text-[var(--kulv-primary,#4F6B45)] dark:text-[var(--kulv-primary,#A7C080)] shrink-0">
                        {renderIcon(item)}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold truncate">{item.title}</span>
                        <span className="block text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                          {item.subtitle}
                        </span>
                      </span>
                    </span>

                    <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--kulv-text-muted,#5F675A)] shrink-0 whitespace-nowrap">
                      {item.activeLabel ?? item.shortcut ?? ''}
                    </span>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Quiet Footer Hint */}
        <div className="px-4 py-2 border-t border-[var(--kulv-border,#C9BFA9)]/70 bg-[var(--kulv-surface-muted,#EFE6D4)]/40 flex items-center justify-between gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)] font-mono tabular-nums">
          <span>
            {isEn ? '↑↓ navigate · Enter open · Esc close' : '↑↓ liigu · Enter ava · Esc sulge'}
          </span>
          <span>⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useGarden } from '../../context/GardenContext';
import { Plant, ColorPalette } from '../../types';
import { HomeScreen } from '../../screens/HomeScreen';
import { applyPaletteToDOM } from '../../lib/theme';
import { PwaLifecycleBanner } from '../pwa/PwaLifecycleBanner';
import appIconUrl from '../../assets/images/kulv_app_icon.webp';

// Lazy-loaded secondary screens for bundle optimization
const GardenCanvasScreen = lazy(() =>
  import('../../screens/GardenCanvasScreen').then((m) => ({ default: m.GardenCanvasScreen }))
);
const PlantsCatalogScreen = lazy(() =>
  import('../../screens/PlantsCatalogScreen').then((m) => ({ default: m.PlantsCatalogScreen }))
);
const CalendarScreen = lazy(() =>
  import('../../screens/CalendarScreen').then((m) => ({ default: m.CalendarScreen }))
);
const JournalScreen = lazy(() =>
  import('../../screens/JournalScreen').then((m) => ({ default: m.JournalScreen }))
);
const BlogScreen = lazy(() =>
  import('../../screens/BlogScreen').then((m) => ({ default: m.BlogScreen }))
);

// Lazy-loaded on-demand dialogs
const AddBedDialog = lazy(() =>
  import('../dialogs/AddBedDialog').then((m) => ({ default: m.AddBedDialog }))
);
const AddTaskDialog = lazy(() =>
  import('../dialogs/AddTaskDialog').then((m) => ({ default: m.AddTaskDialog }))
);
const AddPlantDialog = lazy(() =>
  import('../dialogs/AddPlantDialog').then((m) => ({ default: m.AddPlantDialog }))
);
const AddJournalDialog = lazy(() =>
  import('../dialogs/AddJournalDialog').then((m) => ({ default: m.AddJournalDialog }))
);
const PlantDetailDialog = lazy(() =>
  import('../dialogs/PlantDetailDialog').then((m) => ({ default: m.PlantDetailDialog }))
);
const SettingsModal = lazy(() =>
  import('../SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const GardenBinderPrintDialog = lazy(() =>
  import('../dialogs/GardenBinderPrintDialog').then((m) => ({ default: m.GardenBinderPrintDialog }))
);
const SoilRecipesDialog = lazy(() =>
  import('../dialogs/SoilRecipesDialog').then((m) => ({ default: m.SoilRecipesDialog }))
);
const GrowTentDialog = lazy(() =>
  import('../dialogs/GrowTentDialog').then((m) => ({ default: m.GrowTentDialog }))
);

const ScreenSkeletonFallback: React.FC<{ label?: string }> = ({ label }) => (
  <div
    role="status"
    aria-live="polite"
    className="flex flex-col items-center justify-center p-12 min-h-[50vh] text-center"
    style={{ color: 'var(--kulv-text-muted, #5F675A)' }}
  >
    <div
      className="w-10 h-10 rounded-full border-2 border-[var(--kulv-border,#C9BFA9)] border-t-[var(--kulv-primary,#4F6B45)] animate-spin mb-3"
      aria-hidden="true"
    />
    <p className="text-sm font-medium m-0">
      {label || 'Laadin aiavaadet...'}
    </p>
  </div>
);
import {
  Home,
  Grid,
  Sprout,
  Calendar,
  BookOpen,
  Settings,
  FlaskConical,
  Newspaper,
  Printer
} from 'lucide-react';

export type NavigationScreen = 'home' | 'garden' | 'plants' | 'calendar' | 'journal' | 'blog';

export const AppShell: React.FC = () => {
  const {
    addBed,
    addTask,
    addPlant,
    addJournalEntry,
    settings,
    updateSettings,
    saveStatus,
    saveState,
    retrySave,
    language,
    setLanguage,
    t
  } = useGarden();

  const [currentScreen, setCurrentScreen] = useState<NavigationScreen>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace('#', '') as NavigationScreen;
      if (['home', 'garden', 'plants', 'calendar', 'journal', 'blog'].includes(hash)) {
        return hash;
      }
    }
    return 'home';
  });

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '') as NavigationScreen;
      if (['home', 'garden', 'plants', 'calendar', 'journal', 'blog'].includes(hash)) {
        setCurrentScreen(hash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (screen: NavigationScreen) => {
    setCurrentScreen(screen);
    window.location.hash = `#${screen}`;
  };

  // Modals state
  const [showAddBed, setShowAddBed] = useState(false);
  const [showAddTask, setShowAddTask] = useState(false);
  const [showAddPlant, setShowAddPlant] = useState(false);
  const [showAddJournal, setShowAddJournal] = useState(false);
  const [showGrowTent, setShowGrowTent] = useState(false);
  const [showSoilRecipes, setShowSoilRecipes] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showBinderDialog, setShowBinderDialog] = useState(false);
  const [selectedPlantDetail, setSelectedPlantDetail] = useState<Plant | null>(null);

  const handleSaveSettings = (newSettings: {
    palette: ColorPalette;
    location: string;
    lat: number;
    lng: number;
    springFrost: string;
    autumnFrost: string;
    advancedMode?: boolean;
  }) => {
    updateSettings(
      newSettings.location,
      newSettings.lat,
      newSettings.lng,
      newSettings.springFrost,
      newSettings.autumnFrost,
      newSettings.palette,
      undefined,
      undefined,
      newSettings.advancedMode
    );
    applyPaletteToDOM(newSettings.palette);
  };

  const navItems = [
    { id: 'home', label: t('nav_home'), icon: <Home size={18} aria-hidden="true" /> },
    { id: 'garden', label: t('nav_garden'), icon: <Grid size={18} aria-hidden="true" /> },
    { id: 'plants', label: t('nav_plants'), icon: <Sprout size={18} aria-hidden="true" /> },
    { id: 'calendar', label: t('nav_calendar'), icon: <Calendar size={18} aria-hidden="true" /> },
    { id: 'journal', label: t('nav_journal'), icon: <BookOpen size={18} aria-hidden="true" /> },
    { id: 'blog', label: t('nav_blog'), icon: <Newspaper size={18} aria-hidden="true" /> }
  ];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        minHeight: '100vh',
        backgroundColor: 'var(--kulv-bg, #F7F1E8)',
        color: 'var(--kulv-text, #2A2E24)'
      }}
    >
      {/* Sidebar Navigation (Desktop) */}
      <aside
        data-testid="desktop_sidebar"
        aria-label="Külgriba menüü"
        className="hidden md:flex flex-col border-r shrink-0"
        style={{
          width: '240px',
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          borderColor: 'var(--kulv-border, #C9BFA9)'
        }}
      >
        <div style={{ padding: '20px 16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <img
            src={appIconUrl}
            alt="KÜLV"
            width={34}
            height={34}
            decoding="async"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '8px',
              objectFit: 'cover',
              border: '1px solid var(--kulv-border, #C9BFA9)'
            }}
            referrerPolicy="no-referrer"
          />
          <div>
            <span
              className="font-serif-display"
              style={{
                display: 'block',
                fontSize: '18px',
                fontWeight: 700,
                color: 'var(--kulv-primary, #4F6B45)',
                margin: 0,
                letterSpacing: '-0.02em'
              }}
            >
              KÜLV
            </span>
            <p style={{ fontSize: '11px', color: 'var(--kulv-text-muted, #5F675A)', margin: 0 }}>Aiaplaneerija</p>
          </div>
        </div>

        <nav style={{ flex: 1, padding: '0 8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {navItems.map((tab) => {
            const active = currentScreen === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => navigateTo(tab.id as NavigationScreen)}
                data-testid={`desktop_nav_item_${tab.id}`}
                aria-label={tab.label}
                aria-current={active ? 'page' : undefined}
                className={`kulv-nav-item ${active ? 'kulv-nav-item--active' : ''}`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div
          style={{
            padding: '12px 14px',
            borderTop: '1px solid var(--kulv-border, #C9BFA9)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
              <span
                data-testid="sidebar_save_status"
                title={saveState.lastError || undefined}
                style={{
                  fontSize: '11px',
                  fontWeight: saveStatus === 'error' || saveStatus === 'degraded' ? 600 : 400,
                  color:
                    saveStatus === 'error'
                      ? 'var(--kulv-danger, #B4233A)'
                      : saveStatus === 'degraded'
                        ? 'var(--kulv-accent, #D97A3D)'
                        : 'var(--kulv-text-muted, #5F675A)'
                }}
              >
                {saveStatus === 'saved' && (language === 'en' ? 'Saved offline' : 'Salvestatud')}
                {saveStatus === 'saving' && (language === 'en' ? 'Saving...' : 'Salvestan...')}
                {saveStatus === 'degraded' && (language === 'en' ? 'Fallback storage' : 'Varumälu aktiivne')}
                {saveStatus === 'error' && (language === 'en' ? 'Save failed' : 'Salvestusviga')}
              </span>
              {(saveStatus === 'error' || saveStatus === 'degraded') && (
                <button
                  type="button"
                  onClick={() => {
                    void retrySave();
                  }}
                  data-testid="sidebar_retry_save_btn"
                  style={{
                    background: 'none',
                    border: '1px solid var(--kulv-border, #C9BFA9)',
                    borderRadius: '4px',
                    padding: '1px 5px',
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    color: 'var(--kulv-text, #2A2E24)'
                  }}
                >
                  {language === 'en' ? 'Retry' : 'Proovi'}
                </button>
              )}
            </div>

            {/* Language toggle */}
            <button
              onClick={() => setLanguage(language === 'et' ? 'en' : 'et')}
              aria-label="Keel / Language"
              style={{
                background: 'none',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                borderRadius: '6px',
                padding: '2px 6px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                color: 'var(--kulv-text, #2A2E24)'
              }}
            >
              {language === 'et' ? 'ET' : 'EN'}
            </button>
          </div>
        </div>
      </aside>

      {/* Main View Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflowX: 'hidden' }}>
        {/* Mobile Header */}
        <header
          className="app-header"
          style={{
            height: '56px',
            padding: '0 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--kulv-border, #C9BFA9)',
            backgroundColor: 'var(--kulv-surface, #FFFDF8)'
          }}
        >
          <div className="flex md:hidden items-center gap-2">
            <img
              src={appIconUrl}
              alt="KÜLV"
              width={28}
              height={28}
              decoding="async"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                objectFit: 'cover'
              }}
              referrerPolicy="no-referrer"
            />
            <span
              className="font-serif-display"
              style={{ fontSize: '18px', fontWeight: 700, color: 'var(--kulv-primary, #4F6B45)' }}
            >
              KÜLV
            </span>
          </div>

          <div className="hidden md:block">
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--kulv-text-muted, #5F675A)' }}>
              {settings.locationName || 'Tallinn, Eesti'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Garden Binder Print Action */}
            <button
              onClick={() => setShowBinderDialog(true)}
              data-testid="action_print_binder"
              title={language === 'en' ? 'Print Garden Binder' : 'Prindi aia kaust & välipass'}
              aria-label={language === 'en' ? 'Print Garden Binder' : 'Prindi aia kaust'}
              className="touch-target"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '44px',
                height: '44px',
                minWidth: '44px',
                minHeight: '44px',
                borderRadius: '8px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                cursor: 'pointer',
                color: 'var(--kulv-primary, #4F6B45)',
                transition: 'all 0.15s ease'
              }}
            >
              <Printer size={18} aria-hidden="true" />
            </button>

            {/* Soil Recipes Dialog Trigger */}
            <button
              onClick={() => setShowSoilRecipes(true)}
              data-testid="action_soil_recipes"
              title={language === 'en' ? 'Soil Recipes' : 'Mullaretseptid'}
              aria-label={language === 'en' ? 'Soil Recipes' : 'Mullaretseptid'}
              className="touch-target"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '44px',
                height: '44px',
                minWidth: '44px',
                minHeight: '44px',
                borderRadius: '8px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                cursor: 'pointer',
                color: 'var(--kulv-primary, #4F6B45)',
                transition: 'all 0.15s ease'
              }}
            >
              <FlaskConical size={18} aria-hidden="true" />
            </button>

            {/* Settings Trigger */}
            <button
              onClick={() => setShowSettings(true)}
              data-testid="action_settings"
              title={t('settings_title')}
              aria-label={t('settings_title')}
              className="touch-target"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '44px',
                height: '44px',
                minWidth: '44px',
                minHeight: '44px',
                borderRadius: '8px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
                cursor: 'pointer',
                color: 'var(--kulv-text-muted, #5F675A)',
                transition: 'all 0.15s ease'
              }}
            >
              <Settings size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <PwaLifecycleBanner language={language} />

        {/* Main Content Area with Suspense boundary */}
        <main className="app-main-content" style={{ flex: 1 }}>
          <Suspense fallback={<ScreenSkeletonFallback label={language === 'en' ? 'Loading view...' : 'Laadin vaadet...'} />}>
            {currentScreen === 'home' && (
              <HomeScreen
                onNavigateToGarden={() => navigateTo('garden')}
                onNavigateToPlants={() => navigateTo('plants')}
                onNavigateToJournal={() => navigateTo('journal')}
                onNavigateToCalendar={() => navigateTo('calendar')}
                onOpenAddTask={() => setShowAddTask(true)}
                onOpenAddJournal={() => setShowAddJournal(true)}
                onOpenSoilRecipes={() => setShowSoilRecipes(true)}
                onOpenGrowTent={() => setShowGrowTent(true)}
              />
            )}

            {currentScreen === 'garden' && <GardenCanvasScreen onOpenAddBed={() => setShowAddBed(true)} />}

            {currentScreen === 'plants' && (
              <PlantsCatalogScreen
                onSelectPlant={(plant) => setSelectedPlantDetail(plant)}
                onOpenAddCustomPlant={() => setShowAddPlant(true)}
              />
            )}

            {currentScreen === 'calendar' && <CalendarScreen />}

            {currentScreen === 'journal' && <JournalScreen onOpenAddEntry={() => setShowAddJournal(true)} />}

            {currentScreen === 'blog' && <BlogScreen />}
          </Suspense>
        </main>

        {/* Bottom Navigation Bar (Mobile) */}
        <nav data-testid="bottom_nav_bar" aria-label="Peamenüü" className="bottom-nav-bar">
          {navItems.map((tab) => {
            const active = currentScreen === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => navigateTo(tab.id as NavigationScreen)}
                data-testid={`nav_item_${tab.id}`}
                aria-label={tab.label}
                aria-current={active ? 'page' : undefined}
                style={{
                  background: 'none',
                  border: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '3px',
                  cursor: 'pointer',
                  color: active ? 'var(--kulv-primary, #4F6B45)' : 'var(--kulv-text-muted, #5F675A)',
                  padding: '6px 8px',
                  minWidth: '44px',
                  minHeight: '44px',
                  flex: '1 1 0'
                }}
              >
                {tab.icon}
                <span className="truncate max-w-[56px] text-center" style={{ fontSize: '10px', fontWeight: active ? 700 : 500 }}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Lazy Dialogs Boundary */}
      <Suspense fallback={null}>
        {showAddBed && (
          <AddBedDialog
            isOpen={showAddBed}
            onDismiss={() => setShowAddBed(false)}
            onConfirm={(name, type, w, l, cover, notes) => {
              addBed(name, type, w, l, cover, notes);
              setShowAddBed(false);
            }}
          />
        )}

        {showAddTask && (
          <AddTaskDialog
            isOpen={showAddTask}
            onDismiss={() => setShowAddTask(false)}
            onConfirm={(title, dueDate, category) => {
              addTask(title, dueDate, category);
              setShowAddTask(false);
            }}
          />
        )}

        {showAddPlant && (
          <AddPlantDialog
            isOpen={showAddPlant}
            onDismiss={() => setShowAddPlant(false)}
            onConfirm={(name, fam, icon, days, space, depth, desc) => {
              addPlant(name, fam, icon, days, space, depth, desc);
              setShowAddPlant(false);
            }}
          />
        )}

        {showAddJournal && (
          <AddJournalDialog
            isOpen={showAddJournal}
            onDismiss={() => setShowAddJournal(false)}
            onConfirm={(
              title,
              content,
              category,
              date,
              photoUrl,
              plantId,
              plantName,
              yieldAmount,
              yieldUnit,
              growthStage,
              growthProgressPct
            ) => {
              addJournalEntry(
                title,
                content,
                category,
                date,
                photoUrl,
                plantId,
                plantName,
                yieldAmount,
                yieldUnit,
                growthStage,
                growthProgressPct
              );
              setShowAddJournal(false);
            }}
          />
        )}

        {showGrowTent && <GrowTentDialog isOpen={showGrowTent} onDismiss={() => setShowGrowTent(false)} />}
        {showSoilRecipes && <SoilRecipesDialog isOpen={showSoilRecipes} onDismiss={() => setShowSoilRecipes(false)} />}
        {showBinderDialog && (
          <GardenBinderPrintDialog
            isOpen={showBinderDialog}
            onClose={() => setShowBinderDialog(false)}
            language={language}
          />
        )}

        {selectedPlantDetail && (
          <PlantDetailDialog plant={selectedPlantDetail} onDismiss={() => setSelectedPlantDetail(null)} />
        )}

        {showSettings && (
          <SettingsModal
            isOpen={showSettings}
            onClose={() => setShowSettings(false)}
            locationName={settings.locationName}
            springFrostDate={settings.springFrostDate}
            autumnFrostDate={settings.autumnFrostDate}
            advancedMode={Boolean(settings.advancedMode)}
            onSaveSettings={handleSaveSettings}
          />
        )}
      </Suspense>
    </div>
  );
};

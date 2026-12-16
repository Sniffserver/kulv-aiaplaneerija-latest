import React, { useEffect, useRef } from 'react';
import {
  BookOpen,
  Newspaper,
  FlaskConical,
  Printer,
  Compass,
  Globe,
  Settings,
  Sun,
  Moon,
  Cloud,
  Share2,
  Stethoscope,
  ShieldCheck,
  Sparkles,
  Tag,
  Search,
  Focus,
  Type,
  Wind,
  Camera,
  X
} from 'lucide-react';
import { NavigationScreen } from './AppShell';
import { PwaInstallButton } from '../pwa/PwaInstallButton';
import type { ComfortPreferences } from '../../logic/comfortPreferences';

export interface MobileMoreSheetProps {
  isOpen: boolean;
  currentScreen: NavigationScreen;
  language: 'et' | 'en';
  advancedMode: boolean;
  isDarkMode?: boolean;
  onClose: () => void;
  onNavigate: (screen: NavigationScreen) => void;
  onOpenFieldMode?: () => void;
  onOpenPlantClinic?: () => void;
  onOpenGardenAdvisor?: () => void;
  onOpenSoilRecipes: () => void;
  onOpenBinder: () => void;
  onOpenTour: () => void;
  onOpenShareGarden?: () => void;
  onToggleLanguage: () => void;
  onToggleDarkMode?: () => void;
  onOpenSettings: () => void;
  onOpenCloudSync?: () => void;
  onOpenPricing?: () => void;
  onOpenLanding?: () => void;
  onOpenLegal?: () => void;
  onOpenQuickJump?: () => void;
  comfortPrefs?: ComfortPreferences;
  onToggleComfort?: (key: 'calmFocusMode' | 'easyReadMode' | 'reducedMotion') => void;
  planTier?: 'free' | 'trial' | 'pro';
  cloudAccountLabel?: string | null;
}

export const MobileMoreSheet: React.FC<MobileMoreSheetProps> = ({
  isOpen,
  currentScreen,
  language,
  advancedMode,
  isDarkMode = false,
  onClose,
  onNavigate,
  onOpenFieldMode,
  onOpenPlantClinic,
  onOpenGardenAdvisor,
  onOpenSoilRecipes,
  onOpenBinder,
  onOpenTour,
  onOpenShareGarden,
  onToggleLanguage,
  onToggleDarkMode,
  onOpenSettings,
  onOpenCloudSync,
  onOpenPricing,
  onOpenLanding,
  onOpenLegal,
  onOpenQuickJump,
  comfortPrefs,
  onToggleComfort,
  planTier = 'free',
  cloudAccountLabel
}) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const isEn = language === 'en';

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const runAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      data-testid="mobile_more_sheet_backdrop"
      className="kulv-backdrop-enter fixed inset-0 z-[1140] bg-black/50 backdrop-blur-[3px] flex flex-col justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-more-sheet-title"
        data-testid="mobile_more_sheet"
        className="kulv-sheet-enter w-full max-w-[560px] mx-auto rounded-t-3xl border-t border-x border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col max-h-[84vh] overflow-hidden"
      >
        {/* Archival Vellum Sheet Header + Drag Handle */}
        <div className="kulv-herbarium-surface px-4 pt-3 pb-3.5 border-b border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-2.5 shrink-0">
          <div
            aria-hidden="true"
            className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)] mx-auto shrink-0"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2
                id="mobile-more-sheet-title"
                className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'More Garden Tools' : 'Rohkem vaateid ja tööriistu'}
              </h2>
              <p className="m-0 mt-0.5 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {advancedMode
                  ? isEn
                    ? 'Advanced yard mode active (change in Settings)'
                    : 'Täiustatud krundirežiim sees (muuda Seadetes)'
                  : isEn
                    ? 'Simple garden mode active (change in Settings)'
                    : 'Lihtne aiarežiim sees (muuda Seadetes)'}
              </p>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              data-testid="mobile_more_sheet_close_btn"
              aria-label={isEn ? 'Close menu' : 'Sulge menüü'}
              className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto px-4 pt-3.5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] flex flex-col gap-4">
        {onOpenFieldMode && (
          <button
            type="button"
            onClick={() => runAndClose(onOpenFieldMode)}
            data-testid="more_action_field_mode"
            className="kulv-spring-press min-h-[52px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-left flex items-center gap-3 cursor-pointer"
          >
            <Camera size={18} className="shrink-0" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-bold">
                {isEn ? 'Field Mode · Quick Photo & Tasks' : 'Põllurežiim · Kiirfoto ja tööd'}
              </div>
              <div className="text-xs opacity-90 truncate">
                {isEn
                  ? 'One-handed outdoor camera notes, harvest & task check-off'
                  : 'Ühe käega fotomärkmed, saak ja tänased aiatööd'}
              </div>
            </div>
          </button>
        )}

        {onOpenQuickJump && (
          <button
            type="button"
            onClick={() => runAndClose(onOpenQuickJump)}
            data-testid="more_action_quick_jump"
            className="kulv-spring-press min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/55 bg-[var(--kulv-surface-muted,#EFE6D4)]/65 hover:border-[var(--kulv-primary,#4F6B45)] text-left flex items-center gap-3 cursor-pointer"
          >
            <Search
              size={17}
              className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
              aria-hidden="true"
            />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-bold text-[var(--kulv-text,#2A2E24)]">
                {isEn ? 'Quick Jump & Search' : 'Kiirhüpe ja otsing'}
              </div>
              <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                {isEn
                  ? 'Find any plant, bed, tool, or focus mode fast'
                  : 'Leia taim, peenar, tööriist või fookusrežiim hetkega'}
              </div>
            </div>
          </button>
        )}

        {comfortPrefs && onToggleComfort && (
          <div className="flex flex-col gap-2" data-testid="more_comfort_section">
            <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] px-1">
              {isEn ? 'Focus & Comfort' : 'Fookus ja mugavus'}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={comfortPrefs.calmFocusMode}
                data-testid="more_toggle_calm_focus"
                onClick={() => onToggleComfort('calmFocusMode')}
                className={`kulv-spring-press min-h-[48px] px-2.5 py-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  comfortPrefs.calmFocusMode
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <Focus size={15} aria-hidden="true" />
                <span className="truncate max-w-full">{isEn ? 'Calm Focus' : 'Fookus'}</span>
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={comfortPrefs.easyReadMode}
                data-testid="more_toggle_easy_read"
                onClick={() => onToggleComfort('easyReadMode')}
                className={`kulv-spring-press min-h-[48px] px-2.5 py-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  comfortPrefs.easyReadMode
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <Type size={15} aria-hidden="true" />
                <span className="truncate max-w-full">{isEn ? 'Easy-Read' : 'Suurem kiri'}</span>
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={comfortPrefs.reducedMotion}
                data-testid="more_toggle_reduced_motion"
                onClick={() => onToggleComfort('reducedMotion')}
                className={`kulv-spring-press min-h-[48px] px-2.5 py-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  comfortPrefs.reducedMotion
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                <Wind size={15} aria-hidden="true" />
                <span className="truncate max-w-full">{isEn ? 'Still Mode' : 'Rahulik'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Section 1: Secondary Screens */}
        <div className="flex flex-col gap-2">
          <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] px-1">
            {isEn ? 'Notebook & Guides' : 'Märkmik ja juhendid'}
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => runAndClose(() => onNavigate('journal'))}
              data-testid="more_nav_journal"
              aria-current={currentScreen === 'journal' ? 'page' : undefined}
              className={`kulv-spring-press min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${
                currentScreen === 'journal'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <BookOpen
                size={18}
                className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                aria-hidden="true"
              />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold">{isEn ? 'Garden Journal' : 'Aiapäevik'}</div>
                <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                  {isEn ? 'Observations, photos & harvest logs' : 'Vaatlused, fotod ja saagiandmed'}
                </div>
              </div>
            </button>

            {onOpenPlantClinic && (
              <button
                type="button"
                onClick={() => runAndClose(onOpenPlantClinic)}
                data-testid="more_action_plant_clinic"
                className="kulv-spring-press min-h-[52px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-left flex items-center gap-3 cursor-pointer"
              >
                <Stethoscope
                  size={18}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                  aria-hidden="true"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold">
                    {isEn ? 'Plant Clinic (Photo AI)' : 'Taimekliinik (fotoanalüüs)'}
                  </div>
                  <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                    {isEn
                      ? 'Snap a leaf or pest photo for organic remedies'
                      : 'Pildista lehte või kahjurit mahedate soovituste jaoks'}
                  </div>
                </div>
              </button>
            )}

            {onOpenGardenAdvisor && (
              <button
                type="button"
                onClick={() => runAndClose(onOpenGardenAdvisor)}
                data-testid="more_action_garden_advisor"
                className="kulv-spring-press min-h-[52px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-left flex items-center gap-3 cursor-pointer"
              >
                <Compass
                  size={18}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                  aria-hidden="true"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold">
                    {isEn ? 'Nordic Garden Advisor' : 'Põhjamaine aianõustaja'}
                  </div>
                  <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                    {isEn
                      ? 'Ask care, frost & companion questions for your beds'
                      : 'Küsi hooldus-, öökülma- ja seltsilistaimede nõu'}
                  </div>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => runAndClose(() => onNavigate('blog'))}
              data-testid="more_nav_blog"
              aria-current={currentScreen === 'blog' ? 'page' : undefined}
              className={`kulv-spring-press min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${
                currentScreen === 'blog'
                  ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]'
                  : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
              }`}
            >
              <Newspaper
                size={18}
                className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                aria-hidden="true"
              />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold">
                  {isEn ? 'Guides & Articles' : 'Juhendid ja lood'}
                </div>
                <div className="text-xs text-[var(--kulv-text-muted,#5F675A)] truncate">
                  {isEn ? 'Nordic growing advice & seasonal tips' : 'Põhjamaised kasvatusnipid ja artiklid'}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Section 2: Field Tools */}
        <div className="flex flex-col gap-2">
          <div className="text-xs font-semibold text-[var(--kulv-text-muted,#5F675A)] px-1">
            {isEn ? 'Field Tools' : 'Aiatööriistad'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => runAndClose(onOpenSoilRecipes)}
              data-testid="more_action_soil_recipes"
              className="kulv-spring-press min-h-[48px] px-3 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <FlaskConical
                size={16}
                className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{isEn ? 'Soil Recipes' : 'Mullaretseptid'}</span>
            </button>

            <button
              type="button"
              onClick={() => runAndClose(onOpenBinder)}
              data-testid="more_action_print_binder"
              className="kulv-spring-press min-h-[48px] px-3 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <Printer
                size={16}
                className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{isEn ? 'Print Binder' : 'Prindi aiamapp'}</span>
            </button>

            <button
              type="button"
              onClick={() => runAndClose(onOpenTour)}
              data-testid="more_action_guided_tour"
              className="kulv-spring-press min-h-[48px] px-3 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <Compass
                size={16}
                className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{isEn ? '3-Step Tour' : 'Kiirtutvustus'}</span>
            </button>
          </div>
        </div>

        {/* Optional Share Plan, Cloud Sync & Install App Row */}
        <div className="flex flex-wrap items-center gap-2 empty:hidden">
          {onOpenShareGarden && (
            <button
              type="button"
              onClick={() => runAndClose(onOpenShareGarden)}
              data-testid="more_action_share_garden"
              className="kulv-spring-press flex-1 min-w-[140px] min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Share2
                size={16}
                className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{isEn ? 'Share plan' : 'Jaga plaani'}</span>
            </button>
          )}
          {onOpenCloudSync && (
            <button
              type="button"
              onClick={() => runAndClose(onOpenCloudSync)}
              data-testid="more_action_cloud_sync"
              className="kulv-spring-press flex-1 min-w-[160px] min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold inline-flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Cloud
                  size={16}
                  className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {cloudAccountLabel || (isEn ? 'Cloud sync & account' : 'Pilvesünk ja konto')}
                </span>
              </span>
            </button>
          )}
          <PwaInstallButton language={language} variant="compact" />
        </div>

        {(onOpenPricing || onOpenLegal || onOpenLanding) && (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              {onOpenPricing && (
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenPricing)}
                  data-testid="more_action_pricing"
                  className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-primary,#4F6B45)]/60 bg-[var(--kulv-primary-soft,#E2ECE3)]/65 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {planTier === 'pro' ? (
                    <Sparkles size={15} aria-hidden="true" className="shrink-0" />
                  ) : (
                    <Tag size={15} aria-hidden="true" className="shrink-0" />
                  )}
                  <span className="truncate">
                    {planTier === 'pro'
                      ? isEn
                        ? 'KÜLV Pro active'
                        : 'KÜLV Pro aktiivne'
                      : planTier === 'trial'
                        ? isEn
                          ? '14d Trial · Season Pass'
                          : '14 p proov · Hooajapass'
                        : isEn
                          ? 'Free · Upgrade Pro'
                          : 'Tasuta · KÜLV Pro'}
                  </span>
                </button>
              )}
              {onOpenLegal && (
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenLegal)}
                  data-testid="more_action_legal"
                  className="kulv-spring-press min-h-[44px] px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <ShieldCheck size={15} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{isEn ? 'Privacy & Terms' : 'Privaatsus ja tingimused'}</span>
                </button>
              )}
            </div>
            {onOpenLanding && (
              <button
                type="button"
                onClick={() => runAndClose(onOpenLanding)}
                data-testid="more_action_landing"
                className="kulv-spring-press min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>{isEn ? 'About KÜLV & Public Home' : 'KÜLV avaleht ja ülevaade'}</span>
              </button>
            )}
          </div>
        )}

        {/* Section 3: Quick Theme, Language & Settings */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--kulv-border,#C9BFA9)]">
          {onToggleDarkMode && (
            <button
              type="button"
              onClick={onToggleDarkMode}
              data-testid="more_action_theme_toggle"
              aria-pressed={isDarkMode}
              aria-label={
                isDarkMode
                  ? isEn
                    ? 'Switch to light mode'
                    : 'Lülitu heledasse režiimi'
                  : isEn
                    ? 'Switch to dark mode'
                    : 'Lülitu tumedasse režiimi'
              }
              className="kulv-spring-press min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isDarkMode ? (
                <Sun size={16} className="text-[var(--kulv-accent,#E08A3C)]" aria-hidden="true" />
              ) : (
                <Moon size={16} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
              )}
              <span>{isDarkMode ? (isEn ? 'Light' : 'Hele') : isEn ? 'Dark' : 'Tume'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleLanguage}
            data-testid="more_action_language"
            className="kulv-spring-press min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Globe size={16} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{language === 'et' ? 'ET → EN' : 'EN → ET'}</span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenSettings)}
            data-testid="more_action_settings"
            className="kulv-spring-press flex-1 min-w-[140px] min-h-[48px] px-4 py-2 rounded-xl border-none bg-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-primary-hover,#3D5636)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Settings size={16} aria-hidden="true" />
            <span>{isEn ? 'Settings & Modes' : 'Seaded ja režiimid'}</span>
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};

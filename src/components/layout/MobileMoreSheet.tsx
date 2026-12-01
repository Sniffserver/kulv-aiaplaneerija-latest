import React, { useEffect, useRef } from 'react';
import {
  BookOpen,
  Newspaper,
  FlaskConical,
  LampDesk,
  Printer,
  Compass,
  Globe,
  Settings,
  X
} from 'lucide-react';
import { NavigationScreen } from './AppShell';

export interface MobileMoreSheetProps {
  isOpen: boolean;
  currentScreen: NavigationScreen;
  language: 'et' | 'en';
  advancedMode: boolean;
  onClose: () => void;
  onNavigate: (screen: NavigationScreen) => void;
  onOpenSoilRecipes: () => void;
  onOpenGrowTent: () => void;
  onOpenBinder: () => void;
  onOpenTour: () => void;
  onToggleLanguage: () => void;
  onOpenSettings: () => void;
}

export const MobileMoreSheet: React.FC<MobileMoreSheetProps> = ({
  isOpen,
  currentScreen,
  language,
  advancedMode,
  onClose,
  onNavigate,
  onOpenSoilRecipes,
  onOpenGrowTent,
  onOpenBinder,
  onOpenTour,
  onToggleLanguage,
  onOpenSettings
}) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const isEn = language === 'en';

  useEffect(() => {
    if (!isOpen) return;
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
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        backgroundColor: 'rgba(26, 30, 22, 0.5)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end'
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-more-sheet-title"
        data-testid="mobile_more_sheet"
        className="w-full max-w-xl mx-auto rounded-t-2xl border-t border-x border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-2xl px-4 pt-3 pb-6 flex flex-col gap-4 max-h-[82vh] overflow-y-auto"
        style={{ paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* Drag Handle Affordance */}
        <div aria-hidden="true" className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)] mx-auto" />

        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2
              id="mobile-more-sheet-title"
              className="font-serif-display text-lg font-bold text-[var(--kulv-text,#2A2E24)] m-0"
            >
              {isEn ? 'More Garden Tools' : 'Rohkem vaateid ja tööriistu'}
            </h2>
            <p className="text-xs text-[var(--kulv-text-muted,#5F675A)] m-0 mt-0.5">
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
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text-muted,#5F675A)] flex items-center justify-center cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Section 1: Secondary Screens */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)] px-1">
            {isEn ? 'Notebook & Guides' : 'Märkmik ja juhendid'}
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => runAndClose(() => onNavigate('journal'))}
              data-testid="more_nav_journal"
              aria-current={currentScreen === 'journal' ? 'page' : undefined}
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer"
              style={{
                borderColor:
                  currentScreen === 'journal'
                    ? 'var(--kulv-primary, #4F6B45)'
                    : 'var(--kulv-border, #C9BFA9)',
                backgroundColor:
                  currentScreen === 'journal'
                    ? 'var(--kulv-primary-soft, #E2ECE3)'
                    : 'var(--kulv-surface-muted, #EFE6D4)',
                color: 'var(--kulv-text, #2A2E24)'
              }}
            >
              <BookOpen size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold">{isEn ? 'Garden Journal' : 'Aiapäevik'}</div>
                <div className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Observations, photos & harvest logs' : 'Vaatlused, fotod ja saagiandmed'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => runAndClose(() => onNavigate('blog'))}
              data-testid="more_nav_blog"
              aria-current={currentScreen === 'blog' ? 'page' : undefined}
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer"
              style={{
                borderColor:
                  currentScreen === 'blog'
                    ? 'var(--kulv-primary, #4F6B45)'
                    : 'var(--kulv-border, #C9BFA9)',
                backgroundColor:
                  currentScreen === 'blog'
                    ? 'var(--kulv-primary-soft, #E2ECE3)'
                    : 'var(--kulv-surface-muted, #EFE6D4)',
                color: 'var(--kulv-text, #2A2E24)'
              }}
            >
              <Newspaper size={18} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold">{isEn ? 'Guides & Articles' : 'Juhendid ja lood'}</div>
                <div className="text-xs text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn ? 'Nordic growing advice & seasonal tips' : 'Põhjamaised kasvatusnipid ja artiklid'}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Section 2: Field Tools */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--kulv-text-muted,#5F675A)] px-1">
            {isEn ? 'Field Tools' : 'Aiatööriistad'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => runAndClose(onOpenSoilRecipes)}
              data-testid="more_action_soil_recipes"
              className="min-h-[48px] px-3 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2 cursor-pointer"
            >
              <FlaskConical size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <span>{isEn ? 'Soil Recipes' : 'Mullaretseptid'}</span>
            </button>

            <button
              type="button"
              onClick={() => runAndClose(onOpenGrowTent)}
              data-testid="more_action_grow_tent"
              className="min-h-[48px] px-3 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2 cursor-pointer"
            >
              <LampDesk size={16} className="text-[var(--kulv-accent-strong,#8F3E14)] shrink-0" aria-hidden="true" />
              <span>{isEn ? 'Grow Tent' : 'Ettekasvatus'}</span>
            </button>

            <button
              type="button"
              onClick={() => runAndClose(onOpenBinder)}
              data-testid="more_action_print_binder"
              className="min-h-[48px] px-3 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2 cursor-pointer"
            >
              <Printer size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <span>{isEn ? 'Print Binder' : 'Prindi aiavihik'}</span>
            </button>

            <button
              type="button"
              onClick={() => runAndClose(onOpenTour)}
              data-testid="more_action_guided_tour"
              className="min-h-[48px] px-3 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2 cursor-pointer"
            >
              <Compass size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <span>{isEn ? '3-Step Tour' : '3-sammuline tuur'}</span>
            </button>
          </div>
        </div>

        {/* Section 3: Settings & Language */}
        <div className="flex items-center gap-2 pt-2 border-t border-[var(--kulv-border,#C9BFA9)]">
          <button
            type="button"
            onClick={onToggleLanguage}
            data-testid="more_action_language"
            className="min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2 cursor-pointer"
          >
            <Globe size={16} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
            <span>{language === 'et' ? 'Keel: ET → EN' : 'Language: EN → ET'}</span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenSettings)}
            data-testid="more_action_settings"
            className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer border-0"
          >
            <Settings size={16} aria-hidden="true" />
            <span>{isEn ? 'Settings & Modes' : 'Seaded ja režiimid'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

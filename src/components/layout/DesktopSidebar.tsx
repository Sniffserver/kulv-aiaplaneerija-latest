import React, { useRef } from 'react';
import { Cloud, Moon, ShieldCheck, Sparkles, Sun, Tag } from 'lucide-react';
import { KulvBrandEmblem } from '../common/KulvBrandEmblem';
import { ComfortQuickPopover } from './ComfortQuickPopover';
import type { ComfortPreferences } from '../../logic/comfortPreferences';
import type { HonestSaveDisplay } from '../../logic/saveStatusDisplay';
import type { NavigationScreen } from './AppShell';

export interface DesktopSidebarNavItem {
  id: NavigationScreen;
  label: string;
  icon: React.ReactNode;
}

export interface DesktopSidebarProps {
  isEn: boolean;
  language: 'et' | 'en';
  currentScreen: NavigationScreen;
  navItems: DesktopSidebarNavItem[];
  comfortPrefs: ComfortPreferences;
  isCloudAvailable: boolean;
  cloudStatus: string;
  cloudAccountLabel: string | null;
  isSignedIn: boolean;
  planTier: 'free' | 'trial' | 'pro';
  trialDaysRemaining: number;
  honestSave: HonestSaveDisplay;
  isDarkMode: boolean;
  onNavigate: (screen: NavigationScreen) => void;
  onPrefetchScreen: (screen: NavigationScreen) => void;
  onToggleComfortPref: (key: 'calmFocusMode' | 'easyReadMode' | 'reducedMotion') => void;
  onOpenCloudSync: () => void;
  onOpenPublicView: (view: 'landing' | 'pricing') => void;
  onOpenLegal: () => void;
  onRetrySaveOrSync: () => void;
  onToggleDarkMode: () => void;
  onToggleLanguage: () => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  isEn,
  language,
  currentScreen,
  navItems,
  comfortPrefs,
  isCloudAvailable,
  cloudStatus,
  cloudAccountLabel,
  isSignedIn,
  planTier,
  trialDaysRemaining,
  honestSave,
  isDarkMode,
  onNavigate,
  onPrefetchScreen,
  onToggleComfortPref,
  onOpenCloudSync,
  onOpenPublicView,
  onOpenLegal,
  onRetrySaveOrSync,
  onToggleDarkMode,
  onToggleLanguage
}) => {
  const desktopNavRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleDesktopNavKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = navItems.length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      desktopNavRefs.current[(idx + 1) % count]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      desktopNavRefs.current[(idx - 1 + count) % count]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      desktopNavRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      desktopNavRefs.current[count - 1]?.focus();
    }
  };

  const saveStatusToneClass =
    honestSave.tone === 'danger'
      ? 'font-semibold text-[var(--kulv-danger-text,#8C1D18)]'
      : honestSave.tone === 'warning'
        ? 'font-semibold text-[var(--kulv-warning-text,#7A4B00)]'
        : 'font-medium text-[var(--kulv-text-muted,#5F675A)]';

  return (
    <aside
      data-testid="desktop_sidebar"
      aria-label={isEn ? 'Primary navigation' : 'Külgriba menüü'}
      className="kulv-desktop-only-flex sticky top-0 h-[100dvh] flex-col shrink-0 w-[240px] bg-[var(--kulv-surface,#FFFDF8)] border-r border-[var(--kulv-border,#C9BFA9)]"
    >
      <div
        data-testid="desktop_sidebar_masthead"
        className="kulv-herbarium-surface px-4 py-4 mb-2 border-b border-[var(--kulv-border,#C9BFA9)]/75 flex items-center gap-2.5"
      >
        <KulvBrandEmblem size={34} testId="desktop_brand_emblem" />
        <div className="min-w-0">
          <span className="font-serif-display block text-[18px] font-bold text-[var(--kulv-primary,#4F6B45)] leading-tight tracking-[-0.02em]">
            KÜLV
          </span>
          <p className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] m-0 truncate">
            {isEn ? 'Nordic Garden Planner' : 'Aiaplaneerija'}
          </p>
        </div>
      </div>

      <nav
        aria-label={isEn ? 'Garden sections' : 'Aia vaated'}
        className="flex-1 px-2 flex flex-col gap-1"
      >
        {navItems.map((tab, idx) => {
          const active = currentScreen === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                desktopNavRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => onNavigate(tab.id)}
              onMouseEnter={() => onPrefetchScreen(tab.id)}
              onFocus={() => onPrefetchScreen(tab.id)}
              onKeyDown={(e) => handleDesktopNavKeyDown(e, idx)}
              data-testid={`desktop_nav_item_${tab.id}`}
              title={`${tab.label} (Alt+${idx + 1})`}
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
      <div className="px-3.5 py-3 border-t border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-2">
        <ComfortQuickPopover
          language={isEn ? 'en' : 'et'}
          comfortPrefs={comfortPrefs}
          onToggle={onToggleComfortPref}
        />
        {isCloudAvailable && (
          <button
            type="button"
            data-testid="sidebar_cloud_sync_btn"
            onClick={onOpenCloudSync}
            className={`kulv-spring-press w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer ${
              cloudStatus === 'needs_choice'
                ? 'border-[var(--kulv-warning,#B7791F)] bg-[var(--kulv-warning-bg,#FEF3C7)] text-[var(--kulv-warning-text,#7A4B00)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/65 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Cloud
                size={14}
                className="text-[var(--kulv-primary,#4F6B45)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">
                {cloudAccountLabel || (isEn ? 'Cloud sync' : 'Pilvesünkroonimine')}
              </span>
            </span>
            {!isSignedIn && (
              <span className="text-[11px] font-medium text-[var(--kulv-text-muted,#5F675A)] shrink-0">
                {isEn ? 'Sign in' : 'Logi sisse'}
              </span>
            )}
          </button>
        )}
        <div className="flex flex-col gap-1.5 text-[11px]">
          <button
            type="button"
            data-testid="sidebar_open_pricing_btn"
            onClick={() => onOpenPublicView('pricing')}
            className="kulv-spring-press w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[var(--kulv-primary,#4F6B45)]/50 bg-[var(--kulv-primary-soft,#E2ECE3)]/70 text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] font-bold flex items-center justify-between gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-1">
              {planTier === 'pro' ? (
                <Sparkles size={12} aria-hidden="true" />
              ) : (
                <Tag size={12} aria-hidden="true" />
              )}
              <span>
                {planTier === 'pro'
                  ? 'KÜLV Pro'
                  : planTier === 'trial'
                    ? isEn
                      ? '14d Trial'
                      : '14 p proov'
                    : isEn
                      ? 'KÜLV Free'
                      : 'KÜLV Tasuta'}
              </span>
            </span>
            <span className="font-mono tabular-nums text-[10.5px] opacity-85">
              {planTier === 'pro'
                ? isEn
                  ? 'Active'
                  : 'Aktiivne'
                : planTier === 'trial'
                  ? isEn
                    ? `${trialDaysRemaining}d left`
                    : `${trialDaysRemaining} p`
                  : isEn
                    ? 'Upgrade'
                    : 'Pro'}
            </span>
          </button>
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              data-testid="sidebar_open_landing_btn"
              onClick={() => onOpenPublicView('landing')}
              className="min-h-[40px] px-2 py-1.5 rounded-lg bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>{isEn ? 'Public page' : 'Avaleht'}</span>
            </button>
            <button
              type="button"
              data-testid="sidebar_open_legal_btn"
              onClick={onOpenLegal}
              className="min-h-[40px] px-2 py-1.5 rounded-lg bg-transparent border-none text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck size={12} aria-hidden="true" />
              <span>{isEn ? 'Privacy & Terms' : 'Privaatsus'}</span>
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              data-testid="sidebar_save_status"
              data-save-state={honestSave.key}
              title={isEn ? honestSave.detailEn : honestSave.detailEt}
              className={`text-[11px] truncate ${saveStatusToneClass}`}
            >
              {isEn ? honestSave.labelEn : honestSave.labelEt}
            </span>
            {honestSave.canRetry && (
              <button
                type="button"
                onClick={onRetrySaveOrSync}
                data-testid="sidebar_retry_save_btn"
                className="min-h-[32px] px-2 rounded-md border border-[var(--kulv-border-control,#8C826E)] bg-transparent text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                {isEn ? 'Retry' : 'Proovi uuesti'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleDarkMode}
              data-testid="sidebar_theme_toggle_btn"
              aria-pressed={isDarkMode}
              title={
                isDarkMode
                  ? isEn
                    ? 'Switch to light mode'
                    : 'Lülitu heledasse režiimi'
                  : isEn
                    ? 'Switch to dark mode'
                    : 'Lülitu tumedasse režiimi'
              }
              aria-label={
                isDarkMode
                  ? isEn
                    ? 'Switch to light mode'
                    : 'Lülitu heledasse režiimi'
                  : isEn
                    ? 'Switch to dark mode'
                    : 'Lülitu tumedasse režiimi'
              }
              className="kulv-spring-press min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer"
            >
              {isDarkMode ? (
                <Sun size={14} aria-hidden="true" />
              ) : (
                <Moon size={14} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleLanguage}
              aria-label="Keel / Language"
              className="kulv-spring-press min-w-[40px] min-h-[40px] px-2.5 rounded-lg border border-[var(--kulv-border,#C9BFA9)] bg-transparent text-[11px] font-bold text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer"
            >
              {language === 'et' ? 'ET' : 'EN'}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};

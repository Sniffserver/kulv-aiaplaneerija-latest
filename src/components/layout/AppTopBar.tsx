import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  FlaskConical,
  LifeBuoy,
  Printer,
  Search,
  Settings,
  Share2,
  Wrench
} from 'lucide-react';
import { KulvBrandEmblem } from '../common/KulvBrandEmblem';

export interface AppTopBarProps {
  isEn: boolean;
  screenLabel: string;
  locationName: string;
  settingsLabel: string;
  isCloudAvailable: boolean;
  contextualAction: {
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
  };
  onOpenQuickJump: () => void;
  onOpenBinder: () => void;
  onOpenSoilRecipes: () => void;
  onOpenShareGarden: () => void;
  onOpenHelpFeedback: () => void;
  onOpenSettings: () => void;
}

export const AppTopBar: React.FC<AppTopBarProps> = ({
  isEn,
  screenLabel,
  locationName,
  settingsLabel,
  isCloudAvailable,
  contextualAction,
  onOpenQuickJump,
  onOpenBinder,
  onOpenSoilRecipes,
  onOpenShareGarden,
  onOpenHelpFeedback,
  onOpenSettings
}) => {
  const [showDesktopToolsMenu, setShowDesktopToolsMenu] = useState(false);
  const desktopToolsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showDesktopToolsMenu) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        desktopToolsMenuRef.current &&
        !desktopToolsMenuRef.current.contains(event.target as Node)
      ) {
        setShowDesktopToolsMenu(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowDesktopToolsMenu(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showDesktopToolsMenu]);

  return (
    <header
      data-testid="contextual_top_bar"
      className="app-header px-3 py-1.5 sm:px-4 sm:py-1.5 min-h-[50px] sm:min-h-[54px] flex items-center justify-between gap-2 sm:gap-2.5 border-b border-[var(--kulv-border,#C9BFA9)]"
    >
      {/* Left: Mobile Brand + Active Screen Context */}
      <div className="kulv-mobile-only-flex items-center gap-2 min-w-0 flex-1">
        <KulvBrandEmblem size={26} testId="mobile_brand_emblem" className="rounded-md" />
        <div className="min-w-0">
          <div
            data-testid="mobile_contextual_screen_title"
            className="font-serif-display text-base font-bold text-[var(--kulv-text,#2A2E24)] leading-[1.15] truncate"
          >
            {screenLabel}
          </div>
          <div className="text-[10.5px] text-[var(--kulv-text-muted,#5F675A)] truncate">
            {locationName || 'Tallinn, Eesti'}
          </div>
        </div>
      </div>

      {/* Left: Desktop Active Screen Title & Location Breadcrumb */}
      <div className="kulv-desktop-only-flex items-center gap-2.5 min-w-0">
        <span
          data-testid="desktop_contextual_screen_title"
          className="font-serif-display text-[17px] font-bold text-[var(--kulv-text,#2A2E24)]"
        >
          {screenLabel}
        </span>
        <span aria-hidden="true" className="text-[var(--kulv-border,#C9BFA9)]">
          /
        </span>
        <span className="text-[13px] font-medium text-[var(--kulv-text-muted,#5F675A)] truncate">
          {locationName || 'Tallinn, Eesti'}
        </span>
      </div>

      {/* Right: Quick Jump Trigger + Screen-Contextual Primary Action + Desktop Secondary Tools */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenQuickJump}
          data-testid="action_quick_jump"
          title={isEn ? 'Quick Jump & Search (Ctrl+K)' : 'Kiirhüpe ja otsing (Ctrl+K)'}
          aria-label={isEn ? 'Quick Jump and Search' : 'Kiirhüpe ja otsing'}
          className="kulv-spring-press min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70 hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <Search size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">{isEn ? 'Quick Jump' : 'Kiirhüpe'}</span>
          <span className="hidden lg:inline font-mono tabular-nums text-[10.5px] text-[var(--kulv-text-muted,#5F675A)]">
            ⌘K
          </span>
        </button>

        <button
          type="button"
          onClick={contextualAction.onClick}
          data-testid="contextual_primary_action"
          className="kulv-contextual-cta"
        >
          {contextualAction.icon}
          <span>{contextualAction.label}</span>
        </button>

        {/* Desktop secondary utilities grouped into a calm Tools popover (mobile uses More sheet) */}
        <div ref={desktopToolsMenuRef} className="kulv-desktop-only-inline-flex relative">
          <button
            type="button"
            onClick={() => setShowDesktopToolsMenu((prev) => !prev)}
            data-testid="action_desktop_tools_menu"
            aria-expanded={showDesktopToolsMenu}
            aria-haspopup="menu"
            title={isEn ? 'Garden tools (Binder, Soil, Share)' : 'Aiatööriistad (aiamapp, muld, jagamine)'}
            aria-label={isEn ? 'Garden tools' : 'Aiatööriistad'}
            className="kulv-spring-press min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            <Wrench size={15} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">{isEn ? 'Tools' : 'Tööriistad'}</span>
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`text-[var(--kulv-text-muted,#5F675A)] transition-transform ${
                showDesktopToolsMenu ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showDesktopToolsMenu && (
            <div
              role="menu"
              data-testid="desktop_tools_popover"
              aria-label={isEn ? 'Garden tools' : 'Aiatööriistad'}
              className="absolute right-0 top-[calc(100%+6px)] z-[1150] w-56 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] shadow-lg p-1.5 flex flex-col gap-1 kulv-organic-enter"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowDesktopToolsMenu(false);
                  onOpenBinder();
                }}
                data-testid="action_print_binder"
                className="w-full min-h-[40px] px-3 rounded-lg border-none bg-transparent hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-left text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Printer size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Print Garden Binder' : 'Prindi aiamapp'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowDesktopToolsMenu(false);
                  onOpenSoilRecipes();
                }}
                data-testid="action_soil_recipes"
                className="w-full min-h-[40px] px-3 rounded-lg border-none bg-transparent hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-left text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <FlaskConical size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                <span>{isEn ? 'Soil Recipes' : 'Mullaretseptid'}</span>
              </button>

              {isCloudAvailable && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowDesktopToolsMenu(false);
                    onOpenShareGarden();
                  }}
                  data-testid="action_share_garden"
                  className="w-full min-h-[40px] px-3 rounded-lg border-none bg-transparent hover:bg-[var(--kulv-surface-muted,#EFE6D4)] text-left text-xs font-semibold text-[var(--kulv-text,#2A2E24)] flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  <Share2 size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
                  <span>{isEn ? 'Share Garden Plan' : 'Jaga aiaplaani'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Persistent Help & Feedback button in the same spot on every screen (mobile & desktop) */}
        <button
          type="button"
          onClick={onOpenHelpFeedback}
          data-testid="action_help_feedback"
          title={isEn ? 'Help & Feedback' : 'Abi ja tagasiside'}
          aria-label={isEn ? 'Help & Feedback' : 'Abi ja tagasiside'}
          className="kulv-spring-press min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] hover:border-[var(--kulv-primary,#4F6B45)] text-xs font-semibold text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
        >
          <LifeBuoy size={16} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">{isEn ? 'Help & Feedback' : 'Abi ja tagasiside'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          data-testid="action_settings"
          title={settingsLabel}
          aria-label={settingsLabel}
          className="kulv-desktop-only-inline-flex touch-target kulv-topbar-icon-btn text-[var(--kulv-text-muted,#5F675A)]"
        >
          <Settings size={18} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
};

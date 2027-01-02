import React, { useRef } from 'react';
import { MoreHorizontal } from 'lucide-react';
import type { NavigationScreen } from './AppShell';

export interface MobileNavTabItem {
  id: NavigationScreen;
  label: string;
  icon: React.ReactNode;
}

export interface MobileBottomNavProps {
  isEn: boolean;
  currentScreen: NavigationScreen;
  showMoreSheet: boolean;
  isMoreActive: boolean;
  mobileTabs: MobileNavTabItem[];
  onSelectScreen: (screen: NavigationScreen) => void;
  onToggleMoreSheet: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  isEn,
  currentScreen,
  showMoreSheet,
  isMoreActive,
  mobileTabs,
  onSelectScreen,
  onToggleMoreSheet
}) => {
  const mobileNavRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleMobileNavKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = mobileTabs.length + 1;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      mobileNavRefs.current[(idx + 1) % count]?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      mobileNavRefs.current[(idx - 1 + count) % count]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      mobileNavRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      mobileNavRefs.current[count - 1]?.focus();
    }
  };

  return (
    <nav
      data-testid="bottom_nav_bar"
      aria-label={isEn ? 'Mobile navigation' : 'Peamenüü'}
      className="bottom-nav-bar"
    >
      {mobileTabs.map((tab, idx) => {
        const active = currentScreen === tab.id && !showMoreSheet;
        const shortLabel = tab.id === 'garden' ? (isEn ? 'Garden' : 'Aed') : tab.label;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              mobileNavRefs.current[idx] = el;
            }}
            type="button"
            onClick={() => onSelectScreen(tab.id)}
            onKeyDown={(e) => handleMobileNavKeyDown(e, idx)}
            data-testid={`nav_item_${tab.id}`}
            aria-label={tab.label}
            aria-current={active ? 'page' : undefined}
            className={`kulv-mobile-tab-btn bg-transparent border-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer p-1 min-w-[44px] min-h-[46px] flex-1 ${
              active
                ? 'text-[var(--kulv-primary,#4F6B45)]'
                : 'text-[var(--kulv-text-muted,#5F675A)]'
            }`}
          >
            {tab.icon}
            <span
              className={`truncate max-w-[68px] text-center text-[11px] leading-[1.15] ${
                active ? 'font-bold' : 'font-medium'
              }`}
            >
              {shortLabel}
            </span>
          </button>
        );
      })}

      <button
        ref={(el) => {
          mobileNavRefs.current[mobileTabs.length] = el;
        }}
        type="button"
        onClick={onToggleMoreSheet}
        onKeyDown={(e) => handleMobileNavKeyDown(e, mobileTabs.length)}
        data-testid="nav_item_more"
        aria-label={isEn ? 'More options' : 'Rohkem'}
        aria-expanded={showMoreSheet}
        aria-haspopup="dialog"
        className={`kulv-mobile-tab-btn bg-transparent border-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer p-1 min-w-[44px] min-h-[46px] flex-1 ${
          isMoreActive
            ? 'text-[var(--kulv-primary,#4F6B45)]'
            : 'text-[var(--kulv-text-muted,#5F675A)]'
        }`}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
        <span
          className={`truncate max-w-[68px] text-center text-[11px] leading-[1.15] ${
            isMoreActive ? 'font-bold' : 'font-medium'
          }`}
        >
          {isEn ? 'More' : 'Rohkem'}
        </span>
      </button>
    </nav>
  );
};

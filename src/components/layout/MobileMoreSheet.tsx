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
      className="kulv-sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        backgroundColor: 'rgba(26, 30, 22, 0.5)',
        backdropFilter: 'blur(3px)',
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
        className="kulv-sheet-panel"
        style={{
          width: '100%',
          maxWidth: '560px',
          margin: '0 auto',
          borderTopLeftRadius: '22px',
          borderTopRightRadius: '22px',
          borderTop: '1px solid var(--kulv-border, #C9BFA9)',
          borderLeft: '1px solid var(--kulv-border, #C9BFA9)',
          borderRight: '1px solid var(--kulv-border, #C9BFA9)',
          backgroundColor: 'var(--kulv-surface, #FFFDF8)',
          boxShadow: '0 -12px 32px rgba(0, 0, 0, 0.2)',
          padding: '12px 16px calc(24px + env(safe-area-inset-bottom, 0px))',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          maxHeight: '82vh',
          overflowY: 'auto',
          boxSizing: 'border-box'
        }}
      >
        {/* Drag Handle Affordance */}
        <div
          aria-hidden="true"
          style={{
            width: '40px',
            height: '4px',
            borderRadius: '999px',
            backgroundColor: 'var(--kulv-border, #C9BFA9)',
            margin: '0 auto'
          }}
        />

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ minWidth: 0 }}>
            <h2
              id="mobile-more-sheet-title"
              className="font-serif-display"
              style={{
                fontSize: '1.1rem',
                fontWeight: 700,
                color: 'var(--kulv-text, #2A2E24)',
                margin: 0
              }}
            >
              {isEn ? 'More Garden Tools' : 'Rohkem vaateid ja tööriistu'}
            </h2>
            <p
              style={{
                fontSize: '0.76rem',
                color: 'var(--kulv-text-muted, #5F675A)',
                margin: '2px 0 0 0'
              }}
            >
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
            style={{
              minWidth: '44px',
              minHeight: '44px',
              borderRadius: '12px',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
              color: 'var(--kulv-text-muted, #5F675A)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Section 1: Secondary Screens */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--kulv-text-muted, #5F675A)',
              padding: '0 4px'
            }}
          >
            {isEn ? 'Notebook & Guides' : 'Märkmik ja juhendid'}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button
              type="button"
              onClick={() => runAndClose(() => onNavigate('journal'))}
              data-testid="more_nav_journal"
              aria-current={currentScreen === 'journal' ? 'page' : undefined}
              style={{
                minHeight: '48px',
                padding: '10px 14px',
                borderRadius: '12px',
                border:
                  currentScreen === 'journal'
                    ? '1px solid var(--kulv-primary, #4F6B45)'
                    : '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor:
                  currentScreen === 'journal'
                    ? 'var(--kulv-primary-soft, #E2ECE3)'
                    : 'var(--kulv-surface-muted, #EFE6D4)',
                color: 'var(--kulv-text, #2A2E24)',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                cursor: 'pointer'
              }}
            >
              <BookOpen size={18} color="var(--kulv-primary, #4F6B45)" style={{ flexShrink: 0 }} aria-hidden="true" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                  {isEn ? 'Garden Journal' : 'Aiapäevik'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--kulv-text-muted, #5F675A)' }}>
                  {isEn ? 'Observations, photos & harvest logs' : 'Vaatlused, fotod ja saagiandmed'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => runAndClose(() => onNavigate('blog'))}
              data-testid="more_nav_blog"
              aria-current={currentScreen === 'blog' ? 'page' : undefined}
              style={{
                minHeight: '48px',
                padding: '10px 14px',
                borderRadius: '12px',
                border:
                  currentScreen === 'blog'
                    ? '1px solid var(--kulv-primary, #4F6B45)'
                    : '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor:
                  currentScreen === 'blog'
                    ? 'var(--kulv-primary-soft, #E2ECE3)'
                    : 'var(--kulv-surface-muted, #EFE6D4)',
                color: 'var(--kulv-text, #2A2E24)',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                cursor: 'pointer'
              }}
            >
              <Newspaper size={18} color="var(--kulv-primary, #4F6B45)" style={{ flexShrink: 0 }} aria-hidden="true" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                  {isEn ? 'Guides & Articles' : 'Juhendid ja lood'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--kulv-text-muted, #5F675A)' }}>
                  {isEn ? 'Nordic growing advice & seasonal tips' : 'Põhjamaised kasvatusnipid ja artiklid'}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Section 2: Field Tools */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--kulv-text-muted, #5F675A)',
              padding: '0 4px'
            }}
          >
            {isEn ? 'Field Tools' : 'Aiatööriistad'}
          </div>
          <div className="kulv-more-tools-grid">
            <button
              type="button"
              onClick={() => runAndClose(onOpenSoilRecipes)}
              data-testid="more_action_soil_recipes"
              style={{
                minHeight: '48px',
                padding: '10px 12px',
                borderRadius: '12px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                color: 'var(--kulv-text, #2A2E24)',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer'
              }}
            >
              <FlaskConical size={16} color="var(--kulv-primary, #4F6B45)" style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>{isEn ? 'Soil Recipes' : 'Mullaretseptid'}</span>
            </button>

            <button
              type="button"
              onClick={() => runAndClose(onOpenGrowTent)}
              data-testid="more_action_grow_tent"
              style={{
                minHeight: '48px',
                padding: '10px 12px',
                borderRadius: '12px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                color: 'var(--kulv-text, #2A2E24)',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer'
              }}
            >
              <LampDesk size={16} color="var(--kulv-accent-strong, #8F3E14)" style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>{isEn ? 'Grow Tent' : 'Ettekasvatus'}</span>
            </button>

            <button
              type="button"
              onClick={() => runAndClose(onOpenBinder)}
              data-testid="more_action_print_binder"
              style={{
                minHeight: '48px',
                padding: '10px 12px',
                borderRadius: '12px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                color: 'var(--kulv-text, #2A2E24)',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer'
              }}
            >
              <Printer size={16} color="var(--kulv-primary, #4F6B45)" style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>{isEn ? 'Print Binder' : 'Prindi aiavihik'}</span>
            </button>

            <button
              type="button"
              onClick={() => runAndClose(onOpenTour)}
              data-testid="more_action_guided_tour"
              style={{
                minHeight: '48px',
                padding: '10px 12px',
                borderRadius: '12px',
                border: '1px solid var(--kulv-border, #C9BFA9)',
                backgroundColor: 'var(--kulv-surface, #FFFDF8)',
                color: 'var(--kulv-text, #2A2E24)',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer'
              }}
            >
              <Compass size={16} color="var(--kulv-primary, #4F6B45)" style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>{isEn ? '3-Step Tour' : '3-sammuline tuur'}</span>
            </button>
          </div>
        </div>

        {/* Section 3: Settings & Language */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            paddingTop: '12px',
            borderTop: '1px solid var(--kulv-border, #C9BFA9)'
          }}
        >
          <button
            type="button"
            onClick={onToggleLanguage}
            data-testid="more_action_language"
            style={{
              minHeight: '48px',
              padding: '10px 14px',
              borderRadius: '12px',
              border: '1px solid var(--kulv-border, #C9BFA9)',
              backgroundColor: 'var(--kulv-surface-muted, #EFE6D4)',
              color: 'var(--kulv-text, #2A2E24)',
              fontSize: '0.78rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer'
            }}
          >
            <Globe size={16} color="var(--kulv-primary, #4F6B45)" aria-hidden="true" />
            <span>{language === 'et' ? 'Keel: ET → EN' : 'Language: EN → ET'}</span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenSettings)}
            data-testid="more_action_settings"
            style={{
              flex: 1,
              minHeight: '48px',
              padding: '10px 16px',
              borderRadius: '12px',
              border: 'none',
              backgroundColor: 'var(--kulv-primary, #4F6B45)',
              color: 'var(--kulv-button-text, #FFFFFF)',
              fontSize: '0.8rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: 'pointer'
            }}
          >
            <Settings size={16} aria-hidden="true" />
            <span>{isEn ? 'Settings & Modes' : 'Seaded ja režiimid'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

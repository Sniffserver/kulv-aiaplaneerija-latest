import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { PublicLandingPricingScreen } from '../../screens/PublicLandingPricingScreen';
import { PrivacyStorageNoticeBar } from '../legal/PrivacyStorageNoticeBar';
import type { LegalTabId } from '../legal/EstonianLegalCenterModal';
import { lazyWithRetry } from '../../lib/lazyWithRetry';
import { syncSeoMetadata } from '../../lib/seoMetadata';
import { syncThemeColorMeta } from '../../lib/theme';
import { markLandingSeen, shouldShowFirstVisitLanding } from '../../lib/entitlements';

const EstonianLegalCenterModal = lazyWithRetry(() =>
  import('../legal/EstonianLegalCenterModal').then((m) => ({
    default: m.EstonianLegalCenterModal
  }))
);

export const FRESH_FROM_LANDING_SESSION_KEY = 'kulv_fresh_from_landing_v1';

function parsePublicSectionFromHash(rawHash: string): 'landing' | 'pricing' | null {
  const clean = rawHash.replace(/^#/, '').split('?')[0].toLowerCase();
  if (clean === 'landing' || clean === 'welcome') return 'landing';
  if (clean === 'pricing' || clean === 'hinnakiri' || clean === 'pro') return 'pricing';
  return null;
}

export function isInitialPublicLandingHash(rawHash: string): boolean {
  if (parsePublicSectionFromHash(rawHash)) return true;
  if (
    rawHash.startsWith('#share=') ||
    rawHash.startsWith('#checkout-return') ||
    rawHash === '#legal' ||
    rawHash === '#field'
  ) {
    return false;
  }
  return shouldShowFirstVisitLanding({ hash: rawHash });
}

function readInitialLanguage(): 'et' | 'en' {
  try {
    const cached = window.localStorage.getItem('kulv-lang');
    if (cached === 'et' || cached === 'en') return cached;
  } catch {
    // Ignore restricted storage
  }
  return 'et';
}

function readInitialDarkMode(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
    return true;
  }
  try {
    const cached = window.localStorage.getItem('kulv-theme');
    if (cached === 'dark') return true;
    if (cached === 'light') return false;
  } catch {
    // Ignore restricted storage
  }
  return false;
}

export interface PublicLandingBootstrapProps {
  onEnterPlanner: () => void;
}

export const PublicLandingBootstrap: React.FC<PublicLandingBootstrapProps> = ({
  onEnterPlanner
}) => {
  const [isFirstVisitLanding] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const rawHash = window.location.hash;
    return !parsePublicSectionFromHash(rawHash) && shouldShowFirstVisitLanding({ hash: rawHash });
  });
  const [publicView, setPublicView] = useState<'landing' | 'pricing'>(() => {
    if (typeof window === 'undefined') return 'landing';
    return parsePublicSectionFromHash(window.location.hash) ?? 'landing';
  });
  const [language, setLanguage] = useState<'et' | 'en'>(() => readInitialLanguage());
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => readInitialDarkMode());
  const [legalModalTab, setLegalModalTab] = useState<LegalTabId | null>(null);

  useEffect(() => {
    document.documentElement.lang = language;
    syncSeoMetadata(legalModalTab ? 'legal' : publicView, language);
  }, [language, publicView, legalModalTab]);

  useEffect(() => {
    const handleHashChange = () => {
      const rawHash = window.location.hash;
      if (rawHash === '#legal') {
        setLegalModalTab('privacy');
        return;
      }
      setLegalModalTab(null);
      const nextPublic = parsePublicSectionFromHash(rawHash);
      if (nextPublic) {
        setPublicView(nextPublic);
        return;
      }
      // Allow in-page anchor links within the landing page (e.g. #kulv-pricing-section)
      if (rawHash.startsWith('#kulv-')) {
        return;
      }
      if (rawHash === '' || rawHash === '#') {
        return;
      }
      onEnterPlanner();
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [onEnterPlanner]);

  const handleToggleLanguage = useCallback(() => {
    setLanguage((prev) => {
      const next = prev === 'et' ? 'en' : 'et';
      try {
        window.localStorage.setItem('kulv-lang', next);
      } catch {
        // Ignore storage restrictions
      }
      document.documentElement.lang = next;
      return next;
    });
  }, []);

  const handleToggleDarkMode = useCallback(() => {
    setIsDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        window.localStorage.setItem('kulv-theme', next ? 'dark' : 'light');
      } catch {
        // Ignore storage restrictions
      }
      syncThemeColorMeta(undefined, next);
      return next;
    });
  }, []);

  const handleEnterApp = useCallback(() => {
    markLandingSeen();
    if (isFirstVisitLanding) {
      try {
        window.sessionStorage.setItem(FRESH_FROM_LANDING_SESSION_KEY, '1');
      } catch {
        // Ignore restricted sessionStorage
      }
    }
    window.location.hash = '#home';
    onEnterPlanner();
  }, [isFirstVisitLanding, onEnterPlanner]);

  return (
    <>
      <PublicLandingPricingScreen
        language={language}
        isDarkMode={isDarkMode}
        initialSection={publicView === 'pricing' ? 'pricing' : 'top'}
        onEnterApp={handleEnterApp}
        onOpenLegal={(tab) => setLegalModalTab(tab)}
        onToggleLanguage={handleToggleLanguage}
        onToggleDarkMode={handleToggleDarkMode}
      />
      <PrivacyStorageNoticeBar
        language={language}
        onOpenLegal={(tab) => setLegalModalTab(tab)}
      />
      {legalModalTab !== null && (
        <Suspense fallback={null}>
          <EstonianLegalCenterModal
            isOpen={true}
            activeTab={legalModalTab}
            language={language}
            onSelectTab={(tab) => setLegalModalTab(tab)}
            onClose={() => {
              setLegalModalTab(null);
              if (window.location.hash === '#legal') {
                window.history.replaceState(null, '', `#${publicView}`);
              }
            }}
          />
        </Suspense>
      )}
    </>
  );
};

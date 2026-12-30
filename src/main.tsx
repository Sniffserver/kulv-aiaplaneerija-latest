import React from 'react';
import ReactDOM from 'react-dom/client';
import { z } from 'zod';
import type { EntityCategory, GardenEntity } from './types';
import { ScreenErrorBoundary } from './components/common/ScreenErrorBoundary';
import './index.css';

z.config({ jitless: true });

const PRELOAD_RELOAD_KEY = 'kulv_preload_error_reload';
const PRELOAD_RELOAD_COOLDOWN_MS = 8000;
const CSP_NONCE_PLACEHOLDER = '__KULV_CSP_NONCE__';

export interface EssentialModulesBundle {
  App: React.ComponentType;
  GardenProvider: React.ComponentType<{ children: React.ReactNode }>;
  useYardStore: typeof import('./stores/yardStore').useYardStore;
  cspNonce: string | null;
}

export function getRuntimeCspNonce(): string | null {
  if (typeof document === 'undefined') return null;

  const metaNonce =
    document.querySelector('meta[name="csp-nonce"]')?.getAttribute('content')?.trim() || null;
  const mainScript = document.getElementById('kulv-main-entry') as HTMLScriptElement | null;
  const scriptNonce =
    mainScript?.nonce?.trim() || mainScript?.getAttribute('nonce')?.trim() || null;

  if (metaNonce === CSP_NONCE_PLACEHOLDER || scriptNonce === CSP_NONCE_PLACEHOLDER) {
    throw new Error('Unreplaced CSP nonce placeholder detected in HTML entry');
  }

  if (metaNonce && scriptNonce && metaNonce !== scriptNonce) {
    throw new Error('CSP nonce mismatch between csp-nonce meta tag and main script element');
  }

  return metaNonce || scriptNonce || null;
}

function applyCspNonceToPreloadLinks(nonce: string | null): void {
  if (!nonce || typeof document === 'undefined') return;
  const links = document.querySelectorAll('link[rel="modulepreload"], link[rel="preload"][as="script"]');
  links.forEach((link) => {
    if (!link.getAttribute('nonce')) {
      link.setAttribute('nonce', nonce);
    }
  });
}

function attemptBoundedReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const lastReload = sessionStorage.getItem(PRELOAD_RELOAD_KEY);
    const now = Date.now();
    if (!lastReload || now - Number(lastReload) > PRELOAD_RELOAD_COOLDOWN_MS) {
      sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    // sessionStorage can throw in restricted privacy contexts
  }
  return false;
}

function renderPreloadRecoveryFallback(rootElement: HTMLElement | null, errorMessage: string): void {
  if (!rootElement || typeof document === 'undefined') return;
  rootElement.replaceChildren();

  const wrapper = document.createElement('div');
  wrapper.setAttribute('role', 'alert');
  wrapper.className =
    'min-h-screen flex items-center justify-center p-6 bg-[#F7F1E8] text-[#2A2E24] dark:bg-[#131914] dark:text-[#EDF0E8]';

  const card = document.createElement('div');
  card.className =
    'max-w-md w-full rounded-2xl border border-[#C9BFA9] dark:border-[#303B32] bg-[#FAF6EE] dark:bg-[#1C241E] p-6 shadow-sm space-y-4';

  const title = document.createElement('h1');
  title.className = 'text-xl font-semibold';
  title.textContent = 'Rakenduse moodulite laadimine ebaõnnestus';

  const body = document.createElement('p');
  body.className = 'text-sm opacity-80';
  body.textContent =
    'Üks vajalikest rakenduse moodulitest ei vastanud oodatud kujul. Palun värskenda lehte.';

  const details = document.createElement('p');
  details.className = 'text-xs font-mono opacity-60 break-words';
  details.textContent = errorMessage;

  const button = document.createElement('button');
  button.type = 'button';
  button.className =
    'px-4 py-2 rounded-lg bg-[#2D5016] text-white text-sm font-medium cursor-pointer';
  button.textContent = 'Laadi uuesti / Reload';
  button.addEventListener('click', () => {
    window.location.reload();
  });

  card.append(title, body, details, button);
  wrapper.appendChild(card);
  rootElement.appendChild(wrapper);
}

export async function validateEssentialModules(): Promise<EssentialModulesBundle> {
  if (typeof document === 'undefined' || !document.getElementById('root')) {
    throw new Error('Root mount element #root is unavailable');
  }

  const cspNonce = getRuntimeCspNonce();
  applyCspNonceToPreloadLinks(cspNonce);

  const [
    typesMod,
    translationsMod,
    storageDbMod,
    yardStoreMod,
    gardenContextMod,
    appMod
  ] = await Promise.all([
    import('./types'),
    import('./i18n/translations'),
    import('./logic/storageDb'),
    import('./stores/yardStore'),
    import('./context/GardenContext'),
    import('./App')
  ]);

  if (!typesMod || typeof typesMod !== 'object') {
    throw new Error('Essential module ./types failed validation');
  }
  if (!translationsMod?.TRANSLATIONS || typeof translationsMod.TRANSLATIONS !== 'object') {
    throw new Error('Essential module ./i18n/translations missing TRANSLATIONS export');
  }
  if (
    typeof storageDbMod?.getStoredItem !== 'function' ||
    typeof storageDbMod?.setStoredItem !== 'function'
  ) {
    throw new Error('Essential module ./logic/storageDb missing storage exports');
  }
  if (typeof yardStoreMod?.useYardStore !== 'function') {
    throw new Error('Essential module ./stores/yardStore missing useYardStore export');
  }
  if (typeof gardenContextMod?.GardenProvider !== 'function') {
    throw new Error('Essential module ./context/GardenContext missing GardenProvider export');
  }
  if (typeof appMod?.App !== 'function') {
    throw new Error('Essential module ./App missing App export');
  }

  return {
    App: appMod.App,
    GardenProvider: gardenContextMod.GardenProvider,
    useYardStore: yardStoreMod.useYardStore,
    cspNonce
  };
}

interface KulvBenchmarkWindow extends Window {
  __useYardStore?: typeof import('./stores/yardStore').useYardStore;
  __loadBenchmarkPlan?: (count: number) => number;
}

function registerBenchmarkGlobals(
  useYardStore: typeof import('./stores/yardStore').useYardStore
): void {
  if (typeof window === 'undefined') return;

  const benchWindow = window as KulvBenchmarkWindow;
  benchWindow.__useYardStore = useYardStore;
  benchWindow.__loadBenchmarkPlan = (count: number) => {
    const categories: EntityCategory[] = [
      'bed',
      'structure',
      'tree',
      'shrub',
      'hedge',
      'path',
      'water',
      'furniture'
    ];
    const entities: GardenEntity[] = [];
    for (let i = 0; i < count; i++) {
      const category = categories[i % categories.length];
      const col = i % 15;
      const row = Math.floor(i / 15);
      const x = col * 3.5 + (i % 3) * 0.5;
      const y = row * 3.5 + (i % 2) * 0.5;
      entities.push({
        id: `bench_${i}`,
        name: `Aiaobjekt ${i}`,
        category,
        subType: category === 'bed' ? 'raisedBed' : category === 'tree' ? 'apple_tree' : 'custom',
        x,
        y,
        rotation: (i * 15) % 360,
        shapeType: category === 'tree' ? 'circle' : 'rectangle',
        width: category === 'structure' ? 4 : 1.5,
        length: category === 'structure' ? 6 : 2.5,
        heightM: category === 'structure' ? 3.5 : 0.4,
        shadowCasting: true,
        zIndex: i,
        createdAt: '2026-05-01',
        updatedAt: '2026-05-01',
        deletedAt: null
      });
    }
    const currentPlan = useYardStore.getState().plan;
    useYardStore.getState().setPlan({
      ...currentPlan,
      widthM: 60,
      lengthM: 80,
      entities
    });
    return entities.length;
  };
}

async function mountFullPlanner(root: ReactDOM.Root, rootElement: HTMLElement): Promise<void> {
  try {
    const [{ App, GardenProvider, useYardStore }, pwaMod, authMod, cloudSyncMod] = await Promise.all([
      validateEssentialModules(),
      import('./lib/pwa/registerSw'),
      import('./context/AuthContext'),
      import('./context/CloudSyncContext')
    ]);

    if (import.meta.env.DEV || import.meta.env.VITE_ENABLE_BENCHMARK === 'true') {
      registerBenchmarkGlobals(useYardStore);
    }

    if (document.readyState === 'complete') {
      pwaMod.initPwaLifecycle();
    } else {
      window.addEventListener('load', () => pwaMod.initPwaLifecycle(), { once: true });
    }

    const { AuthProvider } = authMod;
    const { CloudSyncProvider } = cloudSyncMod;

    root.render(
      <React.StrictMode>
        <ScreenErrorBoundary fullScreen>
          <AuthProvider>
            <GardenProvider>
              <CloudSyncProvider>
                <App />
              </CloudSyncProvider>
            </GardenProvider>
          </AuthProvider>
        </ScreenErrorBoundary>
      </React.StrictMode>
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[KÜLV] Pre-load module validation failed:', message);
    if (!attemptBoundedReload()) {
      renderPreloadRecoveryFallback(rootElement, message);
    }
  }
}

function isPublicLandingEntryHash(rawHash: string): boolean {
  const clean = rawHash.replace(/^#/, '').split('?')[0].toLowerCase();
  if (clean === 'landing' || clean === 'welcome' || clean === 'pricing' || clean === 'hinnakiri' || clean === 'pro') {
    return true;
  }
  if (
    rawHash.startsWith('#share=') ||
    rawHash.startsWith('#checkout-return') ||
    rawHash === '#legal' ||
    rawHash === '#field' ||
    clean === 'home' ||
    clean === 'garden' ||
    clean === 'plants' ||
    clean === 'calendar' ||
    clean === 'journal' ||
    clean === 'blog'
  ) {
    return false;
  }
  try {
    if (typeof window === 'undefined') return false;
    const landingSeen = window.localStorage.getItem('kulv_landing_seen_v1');
    if (landingSeen === '1' || landingSeen === 'true') return false;
    const existingKeys = [
      'kulv_beds',
      'kulv_tasks',
      'kulv_journal',
      'kulv_settings',
      'kulv_onboarding_prefs_v1',
      'kulv_verified_plan_v1'
    ];
    for (const key of existingKeys) {
      const value = window.localStorage.getItem(key);
      if (value && value.trim().length > 2) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function bootstrapApp(): Promise<void> {
  if (typeof window !== 'undefined') {
    window.addEventListener('vite:preloadError', (event: Event) => {
      console.warn('[KÜLV] Vite preload error intercepted:', event);
      attemptBoundedReload();
    });
  }

  const rootElement = typeof document !== 'undefined' ? document.getElementById('root') : null;
  if (!rootElement) return;

  const root = ReactDOM.createRoot(rootElement);

  try {
    const cspNonce = getRuntimeCspNonce();
    applyCspNonceToPreloadLinks(cspNonce);

    const rawHash = typeof window !== 'undefined' ? window.location.hash : '';
    if (isPublicLandingEntryHash(rawHash)) {
      const [{ PublicLandingBootstrap }, pwaMod] = await Promise.all([
        import('./components/public/PublicLandingBootstrap'),
        import('./lib/pwa/registerSw')
      ]);

      if (document.readyState === 'complete') {
        pwaMod.initPwaLifecycle();
      } else {
        window.addEventListener('load', () => pwaMod.initPwaLifecycle(), { once: true });
      }

      let plannerMounting = false;
      const enterPlanner = () => {
        if (plannerMounting) return;
        plannerMounting = true;
        void mountFullPlanner(root, rootElement);
      };

      root.render(
        <React.StrictMode>
          <ScreenErrorBoundary fullScreen>
            <PublicLandingBootstrap onEnterPlanner={enterPlanner} />
          </ScreenErrorBoundary>
        </React.StrictMode>
      );
      return;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[KÜLV] Public landing fast-path failed, falling back to full bootstrap:', message);
  }

  await mountFullPlanner(root, rootElement);
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  void bootstrapApp();
}

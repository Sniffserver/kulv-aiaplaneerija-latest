import { persistenceCoordinator } from '../../services/persistenceCoordinator';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

export interface PwaLifecycleState {
  updateAvailable: boolean;
  isUpdating: boolean;
  canInstall: boolean;
  isStandalone: boolean;
  isIOS: boolean;
  isOnline: boolean;
}

type Listener = (state: PwaLifecycleState) => void;

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
const MIN_UPDATE_CHECK_GAP_MS = 60 * 1000; // 1 minute throttle
const FLUSH_BEFORE_UPDATE_TIMEOUT_MS = 4_000;
const RELOAD_GUARD_KEY = 'kulv_sw_last_reload_ms';
const RELOAD_GUARD_WINDOW_MS = 5_000;

export class PwaLifecycleController {
  private registration: ServiceWorkerRegistration | null = null;
  private deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
  private updateAvailable = false;
  private isUpdating = false;
  private isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private initialized = false;
  private reloading = false;
  private hadController = false;
  private lastUpdateCheckMs = 0;
  private updateTimer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<Listener>();
  private cleanupHandlers: Array<() => void> = [];

  getState(): PwaLifecycleState {
    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)').matches ||
        Boolean((window.navigator as { standalone?: boolean }).standalone));

    const isIOS =
      typeof navigator !== 'undefined' &&
      /iphone|ipad|ipod/i.test(navigator.userAgent || '');

    return {
      updateAvailable: this.updateAvailable,
      isUpdating: this.isUpdating,
      canInstall: Boolean(this.deferredInstallPrompt) && !isStandalone,
      isStandalone,
      isIOS: isIOS && !isStandalone,
      isOnline: this.isOnline
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  private markUpdateReady(): void {
    if (!this.updateAvailable) {
      this.updateAvailable = true;
      this.emit();
    }
  }

  private triggerSafeReload(): void {
    if (this.reloading || typeof window === 'undefined') return;

    try {
      if (typeof sessionStorage !== 'undefined') {
        const lastReload = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
        if (Number.isFinite(lastReload) && Date.now() - lastReload < RELOAD_GUARD_WINDOW_MS) {
          return;
        }
        sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
      }
    } catch {
      // Ignore storage access failures in private contexts
    }

    this.reloading = true;
    window.location.reload();
  }

  init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      this.deferredInstallPrompt = event as BeforeInstallPromptEvent;
      this.emit();
    };

    const handleAppInstalled = () => {
      this.deferredInstallPrompt = null;
      this.emit();
    };

    const handleOnline = () => {
      this.isOnline = true;
      this.emit();
      void this.checkForUpdates();
    };

    const handleOffline = () => {
      this.isOnline = false;
      this.emit();
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void this.checkForUpdates();
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    this.cleanupHandlers.push(() => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    });

    // Only register Service Worker in production builds (never interfere with Vite dev server)
    if (!import.meta.env.DEV && 'serviceWorker' in navigator) {
      void this.registerServiceWorker();
    }
  }

  /**
   * Checks for a waiting/newer service worker (throttled to avoid excessive network checks).
   */
  async checkForUpdates(force = false): Promise<void> {
    if (!this.registration || !this.isOnline) return;
    const now = Date.now();
    if (!force && now - this.lastUpdateCheckMs < MIN_UPDATE_CHECK_GAP_MS) {
      return;
    }
    this.lastUpdateCheckMs = now;
    try {
      await this.registration.update();
    } catch {
      // Offline or transient update check error
    }
  }

  /**
   * Returns true if the user currently has an open modal form or active text input,
   * so background service worker transitions never force-reload over unsaved edits.
   */
  public hasActiveFormSession(): boolean {
    if (typeof document === 'undefined') return false;
    const active = document.activeElement;
    if (
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLSelectElement
    ) {
      return true;
    }
    return Boolean(document.querySelector('[role="dialog"] form, [role="dialog"] input, [role="dialog"] textarea'));
  }

  /**
   * Handles service worker controller transitions.
   * Ignores initial first-visit claims (no prior controller) so new visitors are never
   * interrupted by an unexpected page reload, and defers automatic reloads when a form
   * is actively being edited.
   */
  public handleControllerChange(reloadFn: () => void = () => this.triggerSafeReload()): boolean {
    if (!this.hadController && !this.isUpdating) {
      this.hadController = true;
      return false;
    }
    if (!this.isUpdating && this.hasActiveFormSession()) {
      this.markUpdateReady();
      return false;
    }
    reloadFn();
    return true;
  }

  private async registerServiceWorker(): Promise<void> {
    try {
      const baseUrl = import.meta.env.BASE_URL || '/';
      const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
      const swUrl = `${normalizedBase}sw.js`;

      this.hadController = Boolean(navigator.serviceWorker.controller);

      const handleControllerChange = () => {
        this.handleControllerChange();
      };
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
      this.cleanupHandlers.push(() => {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      });

      const registration = await navigator.serviceWorker.register(swUrl, {
        scope: normalizedBase
      });
      this.attachRegistration(registration);

      this.updateTimer = setInterval(() => {
        void this.checkForUpdates();
      }, UPDATE_CHECK_INTERVAL_MS);
    } catch (error) {
      console.warn('[KÜLV] Service worker registration skipped:', error);
    }
  }

  /**
   * Attaches update listeners to a ServiceWorkerRegistration (exposed for deterministic testing).
   */
  public attachRegistration(registration: ServiceWorkerRegistration): void {
    this.registration = registration;

    const hasController =
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller);

    if (hasController) {
      this.hadController = true;
    }

    if (registration.waiting && hasController) {
      this.markUpdateReady();
    }

    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        const controlled =
          typeof navigator !== 'undefined' &&
          'serviceWorker' in navigator &&
          Boolean(navigator.serviceWorker.controller);
        if (installing.state === 'installed' && controlled) {
          this.markUpdateReady();
        }
      });
    });
  }

  /**
   * Flushes all pending garden persistence writes BEFORE activating the waiting service worker
   * so confirming an update can never discard uncommitted edits.
   */
  async applyUpdate(): Promise<void> {
    if (this.isUpdating) return;
    this.isUpdating = true;
    this.emit();

    try {
      await Promise.race([
        persistenceCoordinator.flushAll(),
        new Promise<void>((resolve) => {
          setTimeout(resolve, FLUSH_BEFORE_UPDATE_TIMEOUT_MS);
        })
      ]);
    } catch {
      // Proceed with update even if flush encounters an unexpected error
    }

    const waiting = this.registration?.waiting;
    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      this.triggerSafeReload();
    }
  }

  async triggerInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!this.deferredInstallPrompt) return 'unavailable';
    const promptEvent = this.deferredInstallPrompt;
    this.deferredInstallPrompt = null;
    this.emit();

    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    return outcome;
  }

  dismissInstallPrompt(): void {
    this.deferredInstallPrompt = null;
    this.emit();
  }

  dispose(): void {
    if (this.updateTimer) {
      clearInterval(this.updateTimer);
      this.updateTimer = null;
    }
    for (const cleanup of this.cleanupHandlers) {
      cleanup();
    }
    this.cleanupHandlers = [];
    this.initialized = false;
  }
}

export const pwaLifecycle = new PwaLifecycleController();

export function initPwaLifecycle(): void {
  pwaLifecycle.init();
}

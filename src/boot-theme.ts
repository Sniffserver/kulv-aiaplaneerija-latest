/**
 * KÜLV Pre-Paint Theme & Runtime Bootstrapper
 * Extracted from index.html to eliminate inline scripts and permit strict CSP: script-src 'self'
 */

// 1. Vite HMR error suppressor: Suppress harmless Vite HMR connection notices in preview/iframe
(function initHmrSuppressor() {
  if (typeof window === 'undefined') return;

  // Filter known benign Vite dev-server WebSocket messages in iframe environment
  const isViteWsNotice = (str: string) =>
    str.includes('failed to connect to websocket') ||
    str.includes('WebSocket closed without opened') ||
    str.includes('vite-hmr') ||
    str.includes('createWebSocketModuleRunnerTransport') ||
    str.includes('ws://') ||
    str.includes('wss://');

  const extractArgMessage = (arg: unknown): string => {
    if (typeof arg === 'string') return arg;
    if (arg && typeof arg === 'object' && 'message' in arg) {
      const msg = (arg as { message?: unknown }).message;
      return typeof msg === 'string' ? msg : '';
    }
    return '';
  };

  const originalConsoleError = console.error;
  console.error = function (...args: unknown[]) {
    const text = args.map(extractArgMessage).join(' ');
    if (isViteWsNotice(text)) {
      return;
    }
    originalConsoleError.apply(console, args);
  };

  const originalConsoleWarn = console.warn;
  console.warn = function (...args: unknown[]) {
    const text = args.map(extractArgMessage).join(' ');
    if (isViteWsNotice(text)) {
      return;
    }
    originalConsoleWarn.apply(console, args);
  };

  window.addEventListener(
    'error',
    (event) => {
      const filename = event?.filename || '';
      const message = typeof event?.message === 'string' ? event.message : '';
      if (
        filename.includes('@vite/client') ||
        isViteWsNotice(message) ||
        isViteWsNotice(filename)
      ) {
        event.preventDefault();
        event.stopImmediatePropagation?.();
      }
    },
    true
  );

  window.addEventListener('unhandledrejection', (event) => {
    const reasonStr = event?.reason ? String(event.reason?.message || event.reason) : '';
    if (isViteWsNotice(reasonStr)) {
      event.preventDefault();
      event.stopImmediatePropagation?.();
    }
  });

  // Safely stub Vite HMR WebSocket connections using Object.defineProperty (avoids strict-mode
  // TypeError on getter-only window.WebSocket in Firefox / iframe sandboxes)
  try {
    if (typeof window.WebSocket === 'function' && typeof Proxy === 'function') {
      const OrigWS = window.WebSocket;
      const wsDesc = Object.getOwnPropertyDescriptor(window, 'WebSocket');
      if (!wsDesc || wsDesc.configurable) {
        const WrappedWS = new Proxy(OrigWS, {
          construct(target, args, newTarget) {
            const urlStr = String(args[0] ?? '');
            const protocols = args[1];
            const isHmr =
              protocols === 'vite-hmr' ||
              (Array.isArray(protocols) && protocols.includes('vite-hmr')) ||
              urlStr.includes('token=') ||
              urlStr.includes('vite-hmr');
            if (isHmr) {
              const listeners: Record<string, Array<(ev: Event) => void>> = {};
              const ws = {
                readyState: 1,
                OPEN: 1,
                CLOSED: 3,
                CLOSING: 2,
                CONNECTING: 0,
                url: urlStr,
                protocol: 'vite-hmr',
                addEventListener: (event: string, fn: (ev: Event) => void) => {
                  listeners[event] = listeners[event] || [];
                  listeners[event].push(fn);
                  if (event === 'open') {
                    setTimeout(() => fn(new Event('open')), 0);
                  }
                },
                removeEventListener: (event: string, fn: (ev: Event) => void) => {
                  if (listeners[event]) {
                    listeners[event] = listeners[event].filter((f) => f !== fn);
                  }
                },
                dispatchEvent: () => true,
                send: () => {},
                close: () => {
                  ws.readyState = 3;
                }
              };
              return ws as unknown as WebSocket;
            }
            return Reflect.construct(target, args, newTarget);
          }
        });
        Object.defineProperty(window, 'WebSocket', {
          value: WrappedWS,
          writable: true,
          configurable: true
        });
      }
    }
  } catch {
    // WebSocket may be non-configurable in restricted sandboxes; error listeners above still filter notices
  }

  // Ensure stale service workers from any past session do not intercept Vite dev modules
  if (
    import.meta.env?.DEV &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator
  ) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        for (const reg of registrations) {
          reg.unregister();
        }
      })
      .catch(() => {});
  }
})();


// 2. Pre-paint theme & palette bootstrapper: prevent layout shift and flash of unstyled content
(function initBootTheme() {
  if (typeof window === 'undefined') return;

  try {
    const cachedTheme = localStorage.getItem('kulv-theme');
    // Stock theme default is the warm cream botanical theme (light mode).
    // Dark mode is only activated if the user explicitly chose 'dark' previously.
    const shouldUseDark = cachedTheme === 'dark';
    document.documentElement.classList.toggle('dark', shouldUseDark);

    const paletteOptions = ['meadow', 'kulv', 'gruvbox', 'catppuccin'];
    const cachedPalette = localStorage.getItem('kulv-palette');
    const palette =
      cachedPalette && paletteOptions.includes(cachedPalette) ? cachedPalette : 'meadow';
    document.documentElement.dataset.palette = palette;

    const paletteThemeColors: Record<string, { light: string; dark: string }> = {
      meadow: { light: '#F7F1E8', dark: '#131914' },
      kulv: { light: '#F7F1E8', dark: '#131914' },
      gruvbox: { light: '#FBF1C7', dark: '#282828' },
      catppuccin: { light: '#EFF1F5', dark: '#1E1E2E' }
    };

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor && paletteThemeColors[palette]) {
      themeColor.setAttribute(
        'content',
        paletteThemeColors[palette][shouldUseDark ? 'dark' : 'light']
      );
    }

    const rawComfort = localStorage.getItem('kulv_comfort_prefs_v1');
    if (rawComfort) {
      const parsedComfort = JSON.parse(rawComfort) as {
        easyReadMode?: boolean;
        reducedMotion?: boolean;
        calmFocusMode?: boolean;
      };
      document.documentElement.dataset.easyRead = parsedComfort.easyReadMode ? 'true' : 'false';
      document.documentElement.dataset.reducedMotion = parsedComfort.reducedMotion ? 'true' : 'false';
      document.documentElement.dataset.calmFocus = parsedComfort.calmFocusMode ? 'true' : 'false';
    }
  } catch {
    // Storage can be blocked in privacy modes; fallback to stock cream botanical theme
    document.documentElement.classList.remove('dark');
    document.documentElement.dataset.palette = 'meadow';
  }
})();

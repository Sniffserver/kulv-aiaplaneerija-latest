// KÜLV Progressive Web App Service Worker
// Architecture: Multi-tier caching with dedicated strategies per resource category:
// - App Shell & Navigation: NetworkFirst with offline cache fallback
// - Hashed static assets (/assets/*): CacheFirst (immutable content hashes)
// - Static assets (icons, fonts, images): CacheFirst
// - Weather API (Open-Meteo): NetworkFirst with offline cache fallback
// - Backend API (/api/*) & Home Assistant: NetworkOnly (strictly bypass cache)

// The production build stamps this ID from dist/index.html and dist/precache-manifest.json.
// Each installed worker therefore writes only to its own cache namespace. If install
// fails, the active worker keeps serving the previous, complete cache set.
const BUILD_ID_TOKEN = '__KULV_BUILD_ID__';
const BUILD_ID = BUILD_ID_TOKEN.startsWith('__') ? 'dev' : BUILD_ID_TOKEN;

const CACHE_NAMES = {
  APP_SHELL: `kulv-app-shell-${BUILD_ID}`,
  ASSETS: `kulv-assets-${BUILD_ID}`,
  STATIC: `kulv-static-${BUILD_ID}`,
  WEATHER: `kulv-weather-${BUILD_ID}`,
};

let swWeatherCooldownUntil = 0;
const NAVIGATION_NETWORK_TIMEOUT_MS = 3500;
const WEATHER_NETWORK_TIMEOUT_MS = 5000;

async function fetchWithTimeout(request, timeoutMs) {
  if (typeof AbortController === 'undefined') {
    return fetch(request);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function parseSwRetryAfterMs(headerValue) {
  const fallbackMs = 60 * 1000;
  if (!headerValue) return fallbackMs;
  const trimmed = String(headerValue).trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(15 * 60 * 1000, Math.max(1000, Math.round(seconds * 1000)));
  }
  const parsedDate = Date.parse(trimmed);
  if (Number.isFinite(parsedDate)) {
    const delta = parsedDate - Date.now();
    if (delta > 0) return Math.min(15 * 60 * 1000, Math.max(1000, delta));
  }
  return fallbackMs;
}

// CacheStorage is shared by all apps on an origin. Own only these exact namespaces;
// a broad "kulv-" prefix can accidentally delete offline data owned by another app.
const OWNED_CACHE_PREFIXES = [
  'kulv-app-shell-',
  'kulv-assets-',
  'kulv-static-',
  'kulv-weather-',
];

// Avoid a global CacheStorage search for app resources: it can see a partially populated
// cache from an installing worker. Limit every lookup to the namespace of this worker.
async function matchInCache(cacheName, request, options) {
  const cache = await caches.open(cacheName);
  return cache.match(request, options);
}

const MAX_WEATHER_CACHE_ENTRIES = 25;

async function pruneCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.slice(0, keys.length - maxEntries);
  await Promise.all(excess.map((req) => cache.delete(req)));
}

async function matchCurrentCaches(request, options) {
  for (const cacheName of Object.values(CACHE_NAMES)) {
    const response = await matchInCache(cacheName, request, options);
    if (response) return response;
  }
  return undefined;
}

const SCOPE = self.registration ? self.registration.scope : '/';

// Critical core precache required for offline bootstrap
const CRITICAL_PRECACHE_URLS = [
  SCOPE,
  new URL('index.html', SCOPE).toString(),
  new URL('manifest.json', SCOPE).toString(),
  new URL('icon.svg', SCOPE).toString(),
  new URL('precache-manifest.json', SCOPE).toString(),
];

// Secondary icon assets aligned with manifest.json and index.html
const SECONDARY_APP_SHELL_URLS = [
  new URL('pwa-192x192.png', SCOPE).toString(),
  new URL('pwa-512x512.png', SCOPE).toString(),
  new URL('pwa-maskable-512x512.png', SCOPE).toString(),
  new URL('apple-touch-icon.png', SCOPE).toString(),
];

// 1. Install Phase: Precache essential App Shell & build asset manifest
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAMES.APP_SHELL).then(async (shellCache) => {
      // 1. First ensure critical app shell URLs are cached
      // A worker without the shell or its JavaScript chunks is not a usable offline worker.
      // Fail installation atomically so the currently active worker remains available.
      await shellCache.addAll(CRITICAL_PRECACHE_URLS);

      // Precache build-generated JavaScript & CSS chunks from precache-manifest.json
      // In stamped production builds (BUILD_ID !== 'dev'), missing or broken manifest/chunks
      // MUST fail installation atomically so the previously active worker stays in control.
      const isProductionBuild = BUILD_ID !== 'dev';
      try {
        const manifestUrl = new URL('precache-manifest.json', SCOPE).toString();
        const manifestResp = await fetch(manifestUrl, { cache: 'no-store' });
        if (!manifestResp.ok) {
          throw new Error(`Precache manifest returned HTTP ${manifestResp.status}`);
        }
        const files = await manifestResp.json();
        if (!Array.isArray(files)) {
          throw new Error('Precache manifest is not a valid JSON array');
        }

        const validAssets = files.filter(
          (file) =>
            typeof file === 'string' &&
            file.startsWith('assets/') &&
            (file.endsWith('.js') || file.endsWith('.css'))
        );
        const validFonts = files.filter(
          (file) =>
            typeof file === 'string' &&
            file.startsWith('fonts/') &&
            file.endsWith('.woff2')
        );

        if (isProductionBuild && validAssets.length === 0) {
          throw new Error('Production precache manifest contains no hashed JS/CSS assets');
        }

        if (validAssets.length > 0) {
          const assetUrls = validAssets.map((file) => new URL(file, SCOPE).toString());
          const assetCache = await caches.open(CACHE_NAMES.ASSETS);
          await assetCache.addAll(assetUrls);
        }
        if (validFonts.length > 0) {
          const fontUrls = validFonts.map((file) => new URL(file, SCOPE).toString());
          const staticCache = await caches.open(CACHE_NAMES.STATIC);
          await staticCache.addAll(fontUrls);
        }
      } catch (manifestErr) {
        if (isProductionBuild) {
          console.error('[SW] Atomic production precache failed; aborting worker install:', manifestErr);
          throw manifestErr;
        }
        console.warn('[SW] Notice: Precache manifest not populated in dev mode:', manifestErr);
      }

      // 3. Cache secondary icons in background
      try {
        await shellCache.addAll(SECONDARY_APP_SHELL_URLS);
      } catch (err) {
        console.warn('[SW] Secondary icon precache warning:', err);
      }
    })
  );
  // Do NOT skipWaiting automatically here; wait for user confirmation via SKIP_WAITING message
});

// 2. Activate Phase: Purge obsolete legacy KÜLV caches (scoped to kulv- prefix)
self.addEventListener('activate', (event) => {
  const currentCaches = Object.values(CACHE_NAMES);
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          // Remove only known KÜLV cache namespaces, not unrelated caches with similar names.
          const isOwnedCache = OWNED_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix));
          if (isOwnedCache && !currentCaches.includes(key)) {
            console.log('[SW] Purging outdated KÜLV cache:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// 3. User-controlled update lifecycle & version inspection
self.addEventListener('message', (event) => {
  if (!event.data || typeof event.data !== 'object') return;
  if (event.data.type === 'SKIP_WAITING') {
    console.log('[SW] Received SKIP_WAITING command, activating new service worker.');
    self.skipWaiting();
  } else if (event.data.type === 'GET_VERSION') {
    const payload = { type: 'SW_VERSION', buildId: BUILD_ID };
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage(payload);
    } else if (event.source && typeof event.source.postMessage === 'function') {
      event.source.postMessage(payload);
    }
  }
});

// 4. Fetch Strategy Dispatcher
self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Never intercept Vite dev server modules, dependency pre-bundles, or HMR endpoints
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/src/') ||
      url.pathname.startsWith('/node_modules/') ||
      url.pathname.startsWith('/@vite/') ||
      url.pathname.startsWith('/@fs/') ||
      url.pathname.startsWith('/@id/') ||
      url.pathname === '/__vite_ping' ||
      url.pathname.endsWith('.ts') ||
      url.pathname.endsWith('.tsx') ||
      url.pathname.endsWith('.mts') ||
      url.searchParams.has('v') ||
      url.searchParams.has('t'))
  ) {
    return;
  }

  // Strategy E: NetworkOnly for backend APIs, health/SEO probes, Firebase/Auth, and Home Assistant
  // Never cache API sync state, auth tokens, Firestore traffic, sensors, or server probes
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/go/') ||
    url.pathname === '/health' ||
    url.pathname === '/readyz' ||
    url.pathname === '/robots.txt' ||
    url.pathname === '/sitemap.xml' ||
    url.hostname.includes('homeassistant') ||
    url.port === '8123' ||
    url.hostname.endsWith('.firebaseapp.com') ||
    url.hostname === 'firestore.googleapis.com' ||
    url.hostname === 'identitytoolkit.googleapis.com' ||
    url.hostname === 'securetoken.googleapis.com' ||
    url.hostname === 'firebaseinstallations.googleapis.com' ||
    url.hostname === 'firebase.googleapis.com' ||
    url.hostname === 'accounts.google.com' ||
    url.hostname === 'apis.google.com'
  ) {
    return; // Pass through directly to network
  }

  // Strategy D: Weather API (Open-Meteo) -> NetworkFirst with 429 cooldown & offline/stale cache fallback
  if (url.hostname === 'open-meteo.com' || url.hostname.endsWith('.open-meteo.com')) {
    event.respondWith(
      (async () => {
        const now = Date.now();
        if (now < swWeatherCooldownUntil) {
          const cached = await matchInCache(CACHE_NAMES.WEATHER, event.request);
          if (cached) return cached;
          const retrySeconds = Math.max(1, Math.ceil((swWeatherCooldownUntil - now) / 1000));
          return new Response(JSON.stringify({ rateLimited: true, error: 'Rate limit cooldown active' }), {
            status: 429,
            headers: {
              'Content-Type': 'application/json',
              'Retry-After': String(retrySeconds),
            },
          });
        }

        try {
          const response = await fetchWithTimeout(event.request, WEATHER_NETWORK_TIMEOUT_MS);
          if (response && response.status === 200) {
            swWeatherCooldownUntil = 0;
            const clone = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAMES.WEATHER).then((cache) => {
                return cache.put(event.request, clone).then(() =>
                  pruneCache(CACHE_NAMES.WEATHER, MAX_WEATHER_CACHE_ENTRIES)
                );
              })
            );
            return response;
          }

          if (response && (response.status === 429 || response.status >= 500)) {
            if (response.status === 429) {
              swWeatherCooldownUntil = Date.now() + parseSwRetryAfterMs(response.headers.get('retry-after'));
            }
            const cached = await matchInCache(CACHE_NAMES.WEATHER, event.request);
            if (cached) return cached;
          }

          return response;
        } catch {
          const cached = await matchInCache(CACHE_NAMES.WEATHER, event.request);
          if (cached) return cached;
          return new Response(JSON.stringify({ offline: true, error: 'Offline' }), {
            headers: { 'Content-Type': 'application/json' },
            status: 503,
          });
        }
      })()
    );
    return;
  }

  // Local fonts (/fonts/*) -> CacheFirst
  if (url.pathname.includes('/fonts/')) {
    event.respondWith(
      matchInCache(CACHE_NAMES.STATIC, event.request, { ignoreVary: true }).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            event.waitUntil(
              caches.open(CACHE_NAMES.STATIC).then((cache) => cache.put(event.request, clone))
            );
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // Cross-origin static assets: Google Fonts ONLY -> CacheFirst
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      matchInCache(CACHE_NAMES.STATIC, event.request, { ignoreVary: true }).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAMES.STATIC).then((cache) => cache.put(event.request, clone))
            );
          }
          return response;
        }).catch(() => cached);
      })
    );
    return;
  }

  // Same-origin requests:
  if (url.origin === self.location.origin) {
    // Strategy A: Network-first app-shell navigation with instant offline cache fallback.
    // Guarantees fresh deployments are picked up when online while keeping offline reloads rock-solid.
    if (event.request.mode === 'navigate') {
      event.respondWith(
        (async () => {
          try {
            const response = await fetchWithTimeout(event.request, NAVIGATION_NETWORK_TIMEOUT_MS);
            const contentType = (response.headers.get('content-type') || '').toLowerCase();
            if (
              response &&
              response.status === 200 &&
              response.type === 'basic' &&
              !response.redirected &&
              contentType.includes('text/html')
            ) {
              const reqClone = response.clone();
              const idxClone = response.clone();
              event.waitUntil(
                caches
                  .open(CACHE_NAMES.APP_SHELL)
                  .then((cache) =>
                    Promise.all([
                      cache.put(event.request, reqClone),
                      cache.put(new URL('index.html', SCOPE).toString(), idxClone)
                    ])
                  )
                  .catch(() => {})
              );
            }
            return response;
          } catch {
            const cachedNavigation = await matchInCache(CACHE_NAMES.APP_SHELL, event.request, { ignoreVary: true });
            if (cachedNavigation) return cachedNavigation;

            const cachedIndex = await matchInCache(CACHE_NAMES.APP_SHELL, new URL('index.html', SCOPE).toString());
            if (cachedIndex) return cachedIndex;

            const cachedScope = await matchInCache(CACHE_NAMES.APP_SHELL, SCOPE);
            if (cachedScope) return cachedScope;

            return new Response(
              'KÜLV on võrguühenduseta ja rakenduse vahemälu pole saadaval. / KÜLV is offline and the cached app shell is unavailable.',
              {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' },
              }
            );
          }
        })()
      );
      return;
    }

    // Strategy B: Hashed static assets & botanical illustrations (/assets/*) -> CacheFirst
    // These contain immutable content hashes or versioned botanical plate artwork
    if (url.pathname.includes('/assets/')) {
      event.respondWith(
        matchInCache(CACHE_NAMES.ASSETS, event.request, { ignoreVary: true }).then((cached) => {
          if (cached) return cached;
          return fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const clone = networkResponse.clone();
              event.waitUntil(
                caches
                  .open(CACHE_NAMES.ASSETS)
                  .then((cache) => cache.put(event.request, clone))
                  .catch(() => {})
              );
            }
            return networkResponse;
          }).catch(async () => {
            // Hashed assets & illustrations are immutable; ignore Vary differences when offline.
            const precached = await matchInCache(CACHE_NAMES.ASSETS, event.request, { ignoreVary: true });
            if (precached) return precached;
            return new Response('Offline asset unavailable: ' + url.pathname, {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            });
          });
        })
      );
      return;
    }

    // Strategy C: Other local static assets (icons, manifest, svgs) -> StaleWhileRevalidate
    event.respondWith(
      matchCurrentCaches(event.request, { ignoreVary: true }).then((cachedResponse) => {
        const fetchPromise = fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const clone = networkResponse.clone();
              event.waitUntil(
                caches
                  .open(CACHE_NAMES.STATIC)
                  .then((cache) => cache.put(event.request, clone))
                  .catch(() => {})
              );
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        event.waitUntil(fetchPromise.catch(() => {}));
        return cachedResponse || fetchPromise;
      })
    );
  }
});

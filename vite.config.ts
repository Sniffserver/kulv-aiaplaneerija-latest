import type { ServerResponse } from 'node:http';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  buildDevNonceCsp,
  createRequestSessionNonceStore,
  getModuleMimeType,
  injectNonceIntoHtml,
  isNonHtmlModuleOrAsset,
  resolveSrcModulePath,
  type RequestSessionNonceStore
} from './vite.helpers';

export {
  buildDevNonceCsp,
  createRequestSessionNonceStore,
  getModuleMimeType,
  injectNonceIntoHtml,
  isNonHtmlModuleOrAsset,
  resolveSrcModulePath,
  type RequestSessionNonceStore
};

function viteModuleMimePlugin(): Plugin {
  let hmrDisabled = false;
  const nonceStore = createRequestSessionNonceStore();
  const wrappedHtmlResponses = new WeakSet<ServerResponse>();

  return {
    name: 'vite-module-mime-and-nonce-csp',
    apply: 'serve',
    configResolved(config) {
      hmrDisabled = config.server.hmr === false;
    },
    transform(code, id) {
      if (
        hmrDisabled &&
        id.includes('vite/dist/client/client.mjs') &&
        code.includes('await wsTransport.connect(handlers);')
      ) {
        return {
          code: code.replace('await wsTransport.connect(handlers);', 'return;'),
          map: null
        };
      }
      return null;
    },
    configureServer(server) {
      const srcRoot = path.resolve(server.config.root, 'src');

      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url || '/';
        const queryIdx = rawUrl.indexOf('?');
        let pathname = queryIdx === -1 ? rawUrl : rawUrl.slice(0, queryIdx);
        const query = queryIdx === -1 ? '' : rawUrl.slice(queryIdx);

        res.setHeader('X-Content-Type-Options', 'nosniff');

        if (pathname.startsWith('/src/')) {
          const resolved = resolveSrcModulePath(srcRoot, pathname);
          if (resolved.status === 'malformed') {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('Malformed module path');
            return;
          }
          if (resolved.status === 'missing') {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(`Module not found: ${pathname}`);
            return;
          }
          if (resolved.resolvedPathname !== pathname) {
            pathname = resolved.resolvedPathname;
            req.url = `${pathname}${query}`;
          }
        }

        const expectedMime = getModuleMimeType(pathname);
        if (expectedMime) {
          // Bind nested module request to the active navigation session nonce if present
          nonceStore.getOrCreate(req, undefined, { isDocumentRequest: false });

          // Vite compiles CSS imported inside JS modules into JS unless ?direct is requested
          const isCssModuleImport =
            pathname.toLowerCase().endsWith('.css') && !query.includes('direct');
          if (!isCssModuleImport) {
            res.setHeader('Content-Type', expectedMime);
          }
          if (pathname.startsWith('/node_modules/.vite/deps/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'no-cache');
          }
          next();
          return;
        }

        if (isNonHtmlModuleOrAsset(pathname)) {
          nonceStore.getOrCreate(req, undefined, { isDocumentRequest: false });
          next();
          return;
        }

        // HTML entry / SPA route: cache nonce per request + navigation session and wrap stream once
        if (req.method === 'GET' || req.method === 'HEAD') {
          const requestNonce = nonceStore.getOrCreate(req, res, { isDocumentRequest: true });

          if (!wrappedHtmlResponses.has(res)) {
            wrappedHtmlResponses.add(res);
            const chunks: Buffer[] = [];
            const origEnd = res.end.bind(res);

            res.write = ((
              chunk: any,
              encodingOrCb?: BufferEncoding | ((error: Error | null | undefined) => void),
              cb?: (error: Error | null | undefined) => void
            ) => {
              if (chunk !== undefined && chunk !== null) {
                const enc = typeof encodingOrCb === 'string' ? encodingOrCb : 'utf8';
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
              }
              const callback = typeof encodingOrCb === 'function' ? encodingOrCb : cb;
              if (callback) callback(null);
              return true;
            }) as typeof res.write;

            res.end = ((
              chunk?: any,
              encodingOrCb?: BufferEncoding | (() => void),
              cb?: () => void
            ) => {
              if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
                const enc = typeof encodingOrCb === 'string' ? encodingOrCb : 'utf8';
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
              }
              const callback =
                typeof chunk === 'function'
                  ? chunk
                  : typeof encodingOrCb === 'function'
                    ? encodingOrCb
                    : cb;

              const bodyBuf = Buffer.concat(chunks);
              const contentType = String(res.getHeader('content-type') || '');
              if (contentType.includes('text/html')) {
                const stampedHtml = injectNonceIntoHtml(bodyBuf.toString('utf8'), requestNonce);
                const stampedBuf = Buffer.from(stampedHtml, 'utf8');
                res.removeHeader('Content-Length');
                res.setHeader('Content-Length', stampedBuf.length);
                res.setHeader('Cache-Control', 'no-store');
                res.setHeader('Content-Security-Policy', buildDevNonceCsp(requestNonce));
                return origEnd(stampedBuf, callback);
              }

              if (chunks.length > 0) {
                return origEnd(bodyBuf, callback);
              }
              return origEnd(callback);
            }) as typeof res.end;
          }
        }

        next();
      });

      // Post-middleware runs after Vite's module/static handlers and BEFORE viteHtmlFallbackMiddleware.
      // Reject missing dev modules/assets with 404 instead of falling back to index.html (text/html).
      return () => {
        server.middlewares.use((req, res, next) => {
          const rawUrl = req.url || '/';
          const pathname = rawUrl.split('?')[0];
          if (isNonHtmlModuleOrAsset(pathname)) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(`Module or asset not found: ${pathname}`);
            return;
          }
          next();
        });
      };
    }
  };
}

function viteBuildCspSanitizePlugin(): Plugin {
  const staticProdCsp = [
    "default-src 'self'",
    "script-src 'self' https://apis.google.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://api.open-meteo.com https://*.open-meteo.com",
    "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://apis.google.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ');

  return {
    name: 'vite-build-csp-sanitize',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const useStaticCsp = process.env.VITE_STATIC_CSP === 'true';
        const cleaned = html
          .replace(/\s*<meta\s+name="csp-nonce"\s+content="__KULV_CSP_NONCE__"\s*\/?>/gi, '')
          .replace(/\s*'nonce-__KULV_CSP_NONCE__'/g, '')
          .replace(/\s+nonce="__KULV_CSP_NONCE__"/g, '');
        return cleaned.replace(
          /\s*<meta\s+http-equiv="Content-Security-Policy"\s+content="[^"]*"\s*\/?>/gi,
          useStaticCsp
            ? `\n    <meta http-equiv="Content-Security-Policy" content="${staticProdCsp}" />`
            : ''
        );
      }
    }
  };
}

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [tailwindcss(), react(), viteModuleMimePlugin(), viteBuildCspSanitizePlugin()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: false,
    warmup: {
      clientFiles: [
        './src/main.tsx',
        './src/App.tsx',
        './src/components/ui/Sheet.tsx',
        './src/screens/GardenCanvasScreen.tsx',
        './src/screens/CalendarScreen.tsx',
        './src/screens/PlantsCatalogScreen.tsx',
        './src/screens/JournalScreen.tsx',
        './src/screens/BlogScreen.tsx'
      ]
    },
    headers: {
      'X-Content-Type-Options': 'nosniff'
    }
  },
  preview: {
    headers: {
      'X-Content-Type-Options': 'nosniff'
    }
  },
  resolve: {
    dedupe: ['react', 'react-dom']
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'lucide-react',
      'zustand',
      'zustand/middleware',
      'zustand/middleware/immer',
      'immer',
      'recharts',
      'rbush',
      'zod',
      'zundo'
    ]
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/firebase/') || id.includes('/node_modules/@firebase/')) {
            if (id.includes('/firestore') || id.includes('@firebase/firestore')) {
              return 'vendor-firebase-firestore';
            }
            if (id.includes('/auth') || id.includes('@firebase/auth')) {
              return 'vendor-firebase-auth';
            }
            return 'vendor-firebase-app';
          }
          if (
            id.includes('/node_modules/recharts/') ||
            id.includes('/node_modules/d3-') ||
            id.includes('/node_modules/victory-vendor/') ||
            id.includes('/node_modules/react-redux/') ||
            id.includes('/node_modules/@reduxjs/toolkit/') ||
            id.includes('/node_modules/redux/') ||
            id.includes('/node_modules/reselect/') ||
            id.includes('/node_modules/es-toolkit/') ||
            id.includes('/node_modules/decimal.js-light/') ||
            id.includes('/node_modules/react-is/')
          ) {
            return 'vendor-recharts';
          }
          if (id.includes('/node_modules/lucide-react/')) {
            return 'vendor-lucide';
          }
          if (
            id.includes('/node_modules/zustand/') ||
            id.includes('/node_modules/immer/') ||
            id.includes('/node_modules/zod/') ||
            id.includes('/node_modules/zundo/')
          ) {
            return 'vendor-state';
          }
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (
            id.includes('/src/assets/data/plants.json') ||
            id.includes('/src/data/defaultPlants.ts') ||
            id.includes('/src/data/kulvIllustrations.ts') ||
            id.includes('/src/logic/estonianRegions.ts')
          ) {
            return 'data-botanical';
          }
          if (
            id.includes('/src/logic/estonianFrostEngine.ts') ||
            id.includes('/src/logic/plantingTimelineScheduler.ts') ||
            id.includes('/src/logic/seedTransplantShoppingEngine.ts') ||
            id.includes('/src/logic/seedInventoryEngine.ts') ||
            id.includes('/src/logic/yardRotationAuditEngine.ts') ||
            id.includes('/src/logic/irrigationAdvisor.ts') ||
            id.includes('/src/logic/starterGardenPresets.ts') ||
            id.includes('/src/logic/cropRotationEngine.ts') ||
            id.includes('/src/logic/growingCycleEngine.ts') ||
            id.includes('/src/logic/automationEngine.ts') ||
            id.includes('/src/logic/plantingCalendar.ts') ||
            id.includes('/src/logic/gddEngine.ts') ||
            id.includes('/src/logic/seasonalActivityEngine.ts') ||
            id.includes('/src/logic/microclimateEngine.ts')
          ) {
            return 'logic-agronomy';
          }
        }
      }
    }
  }
});


# KÜLV Architecture Guide

> **Scope:** This document describes the existing KÜLV garden-planning application and its optional integrations. It does not define any new hardware module or invent electrical pin assignments.

## 1. Runtime overview and boundaries

KÜLV is strictly **local-first**. The core browser application remains completely useful without a network connection or running backend; IndexedDB (`src/logic/storageDb.ts`, `DB_VERSION = 1` key-value store `garden_store` with migration schema v3) is the authoritative, durable primary store for all garden objects, plans, tasks, diary notes, and custom plants.

```mermaid
flowchart TD
    User[Gardener] --> UI[React + TypeScript PWA]
    UI --> Hooks[Feature hooks and persistenceCoordinator]
    Hooks --> DB[(IndexedDB garden_store)]
    UI --> PWA[PWA update and offline shell]
    PWA --> SW[Service worker and versioned caches]
    UI -.-> NodeServer[Node.js Express 5 Server /server.ts/]
    NodeServer --> WeatherCache[In-Memory LRU/TTL Weather Cache]
    NodeServer --> UpstreamWeather[OpenWeatherMap API]
    NodeServer --> AI[Gemini Plant Clinic & Garden Advisor]
    NodeServer --> Billing[Montonio & MakeCommerce Billing]
    UI -.-> Firebase[(Optional Firebase Auth & Firestore Cloud Sync)]
```

### 1.1 Local-first PWA boundary
- **Authoritative state:** All active garden plans, planting history, bed configurations, seed inventory, soil care, and user diary records are stored in browser IndexedDB (`storageDb.ts`, schema version 3).
- **Offline operation:** The application shell, compiled code, styles, and primary fonts are pre-cached by the Service Worker (`public/sw.js`). A loss of internet connectivity never prevents the gardener from creating or editing beds, consulting planting calendars, or taking notes.
- **Data sovereignty:** No telemetry or user garden geometry is transmitted to external servers without an explicit user export, AI request, or authenticated Firebase Cloud Sync operation.

### 1.2 Node.js Express 5 server (`server.ts`)
In Node-hosted environments (e.g., Cloud Run / Docker `node:22-alpine`), `server.ts` provides a hardened Express 5 server that:
- Serves the static PWA build (`dist/`) with cached `index.html` SEO injection and strict production security headers (CSP `script-src 'self' https://apis.google.com`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, HSTS).
- Mediates weather requests via `/api/weather` to prevent leaking third-party API keys (`OPENWEATHER_API_KEY`) to the client.
- Provides Gemini AI endpoints (`/api/diagnose-plant`, `/api/garden-advisor`) with server-side monthly quota enforcement (`src/server/monthlyQuotaStore.ts`), Estonian bank-link billing (`/api/billing/*`, `/api/webhooks/montonio`, `/api/webhooks/makecommerce`), and affiliate redirects (`/go/store/:storeId`).
- Provides health and readiness endpoints for cloud orchestrators:
  - `GET /health`: Liveness probe returning `200 {"ok": true, "timestamp": ..., "version": "1.0.0", "environment": ...}`.
  - `GET /readyz`: Readiness probe verifying runtime status and presence of configuration without exposing secret values.
- Executes graceful shutdown handling `SIGTERM` and `SIGINT` signals by closing the listener, waiting for in-flight requests, and enforcing a maximum 10-second drain deadline.

### 1.3 Weather proxy caching and eviction boundary
To protect upstream weather rate limits, user privacy, and network bandwidth, the Node proxy implements an in-memory cache boundary:
- **Coordinate Privacy Rounding:** Client latitudes and longitudes are rounded to 2 decimal places (`Math.round(coord * 100) / 100`, ~1.1 km spatial bins) before both cache lookup and upstream OpenWeatherMap requests.
- **Cache TTL:** Weather records are retained for 5 minutes (`5 * 60 * 1000` ms), with stale fallback during upstream `429` cooldowns.
- **Eviction Boundary (`MAX_WEATHER_CACHE_SIZE = 500`):**
  - Upon inserting new entries, if the cache size reaches the maximum threshold, expired entries are cleaned up first.
  - If the cache remains at capacity after TTL cleanup, the oldest entries (LRU/FIFO) are evicted before inserting new entries.
- **Rate Limiting:** A dedicated rate limiter (`express-rate-limit`) permits 30 requests per 1 minute per trusted client IP (`req.ip`).

### 1.4 Home Assistant and device sync separation
- **Decoupled Architecture:** Live telemetry from Home Assistant or microcontrollers (ESP32) is treated strictly as an ephemeral auxiliary data stream.
- **Fault Tolerance:** If Home Assistant or the device telemetry endpoint becomes unavailable, times out, or returns corrupted data, the garden planner's local storage, geometry calculations, planting calendars, and UI remain 100% operational.
- **No Direct Hardware Coupling:** The browser client never opens raw socket or GPIO connections; any sensor observation is received through validated, typed schema payloads.

## 2. Browser data flow

1. `App.tsx` initializes the IndexedDB database and loads saved garden items, tasks, journal pages, settings, and custom plants.
2. Feature hooks own task, garden, journal, and settings changes.
3. The save coordinator exposes whether local changes are saving, saved, or still unsaved.
4. The browser uses IndexedDB for its local-first state. JSON import/export and the optional server are explicit portability/synchronization paths; the local saved indicator does not imply a server backup.
5. Heavy modules are lazy-loaded. The app shell and fingerprinted assets use the service worker's versioned caches so previously visited screens can work offline.

## 3. Theme state

The persisted setting `settings.theme` supports `light`, `dark`, and `system`.

- The header theme button saves an explicit light or dark preference to IndexedDB.
- A small local-storage value is only a startup hint to avoid a visible theme flash before IndexedDB opens; IndexedDB remains authoritative.
- When the saved preference is `system`, the app subscribes to operating-system theme changes.
- If browser storage is unavailable, the app can still apply the current-session theme; it must not claim that the preference was saved.

## 4. Optional Cloud Sync & Server Auth (Firebase)

Optional cross-device sync (`src/services/cloudSyncService.ts`) and read-only family sharing (`src/services/sharedGardenService.ts`) use Firebase Auth and Firestore when `firebase-applet-config.json` is configured. All client writes are validated by `firestore.rules` and remain strictly optional; local IndexedDB storage works 100% independently when signed out or offline.

When Firebase Admin credentials (`FIREBASE_SERVICE_ACCOUNT_JSON` or ADC) are configured on the Node server (`src/server/firebaseAdmin.ts`), the server verifies `Authorization: Bearer <idToken>` headers, binds checkout orders (`billingOrders/{merchantReference}`) and entitlement tokens (`sub` claim) to `ownerUid`, persists monthly AI quotas atomically in `aiQuotas/{namespace}_{bucketKey}` (`src/server/firestoreQuotaBackend.ts`), and writes `/users/{userId}/subscription/active` exclusively via the Admin SDK (`POST /api/billing/sync-subscription` and payment webhooks), while `firestore.rules` blocks direct client writes to `subscription/active`, `billingOrders`, and `aiQuotas`.

## 5. Change and verification boundaries

Keep future changes within the established React/Vite/TypeScript, IndexedDB (`storageDb.ts`), PWA, Express 5 (`server.ts`), and optional Firebase Firestore architecture unless a documented requirement justifies a migration.

Recommended local release checks:

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

## 6. Coordinate conventions and geometry types

- **Units:** Metric system exclusively. All geometry calculations operate in metres (`m`), areas in square metres (`m²`), volume in litres (`L`) or cubic metres (`m³`). Units conversion is kept strictly in the presentation/UI layer.
- **World Coordinate Space:** Origin `(0, 0)` is at the top-left of the yard bounds. X increases eastward/to the right; Y increases southward/downward.
- **Rotation:** Degrees clockwise (`0°` to `360°`), centered on the item's midpoint `(x + width/2, y + length/2)`.
- **GardenItem polygons:** Custom item vertices are item-local coordinates in metres, relative to the unrotated item origin `(0, 0)`. Rendering, placement, clearances, capacity and solar code convert them through the shared centre-based rotation transform. Yard-boundary vertices remain yard-world coordinates.
- **Polygon invariants:** Simple, non-self-intersecting polygons with at least 3 distinct vertices, non-zero area (> 1e-4 m²), and finite coordinates. Collision operations support concave simple polygons; touching edges are not treated as overlapping area.

## 7. Yard-plan storage and schema version

- **Canonical store:** db.yardPlans; the IndexedDB database schema is currently v10. YardPlan.schemaVersion records the format version used when the plan was written.
- **Fields:** id, name, boundary: Point2D[], northAngleDeg, unit: 'm', updatedAt, schemaVersion.
- **Compatibility mirror:** settings.yard is kept for current UI components and older backups, but the active yard is hydrated from the canonical plan after load or restore.
- **Coordinate convention:** yard polygons are stored in world coordinates; viewport width/length are extents from (0,0), not polygon bounding-box spans. Conversion helpers normalize non-zero legacy origins without translating saved garden objects.
- **Restore policy:** an omitted yardPlans section preserves existing canonical data; an explicit empty list is rebuilt from saved yard settings, the current local settings, or the documented 14×18 m default. This keeps the planner usable and makes the restore deterministic.
- **Scenario snapshots:** each scenario stores its own complete boundary and north angle; older scenarios are upgraded on load.

## 8. Backward-compatibility adapters

- **Rectangles to Polygons:** `getRotatedRectangleCorners` adapts rectangular objects into exact world-space footprints. `getRotatedFootprint` transforms item-local custom polygons through the same rotation convention.
- **Polygon compatibility:** IndexedDB schema v8 migrates clearly world-based pre-v8 GardenItem.vertices to item-local coordinates. Schema v9 completes missing scenario-yard snapshots and backfills history from currently active planting cells. Schema v10 adds durable, versioned crop-rotation overrides and fills missing history provenance without replacing existing records. Legacy JSON backups and older server sync payloads are normalized during restore.
- **Planting Cells to Coordinates:** `adaptPlantingCellToCoordinates` maps discrete grid cells `(gridX, gridY)` into continuous metric local coordinates `(localX, localY)` within the bed.
- **Historical Plantings:** normalizeRecord adapts legacy HistoricalPlanting records to PlantingHistoryRecord with family snapshots. Both the plant planner and selected-bed UI use the versioned history-backed rotation evaluator; past plant names/families are not looked up from today's editable catalogue. persistBedPlantingLifecycle stores cell changes and per-cell history in one transaction; removed rows keep dateRemoved and remain available to crop rotation.

## 9. Feature overlap and clearance rules

- **Central Rule Matrix:** `CENTRAL_RULE_MATRIX` in `src/simulator/yard/featureRules.ts` defines explicit collision rules, operations (`intersects`, `outside_boundary`, `distance_less_than`), severities (`error`, `warning`, `info`), and whether overrides are permitted.
- **Clearance Engine:** `checkClearances` in `src/simulator/yard/clearances.ts` evaluates walking clearances (`0.6m` minimum between beds), service clearances (`0.8m` for water tanks), and boundary offsets (`RULE-CLR-001`, `RULE-CLR-002`, `RULE-CLR-003`).

## 10. Capacity formulas and assumptions

- **Formula:** Candidate positions generated via geometric grid sampling inside usable area `(bedWidth - 2*margin) × (bedLength - 2*margin)`.
- **Spacing priority:** Peenra kohalik kohandus (spacingOverride) > Taimekaardi soovitus (spacingCm) > Tiheduse režiim (cellsPerSquareMeter) > Vaikimisi varu.
- **Assumptions:** Ruutvõrgustik, servavaru vaikimisi pool vahekaugusest (`Sx / 2`).

## 11. Solar-model limitations

- **Engine:** evaluateBedSolarSuitability is the canonical spatial exposure and plant-suitability engine, using SunCalc azimuth/altitude and yard north orientation. Legacy SunCalc helpers remain for compatibility and tests.
- **Sampling:** configurable spatial sampling across the selected local solar day; overview, bed detail and seasonal scenario comparisons share the same calculation path.
- **Limitations:** Geometric shadows assume flat terrain and simplified bounding hulls for buildings and soft ellipses for trees. Presented as spatial estimates, not physical radiometer measurements.

## 12. Crop-rotation rule provenance

- **Provenance:** Rules based on Eesti Maaülikooli mahepõllumajanduse külvikorrajuhis ja FIBL Nordic standards.
- **Rules:** 
  - `ROT-SOLANACEAE-01` (v1.2.0): 4-year interval for Solanaceae (tomatoes, potatoes, peppers).
  - `ROT-BRASSICACEAE-01` (v1.2.0): 4-year interval for Brassicaceae (cabbages, radishes).
  - `ROT-FABACEAE-01` (v1.2.0): 3-year interval for Fabaceae (peas, beans).
  - `ROT-ALLIACEAE-01` (v1.2.0): 3-year interval for Amaryllidaceae (onions, garlic).

## 13. Warning UX, acknowledgement and override behaviour

- **Mandatory UX Contract:** Every warning presents:
  1. Concise title
  2. Severity (`error`, `warning`, `info`) with text badge and icon with accessible name (never color alone)
  3. Explanation of what was evaluated
  4. Affected object or planting
  5. Relevant measurements or rules
  6. Next action
  7. Route to acknowledge or override where permitted
- **Lifecycle:** Managed by `WarningLifecycleManager` (`active`, `acknowledged`, `resolved`, `superseded`, `uncertain`). Overrides are bound to geometry fingerprints; changing dimensions or positions re-evaluates the condition.

## 14. Supported import/export format versions and backend synchronization

- **JSON Backup:** backup and sync payloads carry schema version 10 and include garden items, tasks, journal pages, settings, custom plants, structures, devices, observations, canonical yard plans, planting history, scenarios and deliberate crop-rotation overrides.
- **Backend Sync:** optional push/pull to Firebase Firestore (`src/services/cloudSyncService.ts`) and Express 5 API routes (`server.ts`).

## 15. Testing and verification

- **Unit Tests:** `npm run test` (Vitest) covering geometry, clearances, rotations, solar calculations, billing, quotas, and Firestore rules.
- **End-to-End & Accessibility:** `npm run test:e2e` (Playwright + `axe-core` WCAG 2.2 AA).
- **Benchmarks:** `src/tests/benchmarkScenes.test.ts` evaluates 50, 200, 500, 1,000 and 2,000-object scenes. CI prints baseline timing measurements before optimization so future changes can be compared to the same synthetic geometry.
- **Accessibility:** Tested in `src/tests/a11y.test.ts` and `src/tests/warningUx.test.ts`, plus Playwright E2E with Axe WCAG 2.2 scanning.

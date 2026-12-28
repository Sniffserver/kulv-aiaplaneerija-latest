import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import http from 'node:http';
import { isIP } from 'node:net';
import { fileURLToPath } from 'node:url';
import express, { type Express, type Request, type Response, type NextFunction, type RequestHandler } from 'express';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { z } from 'zod';
import {
  diagnosePlantPhoto,
  plantDiagnosisRequestSchema,
  PlantDiagnosisServiceError
} from './src/server/plantDiagnosisService.ts';
import {
  adviseGarden,
  gardenAdvisorRequestSchema,
  GardenAdvisorServiceError
} from './src/server/gardenAdvisorService.ts';
import {
  BillingServiceError,
  checkoutInitSchema,
  createBillingService,
  merchantReferenceParamSchema,
  validateReferralSchema,
  verifyEntitlementBodySchema,
  type BillingService
} from './src/server/billingService.ts';
import {
  createPlantClinicQuotaStore,
  parseBoundedCloudUsedFloor,
  type PlantClinicQuotaStore
} from './src/server/plantClinicQuota.ts';
import {
  createGardenAdvisorQuotaStore,
  type GardenAdvisorQuotaStore
} from './src/server/gardenAdvisorQuota.ts';
import {
  createAffiliateService,
  type AffiliateService
} from './src/server/affiliateService.ts';
import {
  createFirebaseAuthVerifier,
  getFirebaseAdminServices,
  getFirestoreConfigSummary,
  verifyAdminRequest,
  verifyRequestAuth,
  type ServerAuthVerifier,
  type VerifiedFirebaseUser
} from './src/server/firebaseAdmin.ts';
import { createFirestoreOrderStore, type BillingOrderStore } from './src/server/orderStore.ts';
import { createFirestoreQuotaBackend } from './src/server/firestoreQuotaBackend.ts';
import { closeSqlPool, getSqlDb, getSqlPoolStats, isCloudSqlConfigured } from './src/db/index.ts';
import {
  computeBillingAnalyticsFromRecords,
  createSqlAffiliateMetricsStore,
  createSqlOrderStore,
  createSqlQuotaBackend,
  probeCloudSqlHealth,
  queryBillingAnalytics,
  upsertSqlUser
} from './src/db/repositories.ts';
import { normalizeEstonianCounty } from './src/logic/estonianRegions.ts';
import {
  buildSignedSnapshotFilename,
  signAdminSnapshot,
  verifyAdminSnapshot
} from './src/server/adminSnapshotService.ts';
import type { AdminMetricsResponse } from './src/types/adminMetrics.ts';
import type {
  PlantClinicQuotaSnapshot,
  PlantDiagnosisRequest,
  PlantDiagnosisResult
} from './src/types/plantDiagnosis.ts';
import type {
  GardenAdvisorQuotaSnapshot,
  GardenAdvisorRequest,
  GardenAdvisorResponse
} from './src/types/gardenAdvisor.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  injectAbsoluteSeoUrls,
  resolvePublicOrigin
} from './src/server/seoService.ts';

export const WEATHER_CACHE_TTL_MS = 5 * 60 * 1000;
export const WEATHER_STALE_TTL_MS = 60 * 60 * 1000;
export const WEATHER_REQUEST_TIMEOUT_MS = 8_000;
export const WEATHER_UPSTREAM_COOLDOWN_DEFAULT_MS = 60_000;
export const MAX_WEATHER_CACHE_SIZE = 500;

export const weatherQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180)
});

export type CacheEntry = {
  expiresAt: number;
  data: unknown;
};

export function parseRetryAfterMs(
  headerValue: string | null,
  nowMs: number = Date.now(),
  fallbackMs: number = WEATHER_UPSTREAM_COOLDOWN_DEFAULT_MS
): number {
  if (!headerValue) {
    return fallbackMs;
  }

  const trimmed = headerValue.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(15 * 60 * 1000, Math.max(1_000, Math.round(seconds * 1000)));
  }

  const parsedDateMs = Date.parse(trimmed);
  if (Number.isFinite(parsedDateMs)) {
    const delta = parsedDateMs - nowMs;
    if (delta > 0) {
      return Math.min(15 * 60 * 1000, Math.max(1_000, delta));
    }
  }

  return fallbackMs;
}

export function setWeatherCache(
  cache: Map<string, CacheEntry>,
  key: string,
  data: unknown,
  maxSize: number = MAX_WEATHER_CACHE_SIZE,
  ttlMs: number = WEATHER_CACHE_TTL_MS,
  nowMs: number = Date.now()
): void {
  if (cache.size >= maxSize) {
    for (const [k, entry] of cache.entries()) {
      if (entry.expiresAt <= nowMs) {
        cache.delete(k);
      }
    }

    if (cache.size >= maxSize) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) {
        cache.delete(oldestKey);
      }
    }
  }

  cache.set(key, {
    expiresAt: nowMs + ttlMs,
    data
  });
}

const developmentOrigins = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://0.0.0.0:3000',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);

export function getAllowedOrigins(): Set<string> {
  const configuredOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const origins = new Set(configuredOrigins);

  const production = isProduction();

  if (production && origins.size === 0) {
    console.warn(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'warn',
        type: 'cors_origins_unconfigured',
        message:
          'No CORS_ORIGINS configured in production; cross-origin browser requests will be blocked by default.'
      })
    );
  }

  if (!production) {
    for (const origin of developmentOrigins) {
      origins.add(origin);
    }
  }

  return origins;
}

export function isProduction(): boolean {
  if (process.env.NODE_ENV === 'production') {
    return true;
  }
  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    return false;
  }
  return Boolean(process.env.K_SERVICE) || Boolean(process.env.K_REVISION);
}

export function getHost(env: NodeJS.ProcessEnv = process.env): string {
  // Cloud Run containers must always listen on all interfaces (0.0.0.0) so the
  // platform TCP startup probe and ingress proxy can reach PORT, even if HOST
  // contains a placeholder (e.g. '-', 'das') or loopback address.
  if (env.K_SERVICE || env.K_REVISION) {
    return '0.0.0.0';
  }

  const envHost = env.HOST?.trim();
  if (envHost && (isIP(envHost) !== 0 || envHost === 'localhost')) {
    return envHost;
  }

  return '0.0.0.0';
}

export function getPort(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.PORT?.trim();
  if (!raw) {
    return 3000;
  }

  const parsed = Number(raw);
  if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 65535) {
    return parsed;
  }

  return 3000;
}

function getTrustProxyHops(): number {
  const raw = process.env.TRUST_PROXY_HOPS;
  if (raw !== undefined && raw.trim() !== '') {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 10) {
      return parsed;
    }
  }
  return 1;
}

function parseForwardedForCandidate(entry: string): string | null {
  for (const part of entry.split(';')) {
    const match = /^\s*for\s*=\s*(.+?)\s*$/i.exec(part);
    if (!match) {
      continue;
    }

    let value = match[1].trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
      value = value.slice(1, -1).trim();
    }

    if (value.startsWith('[')) {
      const closingBracket = value.indexOf(']');
      if (closingBracket > 1) {
        value = value.slice(1, closingBracket);
      }
    } else if (value.includes('.') && value.includes(':')) {
      value = value.slice(0, value.indexOf(':'));
    }

    if (isIP(value) !== 0) {
      return value;
    }
  }

  return null;
}

function extractForwardedForIp(req: Request, trustProxyHops: number): string | null {
  if (trustProxyHops <= 0) {
    return null;
  }

  const header = req.headers.forwarded;
  const raw = Array.isArray(header) ? header.join(',') : header;
  if (!raw) {
    return null;
  }

  const entries = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (entries.length === 0) {
    return null;
  }

  const trustedIndex = Math.max(0, entries.length - trustProxyHops);
  return parseForwardedForCandidate(entries[trustedIndex]);
}

function resolveTrustedClientIp(req: Request, trustProxyHops: number): string {
  // Only honor RFC 7239 Forwarded if explicitly opted in by a proxy that strips/rewrites it.
  // Cloud Run GFE appends to X-Forwarded-For (handled by Express req.ip) and forwards Forwarded untouched.
  const forwardedIp =
    process.env.TRUST_RFC7239_FORWARDED === 'true'
      ? extractForwardedForIp(req, trustProxyHops)
      : null;
  const rawIp = forwardedIp ?? req.ip ?? req.socket?.remoteAddress ?? '127.0.0.1';
  if (isIP(rawIp) !== 0) {
    return rawIp;
  }
  if (req.socket?.remoteAddress && isIP(req.socket.remoteAddress) !== 0) {
    return req.socket.remoteAddress;
  }
  return '127.0.0.1';
}

function createTrustedIpKeyGenerator(trustProxyHops: number): (req: Request) => string {
  return (req: Request) => ipKeyGenerator(resolveTrustedClientIp(req, trustProxyHops));
}

function resolveTrustedRequestHost(req: Request, trustProxyHops: number): string | undefined {
  if (trustProxyHops > 0 && typeof req.headers['x-forwarded-host'] === 'string') {
    const parts = req.headers['x-forwarded-host']
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    const trustedIdx = Math.max(0, parts.length - trustProxyHops);
    const forwarded = parts[trustedIdx];
    if (forwarded) return forwarded;
  }
  return req.header('host');
}

function setClinicQuotaHeaders(res: Response, quota: PlantClinicQuotaSnapshot): void {
  res.setHeader('X-Kulv-Clinic-Plan', quota.plan);
  res.setHeader('X-Kulv-Clinic-Used', String(quota.used));
  res.setHeader('X-Kulv-Clinic-Limit', String(quota.limit));
  res.setHeader('X-Kulv-Clinic-Remaining', String(quota.remaining));
  res.setHeader('X-Kulv-Clinic-Month', quota.monthKey);
  res.setHeader('X-Kulv-Clinic-Reset', quota.resetAt);
}

function setAdvisorQuotaHeaders(res: Response, quota: GardenAdvisorQuotaSnapshot): void {
  res.setHeader('X-Kulv-Advisor-Plan', quota.plan);
  res.setHeader('X-Kulv-Advisor-Used', String(quota.used));
  res.setHeader('X-Kulv-Advisor-Limit', String(quota.limit));
  res.setHeader('X-Kulv-Advisor-Remaining', String(quota.remaining));
  res.setHeader('X-Kulv-Advisor-Month', quota.monthKey);
  res.setHeader('X-Kulv-Advisor-Reset', quota.resetAt);
}

interface EndpointRateLimiterOptions {
  limit: number;
  endpoint?: string;
  error: string;
  code?: string;
  logExceeded?: boolean;
}

function createEndpointRateLimiter(
  opts: EndpointRateLimiterOptions,
  trustProxyHops: number = getTrustProxyHops()
): RequestHandler {
  return rateLimit({
    windowMs: 60_000,
    limit: opts.limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: createTrustedIpKeyGenerator(trustProxyHops),
    handler: (req: Request, res: Response) => {
      if (opts.logExceeded) {
        const requestId =
          typeof res.locals.requestId === 'string'
            ? res.locals.requestId
            : sanitizeRequestId(req.header('x-request-id'));
        console.warn(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            level: 'warn',
            type: 'rate_limit_exceeded',
            requestId,
            endpoint: opts.endpoint
          })
        );
      }
      if (!res.getHeader('Retry-After')) {
        res.setHeader('Retry-After', '60');
      }
      res.status(429).json({
        error: opts.error,
        ...(opts.code ? { code: opts.code } : {}),
        retryAfterSeconds: 60
      });
    }
  });
}

export function createWeatherLimiter(trustProxyHops: number = getTrustProxyHops()): RequestHandler {
  return createEndpointRateLimiter(
    {
      limit: 30,
      endpoint: '/api/weather',
      error: 'Too many weather requests, please try again later.',
      logExceeded: true
    },
    trustProxyHops
  );
}

export function createDiagnosisLimiter(trustProxyHops: number = getTrustProxyHops()): RequestHandler {
  return createEndpointRateLimiter(
    {
      limit: 12,
      endpoint: '/api/diagnose-plant',
      error: 'Too many plant diagnosis requests, please wait a minute and try again.',
      code: 'RATE_LIMITED',
      logExceeded: true
    },
    trustProxyHops
  );
}

export function createAdvisorLimiter(trustProxyHops: number = getTrustProxyHops()): RequestHandler {
  return createEndpointRateLimiter(
    {
      limit: 18,
      endpoint: '/api/garden-advisor',
      error: 'Too many garden advisor requests, please wait a minute and try again.',
      code: 'RATE_LIMITED',
      logExceeded: true
    },
    trustProxyHops
  );
}

export function createBillingLimiter(trustProxyHops: number = getTrustProxyHops()): RequestHandler {
  return createEndpointRateLimiter(
    {
      limit: 20,
      error: 'Too many billing requests, please wait a minute and try again.',
      code: 'RATE_LIMITED'
    },
    trustProxyHops
  );
}

export function createApiLimiter(trustProxyHops: number = getTrustProxyHops()): RequestHandler {
  return createEndpointRateLimiter(
    {
      limit: 120,
      error: 'Too many API requests, please try again later.'
    },
    trustProxyHops
  );
}

export function createWebhookLimiter(trustProxyHops: number = getTrustProxyHops()): RequestHandler {
  return createEndpointRateLimiter(
    {
      limit: 120,
      error: 'Too many webhook requests, please retry shortly.',
      code: 'RATE_LIMITED'
    },
    trustProxyHops
  );
}

const SAFE_REQUEST_ID_RE = /^[A-Za-z0-9._-]{1,64}$/;

function formatSafeErrorSummary(error: unknown): string {
  if (error instanceof Error) {
    const code =
      'code' in error && typeof (error as { code?: unknown }).code === 'string'
        ? `[${(error as { code: string }).code}] `
        : '';
    return `${code}${error.name}: ${error.message.slice(0, 200)}`;
  }
  return 'Unknown error';
}

export function sanitizeRequestId(raw: string | undefined): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (SAFE_REQUEST_ID_RE.test(trimmed)) {
      return trimmed;
    }
  }
  return crypto.randomUUID();
}

function requestLogger(req: Request, res: Response, next: NextFunction) {
  // Skip logging internal Vite dev server module and static asset requests
  if (
    req.path.startsWith('/src/') ||
    req.path.startsWith('/@') ||
    req.path.startsWith('/node_modules/') ||
    req.path.startsWith('/assets/') ||
    req.path.startsWith('/fonts/') ||
    req.path.startsWith('/icons/') ||
    req.path.endsWith('.svg') ||
    req.path.endsWith('.ico') ||
    req.path.endsWith('.png') ||
    req.path.endsWith('.webp') ||
    req.path.endsWith('.woff2') ||
    req.path.endsWith('.json')
  ) {
    return next();
  }

  const requestId = sanitizeRequestId(req.header('x-request-id'));
  res.locals.requestId = requestId;
  res.setHeader('x-request-id', requestId);

  const startedAt = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;

    const logEntry = {
      timestamp: new Date().toISOString(),
      level: res.statusCode >= 500 ? 'error' : 'info',
      requestId,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      durationMs: Number(durationMs.toFixed(2))
    };

    console.log(JSON.stringify(logEntry));
  });

  next();
}

export interface AppDependencies {
  weatherCache?: Map<string, CacheEntry>;
  weatherLimiter?: RequestHandler;
  diagnosisLimiter?: RequestHandler;
  advisorLimiter?: RequestHandler;
  billingLimiter?: RequestHandler;
  webhookLimiter?: RequestHandler;
  diagnosePlant?: (input: PlantDiagnosisRequest) => Promise<PlantDiagnosisResult>;
  adviseGarden?: (input: GardenAdvisorRequest) => Promise<GardenAdvisorResponse>;
  billingService?: BillingService;
  plantClinicQuota?: PlantClinicQuotaStore;
  gardenAdvisorQuota?: GardenAdvisorQuotaStore;
  affiliateService?: AffiliateService;
  authVerifier?: ServerAuthVerifier;
  orderStore?: BillingOrderStore;
  getAdminMetrics?: () => Promise<AdminMetricsResponse>;
  adminSnapshotSecret?: string;
  now?: () => number;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();
  const allowedOrigins = getAllowedOrigins();
  const trustProxyHops = getTrustProxyHops();
  const useSql = isCloudSqlConfigured();
  const sqlDb = useSql ? getSqlDb() : null;
  const adminServices =
    deps.authVerifier && deps.orderStore && deps.plantClinicQuota && deps.gardenAdvisorQuota
      ? null
      : getFirebaseAdminServices();
  const authVerifier = deps.authVerifier ?? createFirebaseAuthVerifier();
  const orderStore =
    deps.orderStore ??
    (sqlDb
      ? createSqlOrderStore(sqlDb)
      : adminServices?.db
        ? createFirestoreOrderStore(adminServices.db)
        : undefined);
  const weatherCache = deps.weatherCache ?? new Map<string, CacheEntry>();
  const weatherLimiter = deps.weatherLimiter ?? createWeatherLimiter(trustProxyHops);
  const diagnosisLimiter = deps.diagnosisLimiter ?? createDiagnosisLimiter(trustProxyHops);
  const advisorLimiter = deps.advisorLimiter ?? createAdvisorLimiter(trustProxyHops);
  const billingLimiter = deps.billingLimiter ?? createBillingLimiter(trustProxyHops);
  const webhookLimiter = deps.webhookLimiter ?? createWebhookLimiter(trustProxyHops);
  const diagnosePlantHandler = deps.diagnosePlant ?? diagnosePlantPhoto;
  const adviseGardenHandler = deps.adviseGarden ?? adviseGarden;
  const getNow = deps.now ?? (() => Date.now());
  const billingService = deps.billingService ?? createBillingService({ now: getNow, orderStore });
  const plantClinicQuota =
    deps.plantClinicQuota ??
    createPlantClinicQuotaStore({
      now: getNow,
      durableBackend: sqlDb
        ? createSqlQuotaBackend('clinic', sqlDb)
        : adminServices?.db
          ? createFirestoreQuotaBackend(adminServices.db, 'clinic')
          : undefined
    });
  const gardenAdvisorQuota =
    deps.gardenAdvisorQuota ??
    createGardenAdvisorQuotaStore({
      now: getNow,
      durableBackend: sqlDb
        ? createSqlQuotaBackend('advisor', sqlDb)
        : adminServices?.db
          ? createFirestoreQuotaBackend(adminServices.db, 'advisor')
          : undefined
    });
  const affiliateService =
    deps.affiliateService ??
    createAffiliateService({
      now: getNow,
      durableStore: sqlDb ? createSqlAffiliateMetricsStore(sqlDb) : undefined
    });

  const resolveRequestUser = async (
    req: Request,
    res: Response,
    options: { required?: boolean } = {}
  ): Promise<{ ok: true; user: VerifiedFirebaseUser | null } | { ok: false }> => {
    const authResult = await verifyRequestAuth(req, authVerifier);
    if (authResult.error === 'AUTH_NOT_CONFIGURED') {
      if (options.required) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(503).json({
          error: 'Authentication service is not configured on the server.',
          code: 'AUTH_NOT_CONFIGURED'
        });
        return { ok: false };
      }
      return { ok: true, user: null };
    }
    if (authResult.error) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(401).json({
        error: 'Invalid or expired authentication token.',
        code: 'INVALID_AUTH_TOKEN'
      });
      return { ok: false };
    }
    if (options.required && !authResult.user) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(401).json({
        error: 'Authentication required.',
        code: 'AUTH_REQUIRED'
      });
      return { ok: false };
    }
    if (authResult.user && sqlDb) {
      void upsertSqlUser(authResult.user.uid, authResult.user.email ?? '', sqlDb).catch((err) => {
        console.warn('[KÜLV SQL] Background user sync failed:', formatSafeErrorSummary(err));
      });
    }
    return { ok: true, user: authResult.user };
  };

  app.set('trust proxy', trustProxyHops);
  app.disable('x-powered-by');

  const production = isProduction();
  const configuredFrameAncestors = (process.env.CSP_FRAME_ANCESTORS ?? '')
    .split(/[,\s]+/)
    .map((entry) => entry.trim())
    .filter((entry) =>
      entry === "'self'" ||
      entry === "'none'" ||
      /^https:\/\/[a-z0-9*.-]+(?::\d+)?$/i.test(entry)
    );
  const effectiveFrameAncestors =
    configuredFrameAncestors.length > 0 ? configuredFrameAncestors : ["'none'"];
  const allowCustomFrameAncestors =
    configuredFrameAncestors.length > 0 && !configuredFrameAncestors.includes("'none'");

  app.use(
    helmet({
      contentSecurityPolicy: production
        ? {
            useDefaults: true,
            directives: {
              defaultSrc: ["'self'"],
              // Strict script-src: all inline scripts extracted to boot-theme.ts; no 'unsafe-inline'
              scriptSrc: ["'self'", 'https://apis.google.com'],
              // Follow-up ticket KULV-CSP-2026: Refactor dynamic canvas inline styles to CSS modules/classes to eliminate 'unsafe-inline'
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
              fontSrc: ["'self'", 'data:'],
              connectSrc: ["'self'", 'https:', 'data:', 'blob:'],
              frameSrc: [
                "'self'",
                'https://*.firebaseapp.com',
                'https://accounts.google.com',
                'https://apis.google.com'
              ],
              workerSrc: ["'self'", 'blob:'],
              objectSrc: ["'none'"],
              frameAncestors: effectiveFrameAncestors,
              baseUri: ["'self'"],
              formAction: ["'self'"],
              upgradeInsecureRequests: []
            }
          }
        : false,
      frameguard: allowCustomFrameAncestors ? false : { action: 'deny' },
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginResourcePolicy: false,
      strictTransportSecurity: production
        ? { maxAge: 63_072_000, includeSubDomains: true }
        : false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      permittedCrossDomainPolicies: { permittedPolicies: 'none' }
    })
  );

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(self)');
    next();
  });

  app.use(requestLogger);

  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (req.path.startsWith('/api/')) {
      res.append('Vary', 'Origin');
    }

    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Request-Id, X-Kulv-Order-Ref, X-Kulv-Entitlement-Token, X-Kulv-Cloud-Used, X-Kulv-Admin-Token'
      );
      res.setHeader(
        'Access-Control-Expose-Headers',
        'X-Kulv-Clinic-Plan, X-Kulv-Clinic-Used, X-Kulv-Clinic-Limit, X-Kulv-Clinic-Remaining, X-Kulv-Clinic-Month, X-Kulv-Clinic-Reset, X-Kulv-Advisor-Plan, X-Kulv-Advisor-Used, X-Kulv-Advisor-Limit, X-Kulv-Advisor-Remaining, X-Kulv-Advisor-Month, X-Kulv-Advisor-Reset'
      );
    }

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }

    next();
  });

  // Skip global 100kb parser for /api/diagnose-plant so diagnosisLimiter runs before 5mb body parsing
  const defaultJsonParser = express.json({ limit: '100kb' });
  const diagnosisJsonParser = express.json({ limit: '5mb' });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/api/diagnose-plant') {
      return next();
    }
    return defaultJsonParser(req, res, next);
  });

  app.get('/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      environment: isProduction() ? 'production' : (process.env.NODE_ENV ?? 'development')
    });
  });

  app.get('/readyz', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const weatherConfigured = Boolean(process.env.OPENWEATHER_API_KEY);
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);
    const billingReadiness = billingService.getReadiness();
    const ready = weatherConfigured;

    return res.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'not_ready',
      checks: {
        server: 'ok',
        weatherConfigured,
        geminiConfigured,
        billingConfigured: billingReadiness.gatewayConfigured,
        appUrlHttps: billingReadiness.checks.appUrlHttps
      },
      timestamp: new Date().toISOString()
    });
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(process.env, req, {
      trustForwardedHeaders: trustProxyHops > 0
    });
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(process.env, req, {
      trustForwardedHeaders: trustProxyHops > 0
    });
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(buildSitemapXml(origin));
  });

  type UpstreamWeatherResult =
    | { kind: 'ok'; data: unknown }
    | { kind: 'rate_limited'; retryAfterSeconds: number }
    | { kind: 'upstream_error'; status: number }
    | { kind: 'timeout' }
    | { kind: 'exception' };

  const inFlightWeather = new Map<string, Promise<UpstreamWeatherResult>>();
  let upstreamCooldownUntil = 0;

  const getFreshCached = (cacheKey: string, nowMs: number): CacheEntry | undefined => {
    const cached = weatherCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached;
    }
    return undefined;
  };

  const getStaleCached = (cacheKey: string, nowMs: number): CacheEntry | undefined => {
    const cached = weatherCache.get(cacheKey);
    if (cached && nowMs - cached.expiresAt <= WEATHER_STALE_TTL_MS) {
      return cached;
    }
    return undefined;
  };

  const weatherCacheHitMiddleware: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
    const parsedQuery = weatherQuerySchema.safeParse(req.query);
    const requestId =
      typeof res.locals.requestId === 'string'
        ? res.locals.requestId
        : sanitizeRequestId(req.header('x-request-id'));

    if (!parsedQuery.success) {
      return res.status(400).json({
        error: 'Invalid coordinates. Latitude must be between -90 and 90, longitude between -180 and 180.'
      });
    }

    const roundedLat = Math.round(parsedQuery.data.lat * 100) / 100;
    const roundedLon = Math.round(parsedQuery.data.lon * 100) / 100;
    const apiKey = process.env.OPENWEATHER_API_KEY;

    if (!apiKey) {
      console.warn(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'warn',
          type: 'weather_config_missing',
          requestId
        })
      );
      return res.status(500).json({
        error: 'Weather API key not configured'
      });
    }

    const cacheKey = `${roundedLat.toFixed(2)},${roundedLon.toFixed(2)}`;
    const cached = getFreshCached(cacheKey, getNow());

    if (cached) {
      console.log(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'info',
          type: 'weather_cache_hit',
          requestId
        })
      );
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.json(cached.data);
    }

    res.locals.weatherRequest = { lat: roundedLat, lon: roundedLon, cacheKey, apiKey, requestId };
    next();
  };

  app.get('/api/weather', weatherCacheHitMiddleware, weatherLimiter, async (_req: Request, res: Response) => {
    const { lat, lon, cacheKey, apiKey, requestId } = res.locals.weatherRequest as {
      lat: number;
      lon: number;
      cacheKey: string;
      apiKey: string;
      requestId: string;
    };

    const nowMs = getNow();
    const freshCached = getFreshCached(cacheKey, nowMs);
    if (freshCached) {
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.json(freshCached.data);
    }

    const staleCached = getStaleCached(cacheKey, nowMs);
    if (nowMs < upstreamCooldownUntil) {
      const retryAfterSeconds = Math.max(1, Math.ceil((upstreamCooldownUntil - nowMs) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      if (staleCached) {
        res.setHeader('X-Cache', 'STALE');
        return res.json(staleCached.data);
      }
      return res.status(429).json({
        error: 'Weather provider rate limit exceeded, please try again later.',
        retryAfterSeconds
      });
    }

    let requestPromise = inFlightWeather.get(cacheKey);
    const coalesced = Boolean(requestPromise);

    if (!requestPromise) {
      console.log(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'info',
          type: 'weather_cache_miss',
          requestId
        })
      );

      requestPromise = (async (): Promise<UpstreamWeatherResult> => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), WEATHER_REQUEST_TIMEOUT_MS);
        const upstreamStart = process.hrtime.bigint();

        try {
          const upstreamUrl = new URL('https://api.openweathermap.org/data/2.5/weather');
          upstreamUrl.searchParams.set('lat', lat.toString());
          upstreamUrl.searchParams.set('lon', lon.toString());
          upstreamUrl.searchParams.set('appid', apiKey);
          upstreamUrl.searchParams.set('units', 'metric');

          const response = await fetch(upstreamUrl, {
            signal: controller.signal
          });

          const upstreamDurationMs = Number(process.hrtime.bigint() - upstreamStart) / 1_000_000;

          console.log(
            JSON.stringify({
              timestamp: new Date().toISOString(),
              level: 'info',
              type: 'upstream_weather_response',
              requestId,
              status: response.status,
              latencyMs: Number(upstreamDurationMs.toFixed(2))
            })
          );

          if (response.status === 429) {
            const currentNow = getNow();
            const retryMs = parseRetryAfterMs(response.headers.get('retry-after'), currentNow);
            upstreamCooldownUntil = Math.max(upstreamCooldownUntil, currentNow + retryMs);
            console.warn(
              JSON.stringify({
                timestamp: new Date().toISOString(),
                level: 'warn',
                type: 'upstream_weather_rate_limited',
                requestId,
                retryAfterMs: retryMs
              })
            );
            return {
              kind: 'rate_limited',
              retryAfterSeconds: Math.max(1, Math.ceil(retryMs / 1000))
            };
          }

          if (!response.ok) {
            console.error(
              JSON.stringify({
                timestamp: new Date().toISOString(),
                level: 'error',
                type: 'upstream_weather_failure',
                requestId,
                status: response.status
              })
            );
            return { kind: 'upstream_error', status: response.status };
          }

          const data: unknown = await response.json();
          setWeatherCache(weatherCache, cacheKey, data, MAX_WEATHER_CACHE_SIZE, WEATHER_CACHE_TTL_MS, getNow());
          return { kind: 'ok', data };
        } catch (error: unknown) {
          if (error instanceof Error && error.name === 'AbortError') {
            console.error(
              JSON.stringify({
                timestamp: new Date().toISOString(),
                level: 'error',
                type: 'upstream_weather_timeout',
                requestId
              })
            );
            return { kind: 'timeout' };
          }

          console.error(
            JSON.stringify({
              timestamp: new Date().toISOString(),
              level: 'error',
              type: 'weather_fetch_exception',
              requestId
            })
          );
          return { kind: 'exception' };
        } finally {
          clearTimeout(timeoutId);
        }
      })().finally(() => {
        inFlightWeather.delete(cacheKey);
      });

      inFlightWeather.set(cacheKey, requestPromise);
    }

    const result = await requestPromise;

    if (result.kind === 'ok') {
      res.setHeader('X-Cache', coalesced ? 'HIT' : 'MISS');
      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.json(result.data);
    }

    if (result.kind === 'rate_limited') {
      res.setHeader('Retry-After', String(result.retryAfterSeconds));
      if (staleCached) {
        res.setHeader('X-Cache', 'STALE');
        return res.json(staleCached.data);
      }
      return res.status(429).json({
        error: 'Weather provider rate limit exceeded, please try again later.',
        retryAfterSeconds: result.retryAfterSeconds
      });
    }

    if (staleCached) {
      res.setHeader('X-Cache', 'STALE');
      return res.json(staleCached.data);
    }

    if (result.kind === 'upstream_error') {
      return res.status(502).json({
        error: 'Weather provider unavailable or returned an error'
      });
    }

    if (result.kind === 'timeout') {
      return res.status(504).json({
        error: 'Weather request timed out'
      });
    }

    return res.status(500).json({
      error: 'Failed to fetch weather data'
    });
  });

  app.get('/api/diagnose-plant/quota', billingLimiter, async (req: Request, res: Response) => {
    const auth = await resolveRequestUser(req, res, {
      required: process.env.REQUIRE_FIREBASE_AUTH === 'true'
    });
    if (!auth.ok) return;

    const clientIp = resolveTrustedClientIp(req, trustProxyHops);
    const cloudUsedFloor = parseBoundedCloudUsedFloor(req.header('x-kulv-cloud-used'));
    const subject = await plantClinicQuota.resolveSubjectAsync(
      clientIp,
      req.header('x-kulv-order-ref'),
      billingService,
      {
        rawEntitlementToken: req.header('x-kulv-entitlement-token'),
        authenticatedUid: auth.user?.uid
      }
    );
    const snapshot = await plantClinicQuota.peekAsync(subject, cloudUsedFloor);
    setClinicQuotaHeaders(res, snapshot);
    res.setHeader('Cache-Control', 'no-store');
    return res.json(snapshot);
  });

  app.post('/api/diagnose-plant', diagnosisLimiter, diagnosisJsonParser, async (req: Request, res: Response) => {
    const requestId =
      typeof res.locals.requestId === 'string'
        ? res.locals.requestId
        : sanitizeRequestId(req.header('x-request-id'));

    const auth = await resolveRequestUser(req, res, {
      required: process.env.REQUIRE_FIREBASE_AUTH === 'true'
    });
    if (!auth.ok) return;

    const parsed = plantDiagnosisRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid plant photo payload. Upload a JPEG, PNG, or WebP photo under 3 MB.',
        code: 'INVALID_INPUT'
      });
    }

    const clientIp = resolveTrustedClientIp(req, trustProxyHops);
    const cloudUsedFloor = parseBoundedCloudUsedFloor(req.header('x-kulv-cloud-used'));
    const quotaSubject = await plantClinicQuota.resolveSubjectAsync(
      clientIp,
      req.header('x-kulv-order-ref'),
      billingService,
      {
        rawEntitlementToken: req.header('x-kulv-entitlement-token'),
        authenticatedUid: auth.user?.uid
      }
    );
    const reservation = await plantClinicQuota.tryReserveAsync(quotaSubject, cloudUsedFloor);
    if (!reservation.allowed) {
      setClinicQuotaHeaders(res, reservation.snapshot);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(429).json({
        error:
          parsed.data.language === 'en'
            ? `Monthly Plant Clinic limit reached (${reservation.snapshot.used}/${reservation.snapshot.limit}). Upgrade to KÜLV Pro for 30 monthly photo diagnoses.`
            : `Kuu taimekliiniku limiit on täis (${reservation.snapshot.used}/${reservation.snapshot.limit}). Uuenda KÜLV Pro paketile, et saada 30 fotoanalüüsi kuus.`,
        code: 'CLINIC_QUOTA_EXCEEDED',
        quota: reservation.snapshot
      });
    }

    try {
      const result = await diagnosePlantHandler(parsed.data);
      const updatedQuota = await reservation.commit();
      setClinicQuotaHeaders(res, updatedQuota);
      res.setHeader('Cache-Control', 'no-store');
      return res.json(result);
    } catch (error: unknown) {
      await reservation.release();
      if (error instanceof PlantDiagnosisServiceError) {
        console.warn(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            level: 'warn',
            type: 'plant_diagnosis_error',
            requestId,
            code: error.code,
            status: error.statusCode
          })
        );
        return res.status(error.statusCode).json({
          error: error.message,
          code: error.code
        });
      }

      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'error',
          type: 'plant_diagnosis_unexpected_error',
          requestId
        })
      );
      return res.status(502).json({
        error: 'Plant photo diagnosis failed unexpectedly. Please try again.',
        code: 'UPSTREAM_ERROR'
      });
    }
  });

  app.get('/api/garden-advisor/quota', billingLimiter, async (req: Request, res: Response) => {
    const auth = await resolveRequestUser(req, res, {
      required: process.env.REQUIRE_FIREBASE_AUTH === 'true'
    });
    if (!auth.ok) return;

    const clientIp = resolveTrustedClientIp(req, trustProxyHops);
    const subject = await gardenAdvisorQuota.resolveSubjectAsync(
      clientIp,
      req.header('x-kulv-order-ref'),
      billingService,
      {
        rawEntitlementToken: req.header('x-kulv-entitlement-token'),
        authenticatedUid: auth.user?.uid
      }
    );
    const snapshot = await gardenAdvisorQuota.peekAsync(subject);
    setAdvisorQuotaHeaders(res, snapshot);
    res.setHeader('Cache-Control', 'no-store');
    return res.json(snapshot);
  });

  app.post('/api/garden-advisor', advisorLimiter, async (req: Request, res: Response) => {
    const requestId =
      typeof res.locals.requestId === 'string'
        ? res.locals.requestId
        : sanitizeRequestId(req.header('x-request-id'));

    const auth = await resolveRequestUser(req, res, {
      required: process.env.REQUIRE_FIREBASE_AUTH === 'true'
    });
    if (!auth.ok) return;

    const parsed = gardenAdvisorRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Please enter a garden question between 3 and 600 characters.',
        code: 'INVALID_INPUT'
      });
    }

    const clientIp = resolveTrustedClientIp(req, trustProxyHops);
    const quotaSubject = await gardenAdvisorQuota.resolveSubjectAsync(
      clientIp,
      req.header('x-kulv-order-ref'),
      billingService,
      {
        rawEntitlementToken: req.header('x-kulv-entitlement-token'),
        authenticatedUid: auth.user?.uid
      }
    );
    const reservation = await gardenAdvisorQuota.tryReserveAsync(quotaSubject);
    if (!reservation.allowed) {
      setAdvisorQuotaHeaders(res, reservation.snapshot);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(429).json({
        error:
          parsed.data.language === 'en'
            ? `Monthly Garden Advisor limit reached (${reservation.snapshot.used}/${reservation.snapshot.limit}). Upgrade to KÜLV Season Pass for 50 monthly advisor questions.`
            : `Kuu aianõustaja limiit on täis (${reservation.snapshot.used}/${reservation.snapshot.limit}). Uuenda KÜLV Hooajapassile, et saada 50 nõustamisküsimust kuus.`,
        code: 'ADVISOR_QUOTA_EXCEEDED',
        quota: reservation.snapshot
      });
    }

    try {
      const result = await adviseGardenHandler(parsed.data);
      const updatedQuota = await reservation.commit();
      setAdvisorQuotaHeaders(res, updatedQuota);
      res.setHeader('Cache-Control', 'no-store');
      return res.json(result);
    } catch (error: unknown) {
      await reservation.release();
      if (error instanceof GardenAdvisorServiceError) {
        console.warn(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            level: 'warn',
            type: 'garden_advisor_error',
            requestId,
            code: error.code,
            status: error.statusCode
          })
        );
        return res.status(error.statusCode).json({
          error: error.message,
          code: error.code
        });
      }

      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'error',
          type: 'garden_advisor_unexpected_error',
          requestId
        })
      );
      return res.status(502).json({
        error: 'Garden advisor failed unexpectedly. Please try again.',
        code: 'UPSTREAM_ERROR'
      });
    }
  });

  // Strictly allowlisted Estonian garden-store affiliate redirect gateway (zero open-redirect risk)
  app.get('/go/store/:storeId', billingLimiter, (req: Request, res: Response) => {
    const rawStoreId = typeof req.params.storeId === 'string' ? req.params.storeId : '';
    const resolved = affiliateService.resolveRedirectUrl({
      storeId: rawStoreId,
      query: typeof req.query.q === 'string' ? req.query.q : undefined,
      medium: typeof req.query.medium === 'string' ? req.query.medium : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined
    });

    if (!resolved.ok) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).json({ error: 'Unknown store partner', code: 'UNKNOWN_STORE' });
    }

    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'strict-origin');
    return res.redirect(302, resolved.url);
  });

  app.get('/api/affiliate/metrics', billingLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const isAdmin = await verifyAdminRequest(req, process.env, authVerifier);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin privileges required.', code: 'ADMIN_REQUIRED' });
    }
    try {
      const metrics = await affiliateService.getMetricsAsync();
      return res.json(metrics);
    } catch (error: unknown) {
      console.error('[KÜLV API] Failed to load affiliate metrics:', formatSafeErrorSummary(error));
      return res.status(500).json({ error: 'Failed to load affiliate metrics.', code: 'METRICS_ERROR' });
    }
  });

  app.get('/api/billing/plans', billingLimiter, (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(billingService.getCatalog());
  });

  app.get('/api/billing/readiness', billingLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const isAdmin = await verifyAdminRequest(req, process.env, authVerifier);
    if (!isAdmin) {
      return res.status(403).json({
        error: 'Admin privileges required.',
        code: 'ADMIN_REQUIRED'
      });
    }
    const requestHost = resolveTrustedRequestHost(req, trustProxyHops);
    return res.json(billingService.getReadiness(requestHost));
  });

  app.post('/api/billing/validate-code', billingLimiter, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const parsed = validateReferralSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Please enter a valid plan and referral code.',
        code: 'INVALID_INPUT'
      });
    }
    try {
      const quote = billingService.validateReferral(parsed.data.planId, parsed.data.referralCode);
      return res.json(quote);
    } catch (error: unknown) {
      if (error instanceof BillingServiceError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      return res.status(500).json({ error: 'Failed to validate referral code.', code: 'BILLING_ERROR' });
    }
  });

  app.post('/api/billing/checkout', billingLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await resolveRequestUser(req, res, {
      required: process.env.REQUIRE_FIREBASE_AUTH === 'true'
    });
    if (!auth.ok) return;

    const parsed = checkoutInitSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error:
          'Invalid checkout request. Verify email, selected plan, Estonian payment method, and terms acceptance.',
        code: 'INVALID_INPUT'
      });
    }

    try {
      const requestHost = resolveTrustedRequestHost(req, trustProxyHops);
      const session = await billingService.initiateCheckout(parsed.data, requestHost, {
        ownerUid: auth.user?.uid
      });
      return res.status(201).json(session);
    } catch (error: unknown) {
      if (error instanceof BillingServiceError) {
        return res.status(error.status).json({
          error: error.message,
          code: error.code,
          details: error.details
        });
      }
      return res.status(502).json({
        error: 'Checkout initiation failed unexpectedly.',
        code: 'PAYMENT_GATEWAY_ERROR'
      });
    }
  });

  app.get('/api/billing/order/:merchantReference', billingLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await resolveRequestUser(req, res);
    if (!auth.ok) return;

    const parsedRef = merchantReferenceParamSchema.safeParse(req.params.merchantReference);
    if (!parsedRef.success) {
      return res.status(400).json({ error: 'Invalid order reference.', code: 'INVALID_ORDER_REFERENCE' });
    }
    try {
      const order = await billingService.getOrderStatusAsync(parsedRef.data, {
        requesterUid: auth.user?.uid
      });
      if (!order) {
        return res.status(404).json({ error: 'Order not found.', code: 'ORDER_NOT_FOUND' });
      }
      return res.json(order);
    } catch (error: unknown) {
      if (error instanceof BillingServiceError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      return res.status(500).json({ error: 'Order lookup failed.', code: 'BILLING_ERROR' });
    }
  });

  app.post('/api/billing/verify-entitlement', billingLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await resolveRequestUser(req, res);
    if (!auth.ok) return;

    const parsed = verifyEntitlementBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        valid: false,
        reason: 'INVALID_INPUT'
      });
    }
    const result = await billingService.verifyEntitlementTokenAsync(parsed.data.entitlementToken, {
      expectedUid: auth.user?.uid
    });
    return res.status(200).json(result);
  });

  app.get('/api/billing/subscription', billingLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await resolveRequestUser(req, res, { required: true });
    if (!auth.ok || !auth.user) return;

    const normalizedRegion =
      typeof req.query.region === 'string' ? normalizeEstonianCounty(req.query.region) : null;

    try {
      if (sqlDb) {
        await upsertSqlUser(
          auth.user.uid,
          auth.user.email ?? '',
          sqlDb,
          normalizedRegion ?? undefined
        );
      }
      if (!orderStore?.getUserSubscription) {
        return res.status(200).json({ subscription: null });
      }
      const subscription = await orderStore.getUserSubscription(auth.user.uid);
      if (!subscription) {
        return res.status(200).json({ subscription: null });
      }
      const verified = await billingService.verifyEntitlementTokenAsync(subscription.entitlementToken, {
        expectedUid: auth.user.uid
      });
      if (!verified.valid) {
        return res.status(200).json({ subscription: null });
      }
      return res.status(200).json({ subscription });
    } catch (error: unknown) {
      console.error('[KÜLV Billing] Subscription lookup failed:', formatSafeErrorSummary(error));
      return res.status(500).json({
        error: 'Failed to retrieve active subscription.',
        code: 'SUBSCRIPTION_LOOKUP_ERROR'
      });
    }
  });

  app.post('/api/billing/sync-subscription', billingLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await resolveRequestUser(req, res, { required: true });
    if (!auth.ok || !auth.user) return;
    if (!auth.user.emailVerified) {
      return res.status(403).json({
        valid: false,
        reason: 'EMAIL_NOT_VERIFIED'
      });
    }

    const parsed = verifyEntitlementBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        valid: false,
        reason: 'INVALID_INPUT'
      });
    }

    const normalizedRegion =
      typeof req.body?.region === 'string' ? normalizeEstonianCounty(req.body.region) : null;

    try {
      if (sqlDb) {
        await upsertSqlUser(
          auth.user.uid,
          auth.user.email ?? '',
          sqlDb,
          normalizedRegion ?? undefined
        );
      }
      const result = await billingService.syncSubscriptionForUser(
        auth.user.uid,
        parsed.data.entitlementToken,
        { region: normalizedRegion ?? undefined }
      );
      return res.status(result.valid ? 200 : 403).json(result);
    } catch (error: unknown) {
      console.error('[KÜLV Billing] Subscription sync failed:', formatSafeErrorSummary(error));
      return res.status(500).json({
        valid: false,
        reason: 'SUBSCRIPTION_SYNC_ERROR'
      });
    }
  });

  const collectAdminMetricsPayload = async (): Promise<
    | { ok: true; payload: AdminMetricsResponse }
    | { ok: false; status: number; error: string; code: string }
  > => {
    if (deps.getAdminMetrics) {
      const customPayload = await deps.getAdminMetrics();
      return { ok: true, payload: customPayload };
    }

    const nowMs = getNow();
    const generatedAt = new Date(nowMs).toISOString();
    const firestoreSummary = getFirestoreConfigSummary();
    const firestore = {
      configured: firestoreSummary.configured,
      syncArchitecture:
        sqlDb && firestoreSummary.configured
          ? ('hybrid_firestore_garden_sql_billing' as const)
          : firestoreSummary.configured
            ? ('firestore_only' as const)
            : ('local_only' as const),
      authVerifierReady: authVerifier.isConfigured(),
      clientGardenSyncEnabled: firestoreSummary.configured,
      databaseMode: firestoreSummary.databaseMode
    };

    if (!sqlDb) {
      return {
        ok: true,
        payload: {
          generatedAt,
          billing: computeBillingAnalyticsFromRecords({
            subscriptions: [],
            orders: [],
            totalRegisteredUsers: 0,
            nowMs,
            dataSource: 'memory_fallback'
          }),
          cloudSql: {
            configured: false,
            status: 'unconfigured',
            latencyMs: null,
            checkedAt: generatedAt,
            pool: getSqlPoolStats()
          },
          firestore
        }
      };
    }

    const [billingResult, cloudSql] = await Promise.all([
      queryBillingAnalytics(sqlDb, nowMs).then(
        (value) => ({ ok: true as const, value }),
        (error: unknown) => ({ ok: false as const, error })
      ),
      probeCloudSqlHealth(sqlDb)
    ]);

    if (!billingResult.ok) {
      console.error(
        '[KÜLV Admin] Billing analytics aggregation failed:',
        formatSafeErrorSummary(billingResult.error)
      );
      if (cloudSql.status === 'degraded') {
        return {
          ok: true,
          payload: {
            generatedAt,
            billing: computeBillingAnalyticsFromRecords({
              subscriptions: [],
              orders: [],
              totalRegisteredUsers: 0,
              nowMs,
              dataSource: 'memory_fallback'
            }),
            cloudSql,
            firestore
          }
        };
      }
      return {
        ok: false,
        status: 503,
        error: 'Failed to load admin billing metrics.',
        code: 'ADMIN_METRICS_ERROR'
      };
    }

    return {
      ok: true,
      payload: {
        generatedAt,
        billing: billingResult.value,
        cloudSql,
        firestore
      }
    };
  };

  app.get('/api/admin/status', billingLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const isAdmin = await verifyAdminRequest(req, process.env, authVerifier);
    return res.status(200).json({ isAdmin });
  });

  app.get('/api/admin/metrics', billingLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const isAdmin = await verifyAdminRequest(req, process.env, authVerifier);
    if (!isAdmin) {
      return res.status(403).json({
        error: 'Admin privileges required.',
        code: 'ADMIN_REQUIRED'
      });
    }

    try {
      const collected = await collectAdminMetricsPayload();
      if (!collected.ok) {
        return res.status(collected.status).json({
          error: collected.error,
          code: collected.code
        });
      }
      return res.status(200).json(collected.payload);
    } catch (error: unknown) {
      console.error('[KÜLV Admin] Unexpected admin metrics error:', formatSafeErrorSummary(error));
      return res.status(500).json({
        error: 'Failed to load admin metrics.',
        code: 'ADMIN_METRICS_ERROR'
      });
    }
  });

  app.get('/api/admin/metrics/snapshot', billingLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const isAdmin = await verifyAdminRequest(req, process.env, authVerifier);
    if (!isAdmin) {
      return res.status(403).json({
        error: 'Admin privileges required.',
        code: 'ADMIN_REQUIRED'
      });
    }

    try {
      const collected = await collectAdminMetricsPayload();
      if (!collected.ok) {
        return res.status(collected.status).json({
          error: collected.error,
          code: collected.code
        });
      }

      const signedSnapshot = signAdminSnapshot(collected.payload, {
        env: process.env,
        secret: deps.adminSnapshotSecret,
        nowMs: getNow()
      });

      if (req.query.download === '1' || req.query.download === 'true') {
        const filename = buildSignedSnapshotFilename(signedSnapshot.issuedAt);
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      }

      return res.status(200).json(signedSnapshot);
    } catch (error: unknown) {
      console.error(
        '[KÜLV Admin] Signed snapshot generation failed:',
        formatSafeErrorSummary(error)
      );
      return res.status(500).json({
        error: 'Failed to generate signed admin snapshot.',
        code: 'ADMIN_SNAPSHOT_ERROR'
      });
    }
  });

  app.post(
    '/api/admin/metrics/snapshot/verify',
    billingLimiter,
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const isAdmin = await verifyAdminRequest(req, process.env, authVerifier);
      if (!isAdmin) {
        return res.status(403).json({
          error: 'Admin privileges required.',
          code: 'ADMIN_REQUIRED'
        });
      }

      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({
          error: 'A JSON snapshot object is required for verification.',
          code: 'INVALID_SNAPSHOT_INPUT'
        });
      }

      const candidate =
        'snapshot' in req.body &&
        req.body.snapshot &&
        typeof req.body.snapshot === 'object'
          ? (req.body as { snapshot: unknown }).snapshot
          : req.body;

      try {
        const verification = verifyAdminSnapshot(candidate, {
          env: process.env,
          secret: deps.adminSnapshotSecret,
          nowMs: getNow()
        });
        return res.status(200).json(verification);
      } catch (error: unknown) {
        console.error(
          '[KÜLV Admin] Snapshot verification failed:',
          formatSafeErrorSummary(error)
        );
        return res.status(500).json({
          error: 'Failed to verify admin snapshot.',
          code: 'ADMIN_SNAPSHOT_VERIFY_ERROR'
        });
      }
    }
  );

  app.post('/api/webhooks/montonio', webhookLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = typeof req.body?.orderToken === 'string' ? req.body.orderToken : '';
    if (!token) {
      return res.status(400).json({ error: 'Missing orderToken.', code: 'INVALID_WEBHOOK' });
    }
    try {
      const verified = await billingService.processMontonioWebhookAsync(token);
      return res.status(200).json({ received: true, status: verified.status });
    } catch (error: unknown) {
      if (error instanceof BillingServiceError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('[KÜLV Webhook] Montonio processing error:', formatSafeErrorSummary(error));
      return res.status(503).json({ error: 'Temporary webhook persistence failure.', code: 'WEBHOOK_STORAGE_ERROR' });
    }
  });

  app.post(
    '/api/webhooks/makecommerce',
    webhookLimiter,
    express.urlencoded({ extended: false, limit: '64kb' }),
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const jsonString = typeof req.body?.json === 'string' ? req.body.json : '';
      const mac = typeof req.body?.mac === 'string' ? req.body.mac : '';
      if (!jsonString || !mac) {
        return res.status(400).json({ error: 'Missing MakeCommerce json or mac.', code: 'INVALID_WEBHOOK' });
      }
      try {
        const verified = await billingService.processMakeCommerceWebhookAsync(jsonString, mac);
        return res.status(200).json({ received: true, status: verified.status });
      } catch (error: unknown) {
        if (error instanceof BillingServiceError) {
          return res.status(error.status).json({ error: error.message, code: error.code });
        }
        console.error('[KÜLV Webhook] MakeCommerce processing error:', formatSafeErrorSummary(error));
        return res.status(503).json({ error: 'Temporary webhook persistence failure.', code: 'WEBHOOK_STORAGE_ERROR' });
      }
    }
  );

  app.use('/api', createApiLimiter(trustProxyHops), (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'Not found'
    });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
    console.error('[KÜLV API] Unhandled error:', formatSafeErrorSummary(err));
    res.setHeader('Cache-Control', 'no-store');
    res.status(500).json({
      error: 'Internal server error.',
      code: 'INTERNAL_ERROR'
    });
  });

  return app;
}

const NON_HTML_ASSET_EXTENSIONS = [
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.mts',
  '.css',
  '.map',
  '.json',
  '.webp',
  '.png',
  '.jpg',
  '.jpeg',
  '.svg',
  '.ico',
  '.woff',
  '.woff2'
];

export function isModuleOrAssetPath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  if (
    lower.startsWith('/assets/') ||
    lower.startsWith('/src/') ||
    lower.startsWith('/node_modules/') ||
    lower.startsWith('/@') ||
    lower.startsWith('/fonts/') ||
    lower.startsWith('/icons/')
  ) {
    return true;
  }
  return NON_HTML_ASSET_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export async function registerStaticServing(app: Express): Promise<void> {
  const distPath = path.resolve(process.cwd(), 'dist');
  const hasBuiltClient = fs.existsSync(path.join(distPath, 'index.html'));
  const shouldUseVite =
    !isProduction() &&
    (process.env.NODE_ENV === 'development' || !hasBuiltClient);

  if (shouldUseVite) {
    try {
      const { createServer: createViteServer } = await import('vite');

      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: false
        },
        appType: 'spa'
      });

      app.use((req: Request, res: Response, next: NextFunction) => {
        if (
          (req.method !== 'GET' && req.method !== 'HEAD') ||
          req.path.startsWith('/api') ||
          req.path.startsWith('/go/') ||
          req.path === '/health' ||
          req.path === '/readyz' ||
          req.path === '/robots.txt' ||
          req.path === '/sitemap.xml' ||
          isModuleOrAssetPath(req.path)
        ) {
          return next();
        }

        const origin = resolvePublicOrigin(process.env, req, {
          trustForwardedHeaders: getTrustProxyHops() > 0
        });
        const chunks: Buffer[] = [];
        const origWrite = res.write.bind(res);
        const origEnd = res.end.bind(res);

        res.write = ((
          chunk: unknown,
          encodingOrCb?: BufferEncoding | ((error: Error | null | undefined) => void),
          cb?: (error: Error | null | undefined) => void
        ) => {
          const contentType = String(res.getHeader('content-type') || '');
          if (contentType && !contentType.includes('text/html')) {
            return origWrite(chunk as Parameters<typeof origWrite>[0], encodingOrCb as BufferEncoding, cb);
          }
          if (chunk !== undefined && chunk !== null) {
            const enc = typeof encodingOrCb === 'string' ? encodingOrCb : 'utf8';
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
          }
          const callback = typeof encodingOrCb === 'function' ? encodingOrCb : cb;
          if (callback) callback(null);
          return true;
        }) as typeof res.write;

        res.end = ((
          chunk?: unknown,
          encodingOrCb?: BufferEncoding | (() => void),
          cb?: () => void
        ) => {
          if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
            const enc = typeof encodingOrCb === 'string' ? encodingOrCb : 'utf8';
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
          }
          const callback: (() => void) | undefined =
            typeof chunk === 'function'
              ? (chunk as () => void)
              : typeof encodingOrCb === 'function'
                ? encodingOrCb
                : cb;

          const bodyBuf = Buffer.concat(chunks);
          const contentType = String(res.getHeader('content-type') || '');
          if (contentType.includes('text/html') && bodyBuf.length > 0) {
            const transformedHtml = injectAbsoluteSeoUrls(bodyBuf.toString('utf8'), origin);
            const transformedBuf = Buffer.from(transformedHtml, 'utf8');
            res.removeHeader('Content-Length');
            res.setHeader('Content-Length', transformedBuf.length);
            return origEnd(transformedBuf, callback);
          }

          if (bodyBuf.length > 0) {
            return origEnd(bodyBuf, callback);
          }
          return origEnd(callback);
        }) as typeof res.end;

        next();
      });

      app.use(vite.middlewares);

      app.use((req: Request, res: Response, next: NextFunction) => {
        if (
          req.path.startsWith('/api') ||
          req.path.startsWith('/go/') ||
          req.path === '/health' ||
          req.path === '/readyz' ||
          req.path === '/robots.txt' ||
          req.path === '/sitemap.xml'
        ) {
          return next();
        }
        if (isModuleOrAssetPath(req.path)) {
          return res.status(404).type('text/plain').send('Module or asset not found');
        }
        next();
      });
      return;
    } catch (error) {
      if (!hasBuiltClient || process.env.NODE_ENV === 'development') {
        throw error;
      }
    }
  }

  app.use(
    express.static(distPath, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store');
        } else if (
          filePath.endsWith('sw.js') ||
          filePath.endsWith('manifest.json') ||
          filePath.endsWith('precache-manifest.json')
        ) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`) && !filePath.includes(`${path.sep}aistudio${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (
          filePath.endsWith('.webp') ||
          filePath.endsWith('.woff2') ||
          filePath.endsWith('.png') ||
          filePath.endsWith('.jpg') ||
          filePath.endsWith('.svg')
        ) {
          res.setHeader('Cache-Control', 'public, max-age=604800');
        }
      }
    })
  );

  const indexPath = path.join(distPath, 'index.html');
  let cachedIndexHtml: string | null = null;
  try {
    cachedIndexHtml = fs.readFileSync(indexPath, 'utf8');
  } catch {
    cachedIndexHtml = null;
  }

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET') {
      return next();
    }

    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/go/') ||
      req.path === '/health' ||
      req.path === '/readyz' ||
      req.path === '/robots.txt' ||
      req.path === '/sitemap.xml'
    ) {
      return next();
    }

    // Do NOT return index.html for missing module/asset files (prevents disallowed MIME type text/html errors)
    if (isModuleOrAssetPath(req.path)) {
      return res.status(404).type('text/plain').send('Asset not found');
    }

    const origin = resolvePublicOrigin(process.env, req, {
      trustForwardedHeaders: getTrustProxyHops() > 0
    });
    if (cachedIndexHtml !== null) {
      const html = injectAbsoluteSeoUrls(cachedIndexHtml, origin);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(html);
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(indexPath);
  });

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: 'Not found'
    });
  });
}

export function setupGracefulShutdown(
  server: http.Server,
  forceTimeoutMs: number = 10_000
): (signal?: string) => Promise<void> {
  let isShuttingDown = false;

  const shutdown = (signal: string = 'SIGTERM'): Promise<void> => {
    if (isShuttingDown) {
      return Promise.resolve();
    }
    isShuttingDown = true;

    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Graceful shutdown initiated',
        signal
      })
    );

    const forceTimer = setTimeout(() => {
      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'error',
          message: 'Graceful shutdown timed out, forcing exit'
        })
      );
      if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
      }
      void closeSqlPool().catch(() => {});
      if (!process.env.VITEST && !process.env.JEST_WORKER_ID) {
        process.exit(1);
      }
    }, forceTimeoutMs);
    forceTimer.unref();

    return new Promise<void>((resolve, reject) => {
      server.close((err) => {
        clearTimeout(forceTimer);
        const poolCleanup = closeSqlPool().catch((poolErr: unknown) => {
          console.error(
            JSON.stringify({
              timestamp: new Date().toISOString(),
              level: 'error',
              message: 'Error closing SQL pool',
              error: poolErr instanceof Error ? poolErr.message : 'unknown'
            })
          );
        });
        if (err) {
          console.error(
            JSON.stringify({
              timestamp: new Date().toISOString(),
              level: 'error',
              message: 'Error closing HTTP server',
              error: err.message
            })
          );
          void poolCleanup.finally(() => reject(err));
          return;
        }

        void poolCleanup.finally(() => {
          console.log(
            JSON.stringify({
              timestamp: new Date().toISOString(),
              level: 'info',
              message: 'Server closed gracefully'
            })
          );
          resolve();
        });
      });
    });
  };

  const onSigterm = () => {
    shutdown('SIGTERM').then(() => {
      if (!process.env.VITEST && !process.env.JEST_WORKER_ID) process.exit(0);
    });
  };

  const onSigint = () => {
    shutdown('SIGINT').then(() => {
      if (!process.env.VITEST && !process.env.JEST_WORKER_ID) process.exit(0);
    });
  };

  process.once('SIGTERM', onSigterm);
  process.once('SIGINT', onSigint);

  return shutdown;
}

export function shouldAutoStartServer(
  argv1: string | undefined = process.argv[1],
  moduleUrl: string = import.meta.url,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  // Never auto-start when imported inside unit/integration test runners.
  if (env.VITEST || env.JEST_WORKER_ID) {
    return false;
  }

  if (!argv1) {
    return false;
  }

  try {
    const entryPath = path.resolve(argv1);
    const modulePath = path.resolve(fileURLToPath(moduleUrl));
    if (entryPath === modulePath) {
      return true;
    }
    return fs.realpathSync(entryPath) === fs.realpathSync(modulePath);
  } catch {
    return false;
  }
}

export async function startServer(): Promise<http.Server> {
  const app = createApp();

  await registerStaticServing(app);

  const port = getPort();
  const host = getHost();
  const server = http.createServer(app);

  return new Promise((resolve, reject) => {
    const onError = (error: Error) => {
      reject(error);
    };

    server.once('error', onError);
    server.listen(port, host, () => {
      server.off('error', onError);
      const address = server.address();
      const boundPort = address && typeof address === 'object' ? address.port : port;
      console.log(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'info',
          message: 'Server started',
          host,
          port: boundPort,
          environment: isProduction() ? 'production' : (process.env.NODE_ENV ?? 'development')
        })
      );
      setupGracefulShutdown(server);
      resolve(server);
    });
  });
}

// Start whenever server.ts is executed directly (including Cloud Run regardless of NODE_ENV);
// test runners import createApp() instead.
if (shouldAutoStartServer()) {
  startServer().catch((error: unknown) => {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'error',
        type: 'server_startup_failed',
        message: error instanceof Error ? error.message : String(error)
      })
    );
    process.exit(1);
  });
}

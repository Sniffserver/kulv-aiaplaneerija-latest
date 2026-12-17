import crypto from 'node:crypto';
import fs from 'node:fs';
import type { Request } from 'express';
import { cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import firebaseAppletConfig from '../../firebase-applet-config.json' with { type: 'json' };

export interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

export interface ServerAuthVerifier {
  isConfigured: () => boolean;
  verifyIdToken: (token: string) => Promise<VerifiedFirebaseUser | null>;
}

export interface RequestAuthResult {
  authenticated: boolean;
  user: VerifiedFirebaseUser | null;
  error: 'INVALID_AUTH_TOKEN' | 'AUTH_NOT_CONFIGURED' | null;
}

export interface FirebaseAdminServices {
  app: App;
  auth: Auth;
  db: Firestore | null;
  hasIamCredentials: boolean;
}

let cachedServices: FirebaseAdminServices | null | undefined;

interface AppletConfigShape {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function readAppletConfig(): AppletConfigShape {
  return (firebaseAppletConfig ?? {}) as AppletConfigShape;
}

function tryParseServiceAccountObject(candidate: string): ServiceAccount | null {
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) {
    return null;
  }
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const rawEmail = parsed.client_email ?? parsed.clientEmail;
    const rawKey = parsed.private_key ?? parsed.privateKey;
    const rawProjectId = parsed.project_id ?? parsed.projectId;
    if (typeof rawEmail !== 'string' || !rawEmail.includes('@')) {
      return null;
    }
    if (typeof rawKey !== 'string' || !rawKey.includes('PRIVATE KEY')) {
      return null;
    }
    const normalizedKey = rawKey.includes('\\n') ? rawKey.replace(/\\n/g, '\n') : rawKey;
    return {
      ...parsed,
      ...(typeof rawProjectId === 'string' && rawProjectId.trim() ? { projectId: rawProjectId.trim() } : {}),
      clientEmail: rawEmail.trim(),
      privateKey: normalizedKey
    } as ServiceAccount;
  } catch {
    return null;
  }
}

/**
 * Parses FIREBASE_SERVICE_ACCOUNT_JSON from either raw JSON or base64-encoded JSON.
 * Returns null cleanly for empty, placeholder, or non-JSON values (e.g. "S") without throwing.
 */
export function parseServiceAccountJson(raw: string | undefined): ServiceAccount | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const direct = tryParseServiceAccountObject(trimmed);
  if (direct) return direct;

  if (trimmed.length >= 40 && /^[A-Za-z0-9+/=\r\n]+$/.test(trimmed)) {
    try {
      const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
      return tryParseServiceAccountObject(decoded);
    } catch {
      return null;
    }
  }

  return null;
}

function isAiStudioPreviewRuntime(env: NodeJS.ProcessEnv): boolean {
  const kService = env.K_SERVICE?.trim() ?? '';
  return /^ais-(dev|pre)-/i.test(kService);
}

function isTestRunner(env: NodeJS.ProcessEnv): boolean {
  return Boolean(env.VITEST || env.JEST_WORKER_ID);
}

function hasValidGoogleApplicationCredentials(env: NodeJS.ProcessEnv): boolean {
  const gacPath = env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (!gacPath) return false;
  try {
    return fs.existsSync(gacPath);
  } catch {
    return false;
  }
}

function sanitizeConfigId(value: string | undefined, placeholder: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === placeholder) return undefined;
  return trimmed;
}

/**
 * Lazily initializes Firebase Admin SDK.
 * - ID token verification (without revocation lookup) only requires a valid projectId and needs no IAM.
 * - Server-side Firestore access requires explicit valid credentials, an emulator, or non-preview Cloud Run ADC.
 * - Invalid/placeholder FIREBASE_SERVICE_ACCOUNT_JSON values are ignored cleanly without throwing SyntaxError.
 */
export function getFirebaseAdminServices(
  env: NodeJS.ProcessEnv = process.env
): FirebaseAdminServices | null {
  const useDefaultCache = env === process.env;
  if (useDefaultCache && cachedServices !== undefined) {
    return cachedServices;
  }

  const appletConfig = readAppletConfig();
  const parsedServiceAccount = parseServiceAccountJson(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const projectId =
    sanitizeConfigId(env.FIREBASE_PROJECT_ID, 'remixed-project-id') ||
    sanitizeConfigId(env.GOOGLE_CLOUD_PROJECT, 'remixed-project-id') ||
    sanitizeConfigId(parsedServiceAccount?.projectId, 'remixed-project-id') ||
    sanitizeConfigId(appletConfig.projectId, 'remixed-project-id');
  const databaseId =
    sanitizeConfigId(env.FIREBASE_DATABASE_ID, 'remixed-firestore-database-id') ||
    sanitizeConfigId(appletConfig.firestoreDatabaseId, 'remixed-firestore-database-id');

  const hasIamFirestoreAccess = Boolean(
    parsedServiceAccount ||
      hasValidGoogleApplicationCredentials(env) ||
      env.FIRESTORE_EMULATOR_HOST?.trim() ||
      (env.K_SERVICE?.trim() && !isAiStudioPreviewRuntime(env) && !isTestRunner(env))
  );

  const hasAuthAccess = Boolean(
    hasIamFirestoreAccess ||
      env.FIREBASE_AUTH_EMULATOR_HOST?.trim() ||
      (Boolean(projectId) && !isTestRunner(env))
  );

  if (!hasAuthAccess) {
    if (useDefaultCache) {
      cachedServices = null;
    }
    return null;
  }

  try {
    let app: App;
    if (getApps().length > 0) {
      app = getApps()[0]!;
    } else if (parsedServiceAccount) {
      app = initializeApp({
        credential: cert(parsedServiceAccount),
        ...(projectId ? { projectId } : {})
      });
    } else {
      app = initializeApp(projectId ? { projectId } : undefined);
    }

    const auth = getAuth(app);
    const db = hasIamFirestoreAccess
      ? databaseId && databaseId !== '(default)'
        ? getFirestore(app, databaseId)
        : getFirestore(app)
      : null;

    const services: FirebaseAdminServices = {
      app,
      auth,
      db,
      hasIamCredentials: hasIamFirestoreAccess
    };
    if (useDefaultCache) {
      cachedServices = services;
    }
    return services;
  } catch (error) {
    console.warn('[KÜLV] Firebase Admin initialization skipped:', error);
    if (useDefaultCache) {
      cachedServices = null;
    }
    return null;
  }
}

export function resetFirebaseAdminCacheForTest(): void {
  cachedServices = undefined;
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (typeof authHeader !== 'string') return null;
  const trimmed = authHeader.trim();
  if (!trimmed.toLowerCase().startsWith('bearer ')) return null;
  const token = trimmed.slice(7).trim();
  if (!token || token.length < 20 || token.length > 8192) return null;
  return token;
}

export function createFirebaseAuthVerifier(
  overrides?: Partial<ServerAuthVerifier> & { env?: NodeJS.ProcessEnv }
): ServerAuthVerifier {
  if (overrides?.isConfigured && overrides?.verifyIdToken) {
    return {
      isConfigured: overrides.isConfigured,
      verifyIdToken: overrides.verifyIdToken
    };
  }

  const getServices = () => getFirebaseAdminServices(overrides?.env ?? process.env);
  let warnedRevocationFallback = false;

  return {
    isConfigured: () => Boolean(getServices()),
    verifyIdToken: async (token: string): Promise<VerifiedFirebaseUser | null> => {
      const services = getServices();
      if (!services) return null;
      try {
        const decoded = await services.auth.verifyIdToken(token, services.hasIamCredentials);
        if (!decoded?.uid) return null;
        return {
          uid: decoded.uid,
          email: typeof decoded.email === 'string' ? decoded.email : undefined,
          emailVerified: Boolean(decoded.email_verified),
          isAdmin: Boolean(decoded.admin === true || decoded.role === 'admin')
        };
      } catch (err: unknown) {
        const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
        if (
          services.hasIamCredentials &&
          (code === 'auth/insufficient-permission' || code === 'app/invalid-credential')
        ) {
          if (!warnedRevocationFallback) {
            warnedRevocationFallback = true;
            console.warn(
              '[KÜLV Auth] Token revocation lookup unavailable due to IAM credentials; falling back to signature/expiry verification.'
            );
          }
          try {
            const decoded = await services.auth.verifyIdToken(token, false);
            if (!decoded?.uid) return null;
            return {
              uid: decoded.uid,
              email: typeof decoded.email === 'string' ? decoded.email : undefined,
              emailVerified: Boolean(decoded.email_verified),
              isAdmin: Boolean(decoded.admin === true || decoded.role === 'admin')
            };
          } catch {
            return null;
          }
        }
        return null;
      }
    }
  };
}

export async function verifyRequestAuth(
  req: Pick<Request, 'header'>,
  verifier: ServerAuthVerifier
): Promise<RequestAuthResult> {
  const rawHeader = req.header('authorization');
  if (!rawHeader || rawHeader.trim() === '') {
    return { authenticated: false, user: null, error: null };
  }

  const token = extractBearerToken(rawHeader);
  if (!token) {
    return { authenticated: false, user: null, error: 'INVALID_AUTH_TOKEN' };
  }
  if (!verifier.isConfigured()) {
    return { authenticated: false, user: null, error: 'AUTH_NOT_CONFIGURED' };
  }

  const user = await verifier.verifyIdToken(token);
  if (!user) {
    return { authenticated: false, user: null, error: 'INVALID_AUTH_TOKEN' };
  }

  return { authenticated: true, user, error: null };
}

function timingSafeEqualsString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export const DEFAULT_ADMIN_OWNER_EMAIL = 'sniffserver@gmail.com';

export function isAuthorizedAdminUser(
  user: VerifiedFirebaseUser | null | undefined,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  if (!user) return false;
  if (user.isAdmin) return true;
  if (!user.emailVerified || !user.email) return false;
  const configuredOwner = (env.ADMIN_OWNER_EMAIL?.trim() || DEFAULT_ADMIN_OWNER_EMAIL).toLowerCase();
  const allowedList = configuredOwner
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowedList.includes(user.email.trim().toLowerCase());
}

export function getFirestoreConfigSummary(): {
  configured: boolean;
  databaseMode: 'named' | 'default' | 'unconfigured';
} {
  const cfg = readAppletConfig();
  const projectId = sanitizeConfigId(cfg.projectId, 'remixed-project-id');
  if (!projectId) {
    return { configured: false, databaseMode: 'unconfigured' };
  }
  const databaseId = sanitizeConfigId(cfg.firestoreDatabaseId, 'remixed-firestore-database-id');
  return {
    configured: true,
    databaseMode: databaseId && databaseId !== '(default)' ? 'named' : 'default'
  };
}

export const MIN_ADMIN_METRICS_TOKEN_LENGTH = 16;

export function isValidConfiguredAdminToken(raw: string | undefined): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return false;
  return trimmed.length >= MIN_ADMIN_METRICS_TOKEN_LENGTH;
}

export async function verifyAdminRequest(
  req: Pick<Request, 'header'>,
  env: NodeJS.ProcessEnv,
  verifier: ServerAuthVerifier
): Promise<boolean> {
  const expectedAdminToken = env.ADMIN_METRICS_TOKEN?.trim();
  const providedAdminToken = req.header('x-kulv-admin-token')?.trim();
  if (
    isValidConfiguredAdminToken(expectedAdminToken) &&
    providedAdminToken &&
    timingSafeEqualsString(providedAdminToken, expectedAdminToken)
  ) {
    return true;
  }

  const authResult = await verifyRequestAuth(req, verifier);
  return Boolean(authResult.authenticated && isAuthorizedAdminUser(authResult.user, env));
}

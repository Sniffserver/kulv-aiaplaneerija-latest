import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';
import { cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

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
  db: Firestore;
}

let cachedServices: FirebaseAdminServices | null | undefined;

interface AppletConfigShape {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function readAppletConfig(): AppletConfigShape {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return {};
    return JSON.parse(fs.readFileSync(configPath, 'utf8')) as AppletConfigShape;
  } catch {
    return {};
  }
}

function hasAdminCredentialsConfigured(env: NodeJS.ProcessEnv): boolean {
  return Boolean(
    env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() ||
      env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ||
      env.FIRESTORE_EMULATOR_HOST?.trim() ||
      env.FIREBASE_AUTH_EMULATOR_HOST?.trim() ||
      env.K_SERVICE?.trim()
  );
}

/**
 * Lazily initializes Firebase Admin SDK when credentials or Cloud Run/Emulator
 * environment variables are present. Returns null cleanly in unconfigured local dev/tests.
 */
export function getFirebaseAdminServices(
  env: NodeJS.ProcessEnv = process.env
): FirebaseAdminServices | null {
  if (cachedServices !== undefined) {
    return cachedServices;
  }
  if (!hasAdminCredentialsConfigured(env)) {
    cachedServices = null;
    return null;
  }

  try {
    const appletConfig = readAppletConfig();
    const projectId =
      env.FIREBASE_PROJECT_ID?.trim() ||
      env.GOOGLE_CLOUD_PROJECT?.trim() ||
      appletConfig.projectId?.trim();
    const databaseId =
      env.FIREBASE_DATABASE_ID?.trim() || appletConfig.firestoreDatabaseId?.trim();

    let app: App;
    if (getApps().length > 0) {
      app = getApps()[0]!;
    } else {
      const rawJson = env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
      if (rawJson) {
        const parsed = JSON.parse(rawJson) as ServiceAccount;
        app = initializeApp({
          credential: cert(parsed),
          ...(projectId ? { projectId } : {})
        });
      } else {
        app = initializeApp(projectId ? { projectId } : undefined);
      }
    }

    const auth = getAuth(app);
    const db = databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);
    cachedServices = { app, auth, db };
    return cachedServices;
  } catch (error) {
    console.warn('[KÜLV] Firebase Admin initialization skipped:', error);
    cachedServices = null;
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

  return {
    isConfigured: () => Boolean(getServices()),
    verifyIdToken: async (token: string): Promise<VerifiedFirebaseUser | null> => {
      const services = getServices();
      if (!services) return null;
      try {
        const decoded = await services.auth.verifyIdToken(token, true);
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

export async function verifyAdminRequest(
  req: Pick<Request, 'header'>,
  env: NodeJS.ProcessEnv,
  verifier: ServerAuthVerifier
): Promise<boolean> {
  const expectedAdminToken = env.ADMIN_METRICS_TOKEN?.trim();
  const providedAdminToken = req.header('x-kulv-admin-token')?.trim();
  if (
    expectedAdminToken &&
    providedAdminToken &&
    timingSafeEqualsString(providedAdminToken, expectedAdminToken)
  ) {
    return true;
  }

  const authResult = await verifyRequestAuth(req, verifier);
  return Boolean(authResult.authenticated && authResult.user?.isAdmin);
}

import { isIP } from 'node:net';
import { z } from 'zod';
import { parseServiceAccountJson } from './firebaseAdmin.ts';

export type EnvValidationSeverity = 'error' | 'warning';

export interface EnvValidationIssue {
  variable: string;
  severity: EnvValidationSeverity;
  message: string;
}

export interface ServerEnvValidationResult {
  ok: boolean;
  isProduction: boolean;
  errors: EnvValidationIssue[];
  warnings: EnvValidationIssue[];
  checkedVars: number;
}

export const ENV_VAR_NAMES = [
  'NODE_ENV',
  'PORT',
  'HOST',
  'TRUST_PROXY_HOPS',
  'TRUST_RFC7239_FORWARDED',
  'CORS_ORIGINS',
  'CSP_FRAME_ANCESTORS',
  'APP_URL',
  'OPENWEATHER_API_KEY',
  'GEMINI_API_KEY',
  'BILLING_PROVIDER',
  'MONTONIO_ACCESS_KEY',
  'MONTONIO_SECRET_KEY',
  'MONTONIO_SANDBOX',
  'MAKECOMMERCE_SHOP_ID',
  'MAKECOMMERCE_SECRET_KEY',
  'MAKECOMMERCE_TEST_MODE',
  'KULV_ENTITLEMENT_SECRET',
  'BILLING_SELLER_NAME',
  'BILLING_SELLER_REG_CODE',
  'BILLING_SELLER_VAT_NUMBER',
  'BILLING_SELLER_ADDRESS',
  'BILLING_SUPPORT_EMAIL',
  'AFFILIATE_TAG_SEEMNEMAALIM',
  'AFFILIATE_TAG_HANSAPLANT',
  'AFFILIATE_TAG_GARDEST',
  'AFFILIATE_TAG_BAUHOF',
  'AFFILIATE_TAG_KRAUTA',
  'REQUIRE_FIREBASE_AUTH',
  'ADMIN_METRICS_TOKEN',
  'ADMIN_SNAPSHOT_SIGNING_SECRET',
  'ADMIN_OWNER_EMAIL',
  'FIREBASE_SERVICE_ACCOUNT_JSON',
  'FIREBASE_DATABASE_ID',
  'FIREBASE_PROJECT_ID',
  'GOOGLE_CLOUD_PROJECT',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'FIRESTORE_EMULATOR_HOST',
  'FIREBASE_AUTH_EMULATOR_HOST',
  'SQL_HOST',
  'SQL_USER',
  'SQL_PASSWORD',
  'SQL_DB_NAME',
  'SQL_ADMIN_USER',
  'SQL_ADMIN_PASSWORD',
  'K_SERVICE',
  'K_REVISION'
] as const;

const MIN_ENTITLEMENT_SECRET_LENGTH = 32;
const MIN_ADMIN_TOKEN_LENGTH = 16;

const booleanStringSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((val) => val === 'true' || val === 'false', {
    message: 'Must be "true" or "false".'
  });

const emailSchema = z.string().trim().email();

const STRICT_HTTPS_FRAME_ANCESTOR_RE =
  /^https:\/\/(?:\*\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*(?::\d{1,5})?$/i;

export function isValidCspFrameAncestor(entry: string): boolean {
  const trimmed = entry.trim();
  if (trimmed === "'self'" || trimmed === "'none'") {
    return true;
  }
  if (!STRICT_HTTPS_FRAME_ANCESTOR_RE.test(trimmed)) {
    return false;
  }
  const portMatch = /:(\d{1,5})$/.exec(trimmed);
  if (portMatch) {
    const port = Number(portMatch[1]);
    return port >= 1 && port <= 65535;
  }
  return true;
}

function getTrimmed(env: NodeJS.ProcessEnv, name: string): string {
  const raw = env[name];
  return typeof raw === 'string' ? raw.trim() : '';
}

function detectProduction(env: NodeJS.ProcessEnv): boolean {
  const nodeEnv = getTrimmed(env, 'NODE_ENV');
  if (nodeEnv === 'production') {
    return true;
  }
  if (nodeEnv === 'development' || nodeEnv === 'test') {
    return false;
  }
  return Boolean(getTrimmed(env, 'K_SERVICE') || getTrimmed(env, 'K_REVISION'));
}

function isValidHttpUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Validates all known server environment variables at startup without ever
 * exposing or logging raw secret values.
 */
export function validateServerEnv(
  env: NodeJS.ProcessEnv = process.env
): ServerEnvValidationResult {
  const errors: EnvValidationIssue[] = [];
  const warnings: EnvValidationIssue[] = [];
  const prod = detectProduction(env);

  const addError = (variable: string, message: string) => {
    errors.push({ variable, severity: 'error', message });
  };
  const addWarning = (variable: string, message: string) => {
    warnings.push({ variable, severity: 'warning', message });
  };

  // Core runtime settings
  const nodeEnv = getTrimmed(env, 'NODE_ENV');
  if (nodeEnv && !['development', 'production', 'test'].includes(nodeEnv)) {
    addError('NODE_ENV', 'Must be one of: development, production, test.');
  }

  const portRaw = getTrimmed(env, 'PORT');
  if (portRaw) {
    const port = Number(portRaw);
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
      addError('PORT', 'Must be an integer between 0 and 65535.');
    }
  }

  const hostRaw = getTrimmed(env, 'HOST');
  if (hostRaw && isIP(hostRaw) === 0 && hostRaw !== 'localhost') {
    const isCloudRun = Boolean(getTrimmed(env, 'K_SERVICE') || getTrimmed(env, 'K_REVISION'));
    if (isCloudRun) {
      addWarning('HOST', 'Unrecognized HOST ignored on Cloud Run (binding to 0.0.0.0).');
    } else {
      addError('HOST', 'Must be a valid IP address or "localhost".');
    }
  }

  const trustProxyRaw = getTrimmed(env, 'TRUST_PROXY_HOPS');
  if (trustProxyRaw) {
    if (!/^\d+$/.test(trustProxyRaw)) {
      addError('TRUST_PROXY_HOPS', 'Must be an integer between 0 and 10.');
    } else {
      const hops = Number.parseInt(trustProxyRaw, 10);
      if (!Number.isInteger(hops) || hops < 0 || hops > 10) {
        addError('TRUST_PROXY_HOPS', 'Must be an integer between 0 and 10.');
      }
    }
  }

  for (const boolVar of [
    'TRUST_RFC7239_FORWARDED',
    'REQUIRE_FIREBASE_AUTH',
    'MONTONIO_SANDBOX',
    'MAKECOMMERCE_TEST_MODE'
  ] as const) {
    const raw = getTrimmed(env, boolVar);
    if (raw && !booleanStringSchema.safeParse(raw).success) {
      addError(boolVar, 'Must be "true" or "false".');
    }
  }

  if (prod && getTrimmed(env, 'REQUIRE_FIREBASE_AUTH').toLowerCase() === 'false') {
    addWarning(
      'REQUIRE_FIREBASE_AUTH',
      'Explicitly set to false in production; protected API routes will allow unauthenticated calls.'
    );
  }

  // Origins, framing, and public URL
  const appUrlRaw = getTrimmed(env, 'APP_URL');
  if (appUrlRaw) {
    const parsedAppUrl = isValidHttpUrl(appUrlRaw);
    if (!parsedAppUrl) {
      addError('APP_URL', 'Must be a valid http:// or https:// URL.');
    } else if (prod && parsedAppUrl.protocol !== 'https:') {
      addWarning('APP_URL', 'Should use https:// in production.');
    }
  } else if (prod) {
    addWarning('APP_URL', 'Not set in production; falling back to default public origin.');
  }

  const corsRaw = getTrimmed(env, 'CORS_ORIGINS');
  if (corsRaw) {
    const origins = corsRaw
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);
    for (const origin of origins) {
      if (origin === '*') {
        addError('CORS_ORIGINS', 'Wildcard "*" is not allowed; specify explicit origins.');
        break;
      }
      const parsed = isValidHttpUrl(origin);
      if (!parsed || parsed.origin !== origin) {
        addError('CORS_ORIGINS', 'Contains an invalid origin; use exact scheme://host[:port] entries.');
        break;
      }
      if (prod && parsed.protocol !== 'https:') {
        addWarning('CORS_ORIGINS', 'Contains a non-HTTPS origin in production.');
      }
    }
  } else if (prod) {
    addWarning('CORS_ORIGINS', 'Not set in production; cross-origin browser requests will be blocked.');
  }

  const frameAncestorsRaw = getTrimmed(env, 'CSP_FRAME_ANCESTORS');
  if (frameAncestorsRaw) {
    const entries = frameAncestorsRaw
      .split(/[,\s]+/)
      .map((entry) => entry.trim())
      .filter(Boolean);
    const invalidEntry = entries.find((entry) => !isValidCspFrameAncestor(entry));
    if (invalidEntry) {
      addError(
        'CSP_FRAME_ANCESTORS',
        'Contains an invalid frame-ancestors entry; only \'self\', \'none\', or valid https:// origins are allowed.'
      );
    }
  }

  // External API keys (optional in dev/preview, warned when absent)
  if (!getTrimmed(env, 'OPENWEATHER_API_KEY')) {
    addWarning('OPENWEATHER_API_KEY', 'Not set; /api/weather and /readyz will report not ready.');
  }
  if (!getTrimmed(env, 'GEMINI_API_KEY')) {
    addWarning('GEMINI_API_KEY', 'Not set; AI Plant Clinic and Garden Advisor will return 503.');
  }

  // Billing configuration
  const billingProviderRaw = getTrimmed(env, 'BILLING_PROVIDER').toLowerCase();
  if (billingProviderRaw && billingProviderRaw !== 'montonio' && billingProviderRaw !== 'makecommerce') {
    addError('BILLING_PROVIDER', 'Must be "montonio" or "makecommerce".');
  }

  const montonioAccess = getTrimmed(env, 'MONTONIO_ACCESS_KEY');
  const montonioSecret = getTrimmed(env, 'MONTONIO_SECRET_KEY');
  if (Boolean(montonioAccess) !== Boolean(montonioSecret)) {
    addWarning('MONTONIO_ACCESS_KEY', 'Both MONTONIO_ACCESS_KEY and MONTONIO_SECRET_KEY must be set together.');
  }

  const mcShopId = getTrimmed(env, 'MAKECOMMERCE_SHOP_ID');
  const mcSecret = getTrimmed(env, 'MAKECOMMERCE_SECRET_KEY');
  if (Boolean(mcShopId) !== Boolean(mcSecret)) {
    addWarning('MAKECOMMERCE_SHOP_ID', 'Both MAKECOMMERCE_SHOP_ID and MAKECOMMERCE_SECRET_KEY must be set together.');
  }

  const entitlementSecret = getTrimmed(env, 'KULV_ENTITLEMENT_SECRET');
  if (!entitlementSecret) {
    if (prod) {
      addWarning(
        'KULV_ENTITLEMENT_SECRET',
        `Not set in production; checkout and entitlement signing will fail closed (HTTP 503) until a >=${MIN_ENTITLEMENT_SECRET_LENGTH}-character secret is configured.`
      );
    }
  } else if (entitlementSecret.length < MIN_ENTITLEMENT_SECRET_LENGTH) {
    addWarning(
      'KULV_ENTITLEMENT_SECRET',
      `Shorter than ${MIN_ENTITLEMENT_SECRET_LENGTH} characters; treated as unconfigured in production.`
    );
  }

  const supportEmail = getTrimmed(env, 'BILLING_SUPPORT_EMAIL');
  if (supportEmail && !emailSchema.safeParse(supportEmail).success) {
    addError('BILLING_SUPPORT_EMAIL', 'Must be a valid email address.');
  }

  const sellerFields = [
    'BILLING_SELLER_NAME',
    'BILLING_SELLER_REG_CODE',
    'BILLING_SELLER_VAT_NUMBER',
    'BILLING_SELLER_ADDRESS',
    'BILLING_SUPPORT_EMAIL'
  ] as const;
  const setSellerCount = sellerFields.filter((name) => Boolean(getTrimmed(env, name))).length;
  if (setSellerCount > 0 && setSellerCount < sellerFields.length) {
    addWarning('BILLING_SELLER_NAME', 'Seller invoicing metadata is only partially configured.');
  }

  // Admin & security secrets
  const adminToken = getTrimmed(env, 'ADMIN_METRICS_TOKEN');
  if (adminToken && adminToken.length < MIN_ADMIN_TOKEN_LENGTH) {
    addWarning(
      'ADMIN_METRICS_TOKEN',
      `Shorter than ${MIN_ADMIN_TOKEN_LENGTH} characters; token authentication will be ignored.`
    );
  }

  const snapshotSecret = getTrimmed(env, 'ADMIN_SNAPSHOT_SIGNING_SECRET');
  if (snapshotSecret && snapshotSecret.length < MIN_ENTITLEMENT_SECRET_LENGTH) {
    addWarning(
      'ADMIN_SNAPSHOT_SIGNING_SECRET',
      `Shorter than ${MIN_ENTITLEMENT_SECRET_LENGTH} characters; falling back to KULV_ENTITLEMENT_SECRET or ephemeral key.`
    );
  }

  const adminOwnerRaw = getTrimmed(env, 'ADMIN_OWNER_EMAIL');
  if (adminOwnerRaw) {
    const owners = adminOwnerRaw
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);
    if (owners.some((entry) => !emailSchema.safeParse(entry).success)) {
      addError('ADMIN_OWNER_EMAIL', 'Must contain valid comma-separated email addresses.');
    }
  } else if (prod && !adminToken) {
    addWarning('ADMIN_OWNER_EMAIL', 'Neither ADMIN_OWNER_EMAIL nor ADMIN_METRICS_TOKEN is set in production.');
  }

  // Firebase Admin config
  const serviceAccountRaw = getTrimmed(env, 'FIREBASE_SERVICE_ACCOUNT_JSON');
  if (serviceAccountRaw && !parseServiceAccountJson(serviceAccountRaw)) {
    addWarning(
      'FIREBASE_SERVICE_ACCOUNT_JSON',
      'Value is not valid service account JSON (or base64 JSON); it will be ignored safely.'
    );
  }

  // Cloud SQL config
  const sqlFields = ['SQL_HOST', 'SQL_USER', 'SQL_PASSWORD', 'SQL_DB_NAME'] as const;
  const setSqlCount = sqlFields.filter((name) => Boolean(getTrimmed(env, name))).length;
  if (setSqlCount > 0 && setSqlCount < sqlFields.length) {
    addWarning(
      'SQL_HOST',
      'Cloud SQL configuration is partial; SQL_HOST, SQL_USER, SQL_PASSWORD, and SQL_DB_NAME must all be set.'
    );
  }

  return {
    ok: errors.length === 0,
    isProduction: prod,
    errors,
    warnings,
    checkedVars: ENV_VAR_NAMES.length
  };
}

export function logServerEnvValidation(
  result: ServerEnvValidationResult,
  logger: Pick<Console, 'warn' | 'error'> = console
): void {
  const timestamp = new Date().toISOString();
  for (const issue of result.warnings) {
    logger.warn(
      JSON.stringify({
        timestamp,
        level: 'warn',
        type: 'env_validation_warning',
        variable: issue.variable,
        message: issue.message
      })
    );
  }
  for (const issue of result.errors) {
    if (!result.isProduction) {
      logger.warn(
        JSON.stringify({
          timestamp,
          level: 'warn',
          type: 'env_validation_warning',
          variable: issue.variable,
          message: `${issue.message} (Using safe development fallback.)`
        })
      );
      continue;
    }
    logger.error(
      JSON.stringify({
        timestamp,
        level: 'error',
        type: 'env_validation_error',
        variable: issue.variable,
        message: issue.message
      })
    );
  }
}

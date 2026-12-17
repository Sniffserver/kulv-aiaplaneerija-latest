/**
 * Server-side cryptographic HMAC-SHA256 snapshot signing and verification
 * for KÜLV admin Cloud SQL billing metrics and Firestore sync status exports.
 */

import crypto from 'node:crypto';
import { z } from 'zod';
import { isValidEntitlementSecret } from './billingService.ts';
import type {
  AdminMetricsResponse,
  SignedAdminSnapshot,
  SignedSnapshotVerificationResult
} from '../types/adminMetrics.ts';

export const ADMIN_SNAPSHOT_SCHEMA_VERSION = 'kulv-admin-snapshot-v1' as const;
export const ADMIN_SNAPSHOT_ISSUER = 'kulv-billing-admin' as const;
export const ADMIN_SNAPSHOT_ALGORITHM = 'HMAC-SHA256' as const;
export const ADMIN_SNAPSHOT_CANONICALIZATION = 'sorted-keys-json-v1' as const;

let ephemeralProcessSecret: string | null = null;

function getOrCreateEphemeralProcessSecret(): string {
  if (!ephemeralProcessSecret) {
    ephemeralProcessSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralProcessSecret;
}

export interface ResolvedSigningKey {
  secret: string;
  keyId: string;
  ephemeralKey: boolean;
}

export function computeSigningKeyId(secret: string): string {
  return crypto
    .createHash('sha256')
    .update(`kulv-admin-snapshot-key-id:${secret}`, 'utf8')
    .digest('hex')
    .slice(0, 12);
}

export function resolveAdminSnapshotSigningKey(
  env: NodeJS.ProcessEnv = process.env,
  explicitSecret?: string
): ResolvedSigningKey {
  if (isValidEntitlementSecret(explicitSecret)) {
    const trimmed = explicitSecret.trim();
    return {
      secret: trimmed,
      keyId: computeSigningKeyId(trimmed),
      ephemeralKey: false
    };
  }

  if (isValidEntitlementSecret(env.ADMIN_SNAPSHOT_SIGNING_SECRET)) {
    const trimmed = env.ADMIN_SNAPSHOT_SIGNING_SECRET.trim();
    return {
      secret: trimmed,
      keyId: computeSigningKeyId(trimmed),
      ephemeralKey: false
    };
  }

  if (isValidEntitlementSecret(env.KULV_ENTITLEMENT_SECRET)) {
    const trimmed = env.KULV_ENTITLEMENT_SECRET.trim();
    return {
      secret: trimmed,
      keyId: computeSigningKeyId(trimmed),
      ephemeralKey: false
    };
  }

  const ephemeral = getOrCreateEphemeralProcessSecret();
  return {
    secret: ephemeral,
    keyId: computeSigningKeyId(ephemeral),
    ephemeralKey: true
  };
}

/**
 * Deterministic recursive sorted-key JSON canonicalizer so signatures verify
 * identically even after pretty-printing or object key reordering.
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? JSON.stringify(value) : 'null';
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    const pairs = keys.map((key) => `${JSON.stringify(key)}:${canonicalizeJson(record[key])}`);
    return `{${pairs.join(',')}}`;
  }
  return 'null';
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function hmacSha256Hex(secret: string, input: string): string {
  return crypto.createHmac('sha256', secret).update(input, 'utf8').digest('hex');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0 || a.length % 2 !== 0) {
    return false;
  }
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length || bufA.length === 0) {
      return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function buildSigningEnvelopeInput(meta: {
  schemaVersion: string;
  snapshotId: string;
  issuedAt: string;
  issuer: string;
  payloadSha256: string;
}): string {
  return canonicalizeJson({
    issuer: meta.issuer,
    issuedAt: meta.issuedAt,
    payloadSha256: meta.payloadSha256,
    schemaVersion: meta.schemaVersion,
    snapshotId: meta.snapshotId
  });
}

const hex64Schema = z.string().regex(/^[0-9a-f]{64}$/i);

const regionalMetricSchema = z.object({
  region: z.string().min(1).max(120),
  activeSubscribers: z.number().int().min(0),
  seasonPasses: z.number().int().min(0),
  monthlyPasses: z.number().int().min(0),
  mrrCents: z.number().int().min(0)
});

const paymentMethodMetricSchema = z.object({
  paymentMethod: z.string().min(1).max(60),
  subscribers: z.number().int().min(0),
  mrrCents: z.number().int().min(0)
});

const adminMetricsPayloadSchema = z.object({
  generatedAt: z.string().min(1).max(64),
  billing: z.object({
    currency: z.literal('EUR'),
    vatRatePercent: z.number().min(0).max(100),
    activeSeasonPasses: z.number().int().min(0),
    activeMonthlyPasses: z.number().int().min(0),
    totalActiveSubscribers: z.number().int().min(0),
    mrrCents: z.number().int().min(0),
    netMrrCents: z.number().int().min(0),
    arrCents: z.number().int().min(0),
    paidOrdersCount: z.number().int().min(0),
    totalRevenueCents: z.number().int().min(0),
    totalRegisteredUsers: z.number().int().min(0),
    byRegion: z.array(regionalMetricSchema).max(200),
    byPaymentMethod: z.array(paymentMethodMetricSchema).max(50),
    dataSource: z.enum(['cloud_sql', 'memory_fallback'])
  }),
  cloudSql: z.object({
    configured: z.boolean(),
    status: z.enum(['healthy', 'degraded', 'unconfigured']),
    latencyMs: z.number().min(0).nullable(),
    checkedAt: z.string().min(1).max(64),
    pool: z.object({
      initialized: z.boolean(),
      totalCount: z.number().int().min(0),
      idleCount: z.number().int().min(0),
      waitingCount: z.number().int().min(0),
      activeCount: z.number().int().min(0),
      maxConnections: z.number().int().min(0)
    })
  }),
  firestore: z.object({
    configured: z.boolean(),
    syncArchitecture: z.enum([
      'hybrid_firestore_garden_sql_billing',
      'firestore_only',
      'local_only'
    ]),
    authVerifierReady: z.boolean(),
    clientGardenSyncEnabled: z.boolean(),
    databaseMode: z.enum(['named', 'default', 'unconfigured'])
  })
});

export const signedAdminSnapshotSchema = z.object({
  schemaVersion: z.literal(ADMIN_SNAPSHOT_SCHEMA_VERSION),
  snapshotId: z.string().min(4).max(120),
  issuedAt: z.string().min(10).max(64),
  issuer: z.literal(ADMIN_SNAPSHOT_ISSUER),
  payload: adminMetricsPayloadSchema,
  integrity: z.object({
    algorithm: z.literal(ADMIN_SNAPSHOT_ALGORITHM),
    canonicalization: z.literal(ADMIN_SNAPSHOT_CANONICALIZATION),
    keyId: z.string().regex(/^[0-9a-f]{12}$/i),
    payloadSha256: hex64Schema,
    signature: hex64Schema,
    ephemeralKey: z.boolean()
  })
});

export function signAdminSnapshot(
  payload: AdminMetricsResponse,
  options: {
    env?: NodeJS.ProcessEnv;
    secret?: string;
    nowMs?: number;
    snapshotId?: string;
  } = {}
): SignedAdminSnapshot {
  const nowMs = options.nowMs ?? Date.now();
  const issuedAt = new Date(nowMs).toISOString();
  const snapshotId =
    options.snapshotId ??
    `SNAP-${nowMs}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const key = resolveAdminSnapshotSigningKey(options.env ?? process.env, options.secret);

  const canonicalPayload = canonicalizeJson(payload);
  const payloadSha256 = sha256Hex(canonicalPayload);
  const signingInput = buildSigningEnvelopeInput({
    schemaVersion: ADMIN_SNAPSHOT_SCHEMA_VERSION,
    snapshotId,
    issuedAt,
    issuer: ADMIN_SNAPSHOT_ISSUER,
    payloadSha256
  });
  const signature = hmacSha256Hex(key.secret, signingInput);

  return {
    schemaVersion: ADMIN_SNAPSHOT_SCHEMA_VERSION,
    snapshotId,
    issuedAt,
    issuer: ADMIN_SNAPSHOT_ISSUER,
    payload,
    integrity: {
      algorithm: ADMIN_SNAPSHOT_ALGORITHM,
      canonicalization: ADMIN_SNAPSHOT_CANONICALIZATION,
      keyId: key.keyId,
      payloadSha256,
      signature,
      ephemeralKey: key.ephemeralKey
    }
  };
}

export function verifyAdminSnapshot(
  candidate: unknown,
  options: {
    env?: NodeJS.ProcessEnv;
    secret?: string;
    nowMs?: number;
  } = {}
): SignedSnapshotVerificationResult {
  const verifiedAt = new Date(options.nowMs ?? Date.now()).toISOString();
  const key = resolveAdminSnapshotSigningKey(options.env ?? process.env, options.secret);

  const parsed = signedAdminSnapshotSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      valid: false,
      reason: 'INVALID_SCHEMA',
      verifiedAt,
      snapshotId: null,
      issuedAt: null,
      keyId: null,
      expectedKeyId: key.keyId,
      payloadSha256: null,
      computedPayloadSha256: null,
      digestMatched: false,
      signatureMatched: false,
      ephemeralKey: key.ephemeralKey
    };
  }

  const snapshot = parsed.data;
  const computedPayloadSha256 = sha256Hex(canonicalizeJson(snapshot.payload));
  const declaredPayloadSha256 = snapshot.integrity.payloadSha256.toLowerCase();
  const digestMatched = timingSafeEqualHex(computedPayloadSha256, declaredPayloadSha256);

  const expectedSignature = hmacSha256Hex(
    key.secret,
    buildSigningEnvelopeInput({
      schemaVersion: snapshot.schemaVersion,
      snapshotId: snapshot.snapshotId,
      issuedAt: snapshot.issuedAt,
      issuer: snapshot.issuer,
      payloadSha256: computedPayloadSha256
    })
  );
  const signatureMatched = timingSafeEqualHex(
    expectedSignature,
    snapshot.integrity.signature.toLowerCase()
  );

  if (!digestMatched) {
    return {
      valid: false,
      reason: 'DIGEST_MISMATCH',
      verifiedAt,
      snapshotId: snapshot.snapshotId,
      issuedAt: snapshot.issuedAt,
      keyId: snapshot.integrity.keyId.toLowerCase(),
      expectedKeyId: key.keyId,
      payloadSha256: declaredPayloadSha256,
      computedPayloadSha256,
      digestMatched: false,
      signatureMatched: false,
      ephemeralKey: key.ephemeralKey
    };
  }

  if (!signatureMatched) {
    const keyMismatch = snapshot.integrity.keyId.toLowerCase() !== key.keyId.toLowerCase();
    return {
      valid: false,
      reason: keyMismatch ? 'KEY_MISMATCH' : 'SIGNATURE_MISMATCH',
      verifiedAt,
      snapshotId: snapshot.snapshotId,
      issuedAt: snapshot.issuedAt,
      keyId: snapshot.integrity.keyId.toLowerCase(),
      expectedKeyId: key.keyId,
      payloadSha256: declaredPayloadSha256,
      computedPayloadSha256,
      digestMatched: true,
      signatureMatched: false,
      ephemeralKey: key.ephemeralKey
    };
  }

  return {
    valid: true,
    reason: 'VALID',
    verifiedAt,
    snapshotId: snapshot.snapshotId,
    issuedAt: snapshot.issuedAt,
    keyId: snapshot.integrity.keyId.toLowerCase(),
    expectedKeyId: key.keyId,
    payloadSha256: declaredPayloadSha256,
    computedPayloadSha256,
    digestMatched: true,
    signatureMatched: true,
    ephemeralKey: key.ephemeralKey
  };
}

export function buildSignedSnapshotFilename(issuedAt: string): string {
  const safeTimestamp = issuedAt
    .replace(/\.\d{3}Z$/, 'Z')
    .replace(/[^0-9A-Za-z_-]/g, '-')
    .replace(/-+/g, '-');
  return `kulv-admin-snapshot-${safeTimestamp || 'export'}.json`;
}

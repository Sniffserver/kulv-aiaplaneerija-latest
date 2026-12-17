/**
 * Shared client/server contract for KÜLV admin billing analytics,
 * Cloud SQL connection health, PostgreSQL pool telemetry, and Firestore sync status.
 */

export interface RegionalSubscriberMetric {
  region: string;
  activeSubscribers: number;
  seasonPasses: number;
  monthlyPasses: number;
  mrrCents: number;
}

export interface PaymentMethodMixMetric {
  paymentMethod: string;
  subscribers: number;
  mrrCents: number;
}

export interface BillingAnalyticsSummary {
  currency: 'EUR';
  vatRatePercent: number;
  activeSeasonPasses: number;
  activeMonthlyPasses: number;
  totalActiveSubscribers: number;
  mrrCents: number;
  netMrrCents: number;
  arrCents: number;
  paidOrdersCount: number;
  totalRevenueCents: number;
  totalRegisteredUsers: number;
  byRegion: RegionalSubscriberMetric[];
  byPaymentMethod: PaymentMethodMixMetric[];
  dataSource: 'cloud_sql' | 'memory_fallback';
}

export interface CloudSqlPoolTelemetry {
  initialized: boolean;
  totalCount: number;
  idleCount: number;
  waitingCount: number;
  activeCount: number;
  maxConnections: number;
}

export interface CloudSqlHealthTelemetry {
  configured: boolean;
  status: 'healthy' | 'degraded' | 'unconfigured';
  latencyMs: number | null;
  checkedAt: string;
  pool: CloudSqlPoolTelemetry;
}

export interface FirestoreSyncTelemetry {
  configured: boolean;
  syncArchitecture: 'hybrid_firestore_garden_sql_billing' | 'firestore_only' | 'local_only';
  authVerifierReady: boolean;
  clientGardenSyncEnabled: boolean;
  databaseMode: 'named' | 'default' | 'unconfigured';
}

export interface AdminMetricsResponse {
  generatedAt: string;
  billing: BillingAnalyticsSummary;
  cloudSql: CloudSqlHealthTelemetry;
  firestore: FirestoreSyncTelemetry;
}

export interface SignedSnapshotIntegrity {
  algorithm: 'HMAC-SHA256';
  canonicalization: 'sorted-keys-json-v1';
  keyId: string;
  payloadSha256: string;
  signature: string;
  ephemeralKey: boolean;
}

export interface SignedAdminSnapshot {
  schemaVersion: 'kulv-admin-snapshot-v1';
  snapshotId: string;
  issuedAt: string;
  issuer: 'kulv-billing-admin';
  payload: AdminMetricsResponse;
  integrity: SignedSnapshotIntegrity;
}

export type SignedSnapshotVerificationReason =
  | 'VALID'
  | 'DIGEST_MISMATCH'
  | 'SIGNATURE_MISMATCH'
  | 'KEY_MISMATCH'
  | 'INVALID_SCHEMA';

export interface SignedSnapshotVerificationResult {
  valid: boolean;
  reason: SignedSnapshotVerificationReason;
  verifiedAt: string;
  snapshotId: string | null;
  issuedAt: string | null;
  keyId: string | null;
  expectedKeyId: string;
  payloadSha256: string | null;
  computedPayloadSha256: string | null;
  digestMatched: boolean;
  signatureMatched: boolean;
  ephemeralKey: boolean;
}


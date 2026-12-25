/**
 * Client service for KÜLV admin billing analytics, Cloud SQL health,
 * PostgreSQL pool telemetry, and Firestore hybrid sync status.
 */

import type { User } from 'firebase/auth';
import type {
  AdminMetricsResponse,
  SignedAdminSnapshot,
  SignedSnapshotVerificationResult
} from '../types/adminMetrics';
import { getAuthHeaders } from './authTokenHelper';

export class AdminMetricsClientError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AdminMetricsClientError';
    this.status = status;
    this.code = code;
  }
}

export async function checkIsClientAdmin(
  user: User | null | undefined,
  signal?: AbortSignal
): Promise<boolean> {
  if (!user) return false;
  try {
    const tokenResult = await user.getIdTokenResult();
    const claims = tokenResult?.claims ?? {};
    if (claims.admin === true || claims.role === 'admin') {
      return true;
    }
  } catch {
    // Fall through to server-side status check when available
  }

  if (!user.emailVerified || typeof fetch !== 'function') {
    return false;
  }

  try {
    const authHeaders = await getAuthHeaders();
    if (!authHeaders.Authorization && typeof user.getIdToken === 'function') {
      const token = await user.getIdToken();
      if (typeof token === 'string' && token.length > 0) {
        authHeaders.Authorization = `Bearer ${token}`;
      }
    }
    if (!authHeaders.Authorization) {
      return false;
    }
    const response = await fetch('/api/admin/status', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...authHeaders
      },
      signal
    });
    if (!response.ok) return false;
    const body = (await response.json().catch(() => ({}))) as { isAdmin?: boolean };
    return Boolean(body.isAdmin);
  } catch {
    return false;
  }
}

export async function fetchAdminMetrics(signal?: AbortSignal): Promise<AdminMetricsResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch('/api/admin/metrics', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...authHeaders
    },
    signal
  });

  const body = (await response.json().catch(() => ({}))) as Partial<AdminMetricsResponse> & {
    error?: string;
    code?: string;
  };

  if (!response.ok) {
    throw new AdminMetricsClientError(
      response.status,
      body.code || `HTTP_${response.status}`,
      body.error || 'Could not load admin billing and database metrics.'
    );
  }

  return body as AdminMetricsResponse;
}

export async function fetchSignedAdminSnapshot(
  signal?: AbortSignal
): Promise<SignedAdminSnapshot> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch('/api/admin/metrics/snapshot', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...authHeaders
    },
    signal
  });

  const body = (await response.json().catch(() => ({}))) as Partial<SignedAdminSnapshot> & {
    error?: string;
    code?: string;
  };

  if (!response.ok) {
    throw new AdminMetricsClientError(
      response.status,
      body.code || `HTTP_${response.status}`,
      body.error || 'Could not generate signed admin snapshot.'
    );
  }

  return body as SignedAdminSnapshot;
}

export async function verifySignedAdminSnapshot(
  snapshot: unknown,
  signal?: AbortSignal
): Promise<SignedSnapshotVerificationResult> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch('/api/admin/metrics/snapshot/verify', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...authHeaders
    },
    body: JSON.stringify({ snapshot }),
    signal
  });

  const body = (await response.json().catch(() => ({}))) as Partial<SignedSnapshotVerificationResult> & {
    error?: string;
    code?: string;
  };

  if (!response.ok) {
    throw new AdminMetricsClientError(
      response.status,
      body.code || `HTTP_${response.status}`,
      body.error || 'Could not verify signed admin snapshot.'
    );
  }

  return body as SignedSnapshotVerificationResult;
}


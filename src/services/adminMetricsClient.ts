/**
 * Client service for KÜLV admin billing analytics, Cloud SQL health,
 * PostgreSQL pool telemetry, and Firestore hybrid sync status.
 */

import type { User } from 'firebase/auth';
import type { AdminMetricsResponse } from '../types/adminMetrics';
import { getAuthHeaders } from './authTokenHelper';

export const CLIENT_ADMIN_OWNER_EMAIL = 'sniffserver@gmail.com';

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

export function isClientAdminOwner(user: Pick<User, 'email' | 'emailVerified'> | null | undefined): boolean {
  if (!user || !user.emailVerified || !user.email) {
    return false;
  }
  return user.email.trim().toLowerCase() === CLIENT_ADMIN_OWNER_EMAIL;
}

export async function checkIsClientAdmin(user: User | null | undefined): Promise<boolean> {
  if (!user) return false;
  if (isClientAdminOwner(user)) return true;
  try {
    const tokenResult = await user.getIdTokenResult();
    const claims = tokenResult?.claims ?? {};
    return claims.admin === true || claims.role === 'admin';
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

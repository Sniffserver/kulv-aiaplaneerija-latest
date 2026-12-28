import type { Express, Request, RequestHandler, Response } from 'express';
import { z } from 'zod';
import {
  buildSignedSnapshotFilename,
  signAdminSnapshot,
  verifyAdminSnapshot
} from '../adminSnapshotService.ts';
import type { ServerAuthVerifier } from '../firebaseAdmin.ts';
import type { AdminMetricsResponse } from '../../types/adminMetrics.ts';

export const adminSnapshotQuerySchema = z.object({
  download: z.enum(['1', 'true', '0', 'false']).optional()
});

export const adminSnapshotVerifyBodySchema = z.union([
  z.object({
    snapshot: z.record(z.string(), z.unknown())
  }),
  z.record(z.string(), z.unknown())
]);

export type CollectAdminMetricsResult =
  | { ok: true; payload: AdminMetricsResponse }
  | { ok: false; status: number; error: string; code: string };

export interface AdminRoutesDeps {
  billingLimiter: RequestHandler;
  authVerifier: ServerAuthVerifier;
  verifyAdminRequest: (
    req: Pick<Request, 'header'>,
    env: NodeJS.ProcessEnv,
    verifier: ServerAuthVerifier
  ) => Promise<boolean>;
  collectAdminMetricsPayload: () => Promise<CollectAdminMetricsResult>;
  adminSnapshotSecret?: string;
  getNow: () => number;
  formatSafeErrorSummary: (error: unknown) => string;
}

export function registerAdminRoutes(app: Express, deps: AdminRoutesDeps): void {
  const {
    billingLimiter,
    authVerifier,
    verifyAdminRequest,
    collectAdminMetricsPayload,
    adminSnapshotSecret,
    getNow,
    formatSafeErrorSummary
  } = deps;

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

    const parsedQuery = adminSnapshotQuerySchema.safeParse(req.query);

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
        secret: adminSnapshotSecret,
        nowMs: getNow()
      });

      if (parsedQuery.success && (parsedQuery.data.download === '1' || parsedQuery.data.download === 'true')) {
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

      const parsedBody = adminSnapshotVerifyBodySchema.safeParse(req.body);
      if (!parsedBody.success) {
        return res.status(400).json({
          error: 'A JSON snapshot object is required for verification.',
          code: 'INVALID_SNAPSHOT_INPUT'
        });
      }

      const candidate =
        'snapshot' in parsedBody.data &&
        parsedBody.data.snapshot &&
        typeof parsedBody.data.snapshot === 'object' &&
        !Array.isArray(parsedBody.data.snapshot)
          ? parsedBody.data.snapshot
          : parsedBody.data;

      try {
        const verification = verifyAdminSnapshot(candidate, {
          env: process.env,
          secret: adminSnapshotSecret,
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
}

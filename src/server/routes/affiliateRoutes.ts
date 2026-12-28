import type { Express, Request, RequestHandler, Response } from 'express';
import { z } from 'zod';
import type { AffiliateService } from '../affiliateService.ts';
import type { ServerAuthVerifier } from '../firebaseAdmin.ts';

export const affiliateStoreParamsSchema = z.object({
  storeId: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_-]+$/i)
});

export const affiliateStoreQuerySchema = z.object({
  q: z.string().max(120).optional(),
  medium: z.string().max(40).optional(),
  category: z.string().max(40).optional()
});

export interface AffiliateRoutesDeps {
  billingLimiter: RequestHandler;
  affiliateService: AffiliateService;
  authVerifier: ServerAuthVerifier;
  verifyAdminRequest: (
    req: Pick<Request, 'header'>,
    env: NodeJS.ProcessEnv,
    verifier: ServerAuthVerifier
  ) => Promise<boolean>;
  formatSafeErrorSummary: (error: unknown) => string;
}

export function registerAffiliateRoutes(app: Express, deps: AffiliateRoutesDeps): void {
  const { billingLimiter, affiliateService, authVerifier, verifyAdminRequest, formatSafeErrorSummary } =
    deps;

  // Strictly allowlisted Estonian garden-store affiliate redirect gateway (zero open-redirect risk)
  app.get('/go/store/:storeId', billingLimiter, (req: Request, res: Response) => {
    const parsedParams = affiliateStoreParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).json({ error: 'Unknown store partner', code: 'UNKNOWN_STORE' });
    }

    const parsedQuery = affiliateStoreQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(400).json({ error: 'Invalid redirect query parameters.', code: 'INVALID_QUERY' });
    }

    const resolved = affiliateService.resolveRedirectUrl({
      storeId: parsedParams.data.storeId,
      query: parsedQuery.data.q,
      medium: parsedQuery.data.medium,
      category: parsedQuery.data.category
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
}

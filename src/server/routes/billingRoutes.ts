import type { Express, Request, RequestHandler, Response } from 'express';
import {
  BillingServiceError,
  checkoutInitSchema,
  merchantReferenceParamSchema,
  validateReferralSchema,
  verifyEntitlementBodySchema,
  type BillingService
} from '../billingService.ts';
import type { BillingOrderStore } from '../orderStore.ts';
import type { ServerAuthVerifier, VerifiedFirebaseUser } from '../firebaseAdmin.ts';
import { normalizeEstonianCounty } from '../../logic/estonianRegions.ts';
import type { upsertSqlUser as upsertSqlUserFn } from '../../db/repositories.ts';

type SqlDbInstance = Parameters<typeof upsertSqlUserFn>[2];

export interface BillingRoutesDeps {
  billingLimiter: RequestHandler;
  billingService: BillingService;
  orderStore?: BillingOrderStore;
  sqlDb: SqlDbInstance | null;
  upsertSqlUser: typeof upsertSqlUserFn;
  authVerifier: ServerAuthVerifier;
  verifyAdminRequest: (
    req: Pick<Request, 'header'>,
    env: NodeJS.ProcessEnv,
    verifier: ServerAuthVerifier
  ) => Promise<boolean>;
  resolveRequestUser: (
    req: Request,
    res: Response,
    options?: { required?: boolean }
  ) => Promise<{ ok: true; user: VerifiedFirebaseUser | null } | { ok: false }>;
  isFirebaseAuthRequired: () => boolean;
  resolveTrustedRequestHost: (req: Request, trustProxyHops: number) => string | undefined;
  trustProxyHops: number;
  sanitizeBillingErrorDetails: (
    details: Record<string, unknown> | undefined
  ) => Record<string, unknown> | undefined;
  formatSafeErrorSummary: (error: unknown) => string;
}

export function registerBillingRoutes(app: Express, deps: BillingRoutesDeps): void {
  const {
    billingLimiter,
    billingService,
    orderStore,
    sqlDb,
    upsertSqlUser,
    authVerifier,
    verifyAdminRequest,
    resolveRequestUser,
    isFirebaseAuthRequired,
    resolveTrustedRequestHost,
    trustProxyHops,
    sanitizeBillingErrorDetails,
    formatSafeErrorSummary
  } = deps;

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
      required: isFirebaseAuthRequired()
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
        const safeDetails = sanitizeBillingErrorDetails(error.details);
        return res.status(error.status).json({
          error: error.message,
          code: error.code,
          ...(safeDetails ? { details: safeDetails } : {})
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
}

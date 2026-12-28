import express, { type Express, type Request, type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import { BillingServiceError, type BillingService } from '../billingService.ts';

export const montonioWebhookBodySchema = z.object({
  orderToken: z.string().trim().min(1, 'Missing orderToken.').max(16_384)
});

export const makeCommerceWebhookBodySchema = z.object({
  json: z.string().min(1, 'Missing MakeCommerce json.').max(65_536),
  mac: z.string().trim().min(1, 'Missing MakeCommerce mac.').max(512)
});

export interface WebhookRoutesDeps {
  webhookLimiter: RequestHandler;
  billingService: BillingService;
  formatSafeErrorSummary: (error: unknown) => string;
}

export function registerWebhookRoutes(app: Express, deps: WebhookRoutesDeps): void {
  const { webhookLimiter, billingService, formatSafeErrorSummary } = deps;

  app.post('/api/webhooks/montonio', webhookLimiter, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const parsed = montonioWebhookBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Missing orderToken.', code: 'INVALID_WEBHOOK' });
    }
    try {
      const verified = await billingService.processMontonioWebhookAsync(parsed.data.orderToken);
      return res.status(200).json({ received: true, status: verified.status });
    } catch (error: unknown) {
      if (error instanceof BillingServiceError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }
      console.error('[KÜLV Webhook] Montonio processing error:', formatSafeErrorSummary(error));
      return res
        .status(503)
        .json({ error: 'Temporary webhook persistence failure.', code: 'WEBHOOK_STORAGE_ERROR' });
    }
  });

  app.post(
    '/api/webhooks/makecommerce',
    webhookLimiter,
    express.urlencoded({ extended: false, limit: '64kb' }),
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const parsed = makeCommerceWebhookBodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: 'Missing MakeCommerce json or mac.', code: 'INVALID_WEBHOOK' });
      }
      try {
        const verified = await billingService.processMakeCommerceWebhookAsync(
          parsed.data.json,
          parsed.data.mac
        );
        return res.status(200).json({ received: true, status: verified.status });
      } catch (error: unknown) {
        if (error instanceof BillingServiceError) {
          return res.status(error.status).json({ error: error.message, code: error.code });
        }
        console.error('[KÜLV Webhook] MakeCommerce processing error:', formatSafeErrorSummary(error));
        return res
          .status(503)
          .json({ error: 'Temporary webhook persistence failure.', code: 'WEBHOOK_STORAGE_ERROR' });
      }
    }
  );
}

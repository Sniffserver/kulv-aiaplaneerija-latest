import { relations } from 'drizzle-orm';
import { index, integer, pgTable, primaryKey, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().default(''),
  region: text('region'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const billingOrders = pgTable(
  'billing_orders',
  {
    merchantReference: text('merchant_reference').primaryKey(),
    ownerUid: text('owner_uid').references(() => users.uid, { onDelete: 'set null' }),
    planId: text('plan_id').notNull(),
    paymentMethod: text('payment_method').notNull(),
    amountCents: integer('amount_cents').notNull(),
    originalCents: integer('original_cents').notNull(),
    discountCents: integer('discount_cents').notNull(),
    netCents: integer('net_cents').notNull(),
    vatCents: integer('vat_cents').notNull(),
    vatRatePercent: integer('vat_rate_percent').notNull(),
    currency: text('currency').notNull().default('EUR'),
    provider: text('provider').notNull(),
    status: text('status').notNull(),
    referralCode: text('referral_code'),
    region: text('region'),
    expiresAt: text('expires_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull()
  },
  (table) => [
    index('billing_orders_owner_uid_idx').on(table.ownerUid),
    index('billing_orders_status_idx').on(table.status)
  ]
);

export const userSubscriptions = pgTable(
  'user_subscriptions',
  {
    uid: text('uid')
      .primaryKey()
      .references(() => users.uid, { onDelete: 'cascade' }),
    planId: text('plan_id').notNull(),
    merchantReference: text('merchant_reference')
      .notNull()
      .references(() => billingOrders.merchantReference, { onDelete: 'cascade' }),
    entitlementToken: text('entitlement_token').notNull(),
    provider: text('provider').notNull(),
    status: text('status').notNull().default('active'),
    expiresAt: text('expires_at').notNull(),
    amountCents: integer('amount_cents').notNull(),
    originalCents: integer('original_cents'),
    discountCents: integer('discount_cents'),
    netCents: integer('net_cents').notNull(),
    vatCents: integer('vat_cents').notNull(),
    vatRatePercent: integer('vat_rate_percent').notNull(),
    paymentMethod: text('payment_method'),
    referralCode: text('referral_code'),
    region: text('region'),
    issuedAt: text('issued_at').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    index('user_subscriptions_status_expires_idx').on(table.status, table.expiresAt),
    index('user_subscriptions_merchant_ref_idx').on(table.merchantReference)
  ]
);

export const aiQuotas = pgTable(
  'ai_quotas',
  {
    namespace: text('namespace').notNull(),
    bucketKey: text('bucket_key').notNull(),
    used: integer('used').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [primaryKey({ columns: [table.namespace, table.bucketKey] })]
);

export const affiliateMetrics = pgTable(
  'affiliate_metrics',
  {
    storeId: text('store_id').notNull(),
    category: text('category').notNull(),
    medium: text('medium').notNull(),
    clickCount: integer('click_count').notNull().default(0),
    firstClickAt: timestamp('first_click_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
  },
  (table) => [primaryKey({ columns: [table.storeId, table.category, table.medium] })]
);

export const usersRelations = relations(users, ({ many, one }) => ({
  orders: many(billingOrders),
  subscription: one(userSubscriptions, {
    fields: [users.uid],
    references: [userSubscriptions.uid]
  })
}));

export const billingOrdersRelations = relations(billingOrders, ({ one }) => ({
  owner: one(users, {
    fields: [billingOrders.ownerUid],
    references: [users.uid]
  })
}));

export const userSubscriptionsRelations = relations(userSubscriptions, ({ one }) => ({
  user: one(users, {
    fields: [userSubscriptions.uid],
    references: [users.uid]
  }),
  order: one(billingOrders, {
    fields: [userSubscriptions.merchantReference],
    references: [billingOrders.merchantReference]
  })
}));

import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export type SqlDatabase = NodePgDatabase<typeof schema>;

export function isCloudSqlConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env['VITEST'] || env['JEST_WORKER_ID']) {
    return false;
  }
  return Boolean(
    env['SQL_HOST']?.trim() &&
      env['SQL_USER']?.trim() &&
      env['SQL_PASSWORD']?.trim() &&
      env['SQL_DB_NAME']?.trim()
  );
}

export const createPool = (): Pool => {
  if (!globalThis._postgresPool) {
    globalThis._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 10,
      connectionTimeoutMillis: 15000
    });

    globalThis._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return globalThis._postgresPool;
};

let cachedDb: SqlDatabase | null = null;

export function getSqlDb(): SqlDatabase {
  if (!cachedDb) {
    cachedDb = drizzle(createPool(), { schema });
  }
  return cachedDb;
}

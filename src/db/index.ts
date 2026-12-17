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

export const SQL_POOL_MAX_CONNECTIONS = 10;

export interface SqlPoolStats {
  initialized: boolean;
  totalCount: number;
  idleCount: number;
  waitingCount: number;
  activeCount: number;
  maxConnections: number;
}

export const createPool = (): Pool => {
  if (!globalThis._postgresPool) {
    globalThis._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: SQL_POOL_MAX_CONNECTIONS,
      connectionTimeoutMillis: 15000
    });

    globalThis._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return globalThis._postgresPool;
};

export function getSqlPoolStats(): SqlPoolStats {
  const pool = globalThis._postgresPool;
  if (!pool) {
    return {
      initialized: false,
      totalCount: 0,
      idleCount: 0,
      waitingCount: 0,
      activeCount: 0,
      maxConnections: SQL_POOL_MAX_CONNECTIONS
    };
  }
  const totalCount = pool.totalCount;
  const idleCount = pool.idleCount;
  const waitingCount = pool.waitingCount;
  return {
    initialized: true,
    totalCount,
    idleCount,
    waitingCount,
    activeCount: Math.max(0, totalCount - idleCount),
    maxConnections: SQL_POOL_MAX_CONNECTIONS
  };
}

let cachedDb: SqlDatabase | null = null;

export function getSqlDb(): SqlDatabase {
  if (!cachedDb) {
    cachedDb = drizzle(createPool(), { schema });
  }
  return cachedDb;
}

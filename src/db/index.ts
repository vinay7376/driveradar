import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type DriveRadarDb = ReturnType<typeof drizzle<typeof schema>>;

let cachedDb: DriveRadarDb | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

/**
 * Lazy PostgreSQL + Drizzle client factory.
 * Safe to import during Next.js static builds even when DATABASE_URL is unset.
 */
export function getDb(): DriveRadarDb {
  const url = process.env.DATABASE_URL;
  if (!url || !url.trim()) {
    throw new Error('DATABASE_URL is not configured. See src/db/README.md for Supabase/Neon setup.');
  }
  if (!cachedDb) {
    const client = postgres(url, {
      prepare: false, // Required for Supabase Transaction Pooler / Neon PgBouncer
      max: 5,
    });
    cachedDb = drizzle(client, { schema });
  }
  return cachedDb;
}

export { schema };

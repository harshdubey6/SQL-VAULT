import "server-only";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

const globalForDb = globalThis as unknown as { __vaultDb?: Promise<Database> };

/**
 * Production (Vercel): Neon serverless Postgres over HTTP via DATABASE_URL.
 * Local dev without DATABASE_URL: an embedded Postgres (PGlite) stored in ./.pglite,
 * migrated automatically, so the app runs with zero setup.
 */
async function createDb(): Promise<Database> {
  const url = process.env.DATABASE_URL;

  if (url) {
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    return drizzle({ client: neon(url), schema }) as unknown as Database;
  }

  if (process.env.VERCEL) {
    throw new Error(
      "DATABASE_URL is not set. Add a Neon Postgres database to your Vercel project.",
    );
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const client = new PGlite(path.join(process.cwd(), process.env.PGLITE_DIR || ".pglite"));
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db as unknown as Database;
}

export function getDb(): Promise<Database> {
  if (!globalForDb.__vaultDb) {
    globalForDb.__vaultDb = createDb().catch((err) => {
      globalForDb.__vaultDb = undefined;
      throw err;
    });
  }
  return globalForDb.__vaultDb;
}

export { schema };

/**
 * Applies ./drizzle migrations to DATABASE_URL (Neon). Runs automatically before `next build`,
 * so every Vercel deploy migrates the database first. Skipped when DATABASE_URL is empty
 * (local dev uses the embedded database, which migrates itself).
 */
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

config({ path: ".env.local" });
config();

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log("ℹ DATABASE_URL not set: skipping migrations (local embedded DB migrates itself).");
    return;
  }
  await migrate(drizzle({ client: neon(url) }), { migrationsFolder: "./drizzle" });
  console.log("✔ Database migrated.");
}

main().catch((err) => {
  console.error("✖ Migration failed:", err);
  process.exit(1);
});

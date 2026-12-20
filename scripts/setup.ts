/**
 * Local setup: writes AUTH_SECRET and APP_PASSWORD_HASH into .env.local.
 *   npm run setup -- "your-strong-password"
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { hashPassword } from "../src/lib/auth/password";

async function main() {
  const password = process.argv[2];
  if (!password || password.length < 10) {
    console.error('Usage: npm run setup -- "a-strong-password"   (at least 10 characters)');
    process.exit(1);
  }
  const file = ".env.local";
  const existing = existsSync(file) ? readFileSync(file, "utf8") : "";
  const env = new Map<string, string>();
  for (const line of existing.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env.set(m[1], m[2]);
  }
  if (!env.get("AUTH_SECRET")) env.set("AUTH_SECRET", randomBytes(48).toString("base64url"));
  env.set("APP_PASSWORD_HASH", await hashPassword(password));
  if (!env.has("DATABASE_URL")) env.set("DATABASE_URL", "");

  const out = [
    "# SQL Vault: local environment (never commit this file)",
    "# Leave DATABASE_URL empty to use the embedded local database in ./.pglite",
    ...[...env].map(([k, v]) => `${k}=${v}`),
    "",
  ].join("\n");
  writeFileSync(file, out);
  console.log("✔ .env.local written. Run `npm run dev` and sign in with your password.");
}

main();

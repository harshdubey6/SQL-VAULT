import "server-only";
import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const PER_IP_LIMIT = 5;
/** Caps distributed guessing from many IPs at once. */
const GLOBAL_LIMIT = 30;

function keyFor(ip: string) {
  // Hash the IP so raw addresses are never stored.
  return createHash("sha256")
    .update(`${ip}|${process.env.AUTH_SECRET ?? ""}`)
    .digest("hex");
}

export type LimitStatus = { locked: false } | { locked: true; retryAfterSec: number };

async function statusFor(key: string): Promise<LimitStatus> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.loginAttempts)
    .where(eq(schema.loginAttempts.key, key))
    .limit(1);
  const now = Date.now();
  if (row?.lockedUntil && row.lockedUntil.getTime() > now) {
    return { locked: true, retryAfterSec: Math.ceil((row.lockedUntil.getTime() - now) / 1000) };
  }
  return { locked: false };
}

export async function checkLoginAllowed(ip: string): Promise<LimitStatus> {
  const [ipStatus, globalStatus] = await Promise.all([statusFor(keyFor(ip)), statusFor("global")]);
  if (ipStatus.locked) return ipStatus;
  return globalStatus;
}

async function bump(key: string, limit: number) {
  const db = await getDb();
  const now = new Date();
  const nowSql = sql`${now.toISOString()}::timestamptz`;
  const windowCutoff = sql`${new Date(now.getTime() - WINDOW_MS).toISOString()}::timestamptz`;
  const t = schema.loginAttempts;
  // Atomic upsert: reset the counter when the window has expired, otherwise increment.
  const [row] = await db
    .insert(t)
    .values({ key, failures: 1, windowStart: now })
    .onConflictDoUpdate({
      target: t.key,
      set: {
        failures: sql`case when ${t.windowStart} < ${windowCutoff} then 1 else ${t.failures} + 1 end`,
        windowStart: sql`case when ${t.windowStart} < ${windowCutoff} then ${nowSql} else ${t.windowStart} end`,
      },
    })
    .returning();
  if (row && row.failures >= limit) {
    await db
      .update(t)
      .set({ lockedUntil: new Date(now.getTime() + LOCK_MS), failures: 0, windowStart: now })
      .where(eq(t.key, key));
  }
}

export async function recordLoginFailure(ip: string) {
  await Promise.all([bump(keyFor(ip), PER_IP_LIMIT), bump("global", GLOBAL_LIMIT)]);
}

export async function clearLoginFailures(ip: string) {
  const db = await getDb();
  await db.delete(schema.loginAttempts).where(eq(schema.loginAttempts.key, keyFor(ip)));
}

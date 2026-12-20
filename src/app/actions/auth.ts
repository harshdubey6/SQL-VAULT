"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { verifyPassword } from "@/lib/auth/password";
import { checkLoginAllowed, clearLoginFailures, recordLoginFailure } from "@/lib/auth/rate-limit";
import { createSessionCookie, destroySessionCookie } from "@/lib/auth/session";

export type LoginState = { ok: boolean; error?: string; attempt: number };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function clientIp() {
  const h = await headers();
  return (
    h.get("x-real-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export async function login(prev: LoginState, formData: FormData): Promise<LoginState> {
  const attempt = prev.attempt + 1;
  const password = formData.get("password");
  if (typeof password !== "string" || password.length < 1 || password.length > 256) {
    return { ok: false, error: "Enter your password.", attempt };
  }

  const stored = process.env.APP_PASSWORD_HASH;
  if (!stored) {
    console.error("[auth] APP_PASSWORD_HASH is not set");
    return { ok: false, error: "The vault is not configured yet. See README → Setup.", attempt };
  }

  const ip = await clientIp();
  const status = await checkLoginAllowed(ip);
  if (status.locked) {
    const mins = Math.ceil(status.retryAfterSec / 60);
    return { ok: false, error: `Too many attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`, attempt };
  }

  const valid = await verifyPassword(password, stored);
  if (!valid) {
    await recordLoginFailure(ip);
    await sleep(350 + Math.random() * 300); // slow down guessing, blur timing
    return { ok: false, error: "That password didn't unlock the vault.", attempt };
  }

  await clearLoginFailures(ip);
  await createSessionCookie();
  return { ok: true, attempt };
}

export async function logout() {
  await destroySessionCookie();
  redirect("/login");
}

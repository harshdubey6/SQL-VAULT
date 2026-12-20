import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession } from "./token";

export async function createSessionCookie() {
  const token = await signSession();
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroySessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function hasValidSession(): Promise<boolean> {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}

/**
 * The real authorization gate. Every Server Action, Route Handler and data read calls this.
 * proxy.ts only does an early redirect: it is never the sole protection.
 */
export async function requireOwner(): Promise<void> {
  if (!(await hasValidSession())) redirect("/login");
}

import "server-only";
import { cookies } from "next/headers";
import { SESSION_DAYS } from "./crypto";
import { userFromToken } from "./data";
import type { RowObject } from "./sheets";

export const COOKIE_NAME = "csr_token";

export async function getToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(COOKIE_NAME)?.value;
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

/** Thrown when there is no valid session — mirrors the SESSION_EXPIRED signal. */
export class SessionExpiredError extends Error {
  constructor() {
    super("SESSION_EXPIRED");
    this.name = "SessionExpiredError";
  }
}

/** Resolves the current user from the cookie, or throws SessionExpiredError. */
export async function requireUser(): Promise<RowObject> {
  const token = await getToken();
  const u = await userFromToken(token);
  if (!u) throw new SessionExpiredError();
  return u;
}

export async function requireAdmin(): Promise<RowObject> {
  const u = await requireUser();
  if (u.role !== "admin") throw new Error("Admin access required.");
  return u;
}

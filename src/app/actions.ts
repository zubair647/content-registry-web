"use server";

import { hashPassword } from "@/lib/crypto";
import {
  findUser,
  issueSession,
  logoutToken,
  publicUser,
  userFromToken,
  listRecords,
  listSemesters,
  listTypes,
  addType,
  geminiOn,
  addRecord,
  addSemester,
  renameSemester,
  semesterUsage,
  deleteSemester,
  searchRecords,
  listUsers,
  createUser,
  resetPassword,
  setUserRole,
  setUserActive,
  deleteUser,
  type RecordInput,
  type AddRecordResult,
  type SearchFilters,
} from "@/lib/data";
import {
  getToken,
  setSessionCookie,
  clearSessionCookie,
  requireUser,
  requireAdmin,
  SessionExpiredError,
} from "@/lib/session";
import type { Bootstrap, AdminUser, Rec } from "@/lib/types";

/** Sentinel returned by guarded actions when the session is invalid/expired. */
export type Expired = { sessionExpired: true };

function expired(): Expired {
  return { sessionExpired: true };
}

/* ============================================================
 * AUTH
 * ============================================================ */
export async function loginAction(
  userId: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  const u = await findUser(userId);
  if (!u || String(u.active) === "false")
    return { ok: false, error: "Invalid ID or password." };
  const attempt = hashPassword(password, String(u.salt));
  if (attempt !== u.passwordHash)
    return { ok: false, error: "Invalid ID or password." };
  const token = await issueSession(String(u.userId));
  await setSessionCookie(token);
  return { ok: true };
}

export async function logoutAction(): Promise<{ ok: true }> {
  const token = await getToken();
  await logoutToken(token);
  await clearSessionCookie();
  return { ok: true };
}

/** First call after load: validates the cookie and returns everything the UI needs. */
export async function bootstrapAction(): Promise<Bootstrap> {
  const token = await getToken();
  const u = await userFromToken(token);
  if (!u) return { authed: false };
  return {
    authed: true,
    user: publicUser(u),
    records: await listRecords(),
    semesters: await listSemesters(),
    types: await listTypes(),
    geminiOn: geminiOn(),
  };
}

/* ============================================================
 * RECORDS
 * ============================================================ */
export async function addRecordAction(
  rec: RecordInput,
  force: boolean,
): Promise<AddRecordResult | Expired> {
  try {
    await requireUser();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return addRecord(rec, force);
}

/* ============================================================
 * SEMESTERS / TAGS
 * ============================================================ */
export async function addSemesterAction(
  name: string,
): Promise<
  { ok: boolean; error?: string; semesters?: string[] } | Expired
> {
  try {
    await requireUser();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return addSemester(name);
}

export async function addTypeAction(
  name: string,
): Promise<{ ok: boolean; error?: string; types?: string[] } | Expired> {
  try {
    await requireUser();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return addType(name);
}

export async function renameSemesterAction(
  oldName: string,
  newName: string,
): Promise<
  | { ok: boolean; error?: string; semesters?: string[]; records?: Rec[] }
  | Expired
> {
  try {
    await requireUser();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return renameSemester(oldName, newName);
}

export async function semesterUsageAction(
  name: string,
): Promise<{ count: number } | Expired> {
  try {
    await requireUser();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return semesterUsage(name);
}

export async function deleteSemesterAction(
  name: string,
): Promise<
  { ok: boolean; semesters?: string[]; records?: Rec[] } | Expired
> {
  try {
    await requireUser();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return deleteSemester(name);
}

/* ============================================================
 * SEARCH
 * ============================================================ */
export async function searchAction(
  query: string,
  filters: SearchFilters,
): Promise<{ records: Rec[]; interpretation: string[] } | Expired> {
  try {
    await requireUser();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return searchRecords(query, filters);
}

/* ============================================================
 * USERS (admin only)
 * ============================================================ */
export async function listUsersAction(): Promise<AdminUser[] | Expired> {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return listUsers();
}

export async function createUserAction(
  userId: string,
  password: string,
  role: string,
  displayName: string,
): Promise<
  { ok: boolean; error?: string; users?: AdminUser[] } | Expired
> {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return createUser(userId, password, role, displayName);
}

export async function resetPasswordAction(
  userId: string,
  newPassword: string,
): Promise<{ ok: boolean; error?: string } | Expired> {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return resetPassword(userId, newPassword);
}

export async function setUserRoleAction(
  userId: string,
  role: string,
): Promise<
  { ok: boolean; error?: string; users?: AdminUser[] } | Expired
> {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return setUserRole(userId, role);
}

export async function setUserActiveAction(
  userId: string,
  active: boolean,
): Promise<
  { ok: boolean; error?: string; users?: AdminUser[] } | Expired
> {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return setUserActive(userId, active);
}

export async function deleteUserAction(
  userId: string,
): Promise<
  { ok: boolean; error?: string; users?: AdminUser[] } | Expired
> {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof SessionExpiredError) return expired();
    throw e;
  }
  return deleteUser(userId);
}

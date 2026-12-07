import "server-only";
import {
  SHEETS,
  RECORD_HEADERS,
  USER_HEADERS,
  readObjects,
  appendRow,
  setCell,
  deleteRows,
  ensureTab,
  type RowObject,
} from "./sheets";
import {
  hashPassword,
  hashToken,
  randomToken,
  SESSION_DAYS,
} from "./crypto";
import { parseWithGemini } from "./gemini";
import type { Rec, PublicUser, AdminUser, ParsedFilters } from "./types";

const DUP_SIMILARITY = 0.5; // Jaccard threshold on description words — matches Code.gs

/* ============================================================
 * RECORD TYPES (editable list, backed by the "Types" tab)
 * ============================================================ */
const DEFAULT_TYPES = ["Webinar", "Industrial Session", "Document", "Sheet"];

/** Lists record types from the "Types" tab, creating + seeding it on first use. */
export async function listTypes(): Promise<string[]> {
  await ensureTab(SHEETS.TYPES, ["name"]);
  let rows = await readObjects(SHEETS.TYPES);
  if (rows.length === 0) {
    for (const t of DEFAULT_TYPES) await appendRow(SHEETS.TYPES, [t]);
    rows = await readObjects(SHEETS.TYPES);
  }
  return rows.map((r) => String(r.name)).filter((s) => s.length > 0);
}

export async function addType(
  name: string,
): Promise<{ ok: boolean; error?: string; types?: string[] }> {
  name = String(name || "").trim();
  if (!name) return { ok: false, error: "Enter a name." };
  const list = await listTypes();
  if (list.some((t) => t.toLowerCase() === name.toLowerCase()))
    return { ok: false, error: "That type already exists." };
  await appendRow(SHEETS.TYPES, [name]);
  return { ok: true, types: await listTypes() };
}

/* ============================================================
 * SMALL UTILITIES (port of words_ / similarity_ / formatDate_)
 * ============================================================ */
function words(s: unknown): string[] {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function similarity(a: unknown, b: unknown): number {
  const A: Record<string, number> = {};
  const B: Record<string, number> = {};
  let an = 0;
  let bn = 0;
  words(a).forEach((w) => {
    if (!A[w]) {
      A[w] = 1;
      an++;
    }
  });
  words(b).forEach((w) => {
    if (!B[w]) {
      B[w] = 1;
      bn++;
    }
  });
  if (!an || !bn) return 0;
  let inter = 0;
  const union: Record<string, number> = {};
  Object.keys(A).forEach((w) => {
    union[w] = 1;
    if (B[w]) inter++;
  });
  Object.keys(B).forEach((w) => {
    union[w] = 1;
  });
  return inter / Object.keys(union).length;
}

/** Stored dates may be strings or display-formatted; always return yyyy-MM-dd. */
function formatDate(v: unknown): string {
  if (v == null) return "";
  const s = String(v).trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  return s;
}

function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/* ============================================================
 * RECORDS (port of listRecords_, addRecord, findDuplicate_)
 * ============================================================ */
export async function listRecords(): Promise<Rec[]> {
  const rows = await readObjects(SHEETS.RECORDS);
  return rows
    .map((r) => ({
      id: String(r.id ?? ""),
      type: String(r.type ?? ""),
      title: String(r.title ?? ""),
      date: formatDate(r.date),
      semester: String(r.semester ?? ""),
      link: String(r.link ?? ""),
      description: String(r.description ?? ""),
    }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export interface RecordInput {
  type?: string;
  title?: string;
  semester?: string;
  link?: string;
  description?: string;
}

export type AddRecordResult =
  | { status: "invalid"; errors: Record<string, boolean | string> }
  | { status: "duplicate"; candidate: Rec }
  | { status: "ok"; record: Rec };

async function findDuplicate(clean: {
  link: string;
  title: string;
  description: string;
}): Promise<Rec | null> {
  const records = await listRecords();
  for (const r of records) {
    if (String(r.link).trim().toLowerCase() === clean.link.toLowerCase())
      return r;
    if (String(r.title).trim().toLowerCase() === clean.title.toLowerCase())
      return r;
    if (similarity(r.description, clean.description) > DUP_SIMILARITY) return r;
  }
  return null;
}

export async function addRecord(
  rec: RecordInput,
  force: boolean,
): Promise<AddRecordResult> {
  const clean = {
    type: String(rec.type || "").trim(),
    title: String(rec.title || "").trim(),
    semester: String(rec.semester || "").trim(),
    link: String(rec.link || "").trim(),
    description: String(rec.description || "").trim(),
  };

  // Server-side validation (never trust the client alone).
  const err: Record<string, boolean | string> = {};
  const validTypes = await listTypes();
  if (validTypes.indexOf(clean.type) === -1) err.type = true;
  if (!clean.title) err.title = true;
  if (!clean.semester) err.semester = true;
  if (!clean.description) err.description = true;
  if (!clean.link) err.link = "A resource link is required.";
  else if (!/^https?:\/\/.+/i.test(clean.link))
    err.link = "Enter a valid http(s) URL.";
  if (Object.keys(err).length) return { status: "invalid", errors: err };

  if (!force) {
    const dup = await findDuplicate(clean);
    if (dup) return { status: "duplicate", candidate: dup };
  }

  const record: Rec = {
    id: "r" + Date.now(),
    type: clean.type,
    title: clean.title,
    date: formatDate(new Date()),
    semester: clean.semester,
    link: clean.link,
    description: clean.description,
  };
  await appendRow(
    SHEETS.RECORDS,
    RECORD_HEADERS.map((h) => record[h as keyof Rec]),
  );
  return { status: "ok", record };
}

/* ============================================================
 * SEMESTERS / TAGS
 * ============================================================ */
export async function listSemesters(): Promise<string[]> {
  const rows = await readObjects(SHEETS.SEMESTERS);
  return rows.map((r) => String(r.name)).filter((s) => s.length > 0);
}

export async function addSemester(
  name: string,
): Promise<{ ok: boolean; error?: string; semesters?: string[] }> {
  name = String(name || "").trim();
  if (!name) return { ok: false, error: "Enter a name." };
  const list = await listSemesters();
  if (list.some((s) => s.toLowerCase() === name.toLowerCase()))
    return { ok: false, error: "That tag already exists." };
  await appendRow(SHEETS.SEMESTERS, [name]);
  return { ok: true, semesters: await listSemesters() };
}

/** Renames a tag everywhere — the Semesters list AND every record that uses it. */
export async function renameSemester(
  oldName: string,
  newName: string,
): Promise<{
  ok: boolean;
  error?: string;
  semesters?: string[];
  records?: Rec[];
}> {
  oldName = String(oldName || "").trim();
  newName = String(newName || "").trim();
  if (!newName) return { ok: false, error: "Enter a name." };

  const semRows = await readObjects(SHEETS.SEMESTERS);
  for (const r of semRows) {
    if (String(r.name) === oldName) await setCell(SHEETS.SEMESTERS, r._row, 1, newName);
  }

  const semCol = RECORD_HEADERS.indexOf("semester") + 1;
  const recRows = await readObjects(SHEETS.RECORDS);
  for (const r of recRows) {
    if (String(r.semester) === oldName)
      await setCell(SHEETS.RECORDS, r._row, semCol, newName);
  }
  return {
    ok: true,
    semesters: await listSemesters(),
    records: await listRecords(),
  };
}

export async function semesterUsage(name: string): Promise<{ count: number }> {
  const records = await listRecords();
  const count = records.filter((r) => String(r.semester) === String(name))
    .length;
  return { count };
}

/** Deletes a tag; records that used it become untagged (semester cleared). */
export async function deleteSemester(
  name: string,
): Promise<{ ok: boolean; semesters?: string[]; records?: Rec[] }> {
  name = String(name || "").trim();
  const semRows = await readObjects(SHEETS.SEMESTERS);
  const rows = semRows
    .filter((r) => String(r.name) === name)
    .map((r) => r._row);
  await deleteRows(SHEETS.SEMESTERS, rows);

  const semCol = RECORD_HEADERS.indexOf("semester") + 1;
  const recRows = await readObjects(SHEETS.RECORDS);
  for (const r of recRows) {
    if (String(r.semester) === name)
      await setCell(SHEETS.RECORDS, r._row, semCol, "");
  }
  return {
    ok: true,
    semesters: await listSemesters(),
    records: await listRecords(),
  };
}

/* ============================================================
 * SEARCH (Gemini → filters, with deterministic fallback)
 * ============================================================ */
export interface SearchFilters {
  type?: string;
  semester?: string;
  range?: string;
}

/** Deterministic keyword parser — the always-available fallback. */
async function parseQueryLocal(q: string): Promise<ParsedFilters> {
  const low = (q || "").toLowerCase();
  const f: ParsedFilters = {
    type: "",
    semester: "",
    months: [],
    keywords: [],
    chips: [],
  };
  if (/industrial/.test(low)) f.type = "Industrial Session";
  else if (/webinar/.test(low)) f.type = "Webinar";
  else if (/document|\bdoc\b/.test(low)) f.type = "Document";
  else if (/sheet/.test(low)) f.type = "Sheet";
  if (f.type) f.chips.push(f.type);

  const semesters = await listSemesters();
  semesters.forEach((s) => {
    const norm = s.toLowerCase().replace(/[\s-]/g, "");
    if (low.replace(/[\s-]/g, "").indexOf(norm) !== -1) f.semester = s;
  });
  if (f.semester) f.chips.push(f.semester);

  const abbr = [
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
  ];
  const full = [
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
  ];
  const found: number[] = [];
  full.forEach((m, i) => {
    if (low.indexOf(m) !== -1) found.push(i);
  });
  abbr.forEach((m, i) => {
    if (new RegExp("\\b" + m + "\\b").test(low) && found.indexOf(i) === -1)
      found.push(i);
  });
  f.months = found.sort((a, b) => a - b);
  if (f.months.length) {
    f.chips.push(
      f.months
        .map((i) => full[i][0].toUpperCase() + full[i].slice(1, 3))
        .join("–"),
    );
  }

  const stop: Record<string, number> = {
    the: 1, and: 1, for: 1, all: 1, show: 1, everything: 1, records: 1,
    record: 1, session: 1, sessions: 1, webinars: 1, documents: 1, sheets: 1,
    from: 1, with: 1, about: 1, please: 1, give: 1, find: 1, that: 1, this: 1,
    what: 1, which: 1,
  };
  f.keywords = words(low).filter(
    (w) =>
      !stop[w] &&
      abbr.indexOf(w) === -1 &&
      full.indexOf(w) === -1 &&
      w !== "sem" &&
      !/^\d+$/.test(w),
  );
  return f;
}

export async function searchRecords(
  query: string,
  filters: SearchFilters,
): Promise<{ records: Rec[]; interpretation: string[] }> {
  query = String(query || "");
  filters = filters || {};

  const semesters = await listSemesters();
  const types = await listTypes();
  let parsed = await parseWithGemini(query, semesters, types); // may be null
  if (!parsed) parsed = await parseQueryLocal(query); // always works

  const chips = parsed.chips ? parsed.chips.slice() : [];
  const f = {
    type: parsed.type || "",
    semester: parsed.semester || "",
    months: parsed.months || [],
    keywords: parsed.keywords || [],
  };

  // Manual chip filters override / augment the parsed ones.
  if (filters.type) {
    f.type = filters.type;
    if (chips.indexOf(f.type) === -1) chips.push(f.type);
  }
  if (filters.semester) {
    f.semester = filters.semester;
    if (chips.indexOf(f.semester) === -1) chips.push(f.semester);
  }
  if (filters.range) {
    const q: Record<string, number[]> = {
      q1: [0, 1, 2],
      q2: [3, 4, 5],
      q3: [6, 7, 8],
      q4: [9, 10, 11],
    };
    f.months = q[filters.range] || [];
    const labels: Record<string, string> = {
      q1: "Jan–Mar",
      q2: "Apr–Jun",
      q3: "Jul–Sep",
      q4: "Oct–Dec",
    };
    const label = labels[filters.range];
    if (label && chips.indexOf(label) === -1) chips.push(label);
  }

  const all = await listRecords();
  const out = all.filter((r) => {
    if (f.type && r.type !== f.type) return false;
    if (f.semester && r.semester !== f.semester) return false;
    if (f.months.length) {
      const mo = new Date(r.date + "T00:00:00").getMonth();
      if (f.months.indexOf(mo) === -1) return false;
    }
    if (f.keywords.length) {
      const hay = (
        r.title +
        " " +
        r.description +
        " " +
        r.type +
        " " +
        r.semester
      ).toLowerCase();
      if (!f.keywords.every((k) => hay.indexOf(k) !== -1)) return false;
    }
    return true;
  });
  // already sorted newest-first by listRecords
  return { records: out, interpretation: chips };
}

/* ============================================================
 * SESSIONS
 * ============================================================ */
export async function issueSession(userId: string): Promise<string> {
  const token = randomToken();
  const now = new Date();
  const exp = new Date(now.getTime() + SESSION_DAYS * 86400000);
  await appendRow(SHEETS.SESSIONS, [
    hashToken(token),
    userId,
    now.toISOString(),
    exp.toISOString(),
  ]);
  return token;
}

/** Validates a token → returns the active user row, or null. Prunes expired rows. */
export async function userFromToken(
  token: string | undefined,
): Promise<RowObject | null> {
  if (!token) return null;
  const th = hashToken(token);
  const sessions = await readObjects(SHEETS.SESSIONS);
  const now = new Date();
  let match: RowObject | null = null;
  const expiredRows: number[] = [];
  sessions.forEach((s) => {
    const exp = new Date(String(s.expiresAt));
    if (exp < now) {
      expiredRows.push(s._row);
      return;
    }
    if (s.tokenHash === th) match = s;
  });
  if (expiredRows.length) await deleteRows(SHEETS.SESSIONS, expiredRows);
  if (!match) return null;
  const user = await findUser(String((match as RowObject).userId));
  if (!user || String(user.active) === "false") return null;
  return user;
}

export async function logoutToken(token: string | undefined): Promise<void> {
  if (!token) return;
  const th = hashToken(token);
  const sessions = await readObjects(SHEETS.SESSIONS);
  const rows = sessions
    .filter((s) => s.tokenHash === th)
    .map((s) => s._row);
  if (rows.length) await deleteRows(SHEETS.SESSIONS, rows);
}

export function publicUser(u: RowObject): PublicUser {
  return {
    userId: String(u.userId),
    role: u.role === "admin" ? "admin" : "user",
    displayName: String(u.displayName || u.userId),
  };
}

/* ============================================================
 * USERS
 * ============================================================ */
export async function findUser(userId: string): Promise<RowObject | null> {
  const users = await readObjects(SHEETS.USERS);
  for (const u of users) {
    if (String(u.userId).toLowerCase() === String(userId).toLowerCase())
      return u;
  }
  return null;
}

async function createUserRow(
  userId: string,
  password: string,
  role: string,
  displayName: string,
): Promise<void> {
  const salt = randomToken();
  await appendRow(SHEETS.USERS, [
    String(userId).trim(),
    hashPassword(password, salt),
    salt,
    role === "admin" ? "admin" : "user",
    displayName || userId,
    true,
    new Date().toISOString(),
  ]);
}

async function countAdmins(): Promise<number> {
  const users = await readObjects(SHEETS.USERS);
  return users.filter(
    (u) => u.role === "admin" && String(u.active) !== "false",
  ).length;
}

export async function listUsers(): Promise<AdminUser[]> {
  const users = await readObjects(SHEETS.USERS);
  return users.map((u) => ({
    userId: String(u.userId),
    role: u.role === "admin" ? "admin" : "user",
    displayName: String(u.displayName || u.userId),
    active: String(u.active) !== "false",
    createdAt: String(u.createdAt ?? ""),
  }));
}

export async function createUser(
  userId: string,
  password: string,
  role: string,
  displayName: string,
): Promise<{ ok: boolean; error?: string; users?: AdminUser[] }> {
  userId = String(userId || "").trim();
  password = String(password || "");
  if (!userId) return { ok: false, error: "Enter a login ID." };
  if (password.length < 6)
    return { ok: false, error: "Password must be at least 6 characters." };
  if (await findUser(userId))
    return { ok: false, error: "That ID already exists." };
  await createUserRow(
    userId,
    password,
    role === "admin" ? "admin" : "user",
    displayName || userId,
  );
  return { ok: true, users: await listUsers() };
}

export async function resetPassword(
  userId: string,
  newPassword: string,
): Promise<{ ok: boolean; error?: string }> {
  newPassword = String(newPassword || "");
  if (newPassword.length < 6)
    return { ok: false, error: "Password must be at least 6 characters." };
  const u = await findUser(userId);
  if (!u) return { ok: false, error: "User not found." };
  const salt = randomToken();
  await setCell(SHEETS.USERS, u._row, USER_HEADERS.indexOf("salt") + 1, salt);
  await setCell(
    SHEETS.USERS,
    u._row,
    USER_HEADERS.indexOf("passwordHash") + 1,
    hashPassword(newPassword, salt),
  );
  return { ok: true };
}

export async function setUserRole(
  userId: string,
  role: string,
): Promise<{ ok: boolean; error?: string; users?: AdminUser[] }> {
  const u = await findUser(userId);
  if (!u) return { ok: false, error: "User not found." };
  role = role === "admin" ? "admin" : "user";
  // Don't let the last admin demote themselves into a lockout.
  if (u.role === "admin" && role === "user" && (await countAdmins()) <= 1)
    return {
      ok: false,
      error: "You are the only admin — promote someone else first.",
    };
  await setCell(SHEETS.USERS, u._row, USER_HEADERS.indexOf("role") + 1, role);
  return { ok: true, users: await listUsers() };
}

export async function setUserActive(
  userId: string,
  active: boolean,
): Promise<{ ok: boolean; error?: string; users?: AdminUser[] }> {
  const u = await findUser(userId);
  if (!u) return { ok: false, error: "User not found." };
  if (u.role === "admin" && !active && (await countAdmins()) <= 1)
    return { ok: false, error: "Cannot deactivate the only admin." };
  await setCell(
    SHEETS.USERS,
    u._row,
    USER_HEADERS.indexOf("active") + 1,
    !!active,
  );
  return { ok: true, users: await listUsers() };
}

export async function deleteUser(
  userId: string,
): Promise<{ ok: boolean; error?: string; users?: AdminUser[] }> {
  const u = await findUser(userId);
  if (!u) return { ok: false, error: "User not found." };
  if (u.role === "admin" && (await countAdmins()) <= 1)
    return { ok: false, error: "Cannot delete the only admin." };
  await deleteRows(SHEETS.USERS, [u._row]);
  return { ok: true, users: await listUsers() };
}

export function geminiOn(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

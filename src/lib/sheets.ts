import "server-only";
import { google, sheets_v4 } from "googleapis";

/**
 * Server-only Google Sheets access layer.
 *
 * Mirrors the Apps Script sheet helpers (Code.gs: readObjects_, appendRow,
 * getRange().setValue(), deleteRow / pruneRows_) on top of the Google Sheets
 * REST API using a service account (JWT auth).
 *
 * The service account's client_email MUST be shared as an Editor on the
 * spreadsheet (see README). None of this ever runs in the browser.
 */

export const SHEETS = {
  RECORDS: "Records",
  SEMESTERS: "Semesters",
  USERS: "Users",
  SESSIONS: "Sessions",
  TYPES: "Types",
} as const;

export const RECORD_HEADERS = [
  "id",
  "type",
  "title",
  "date",
  "semester",
  "link",
  "description",
] as const;
export const USER_HEADERS = [
  "userId",
  "passwordHash",
  "salt",
  "role",
  "displayName",
  "active",
  "createdAt",
] as const;
export const SESSION_HEADERS = [
  "tokenHash",
  "userId",
  "createdAt",
  "expiresAt",
] as const;

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}

/** Private keys pasted into env vars usually have escaped "\n" — unescape them. */
function normalizePrivateKey(raw: string): string {
  let key = raw.trim();
  // Strip surrounding quotes if the whole value was quoted.
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, "\n");
}

let sheetsClient: sheets_v4.Sheets | null = null;

function getSheetsClient(): sheets_v4.Sheets {
  if (sheetsClient) return sheetsClient;
  const auth = new google.auth.JWT({
    email: requireEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL"),
    key: normalizePrivateKey(requireEnv("GOOGLE_PRIVATE_KEY")),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  sheetsClient = google.sheets({ version: "v4", auth });
  return sheetsClient;
}

export function spreadsheetId(): string {
  return requireEnv("SHEET_ID");
}

/** Cache of tab title -> numeric sheetId (needed for row-delete batchUpdate). */
let sheetIdCache: Record<string, number> | null = null;

async function getSheetIdMap(): Promise<Record<string, number>> {
  if (sheetIdCache) return sheetIdCache;
  const sheets = getSheetsClient();
  const meta = await sheets.spreadsheets.get({
    spreadsheetId: spreadsheetId(),
    fields: "sheets.properties(sheetId,title)",
  });
  const map: Record<string, number> = {};
  for (const s of meta.data.sheets || []) {
    const p = s.properties;
    if (p && p.title != null && p.sheetId != null) map[p.title] = p.sheetId;
  }
  sheetIdCache = map;
  return map;
}

export interface RowObject {
  _row: number; // 1-based sheet row index (header is row 1, first data row is 2)
  [key: string]: unknown;
}

/**
 * Port of Apps Script readObjects_(): returns one object per data row keyed by
 * the header cells, plus a hidden _row (the sheet row index).
 *
 * Read with FORMATTED_VALUE so dates come back as display strings (normalised
 * elsewhere), matching how the Apps Script version treated stored values.
 */
export async function readObjects(tab: string): Promise<RowObject[]> {
  const sheets = getSheetsClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: spreadsheetId(),
    range: tab,
    valueRenderOption: "FORMATTED_VALUE",
    dateTimeRenderOption: "FORMATTED_STRING",
  });
  const values = res.data.values || [];
  if (values.length < 2) return [];
  const headers = values[0] as string[];
  const out: RowObject[] = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r] || [];
    const obj: RowObject = { _row: r + 1 };
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c] !== undefined ? row[c] : "";
    }
    out.push(obj);
  }
  return out;
}

/**
 * Ensures a tab exists; if missing, creates it and writes the header row.
 * Safe and additive — never touches existing tabs. Used for the optional
 * "Types" tab that backs the editable record-type list.
 */
export async function ensureTab(
  tab: string,
  headers: string[],
): Promise<void> {
  const map = await getSheetIdMap();
  if (map[tab] != null) return;
  const sheets = getSheetsClient();
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: spreadsheetId(),
    requestBody: {
      requests: [{ addSheet: { properties: { title: tab } } }],
    },
  });
  await sheets.spreadsheets.values.update({
    spreadsheetId: spreadsheetId(),
    range: `${tab}!A1`,
    valueInputOption: "RAW",
    requestBody: { values: [headers] },
  });
  sheetIdCache = null; // invalidate so the new tab's id is picked up next time
}

/** Port of sheet.appendRow(values) — appends one row to the end of the tab. */
export async function appendRow(tab: string, row: unknown[]): Promise<void> {
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.append({
    spreadsheetId: spreadsheetId(),
    range: tab,
    // RAW so a "yyyy-MM-dd" string is stored as literal text (not coerced to a
    // date serial), keeping dates stable and comparable.
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [row] },
  });
}

function colToLetter(col: number): string {
  // 1-based column index -> A1 column letters.
  let s = "";
  let n = col;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Port of sheet.getRange(row, col).setValue(value) — writes a single cell. */
export async function setCell(
  tab: string,
  row: number,
  col: number,
  value: unknown,
): Promise<void> {
  const sheets = getSheetsClient();
  const a1 = `${tab}!${colToLetter(col)}${row}`;
  await sheets.spreadsheets.values.update({
    spreadsheetId: spreadsheetId(),
    range: a1,
    valueInputOption: "RAW",
    requestBody: { values: [[value]] },
  });
}

/**
 * Port of pruneRows_(): physically deletes the given 1-based sheet rows.
 * Rows are deleted high-to-low so earlier indexes stay valid (same as the
 * Apps Script version's reverse sort).
 */
export async function deleteRows(tab: string, rows: number[]): Promise<void> {
  if (!rows.length) return;
  const sheets = getSheetsClient();
  const sheetId = (await getSheetIdMap())[tab];
  if (sheetId == null) throw new Error(`Unknown sheet tab: ${tab}`);
  const sorted = [...rows].sort((a, b) => b - a);
  const requests = sorted.map((r) => ({
    deleteDimension: {
      range: {
        sheetId,
        dimension: "ROWS" as const,
        startIndex: r - 1, // 0-based, inclusive
        endIndex: r, // exclusive
      },
    },
  }));
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: spreadsheetId(),
    requestBody: { requests },
  });
}

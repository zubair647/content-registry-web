/**
 * Connectivity diagnostic. Loads .env.local, authenticates as the service
 * account, and tries to read the Users tab — printing the exact failure.
 * Prints NO secret values. Run:  node scripts/diagnose.mjs
 */
import { readFileSync } from "fs";
import { google } from "googleapis";

function loadEnv() {
  let txt = "";
  try {
    txt = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  } catch {
    console.error("Could not read .env.local");
    process.exit(1);
  }
  const env = {};
  for (const line of txt.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2];
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    )
      v = v.slice(1, -1);
    env[m[1]] = v;
  }
  return env;
}

const env = loadEnv();
const email = env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "";
const rawKey = env.GOOGLE_PRIVATE_KEY || "";
const sheetId = env.SHEET_ID || "";

console.log("=== env check ===");
console.log("SHEET_ID set:", !!sheetId, sheetId ? `(len ${sheetId.length})` : "");
console.log("SERVICE_ACCOUNT_EMAIL:", email || "(empty)");
console.log("PRIVATE_KEY set:", !!rawKey, `(len ${rawKey.length})`);

const key = rawKey.replace(/\\n/g, "\n");
console.log(
  "PRIVATE_KEY begins with BEGIN line:",
  key.startsWith("-----BEGIN"),
);
console.log(
  "PRIVATE_KEY has real newlines:",
  key.includes("\n") && key.split("\n").length > 2,
);
console.log(
  "PRIVATE_KEY ends with END line:",
  key.trimEnd().endsWith("-----END PRIVATE KEY-----"),
);

if (!email || !key || !sheetId) {
  console.error("\n>>> One or more required values are empty. Fix .env.local.");
  process.exit(1);
}

const auth = new google.auth.JWT({
  email,
  key,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});
const sheets = google.sheets({ version: "v4", auth });

console.log("\n=== attempting to read 'Users' tab ===");
try {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: "Users!A1:G1",
  });
  console.log("SUCCESS ✅  header row:", JSON.stringify(res.data.values?.[0]));
  console.log("\nThe service account can read the sheet. Login should work.");
} catch (e) {
  const status = e?.response?.status;
  const msg = e?.response?.data?.error?.message || e?.message || String(e);
  console.error(`FAILED ❌  HTTP ${status ?? "?"}`);
  console.error("Message:", msg);
  console.error("\n--- likely fix ---");
  if (status === 403 && /caller does not have permission|permission/i.test(msg)) {
    console.error(
      "The sheet is NOT shared with the service account. Open the sheet, Share,\n" +
        "add " + email + " as Editor.",
    );
  } else if (status === 403 && /has not been used|disabled|SERVICE_DISABLED/i.test(msg)) {
    console.error("Enable the Google Sheets API for this Cloud project, then wait a minute.");
  } else if (status === 404) {
    console.error("SHEET_ID is wrong, or the sheet doesn't exist / isn't accessible.");
  } else if (/DECODER|PEM|private key|asn1|routines/i.test(msg)) {
    console.error(
      "GOOGLE_PRIVATE_KEY is malformed — the newlines are wrong. Re-paste the\n" +
        'private_key from the JSON, wrapped in double quotes, keeping the \\n sequences.',
    );
  } else if (/invalid_grant|JWT|clock|Invalid email/i.test(msg)) {
    console.error("Service account email/key mismatch, or key was revoked. Re-download the JSON key.");
  } else {
    console.error("See the message above.");
  }
  process.exit(1);
}

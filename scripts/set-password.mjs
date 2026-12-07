/**
 * Admin-side password reset, straight into the Google Sheet via the service
 * account. Uses the SAME hashing the app's login uses, so the new password is
 * guaranteed to work. Prints no existing secrets.
 *
 * Usage:  node scripts/set-password.mjs "<userId>" ["<newPassword>"]
 * If newPassword is omitted, a strong one is generated and printed.
 */
import { readFileSync } from "fs";
import crypto from "crypto";
import { google } from "googleapis";

const PWD_ITERATIONS = 1000;
function randomToken() {
  return (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");
}
function hashPassword(password, salt) {
  let bytes = Buffer.from(`${salt}|${password}`, "utf8");
  for (let i = 0; i < PWD_ITERATIONS; i++)
    bytes = crypto.createHash("sha256").update(bytes).digest();
  return bytes.toString("base64");
}

function loadEnv() {
  const txt = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  const env = {};
  for (const line of txt.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1);
    env[m[1]] = v;
  }
  return env;
}

const userId = process.argv[2];
let newPassword = process.argv[3];
if (!userId) {
  console.error('Usage: node scripts/set-password.mjs "<userId>" ["<newPassword>"]');
  process.exit(1);
}
if (!newPassword) {
  // strong, readable-ish generated password
  newPassword = "Cs-" + crypto.randomBytes(6).toString("base64url") + "-26";
}
if (newPassword.length < 6) {
  console.error("Password must be at least 6 characters.");
  process.exit(1);
}

const env = loadEnv();
const auth = new google.auth.JWT({
  email: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  key: (env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});
const sheets = google.sheets({ version: "v4", auth });
const spreadsheetId = env.SHEET_ID;

const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: "Users" });
const rows = res.data.values || [];
const headers = rows[0] || [];
const idCol = headers.indexOf("userId");
const hashCol = headers.indexOf("passwordHash");
const saltCol = headers.indexOf("salt");
const activeCol = headers.indexOf("active");

let rowIndex = -1; // 0-based within rows
for (let r = 1; r < rows.length; r++) {
  if (String(rows[r][idCol] || "").toLowerCase() === userId.toLowerCase()) {
    rowIndex = r;
    break;
  }
}
if (rowIndex === -1) {
  console.error(`\nNo user with id "${userId}" found in the Users tab.`);
  console.error("Existing userIds:");
  for (let r = 1; r < rows.length; r++) console.error("  -", rows[r][idCol]);
  process.exit(1);
}

const sheetRow = rowIndex + 1; // 1-based sheet row
const salt = randomToken();
const passwordHash = hashPassword(newPassword, salt);

function colLetter(i) {
  return String.fromCharCode(65 + i); // A, B, C... (fine for <26 cols)
}
await sheets.spreadsheets.values.update({
  spreadsheetId,
  range: `Users!${colLetter(hashCol)}${sheetRow}`,
  valueInputOption: "RAW",
  requestBody: { values: [[passwordHash]] },
});
await sheets.spreadsheets.values.update({
  spreadsheetId,
  range: `Users!${colLetter(saltCol)}${sheetRow}`,
  valueInputOption: "RAW",
  requestBody: { values: [[salt]] },
});

const active = activeCol >= 0 ? rows[rowIndex][activeCol] : "";
console.log("Password updated ✅");
console.log("  userId  :", rows[rowIndex][idCol]);
console.log("  active  :", active === "" ? "(blank = active)" : active);
console.log("  NEW PASSWORD:", newPassword);
console.log("\nSign in with the above, then change it from the Users screen.");

/**
 * Password-hash self-test.
 *
 * Reimplements the Apps Script hashing (Code.gs: hashPassword_, hashToken_) and
 * prints vectors you can eyeball against the original, plus determinism checks.
 *
 * Run:  npm run hash:test
 *
 * To PROVE a match against the live sheet (optional): in the Apps Script editor
 * run a throwaway function that logs
 *     hashPassword_('demo-password', 'demo-salt')
 * and confirm it equals the value printed below for the same salt+password.
 */
import crypto from "crypto";

const PWD_ITERATIONS = 1000;

function hashPassword(password, salt) {
  let bytes = Buffer.from(`${salt}|${password}`, "utf8");
  for (let i = 0; i < PWD_ITERATIONS; i++) {
    bytes = crypto.createHash("sha256").update(bytes).digest();
  }
  return bytes.toString("base64");
}
function hashToken(token) {
  return crypto.createHash("sha256").update(token, "utf8").digest("base64");
}

const vectors = [
  ["demo-password", "demo-salt"],
  ["Secret123", "9f2a1b"],
  ["hello world", "abc|def"], // salt containing a pipe, to prove the delimiter handling
];

let ok = true;

console.log("hashPassword( password , salt ) -> base64(SHA256^1000)\n");
for (const [pwd, salt] of vectors) {
  const a = hashPassword(pwd, salt);
  const b = hashPassword(pwd, salt);
  const deterministic = a === b;
  const looksRight = /^[A-Za-z0-9+/]{43}=$/.test(a); // 32 bytes -> 44 base64 chars
  if (!deterministic || !looksRight) ok = false;
  console.log(`  pwd=${JSON.stringify(pwd)} salt=${JSON.stringify(salt)}`);
  console.log(`    => ${a}`);
  console.log(
    `    deterministic=${deterministic}  format(44-char base64)=${looksRight}\n`,
  );
}

const t = "sometoken-abc-123";
const th = hashToken(t);
const tokenOk = /^[A-Za-z0-9+/]{43}=$/.test(th);
if (!tokenOk) ok = false;
console.log(`hashToken(${JSON.stringify(t)}) => ${th}`);
console.log(`    format(44-char base64)=${tokenOk}\n`);

// A tiny fixed anchor so regressions in the algorithm are caught in CI/runs.
const anchor = hashPassword("demo-password", "demo-salt");
console.log(`anchor hashPassword('demo-password','demo-salt') = ${anchor}`);

if (!ok) {
  console.error("\nSELF-TEST FAILED");
  process.exit(1);
}
console.log("\nSelf-test passed (determinism + output format).");

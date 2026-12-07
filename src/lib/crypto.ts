import crypto from "crypto";

/**
 * Password + token hashing — a byte-for-byte port of the Apps Script backend
 * (Code.gs: randomToken_, sha256_, hashPassword_, hashToken_).
 *
 * This MUST match the original exactly, or the admin already seeded in the
 * Users tab (and any other existing user) will not be able to sign in.
 *
 * Apps Script reference:
 *   function sha256_(value) {
 *     return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value);
 *   }
 *   function hashPassword_(password, salt) {
 *     var bytes = Utilities.newBlob(salt + '|' + password).getBytes(); // UTF-8 bytes
 *     for (var i = 0; i < PWD_ITERATIONS; i++) bytes = sha256_(bytes);  // iterate on RAW digest bytes
 *     return Utilities.base64Encode(bytes);                            // standard base64
 *   }
 *   function hashToken_(token) {
 *     return Utilities.base64Encode(sha256_(token));                   // base64(sha256(utf8(token)))
 *   }
 */

export const PWD_ITERATIONS = 1000; // key-stretching rounds — matches Code.gs
export const SESSION_DAYS = 7; // how long a login lasts — matches Code.gs

/**
 * Mirrors Apps Script randomToken_():
 *   (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '')
 * Two UUIDs concatenated with the dashes removed (64 hex chars).
 */
export function randomToken(): string {
  return (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");
}

/**
 * hashPassword_: start from the UTF-8 bytes of `salt + "|" + password`, then
 * apply SHA-256 1000 times, feeding each round the RAW 32-byte digest of the
 * previous round (NOT a hex string). Return standard base64 of the final digest.
 */
export function hashPassword(password: string, salt: string): string {
  let bytes: Buffer = Buffer.from(`${salt}|${password}`, "utf8");
  for (let i = 0; i < PWD_ITERATIONS; i++) {
    bytes = crypto.createHash("sha256").update(bytes).digest();
  }
  return bytes.toString("base64");
}

/**
 * hashToken_: base64( SHA-256( UTF-8 bytes of token ) ).
 */
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("base64");
}

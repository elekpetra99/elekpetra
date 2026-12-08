// Password verification. Node-only (scrypt), used by the login route and the
// hash-password script — never by the page bundle.

import { scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Stored format: `scrypt:<saltBase64>:<hashBase64>`.
 * Colon-separated on purpose: env files expand `$`, so a `$` delimiter in a
 * hash value silently truncates it (scrypt$abc$def becomes "scrypt").
 * The password itself is never stored, logged, or echoed.
 */
export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.trim().split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;

  try {
    const salt = Buffer.from(parts[1], "base64");
    const expected = Buffer.from(parts[2], "base64");
    if (salt.length === 0 || expected.length === 0) return false;

    const actual = scryptSync(password.normalize("NFKC"), salt, expected.length);
    // Lengths are equal by construction; compare in constant time regardless.
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** True when the admin has been configured in this environment at all. */
export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD_HASH && process.env.ADMIN_SESSION_SECRET);
}

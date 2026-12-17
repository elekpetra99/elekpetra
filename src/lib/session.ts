// Session tokens: HMAC-signed, no server-side store. Isomorphic on purpose —
// the same verify runs in middleware and in the route handlers, so there is no
// second implementation to drift. No secret is ever in the cookie.

const encoder = new TextEncoder();

export const SESSION_COOKIE = "petra_admin";
// "Never expire" for the author: 400 days is the maximum cookie lifetime
// browsers will honour (Chrome caps at 400 days), so this is as close to
// permanent as a cookie gets. Signing out ends it earlier; rotating
// ADMIN_SESSION_SECRET kills every session at once.
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 400;

const toB64url = (bytes: ArrayBuffer | Uint8Array): string => {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = "";
  for (let i = 0; i < view.length; i++) bin += String.fromCharCode(view[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const fromB64url = (value: string): Uint8Array => {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

const hmacKey = (secret: string) =>
  crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );

export async function signSession(
  secret: string,
  ttlSeconds: number = SESSION_TTL_SECONDS
): Promise<string> {
  const payload = toB64url(
    encoder.encode(
      JSON.stringify({ v: 1, exp: Math.floor(Date.now() / 1000) + ttlSeconds })
    )
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(secret),
    encoder.encode(payload)
  );
  return `${payload}.${toB64url(signature)}`;
}

export async function verifySession(
  token: string | undefined,
  secret: string | undefined
): Promise<boolean> {
  if (!token || !secret) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;

  try {
    const valid = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(secret),
      // Uint8Array<ArrayBufferLike> vs BufferSource: a TS lib typing mismatch,
      // not a real difference — the bytes are raw at runtime.
      fromB64url(signature) as unknown as BufferSource,
      encoder.encode(payload)
    );
    if (!valid) return false;

    const claims = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    return claims?.v === 1 && typeof claims.exp === "number" && claims.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

/** Cookie options shared by login and logout. */
export const sessionCookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge,
});

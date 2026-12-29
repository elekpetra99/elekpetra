import { NextResponse } from "next/server";
import { adminConfigured, verifyPassword } from "@/lib/auth-node";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, sessionCookieOptions, signSession } from "@/lib/session";

// In-memory speed bump: 5 attempts / 15 minutes / IP. Per instance and reset by
// a cold start — honest about its limits; the real wall is host-level password
// protection in front of the whole project.
// The counter is incremented synchronously, before the first await, so a
// parallel burst all counts itself instead of reading the same stale count.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
// Cap on distinct keys: past this, expired entries are dropped (and if still
// over, the whole map is cleared) so a flood of keys cannot grow it forever.
const MAX_KEYS = 5000;
const attempts = new Map<string, { count: number; resetAt: number }>();

const clientKey = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

function prune(now: number) {
  if (attempts.size <= MAX_KEYS) return;
  for (const [key, record] of attempts) {
    if (record.resetAt <= now) attempts.delete(key);
  }
  // Still over the cap: fail to a clean state rather than an unbounded one.
  if (attempts.size > MAX_KEYS) attempts.clear();
}

export async function POST(request: Request) {
  if (!adminConfigured()) {
    return NextResponse.json(
      { error: "not_configured" },
      { status: 503 }
    );
  }

  const key = clientKey(request);
  const now = Date.now();
  prune(now);

  const record = attempts.get(key);
  const next = record && record.resetAt > now
    ? { count: record.count + 1, resetAt: record.resetAt }
    : { count: 1, resetAt: now + WINDOW_MS };
  attempts.set(key, next);

  if (next.count > MAX_ATTEMPTS) {
    return NextResponse.json({ error: "too_many_attempts" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";

  const ok = password.length > 0 && verifyPassword(password, process.env.ADMIN_PASSWORD_HASH!);

  if (!ok) {
    // Same message for every failure: which part was wrong is not a hint we give.
    return NextResponse.json({ error: "invalid" }, { status: 401 });
  }

  attempts.delete(key);
  const token = await signSession(process.env.ADMIN_SESSION_SECRET!);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_TTL_SECONDS));
  return response;
}

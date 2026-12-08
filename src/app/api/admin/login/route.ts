import { NextResponse } from "next/server";
import { adminConfigured, verifyPassword } from "@/lib/auth-node";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, sessionCookieOptions, signSession } from "@/lib/session";

// In-memory speed bump: 5 attempts / 15 minutes / IP. Per instance and reset by
// a cold start — honest about its limits; the real wall is host-level password
// protection in front of the whole project.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const attempts = new Map<string, { count: number; resetAt: number }>();

const clientKey = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

export async function POST(request: Request) {
  if (!adminConfigured()) {
    return NextResponse.json(
      { error: "not_configured" },
      { status: 503 }
    );
  }

  const key = clientKey(request);
  const now = Date.now();
  const record = attempts.get(key);
  if (record && record.resetAt > now && record.count >= MAX_ATTEMPTS) {
    return NextResponse.json({ error: "too_many_attempts" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";

  const ok = password.length > 0 && verifyPassword(password, process.env.ADMIN_PASSWORD_HASH!);

  if (!ok) {
    const next = record && record.resetAt > now
      ? { count: record.count + 1, resetAt: record.resetAt }
      : { count: 1, resetAt: now + WINDOW_MS };
    attempts.set(key, next);
    // Same message for every failure: which part was wrong is not a hint we give.
    return NextResponse.json({ error: "invalid" }, { status: 401 });
  }

  attempts.delete(key);
  const token = await signSession(process.env.ADMIN_SESSION_SECRET!);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_TTL_SECONDS));
  return response;
}

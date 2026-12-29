import { NextResponse } from "next/server";

// Contact form backend: the browser posts here, this route holds the
// Web3Forms access key (server-only env WEB3FORMS_KEY) and forwards the
// message. The key must never reach the client bundle — no NEXT_PUBLIC_ name,
// no re-export.
export const runtime = "nodejs";

const WEB3FORMS_URL = "https://api.web3forms.com/submit";

// In-memory speed bump: 3 submissions / 10 minutes / IP. Per instance and reset
// by a cold start — honest about its limits; the honeypot and the field caps
// are checked before anything is forwarded.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_SUBMISSIONS = 3;
const submissions = new Map<string, { count: number; resetAt: number }>();

const clientKey = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

const MAX_NAME = 100;
const MAX_EMAIL = 200;
const MAX_MESSAGE = 4000;

const fail = (status: number) => NextResponse.json({ ok: false }, { status });

export async function POST(request: Request) {
  const accessKey = process.env.WEB3FORMS_KEY;
  if (!accessKey) {
    // No fallback to the retired NEXT_PUBLIC_ variable on purpose.
    console.error("contact: WEB3FORMS_KEY is not configured");
    return fail(500);
  }

  const key = clientKey(request);
  const now = Date.now();
  const record = submissions.get(key);
  if (record && record.resetAt > now && record.count >= MAX_SUBMISSIONS) {
    return fail(429);
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return fail(400);

  const raw = body as Record<string, unknown>;
  const field = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const name = field(raw.name);
  const email = field(raw.email);
  const message = field(raw.message);
  const botcheck = field(raw.botcheck);

  // Honeypot: only bots fill the hidden field — reject before forwarding.
  if (botcheck) return fail(400);

  if (!name || !email || !message) return fail(400);
  if (name.length > MAX_NAME || email.length > MAX_EMAIL || message.length > MAX_MESSAGE) {
    return fail(400);
  }

  const next =
    record && record.resetAt > now
      ? { count: record.count + 1, resetAt: record.resetAt }
      : { count: 1, resetAt: now + WINDOW_MS };
  submissions.set(key, next);

  try {
    const upstream = await fetch(WEB3FORMS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ access_key: accessKey, name, email, message }),
    });
    const json = (await upstream.json().catch(() => null)) as { success?: boolean } | null;
    if (upstream.ok && json?.success) {
      return NextResponse.json({ ok: true });
    }
    return fail(502);
  } catch {
    return fail(502);
  }
}

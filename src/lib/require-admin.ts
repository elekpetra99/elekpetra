import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// Last gate in front of the admin routes that read or write repo content.
// Middleware stays as the cheap outer layer; this checks the same session
// cookie again inside the handler, so a request that somehow gets past the
// middleware (CVE-2026-64642-style bypass, new route, direct invocation) still
// gets a 401. verifySession is the one HMAC implementation — never re-roll it.
export async function requireAdmin(): Promise<Response | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (await verifySession(token, process.env.ADMIN_SESSION_SECRET)) return null;
  // Same bare 401 as middleware: no hint about secret/password/expiry.
  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

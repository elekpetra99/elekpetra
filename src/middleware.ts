// Gate every admin API call in one place. A new route under /api/admin is
// protected by default — forgetting one is the classic hole.
//
// The page at /admin is not gated here on purpose: it ships no content, only a
// shell that asks the API for the content, and the API is what refuses.

import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

export async function middleware(request: NextRequest) {
  // Preview deployments cannot write: no login, no content, no publish, no
  // upload. The preview link is public, so the editor must not exist there.
  if (process.env.VERCEL_ENV === "preview") {
    return NextResponse.json({ error: "admin_disabled_in_preview" }, { status: 404 });
  }

  // The login endpoint has to be reachable without a session.
  if (request.nextUrl.pathname === "/api/admin/login") {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (await verifySession(token, process.env.ADMIN_SESSION_SECRET)) {
    return NextResponse.next();
  }

  // 401 with no detail: do not tell a prober whether the secret is missing,
  // the password was wrong, or the session expired.
  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

export const config = {
  matcher: ["/api/admin/:path*"],
};

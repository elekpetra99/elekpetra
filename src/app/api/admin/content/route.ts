import { NextResponse } from "next/server";
import { baseContent } from "@/lib/content";
import { requireAdmin } from "@/lib/require-admin";

// The editor's source of truth. Middleware is the outer gate; requireAdmin is
// the check inside the handler itself, so the cookie is verified here too.
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  return NextResponse.json({ content: baseContent }, { headers: { "Cache-Control": "no-store" } });
}

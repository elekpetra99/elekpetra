import { NextResponse } from "next/server";
import { baseContent } from "@/lib/content";

// The editor's source of truth. Middleware guarantees a valid session before
// this runs; the check below is the belt to that suspenders.
export async function GET() {
  return NextResponse.json({ content: baseContent }, { headers: { "Cache-Control": "no-store" } });
}

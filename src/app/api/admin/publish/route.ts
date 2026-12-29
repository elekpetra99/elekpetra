import { NextResponse } from "next/server";
import type { ContentBundle } from "@/lib/content";
import { GitHubError, publishContent } from "@/lib/github";
import { requireAdmin } from "@/lib/require-admin";
import { validateContent } from "@/lib/validate-content";

// Publish: the editor's content → one commit on main → the Vercel Git link
// builds and deploys it, about a minute later. Middleware is the outer gate;
// requireAdmin verifies the session again inside the handler.

const MAX_BYTES = 400_000;
const COMMIT_MESSAGE = "Tartalom: admin felületről közzétéve";

const fail = (reason: string, message: string, status: number) =>
  NextResponse.json({ ok: false, reason, message }, { status });

export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  if (!process.env.GITHUB_TOKEN) {
    return fail(
      "no_token",
      "A közzététel nincs beállítva ebben a környezetben: hiányzik a GITHUB_TOKEN.",
      503
    );
  }

  const body = (await request.json().catch(() => null)) as { content?: unknown } | null;
  if (!body || typeof body !== "object" || !("content" in body)) {
    return fail("bad_request", "Hibás kérés: hiányzik a tartalom.", 400);
  }

  let rawSize = 0;
  try {
    rawSize = JSON.stringify(body.content ?? null).length;
  } catch {
    return fail("bad_request", "A tartalom nem olvasható.", 400);
  }
  if (rawSize > MAX_BYTES) {
    return fail("too_large", "A tartalom túl nagy ahhoz, hogy így közzétegyem.", 413);
  }

  const problem = validateContent(body.content);
  if (problem) {
    return fail("invalid_content", `Nem közzétettem: ${problem}.`, 400);
  }

  try {
    const result = await publishContent(body.content as ContentBundle, COMMIT_MESSAGE);

    if (result.unchanged) {
      return NextResponse.json({
        ok: true,
        unchanged: true,
        commit: result.sha.slice(0, 7),
        url: result.url,
        message: "Nincs különbség a közzétett tartalomhoz képest — nem készült új commit.",
      });
    }

    return NextResponse.json({
      ok: true,
      unchanged: false,
      commit: result.sha.slice(0, 7),
      url: result.url,
      message: `Közzétéve — commit ${result.sha.slice(0, 7)}. A Vercel körülbelül egy perc alatt élesíti az oldalt.`,
    });
  } catch (error) {
    if (error instanceof GitHubError) {
      if (error.status === 401 || error.status === 403) {
        return fail(
          "github_auth",
          "A GitHub elutasította a mentést: a GITHUB_TOKEN nem tud írni a repóba (Contents: Read and write jogosultság kell). A piszkozatod megvan.",
          502
        );
      }
      if (error.status === 409 || error.status === 422) {
        return fail(
          "conflict",
          "Időközben változott a fő ág. Próbáld újra közzétenni — a piszkozatod megvan.",
          409
        );
      }
      return fail(
        "github_error",
        "A GitHub most nem válaszolt rendesen. Próbáld újra kicsit később — a piszkozatod megvan.",
        502
      );
    }
    return fail(
      "server_error",
      "Váratlan hiba a közzététel közben. A piszkozatod megvan, semmi sem veszett el.",
      500
    );
  }
}

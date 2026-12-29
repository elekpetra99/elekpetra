import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { commitFiles, GitHubError, nextGalleryId } from "@/lib/github";
import { buildImageSet } from "@/lib/images";
import { requireAdmin } from "@/lib/require-admin";

// Upload a photo from the device: validates, builds the optimised variants,
// and lands them on main in one commit.
//
// `slot=gallery` (default): new gallery item — next gallery-NN id; the editor
// adds the item to its draft and Publish commits the JSON (until then the
// files sit in the repo unused — harmless).
// `slot=portrait`: replaces the hero portrait in place — public/portrait.jpg +
// public/opt/portrait-*; the response carries width/height and a content-hash
// `?v=` so the browser cache is busted; the editor writes those into the draft.

const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

const fail = (reason: string, message: string, status: number) =>
  NextResponse.json({ ok: false, reason, message }, { status });

export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  if (!process.env.GITHUB_TOKEN) {
    return fail(
      "no_token",
      "A feltöltés nincs beállítva ebben a környezetben: hiányzik a GITHUB_TOKEN.",
      503
    );
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File)) {
    return fail("bad_request", "Hibás kérés: hiányzik a képfájl.", 400);
  }
  if (!ALLOWED.has(file.type)) {
    return fail("bad_type", "Csak JPEG, PNG vagy WebP kép tölthető fel.", 415);
  }
  if (file.size > MAX_BYTES) {
    return fail("too_large", "A kép túl nagy (legfeljebb 8 MB).", 413);
  }

  const slot = form.get("slot") === "portrait" ? "portrait" : "gallery";

  try {
    const input = Buffer.from(await file.arrayBuffer());
    const id = slot === "portrait" ? "portrait" : await nextGalleryId();
    const set = await buildImageSet(input, id);
    const commit = await commitFiles(
      set.files,
      [],
      slot === "portrait"
        ? "Fő kép cseréje az admin felületről"
        : `Fotó feltöltése az admin felületről (${id})`
    );

    // Content-hash version for the portrait (?v=) busts the 30-day image cache.
    const version =
      slot === "portrait"
        ? createHash("sha256").update(input).digest("hex").slice(0, 8)
        : "1";

    return NextResponse.json({
      ok: true,
      slot,
      id,
      src: `/${id}.jpg?v=${version}`,
      base: `/opt/${id}`,
      width: set.width,
      height: set.height,
      commit: commit.sha.slice(0, 7),
      url: commit.url,
      files: set.files.map((f) => f.path),
    });
  } catch (error) {
    if (error instanceof GitHubError) {
      if (error.status === 401 || error.status === 403) {
        return fail(
          "github_auth",
          "A GitHub elutasította a feltöltést: a GITHUB_TOKEN nem tud írni a repóba (Contents: Read and write jogosultság kell).",
          502
        );
      }
      if (error.status === 409 || error.status === 422) {
        return fail(
          "conflict",
          "Időközben változott a repó állapota. Próbáld újra a feltöltést.",
          409
        );
      }
      return fail(
        "github_error",
        "A GitHub most nem válaszolt rendesen. Próbáld újra kicsit később.",
        502
      );
    }
    return fail(
      "server_error",
      "Váratlan hiba a kép feldolgozása közben. Próbáld újra egy másik fájllal.",
      500
    );
  }
}

// Dynamic social share image: always the CURRENT hero portrait from
// content/site.json, cover-cropped to 1200x630 around its focal point.
//
// The image is built at build time (portrait + focus are content constants and
// a publish triggers a rebuild); the URL carries a version token so caches key
// on the actual portrait/focus. Any failure redirects to the plain portrait
// instead of serving a broken image.

import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import siteJson from "@content/site.json";
import { ogFocusOf } from "@/lib/og";

export const runtime = "nodejs";
export const dynamic = "force-static";

const WIDTH = 1200;
const HEIGHT = 630;

function fallback(): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: "/portrait.jpg", "Cache-Control": "public, max-age=60" },
  });
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

export async function GET(): Promise<Response> {
  try {
    const portrait = siteJson.hero.portrait;
    const focus = ogFocusOf(portrait);

    // Strip the ?v= cache-buster and resolve inside public/ only.
    const relative = portrait.src.split("?")[0].replace(/^\/+/, "");
    const publicDir = path.join(process.cwd(), "public");
    const filePath = path.resolve(publicDir, relative);
    if (!filePath.startsWith(publicDir + path.sep)) return fallback();

    const input = await readFile(filePath);
    const meta = await sharp(input).metadata();
    const w = meta.width ?? portrait.width ?? 1204;
    const h = meta.height ?? portrait.height ?? 1600;
    if (w <= 0 || h <= 0) return fallback();

    const scale = Math.max(WIDTH / w, HEIGHT / h);
    const rw = Math.round(w * scale);
    const rh = Math.round(h * scale);
    const fx = clamp(Number.isFinite(focus.x) ? focus.x : 50, 0, 100);
    const fy = clamp(Number.isFinite(focus.y) ? focus.y : 50, 0, 100);
    const left = clamp(Math.round((rw - WIDTH) * (fx / 100)), 0, rw - WIDTH);
    const top = clamp(Math.round((rh - HEIGHT) * (fy / 100)), 0, rh - HEIGHT);

    const jpeg = await sharp(input)
      .resize(rw, rh)
      .extract({ left, top, width: WIDTH, height: HEIGHT })
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer();

    return new Response(new Uint8Array(jpeg), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(jpeg.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("Dynamic OG image failed, falling back to portrait.jpg", error);
    return fallback();
  }
}

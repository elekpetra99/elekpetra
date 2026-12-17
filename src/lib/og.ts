// Metadata for the dynamic social-share image rendered by src/app/og/route.ts.
//
// The URL carries a version token built from the portrait's ?v= hash plus the
// crop focus, so replacing the hero portrait in admin or nudging its focal
// point changes the URL and busts every social/cacher cache. The route itself
// always crops from the CURRENT content/site.json portrait.

import siteJson from "@content/site.json";

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

const portrait = siteJson.hero.portrait;

// Short stable hash used only when the portrait src has no ?v= token.
function shortHash(value: string): string {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0").slice(0, 8);
}

function versionOf(src: string): string {
  const query = src.split("?")[1] ?? "";
  const raw = new URLSearchParams(query).get("v")?.trim() ?? "";
  const safe = raw.replace(/[^a-zA-Z0-9._-]/g, "");
  return safe !== "" ? safe : shortHash(src);
}

export type OgImage = {
  path: string;
  width: number;
  height: number;
  alt: string;
};

export const OG_IMAGE_ALT = "Elek Petra szoprán — portré";

// The landscape 1200x630 band needs its own vertical anchor (a 1.9:1 crop of a
// 3:4 portrait shows only a slice): hero.portrait.ogFocus, default y=18 so the
// full head stays in frame.
export const OG_FOCUS_DEFAULT = { x: 50, y: 18 };

export function ogFocusOf(portrait: { focus?: { x: number; y: number }; ogFocus?: { x: number; y: number } }): { x: number; y: number } {
  const f = portrait.ogFocus ?? portrait.focus ?? OG_FOCUS_DEFAULT;
  return {
    x: Math.round(Number.isFinite(f.x) ? f.x : OG_FOCUS_DEFAULT.x),
    y: Math.round(Number.isFinite(f.y) ? f.y : OG_FOCUS_DEFAULT.y),
  };
}

export function getOgImage(): OgImage {
  const focus = ogFocusOf(portrait);
  const fx = focus.x;
  const fy = focus.y;
  return {
    path: `/og?v=${versionOf(portrait.src)}-${fx}-${fy}`,
    width: OG_WIDTH,
    height: OG_HEIGHT,
    alt: OG_IMAGE_ALT,
  };
}

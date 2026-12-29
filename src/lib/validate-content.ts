// Server-side gate for anything the editor sends to /api/admin/publish.
//
// The editor should never be able to break the layout, so the published JSON
// must have exactly the shape the page was built to read: same keys, same
// types, same array item structure as the content the repo shipped with.
// Templates come from the committed content itself — one source of truth.

import { baseContent, type ContentBundle } from "@/lib/content";
import { COLOR_TOKENS, FONT_ROLES, HEX, isFontId } from "@/lib/theme";

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const MAX_STRING = 4000;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

// Optional per-item fields: they may be present or absent on any item, even
// though only one committed item happens to carry them (the shape check runs
// against the committed content as its template).
const OPTIONAL_KEY = /\.videos\.items\[\d+\]\.start$/;
const isOptionalKey = (path: string) => OPTIONAL_KEY.test(path);

function checkShape(template: unknown, value: unknown, path: string): string | null {
  if (Array.isArray(template)) {
    if (!Array.isArray(value)) return `${path}: itt egy lista kell`;
    if (template.length === 0) return null;
    for (let i = 0; i < value.length; i++) {
      const problem = checkShape(template[Math.min(i, template.length - 1)], value[i], `${path}[${i + 1}]`);
      if (problem) return problem;
    }
    return null;
  }

  if (isPlainObject(template)) {
    if (!isPlainObject(value)) return `${path}: itt egy objektum kell`;
    for (const key of Object.keys(template)) {
      if (!(key in value)) {
        if (isOptionalKey(`${path}.${key}`)) continue;
        return `${path}.${key}: hiányzik`;
      }
      const problem = checkShape(template[key], value[key], `${path}.${key}`);
      if (problem) return problem;
    }
    for (const key of Object.keys(value)) {
      if (!(key in template) && !isOptionalKey(`${path}.${key}`)) {
        return `${path}.${key}: ismeretlen mező`;
      }
    }
    return null;
  }

  if (typeof template !== typeof value) {
    return `${path}: ${typeof template === "number" ? "számot" : typeof template === "string" ? "szöveget" : typeof template} vártunk`;
  }
  if (typeof value === "string" && value.length > MAX_STRING) {
    return `${path}: túl hosszú szöveg (${value.length} karakter)`;
  }
  return null;
}

/** Returns a Hungarian problem description, or null when the content is publishable. */
export function validateContent(raw: unknown): string | null {
  if (!isPlainObject(raw)) return "a tartalom nem objektum";

  const shapeProblem = checkShape(baseContent, raw, "tartalom");
  if (shapeProblem) return shapeProblem;

  const content = raw as ContentBundle;

  for (const token of COLOR_TOKENS) {
    if (!HEX.test(content.theme.colors[token.key])) {
      return `stílus: a(z) „${token.label}” szín nem érvényes (#rrggbb alak kell)`;
    }
  }
  for (const role of FONT_ROLES) {
    if (!isFontId(content.theme.fonts[role.key])) {
      return `stílus: a(z) „${role.label}” betűtípus nem választható`;
    }
  }

  // Hero portrait: sane dimensions and site-relative paths only.
  const portrait = content.site.hero.portrait;
  if (
    !Number.isFinite(portrait.width) ||
    !Number.isFinite(portrait.height) ||
    portrait.width < 200 ||
    portrait.height < 200 ||
    portrait.width > 8000 ||
    portrait.height > 8000
  ) {
    return "fő kép: a méret érvénytelen";
  }
  if (!portrait.src.startsWith("/portrait.jpg") || !portrait.base.startsWith("/opt/portrait")) {
    return "fő kép: az útvonal /portrait.jpg és /opt/portrait legyen";
  }
  for (const axis of ["x", "y"] as const) {
    const n = portrait.focus[axis];
    if (!Number.isFinite(n) || n < 0 || n > 100) {
      return `fő kép: a kivágás ${axis.toUpperCase()} értéke 0 és 100 között legyen`;
    }
  }

  // The contact link is rendered straight into an <a href>; only web URLs.
  if (!/^https?:\/\//.test(content.site.contact.instagramUrl.trim())) {
    return "kapcsolat: az Instagram cím http:// vagy https:// kezdetű legyen";
  }

  for (const [i, photo] of content.gallery.items.entries()) {
    // The id also names the files galleryDeletions() removes from main
    // (public/<id>.jpg, public/opt/<id>-*), so it may only be an id of the
    // gallery namespace that nextGalleryId() mints: gallery- followed by at
    // least two digits. Anything else could name the hero portrait or an
    // article image and delete it on the next publish.
    if (!/^gallery-\d{2,}$/.test(photo.id)) {
      return `galéria ${i + 1}. fotó: az azonosító gallery-NN alakú legyen`;
    }
    for (const axis of ["x", "y"] as const) {
      const n = photo.focus[axis];
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        return `galéria ${i + 1}. fotó: a kivágás ${axis.toUpperCase()} értéke 0 és 100 között legyen`;
      }
    }
  }

  for (const [i, video] of content.videos.items.entries()) {
    const id = video.id.trim();
    if (id !== "" && !YOUTUBE_ID.test(id)) {
      return `videó ${i + 1}: a YouTube azonosító 11 karakter legyen (a link végén)`;
    }
    if (id === "") {
      return `videó ${i + 1}: hiányzik a YouTube azonosító`;
    }
    if (
      video.start !== undefined &&
      (!Number.isFinite(video.start) || video.start < 0 || video.start > 21600)
    ) {
      return `videó ${i + 1}: a kezdés 0 és 21600 másodperc között legyen`;
    }
  }

  for (const [i, article] of content.articles.items.entries()) {
    if (!/^https?:\/\//.test(article.url.trim())) {
      return `cikk ${i + 1}: a hivatkozás http:// vagy https:// kezdetű legyen`;
    }
    // Site-relative path with a single leading slash (not "//host/x" or
    // "/\host\x"), or an https:// URL; nothing else may be loaded as an image.
    const image = article.image.trim();
    const isSitePath = image.startsWith("/") && !image.startsWith("//") && !image.includes("\\");
    const isHttpsUrl = image.startsWith("https://");
    if (image !== "" && !isSitePath && !isHttpsUrl) {
      return `cikk ${i + 1}: a kép útvonala / jellel vagy https:// címmel kezdődjön`;
    }
  }

  return null;
}

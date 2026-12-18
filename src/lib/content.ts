// The site's own content, as data.
//
// Everything a human might want to change lives in /content as JSON, with both
// languages on the same field ({ hu, en }). The public page reads it at build
// time — nothing here fetches. The admin editor writes the same shape back.
//
// Rule: an empty `en` never renders an empty paragraph. `pick()` falls back to
// the Hungarian text, and the admin shows a "missing EN" badge instead.

import siteJson from "@content/site.json";
import aboutJson from "@content/about.json";
import masterclassesJson from "@content/masterclasses.json";
import galleryJson from "@content/gallery.json";
import videosJson from "@content/videos.json";
import articlesJson from "@content/articles.json";
import themeJson from "@content/theme.json";

export type Lang = "hu" | "en";

/** A bilingual string. `en` may be empty — the Hungarian text is shown instead. */
export type Loc = { hu: string; en?: string };

export const pick = (value: Loc | undefined | null, lang: Lang): string => {
  if (!value) return "";
  const chosen = lang === "en" ? value.en ?? "" : value.hu ?? "";
  return chosen.trim() !== "" ? chosen : value.hu ?? "";
};

export type ContentBundle = {
  site: typeof siteJson;
  about: typeof aboutJson;
  masterclasses: typeof masterclassesJson;
  gallery: typeof galleryJson;
  videos: VideosContent;
  articles: typeof articlesJson;
  theme: typeof themeJson;
};

/** Optional `start` = playback offset in seconds (54:12 → 3252). */
export type VideoItem = {
  id: string;
  title: { hu: string; en: string };
  meta: { hu: string; en: string };
  start?: number;
};

export type VideosContent = { items: VideoItem[] };

export const baseContent: ContentBundle = {
  site: siteJson,
  about: aboutJson,
  masterclasses: masterclassesJson,
  gallery: galleryJson,
  videos: videosJson,
  articles: articlesJson,
  theme: themeJson,
};

/** The resolved strings the components consume, one language at a time. */
export function resolveSite(site: ContentBundle["site"], lang: Lang) {
  return {
    nav: {
      about: pick(site.nav.about, lang),
      masterclasses: pick(site.nav.masterclasses, lang),
      media: pick(site.nav.media, lang),
      videos: pick(site.nav.videos, lang),
      articles: pick(site.nav.articles, lang),
      contact: pick(site.nav.contact, lang),
    },
    hero: {
      tagline: pick(site.hero.tagline, lang),
      lead: pick(site.hero.lead, lang),
      ctaMasterclasses: pick(site.hero.ctaMasterclasses, lang),
      ctaContact: pick(site.hero.ctaContact, lang),
    },
    about: {
      title: pick(site.about.title, lang),
      bio: site.about.bio.map((p) => pick(p, lang)),
      studies: pick(site.about.studies, lang),
      collaborations: pick(site.about.collaborations, lang),
      competitions: pick(site.about.competitions, lang),
    },
    masterclasses: {
      title: pick(site.masterclasses.title, lang),
      intro: pick(site.masterclasses.intro, lang),
    },
    media: { title: pick(site.media.title, lang), intro: pick(site.media.intro, lang) },
    videos: { title: pick(site.videos.title, lang), intro: pick(site.videos.intro, lang) },
    articles: { title: pick(site.articles.title, lang), intro: pick(site.articles.intro, lang) },
    contact: {
      title: pick(site.contact.title, lang),
      intro: pick(site.contact.intro, lang),
      management: pick(site.contact.management, lang),
      social: pick(site.contact.social, lang),
      email: pick(site.contact.email, lang),
      instagramLabel: pick(site.contact.instagramLabel, lang),
      instagramUrl: site.contact.instagramUrl,
      form: {
        send: pick(site.contact.form.send, lang),
        name: pick(site.contact.form.name, lang),
        email: pick(site.contact.form.email, lang),
        message: pick(site.contact.form.message, lang),
        sending: pick(site.contact.form.sending, lang),
        sent: pick(site.contact.form.sent, lang),
        sendError: pick(site.contact.form.sendError, lang),
      },
    },
    footer: { name: site.footer.name, rights: pick(site.footer.rights, lang) },
  };
}

export type ResolvedSite = ReturnType<typeof resolveSite>;

/** Where the admin keeps the unpublished draft. Same origin as the site. */
export const DRAFT_KEY = "petra:draft:v1";

/**
 * Merge a draft over the base content, section by section. Anything malformed
 * is ignored rather than half-applied — a broken draft must not break the page.
 */
export function mergeContent(base: ContentBundle, draft: unknown): ContentBundle {
  if (!draft || typeof draft !== "object") return base;
  const d = draft as Partial<ContentBundle>;
  const take = <K extends keyof ContentBundle>(key: K): ContentBundle[K] =>
    d[key] && typeof d[key] === "object" ? (d[key] as ContentBundle[K]) : base[key];

  return {
    site: take("site"),
    about: take("about"),
    masterclasses: take("masterclasses"),
    gallery: take("gallery"),
    videos: take("videos"),
    articles: take("articles"),
    theme: take("theme"),
  };
}

export function readDraft(): unknown | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  ReactNode,
} from "react";
import {
  baseContent,
  mergeContent,
  readDraft,
  resolveSite,
  type ContentBundle,
  type Lang,
  type ResolvedSite,
} from "@/lib/content";
import { themeToCssVars, type Theme } from "@/lib/theme";

const LanguageContext = createContext<{
  t: ResolvedSite;
  content: ContentBundle;
  lang: Lang;
  setLang: (l: Lang) => void;
}>({
  t: resolveSite(baseContent.site, "hu"),
  content: baseContent,
  lang: "hu",
  setLang: () => {},
});

export const useLanguage = () => useContext(LanguageContext);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("hu");
  const [content, setContent] = useState<ContentBundle>(baseContent);

  // Initialize from URL params on mount: the language (?lang=en), and — for the
  // admin's preview only — the unpublished draft (?draft=1, read from this
  // browser's localStorage). No draft param means the published content, so a
  // visitor can never see someone else's work in progress.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get("lang");
    if (urlLang === "en" || urlLang === "hu") {
      setLangState(urlLang);
    }

    if (params.has("draft")) {
      const draft = readDraft();
      if (draft) setContent(mergeContent(baseContent, draft));
    }

    // Strip stale #hash from refreshes so the browser doesn't jump to a section
    // on second render (mobile pull-to-refresh preserves the hash). Never touch
    // the scroll position here: on iOS back-navigation that scrollTo made the
    // page jump to the top on its own.
    if (window.location.hash) {
      const url = new URL(window.location.href);
      url.hash = "";
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  // Update URL when language changes
  const setLang = (newLang: Lang) => {
    setLangState(newLang);
    const url = new URL(window.location.href);
    url.searchParams.set("lang", newLang);
    window.history.replaceState({}, "", url.toString());
  };

  // Theme (palette + font roles) → CSS custom properties on <html>. The
  // published values are already emitted by the server layout; this re-applies
  // them for the admin's ?draft=1 preview without a rebuild.
  useEffect(() => {
    const vars = themeToCssVars(content.theme as Theme);
    for (const [name, value] of Object.entries(vars)) {
      document.documentElement.style.setProperty(name, value);
    }
  }, [content.theme]);

  const t = useMemo(() => resolveSite(content.site, lang), [content.site, lang]);
  return (
    <LanguageContext.Provider value={{ t, content, lang, setLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

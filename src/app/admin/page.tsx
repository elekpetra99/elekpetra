"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DRAFT_KEY, mergeContent, type ContentBundle, type Loc } from "@/lib/content";
import {
  AboutSection,
  ArticlesSection,
  GallerySection,
  MasterclassesSection,
  SiteSection,
  VideosSection,
  type Mutate,
} from "./sections";
import { StyleSection } from "./style-section";

type SectionKey = "site" | "style" | "about" | "masterclasses" | "gallery" | "videos" | "articles";

const SECTIONS: { key: SectionKey; label: string; desc: string }[] = [
  { key: "site", label: "Általános", desc: "Navigáció, nyitóképernyő, szekciócímek, kapcsolat, lábléc." },
  { key: "style", label: "Stílus", desc: "Színek és betűtípusok — az egész oldal megjelenése." },
  { key: "about", label: "Rólam", desc: "Bemutatkozás, tanulmányok, együttműködések, versenyek." },
  { key: "masterclasses", label: "Mesterkurzusok", desc: "A kurzusok listája, évente visszafelé." },
  { key: "gallery", label: "Média", desc: "A galéria feliratai, alt szövegei és kivágásai." },
  { key: "videos", label: "Videók", desc: "YouTube felvételek címmel és alcímmel." },
  { key: "articles", label: "Cikkek", desc: "Sajtómegjelenések: forrás, cím, dátum, hivatkozás." },
];

/* ---------------------------------------------------------------- helpers -- */

const isLoc = (value: unknown): value is Loc =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as Loc).hu === "string" &&
  typeof (value as Loc).en === "string";

function collectLocs(node: unknown, out: Loc[] = []): Loc[] {
  if (isLoc(node)) {
    out.push(node);
    return out;
  }
  if (Array.isArray(node)) {
    node.forEach((child) => collectLocs(child, out));
    return out;
  }
  if (node && typeof node === "object") {
    Object.values(node as Record<string, unknown>).forEach((child) => collectLocs(child, out));
  }
  return out;
}

const missingEn = (section: unknown) =>
  collectLocs(section).filter((l) => l.hu.trim() !== "" && (l.en ?? "").trim() === "").length;

const sectionCount = (c: ContentBundle, key: SectionKey): number | null => {
  switch (key) {
    case "about":
      return (
        c.site.about.bio.length +
        c.about.studies.length +
        c.about.collaborations.length +
        c.about.competitions.length
      );
    case "masterclasses":
      return c.masterclasses.items.length;
    case "gallery":
      return c.gallery.items.length;
    case "videos":
      return c.videos.items.length;
    case "articles":
      return c.articles.items.length;
    default:
      return null;
  }
};

const clock = () =>
  new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });

/* ------------------------------------------------------------------- page -- */

function AdminApp() {
  const [status, setStatus] = useState<"loading" | "login" | "ready">("loading");
  const [published, setPublished] = useState<ContentBundle | null>(null);
  const [content, setContent] = useState<ContentBundle | null>(null);
  const [active, setActive] = useState<SectionKey>("site");
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);
  const [loginError, setLoginError] = useState<string | null>(null);
  const mainRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/admin/content", { cache: "no-store" });
    if (!response.ok) {
      setStatus("login");
      return;
    }
    const data = await response.json();
    const base = data.content as ContentBundle;

    let draft: unknown = null;
    try {
      draft = JSON.parse(window.localStorage.getItem(DRAFT_KEY) ?? "null");
    } catch {
      draft = null;
    }

    setPublished(base);
    setContent(draft ? mergeContent(base, draft) : base);
    setSavedAt(draft ? "korábbi piszkozat betöltve" : null);
    setStatus("ready");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Draft lives in this browser. Autosave is a convenience, Publish is the
  // deliberate act — never conflate them.
  useEffect(() => {
    if (!content || !dirty) return;
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(content));
        setSavedAt(clock());
        setDirty(false);
      } catch {
        setMessage({ kind: "err", text: "A böngésző tárolója megtelt — töltsd le a piszkozatot." });
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [content, dirty]);

  const mutate: Mutate = useCallback((fn) => {
    setContent((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
    setDirty(true);
  }, []);

  const changeSection = (key: SectionKey) => {
    setActive(key);
    mainRef.current?.scrollIntoView({ block: "start" });
  };

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const password = new FormData(form).get("password");
    setLoginError(null);

    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: typeof password === "string" ? password : "" }),
    });

    if (response.ok) {
      form.reset();
      setStatus("loading");
      load();
      return;
    }
    if (response.status === 503) {
      setLoginError("Az admin még nincs beállítva ezen a környezeten.");
    } else if (response.status === 429) {
      setLoginError("Túl sok próbálkozás. Próbáld újra 15 perc múlva.");
    } else {
      setLoginError("Hibás jelszó.");
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setContent(null);
    setPublished(null);
    setStatus("login");
  }

  async function publish() {
    if (!content) return;
    setPublishing(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const payload = await response.json().catch(() => null);
      if (response.ok && payload?.ok) {
        setMessage({ kind: "ok", text: payload.message });
        window.localStorage.removeItem(DRAFT_KEY);
        setSavedAt(null);
        setDirty(false);
        if (!payload.unchanged) setPublished(content);
      } else {
        setMessage({
          kind: "err",
          text:
            payload?.message ??
            "A közzététel nem sikerült. A piszkozat a böngésződben megvan, nem veszett el.",
        });
      }
    } catch {
      setMessage({
        kind: "err",
        text: "Nem értem el a szervert. A piszkozat a böngésződben megvan, nem veszett el.",
      });
    } finally {
      setPublishing(false);
    }
  }

  function download() {
    if (!content) return;
    const blob = new Blob([JSON.stringify(content, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `elekpetra-tartalom-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function resetDraft() {
    if (!published) return;
    if (!window.confirm("Elveted a helyi módosításokat, és visszaáll a közzétett tartalomra?")) return;
    window.localStorage.removeItem(DRAFT_KEY);
    setContent(published);
    setDirty(false);
    setSavedAt(null);
    setMessage({ kind: "info", text: "A helyi módosítások elvetve." });
  }

  const totalMissing = useMemo(() => (content ? missingEn(content) : 0), [content]);
  const activeMeta = SECTIONS.find((s) => s.key === active)!;
  const activeIndex = SECTIONS.findIndex((s) => s.key === active);

  if (status === "loading") {
    return <div className="admin loading">Betöltés…</div>;
  }

  if (status === "login" || !content) {
    return (
      <div className="login-wrap">
        <form className="login" onSubmit={login}>
          <h1>Tartalomkezelő</h1>
          <p>Elek Petra oldalának szerkesztője.</p>
          <label htmlFor="admin-password">Jelszó</label>
          {/* No autofocus: the page must not move under the cursor on load. */}
          <input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          <button type="submit" className="btn-a primary">
            Belépés
          </button>
          {loginError && <p className="msg err" role="alert">{loginError}</p>}
        </form>
      </div>
    );
  }

  const publishPanel = (
    <div className="publish">
      <h3>Közzététel</h3>
      <p className="publish-note">
        A közzététel egy commitot ír a <b>main</b> ágba; a Vercel Git-linkje körülbelül egy perc
        alatt élesíti az oldalt. Addig a piszkozat a böngésződben marad.
      </p>
      <div className="publish-links">
        <button type="button" className="btn-a primary" onClick={publish} disabled={publishing}>
          {publishing ? "Küldés…" : "Közzététel"}
        </button>
        <button type="button" className="link-a" onClick={download}>
          Piszkozat letöltése (.json)
        </button>
        <button type="button" className="link-a" onClick={resetDraft}>
          Visszaállítás a közzétett tartalomra
        </button>
      </div>
      {message && <p className={`msg ${message.kind}`} role="status">{message.text}</p>}
    </div>
  );

  return (
    <div className="admin">
      <header className="admin-top">
        <div className="admin-brand">
          Elek Petra <span>— Tartalomkezelő</span>
        </div>
        <div className="admin-top-actions">
          <span className="status">
            {dirty ? (
              "Mentés…"
            ) : savedAt ? (
              <>
                Piszkozat mentve <b>{savedAt}</b>
              </>
            ) : (
              "Nincs helyi módosítás"
            )}
          </span>
          <button
            type="button"
            className="btn-a small preview-btn"
            aria-expanded={previewOpen}
            onClick={() => {
              if (!previewOpen) mainRef.current?.scrollIntoView({ block: "start" });
              setPreviewOpen((open) => !open);
            }}
          >
            {previewOpen ? "Előnézet bezárása" : "Előnézet"}
          </button>
          <button type="button" className="btn-a small logout-btn" onClick={logout}>
            Kilépés
          </button>
        </div>
      </header>

      <div className="admin-grid">
        <aside className="admin-rail">
          <p className="rail-title">Szekciók</p>
          <ul className="rail-list">
            {SECTIONS.map((section, index) => {
              const count = sectionCount(content, section.key);
              const missing = missingEn(section.key === "style" ? content.theme : content[section.key]);
              return (
                <li key={section.key}>
                  <button
                    type="button"
                    className="rail-link"
                    aria-current={active === section.key ? "true" : undefined}
                    onClick={() => changeSection(section.key)}
                  >
                    <span className="rail-num">{String(index + 1).padStart(2, "0")}</span>
                    {section.label}
                    {missing > 0 ? (
                      <span className="rail-warn" title={`${missing} angol szöveg hiányzik`}>
                        EN
                      </span>
                    ) : count !== null ? (
                      <span className="rail-count">{count}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="rail-only">{publishPanel}</div>
        </aside>

        <div className="admin-main" ref={mainRef}>
          {previewOpen && (
            <div className="preview-panel">
              <header>
                Előnézet — a piszkozat a valódi oldalon
                <button
                  type="button"
                  className="btn-a small"
                  onClick={() => setPreviewNonce((n) => n + 1)}
                >
                  Frissítés
                </button>
              </header>
              <iframe
                key={previewNonce}
                src={`/?draft=1&v=${previewNonce}`}
                title="Előnézet"
                loading="lazy"
              />
            </div>
          )}

          <div className="section-head">
            <span className="eyebrow">
              {String(activeIndex + 1).padStart(2, "0")} / {String(SECTIONS.length).padStart(2, "0")}
              {totalMissing > 0 ? ` · ${totalMissing} angol szöveg hiányzik` : ""}
            </span>
            <h1>{activeMeta.label}</h1>
            <p>{activeMeta.desc}</p>
          </div>

          {active === "site" && <SiteSection c={content} mutate={mutate} />}
          {active === "style" && <StyleSection c={content} mutate={mutate} />}
          {active === "about" && <AboutSection c={content} mutate={mutate} />}
          {active === "masterclasses" && <MasterclassesSection c={content} mutate={mutate} />}
          {active === "gallery" && <GallerySection c={content} mutate={mutate} />}
          {active === "videos" && <VideosSection c={content} mutate={mutate} />}
          {active === "articles" && <ArticlesSection c={content} mutate={mutate} />}

          <div className="mobile-only">{publishPanel}</div>
        </div>
      </div>

      {/* Sticky bottom action bar (mobile only): Publish never scrolls away. */}
      <div className="mbar" role="region" aria-label="Közzététel">
        {message && (
          <p className={`msg ${message.kind}`} role="status">
            {message.text}
          </p>
        )}
        <div className="mbar-row">
          <span className="mbar-status">
            {dirty ? "Mentés…" : savedAt ? <>Mentve <b>{savedAt}</b></> : "Nincs módosítás"}
          </span>
          <button
            type="button"
            className="btn-a"
            aria-expanded={previewOpen}
            onClick={() => {
              if (!previewOpen) mainRef.current?.scrollIntoView({ block: "start" });
              setPreviewOpen((o) => !o);
            }}
          >
            {previewOpen ? "Előnézet ✕" : "Előnézet"}
          </button>
          <button type="button" className="btn-a primary" onClick={publish} disabled={publishing || !dirty}>
            {publishing ? "Küldés…" : "Közzététel"}
          </button>
        </div>
      </div>
    </div>
  );
}


/**
 * Preview deployments (and only those) show a notice instead of the editor:
 * the same build is public at preview.elekpetra.com, so it must never expose
 * a login form or a working editor. Production is unchanged.
 */
function AdminDisabled() {
  return (
    <div className="login-wrap">
      <div className="login">
        <h1>Tartalomkezelő</h1>
        <p>
          Ez az oldal előnézeti példány. A tartalom itt nem szerkeszthető és nem közzétehető —
          a tartalomkezelő csak az éles oldalon érhető el.
        </p>
      </div>
    </div>
  );
}

export default function AdminPage() {
  if (process.env.NEXT_PUBLIC_ADMIN_DISABLED === "1") return <AdminDisabled />;
  return <AdminApp />;
}

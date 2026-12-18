"use client";

import { useRef, useState, type SyntheticEvent } from "react";
import { useLanguage } from "@/components/LanguageContext";
import { pick } from "@/lib/content";

const ALLOW =
  "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";

export function Videos() {
  const { t, lang, content } = useLanguage();
  // Only the tapped video mounts a YouTube iframe; everything else stays a
  // static facade so touch scrolling never lands inside a cross-origin frame.
  const [activeId, setActiveId] = useState<string | null>(null);
  const frameRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const activate = (id: string) => {
    // Move focus off the facade button (which unmounts) onto the frame
    // container, without scrolling, before the iframe mounts — so the iframe
    // has no focused element to scroll into view on iOS.
    frameRefs.current[id]?.focus({ preventScroll: true });
    setActiveId(id);
  };

  // An iframe inserted after the click does not inherit the click's user
  // activation in every browser, so `autoplay=1` alone can leave the player
  // sitting on its idle thumbnail. Nudge it through the embedded player's
  // postMessage API once it has loaded (`enablejsapi=1` in the src).
  const playOnLoad = (e: SyntheticEvent<HTMLIFrameElement>) => {
    const win = e.currentTarget.contentWindow;
    if (!win) return;
    const cmd = JSON.stringify({ event: "command", func: "playVideo", args: [] });
    // The player script attaches a moment after the document load event, so
    // send the command a few times until it lands; a repeat while playing is a
    // no-op.
    [0, 250, 700, 1400].forEach((t) =>
      t === 0 ? win.postMessage(cmd, "*") : window.setTimeout(() => win.postMessage(cmd, "*"), t)
    );
  };

  return (
    <section id="videos" tabIndex={-1} aria-label={t.videos.title}>
      <div className="media-content">
        <h2>{t.videos.title}</h2>
        <p className="media-intro">{t.videos.intro}</p>

        <div className="videos-grid">
          {content.videos.items.map((v) => {
            const title = pick(v.title, lang);
            const active = activeId === v.id;
            return (
              <div key={v.id} className="video-item">
                <div
                  className="video-frame"
                  tabIndex={-1}
                  ref={(el) => {
                    frameRefs.current[v.id] = el;
                  }}
                >
                  {active ? (
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${v.id}?rel=0&autoplay=1&playsinline=1&enablejsapi=1`}
                      title={title}
                      allow={ALLOW}
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      tabIndex={-1}
                      onLoad={playOnLoad}
                    />
                  ) : (
                    <button
                      type="button"
                      className="video-facade"
                      aria-label={`Lejátszás: ${title}`}
                      onClick={() => activate(v.id)}
                    >
                      <img
                        src={`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                    </button>
                  )}
                </div>
                <div className="video-caption">
                  <span className="video-title">{title}</span>
                  <span className="video-meta">{pick(v.meta, lang)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

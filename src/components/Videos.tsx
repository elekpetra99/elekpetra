"use client";

import { useState } from "react";
import { useLanguage } from "@/components/LanguageContext";
import { pick } from "@/lib/content";

const ALLOW =
  "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";

export function Videos() {
  const { t, lang, content } = useLanguage();
  // Only the tapped video mounts a YouTube iframe; everything else stays a
  // static facade so touch scrolling never lands inside a cross-origin frame.
  const [activeId, setActiveId] = useState<string | null>(null);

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
                <div className="video-frame">
                  {active ? (
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${v.id}?rel=0&autoplay=1`}
                      title={title}
                      allow={ALLOW}
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />
                  ) : (
                    <button
                      type="button"
                      className="video-facade"
                      aria-label={`Lejátszás: ${title}`}
                      onClick={() => setActiveId(v.id)}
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

"use client";

import { useLanguage } from "@/components/LanguageContext";
import { pick } from "@/lib/content";

export function Videos() {
  const { t, lang, content } = useLanguage();

  return (
    <section id="videos" tabIndex={-1} aria-label={t.videos.title}>
      <div className="media-content">
        <h2>{t.videos.title}</h2>
        <p className="media-intro">{t.videos.intro}</p>

        <div className="videos-grid">
          {content.videos.items.map((v) => {
            const title = pick(v.title, lang);
            return (
              <div key={v.id} className="video-item">
                <div className="video-frame">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${v.id}?rel=0`}
                    title={title}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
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

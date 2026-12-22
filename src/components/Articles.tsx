"use client";

import { useLanguage } from "@/components/LanguageContext";
import { pick } from "@/lib/content";

// The pieces themselves are Hungarian press, so title/excerpt/source stay
// verbatim in both languages; only the date is a bilingual field.
export function Articles() {
  const { t, lang, content } = useLanguage();

  return (
    <section
      id="articles"
      className="section-alt"
      tabIndex={-1}
      aria-label={t.articles.title}
    >
      <div className="media-content">
        <h2>{t.articles.title}</h2>
        <p className="media-intro">{t.articles.intro}</p>

        <div className="articles-list">
          {content.articles.items.map((a) => {
            const title = pick(a.title, lang);
            return (
              <a
                key={a.url}
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                className="article-item"
              >
                <img src={a.image} alt={title} className="article-image" loading="lazy" decoding="async" draggable={false} />
                <div className="article-body">
                  <span className="article-source">{a.source}</span>
                  <span className="article-title">{title}</span>
                  <span className="article-excerpt">{pick(a.excerpt, lang)}</span>
                  <span className="article-date">{pick(a.date, lang)}</span>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
